// The first watchable cut: the scenes whose asset is there, in the order the storyboard plays them,
// each with a start time and a transition - written into `edit/rough-cut.yaml`, which is the edit
// data `preview`, `export` and the GUI all read.
//
// Five decisions hold the module together, and each is one a person would otherwise have to remember:
//
//   the file is the cut      `docs/formats.md` keeps the edit decisions apart from the storyboard so
//                            that revising one does not mean revising the other, and `ROUGH_CUT_FILE`
//                            is where they live. A cut that existed only in a report would have to be
//                            rebuilt by every later reader, and the first two to read a duration
//                            differently would disagree about the same film.
//   an asset is a fact       a scene is placed because its media is on disk, not because its status
//                            says `ready` - `stale` and `needs_review` are assets a person has not
//                            finished judging, and a rough cut is what they watch while they judge.
//                            The other way round is the one thing a cut must not do: a scene marked
//                            `ready` with nothing behind it is reported rather than dropped, so a
//                            hole in the cut is a line somebody reads. Whether the file is there is
//                            read from the findings `validateProject` already made, the way
//                            `src/status.js` borrows presence, so a scene is missing in both or in
//                            neither.
//   two kinds of scene      `title_card` and `placeholder` are drawn at assembly time and carry no
//                            media, so a drawn scene with no asset is not a gap. Everything else is
//                            placed from the file it names.
//   the author's numbers    a `start_frame` or a `transition_in` the file already names is kept,
//                            and so is every block this module does not own - `audio`, `captions`,
//                            whatever a later step adds. Assembling again refreshes the schedule
//                            around what a person decided rather than over it, which is what makes
//                            re-assembling after one more scene is generated safe.
//   a cut is a grid           a scene is placed at a whole frame, counted at the rate the project
//                            states, and its length is a whole frame count too - the storyboard's
//                            `duration_seconds` rounded once, here. So scene *n* starts at the sum of
//                            the frames before it and there is no rounding at a join to accumulate
//                            into drift: the sum of integers is an integer. A project stating no rate
//                            is refused, because a grid nobody stated is a film nobody can place.
//   silence is not a value  a scene with no duration cannot be scheduled, and a scene the storyboard
//                            no longer holds leaves the cut; both are said in the report. Nothing is
//                            filled in with a default the project did not state, except the one
//                            transition a cut needs to open and the one it needs to continue.
//
// A cut with no scene is not a cut: nothing is written and `path` is `null`, the rule `writeJob`
// follows for a job with no step. The YAML subset has no empty sequence, and a file recording that
// nothing could be placed would be read by the next step as a film of no length.
//
// This module reads no flag and no `process.argv`. The caller names the project directory; the CLI is
// one caller of it, and a future GUI is a second caller rather than a second pipeline.


import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { MEASURED_SECONDS_KEY, REVISION_KEY, SCHEMA_VERSION, framesOf, rateOf, shownSeconds, startFrames } from './formats.js';
import {
  PROJECT_FILE,
  ROUGH_CUT_FILE,
  STORYBOARD_FILE,
  readProject,
  sceneLabel,
  validateProject,
  writeText,
} from './project.js';
import { stringify } from './yaml.js';

/**
 * The types drawn at assembly time: a scene with no media file behind it, placed from its text.
 *
 * Closed here rather than read from `VISUAL_TYPES`, because the question is not what a visual type
 * is but which ones a cut can place without a file. `docs/formats.md` gives both of these no asset,
 * and every other type names one.
 */
export const DRAWN_TYPES = Object.freeze(['title_card', 'placeholder']);

/**
 * The transitions a cut may name.
 *
 * Closed for the reason `ASPECT_RATIOS` in `src/project.js` is: a transition this list does not hold
 * is one the renderer has no way to draw. `docs/formats.md` shows both in its rough-cut example and
 * states the closed list under `## Transition types`, beside the visual types it is shaped after -
 * `test/formats.test.js` holds that section and this list to the same names in the same order.
 */
export const TRANSITION_SECONDS = Object.freeze({
  cut: 0,
  fade: 0.5,
  dissolve: 0.75,
  wipe: 0.5,
  slide: 0.5,
  zoom: 0.5,
  circle: 0.75,
  flash: 0.25,
});

export const TRANSITIONS = Object.freeze(Object.keys(TRANSITION_SECONDS));

/** The transition the first scene of a cut opens with: out of nothing, so a fade rather than a cut. */
export const OPENING_TRANSITION = 'fade';

/** The transition every later scene joins with: a cut, until a person says otherwise. */
export const CUT_TRANSITION = 'cut';

/**
 * The keys this module writes. Every other block in the file is the author's and is printed back.
 *
 * The revision is here with them, and not carried: a cut rebuilt from the assets is a schedule no
 * reader has held, so it states none, and the write a page was about to make with the one it read is
 * refused rather than laid over a film that moved under it.
 */
const OWNED_KEYS = Object.freeze(['schema_version', REVISION_KEY, 'fps', 'storyboard', 'scenes']);

/**
 * A cut the project cannot have, and why.
 *
 * A refusal rather than a `TypeError`, for the split `src/backends/index.js` draws: a project nobody
 * planned and a rough cut that will not read are things the person who owns the project can see and
 * act on, while a directory that is not a path is a caller's bug and stays a `TypeError`.
 */
export class AssembleError extends Error {
  constructor(message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'AssembleError';
  }
}

/** A value as a message shows it: a string quoted, anything else as itself, nothing as a word. */
function show(value) {
  if (value === undefined) return 'nothing';
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

/** A number of seconds a timeline can place, or `null` when what the file states is not one. */
function statedSeconds(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** A scene length: a positive number of seconds, or `null` when the scene states none. */
function durationOf(scene) {
  const value = statedSeconds(scene?.duration_seconds);
  return value !== null && value > 0 ? value : null;
}

/**
 * The length a scene's own audio really is, or `null` where nobody has spoken it.
 *
 * Written by the walk that speaks a scene (`src/voice.js`) from the file a probe read, so it is a
 * measurement rather than a plan. `null` is the ordinary case: a scene of footage, a card, or a
 * project with no voice at all keeps the length its storyboard states.
 */
function measuredOf(scene) {
  const value = statedSeconds(scene?.visual?.[MEASURED_SECONDS_KEY]);
  return value !== null && value > 0 ? value : null;
}

/**
 * The rate a cut places its frames at: the project's own, or a refusal naming the field to fix.
 *
 * A cut is drawn at the rate the film is drawn at, so there is nothing here to default and nothing to
 * infer from a previous cut: a project that states no rate is a film nobody can place, and the
 * sentence names the field the person can fix rather than a number this module picked.
 */
function rateFor(project) {
  const stated = project?.output?.fps;
  const rate = rateOf(stated);

  if (rate === null) {
    throw new AssembleError(
      stated === undefined
        ? `${PROJECT_FILE}: output.fps is missing - a cut places every scene on a frame, so the project has to state the rate they are counted at`
        : `${PROJECT_FILE}: output.fps ${show(stated)} is not a positive number of frames per second - a cut places every scene on a frame`,
    );
  }

  return rate;
}

/**
 * The finding that says a scene's media is not where the storyboard says, by scene label.
 *
 * `validateProject` has already resolved every path against the project directory and decided
 * whether it is a file and whether it leaves the project. Asking `statSync` again here would be a
 * second opinion that can disagree with `validate`, so the finding is what this module reads.
 */
function absentAssets(loaded) {
  const absent = new Map();

  for (const finding of validateProject(loaded)) {
    if (finding.code !== 'asset-missing' && finding.code !== 'asset-outside-project') continue;
    if (typeof finding.scene !== 'string' || absent.has(finding.scene)) continue;
    absent.set(finding.scene, finding);
  }

  return absent;
}

/** The scene entries the file already holds, by id: the decisions a re-assemble keeps. */
function authoredScenes(roughCut) {
  const authored = new Map();
  const scenes = Array.isArray(roughCut?.scenes) ? roughCut.scenes : [];

  for (const scene of scenes) {
    if (typeof scene?.id !== 'string' || scene.id === '') continue;
    authored.set(scene.id, scene);
  }

  return authored;
}

/**
 * Why a scene cannot be placed, or `null` when it can.
 *
 * The reasons are the ones a person acts on - a scene nothing has filled yet, a scene whose file the
 * project cannot find, a scene whose path leaves the project - each naming the storyboard and the
 * scene the way a `validate` finding does, so the two reports read alike.
 */
function skipReason({ id, visual, drawn, source, absent }) {
  if (drawn) return null;

  if (source === null) {
    return (
      `${STORYBOARD_FILE}: ${id} is ${show(visual?.status)} and names no media - ` +
      'a rough cut places the scenes whose asset is there'
    );
  }

  if (absent === null) return null;

  return absent.code === 'asset-outside-project'
    ? `${STORYBOARD_FILE}: ${id} names ${show(source)}, which leaves the project - ` +
        'media is placed by project-relative path'
    : `${STORYBOARD_FILE}: ${id} names ${show(source)}, which is not a file - the asset is missing`;
}

/** Why a scene that names an asset still cannot be placed: a cut needs a length to place it at. */
function durationReason(id, value) {
  return value === undefined
    ? `${STORYBOARD_FILE}: ${id} has no duration_seconds - a cut cannot place a scene of unknown length`
    : `${STORYBOARD_FILE}: ${id} duration_seconds ${show(value)} is not a positive number of ` +
        'seconds - a cut cannot place it';
}

/**
 * The blocks of the file this module does not own: `audio`, `captions`, `sfx`, anything a later step added.
 *
 * Carried rather than dropped, because the file is the author's edit data and assembling again is a
 * refresh of the schedule, not a rewrite of the decisions around it. A key holding nothing is skipped:
 * `null` is how this engine spells absent, and the YAML subset writes no empty block.
 */
function carried(roughCut) {
  const blocks = {};

  for (const [key, value] of Object.entries(roughCut ?? {})) {
    if (OWNED_KEYS.includes(key)) continue;
    if (value === null || value === undefined) continue;
    if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) continue;
    blocks[key] = value;
  }

  return blocks;
}

/** The cut as data, in the order `docs/formats.md` prints it: the rate, the schedule, then the author's blocks. */
function cutData(placed, roughCut, fps) {
  const scenes = placed.map(({ id, start_frame, frames, written_frames, transition_in }) => ({
    id,
    start_frame,
    frames,
    // Only when the two disagree: a scene placed at the length it states would otherwise carry the
    // same number twice, and a cut of a project with no voice stays the file it always was.
    ...(written_frames === null || written_frames === frames ? {} : { written_frames }),
    transition_in,
  }));
  return { schema_version: SCHEMA_VERSION, fps, storyboard: STORYBOARD_FILE, scenes, ...carried(roughCut) };
}

/** Write the cut, creating `edit/` when this is the project's first one. */
function writeCut(dir, cut) {
  const path = join(dir, ROUGH_CUT_FILE);
  mkdirSync(dirname(path), { recursive: true });
  writeText(path, stringify(cut));
  return path;
}

/**
 * Assemble the rough cut of the project in `dir`.
 *
 * Returns `{ dir, path, relative, scenes, skipped, dropped, duration_seconds }`: every scene the cut
 * holds with the frames it starts at and lasts, the seconds a person reads them as, the transition and
 * the path it was placed from; every scene left out with the reason; the ids a previous cut named that
 * the storyboard no longer holds; and how long the cut runs. `path` is `null` when no scene could be
 * placed, because then nothing was written.
 *
 * The cut is the scenes that have an asset, in storyboard order, each starting at the sum of the frames
 * before it - or at the `start_frame` the file already says, since a start a person set is a decision,
 * not a measurement. A scene's `frames` is its length at the project's rate, rounded once here: what
 * its own audio measured when it has been spoken, and the storyboard's `duration_seconds` otherwise -
 * kept beside it as `written_frames` in the cut when the two disagree. The first scene opens with
 * `fade` and the rest join with `cut`, unless the file names a
 * transition of its own, which has to be one of `TRANSITIONS`.
 *
 * Throws `AssembleError` for a project with no storyboard, no usable `output.fps` and for a transition
 * the renderer cannot draw, `ProjectError` from `readProject` for a directory that is not a project or
 * a file that will not read, and `TypeError` for a dir that is not a path.
 */
export function assembleProject({ dir } = {}) {
  const loaded = readProject(dir);

  if (loaded.storyboard === null) {
    throw new AssembleError(
      `${STORYBOARD_FILE} is not there - a rough cut is built from the scenes of one; plan first`,
    );
  }

  const scenes = Array.isArray(loaded.storyboard.scenes) ? loaded.storyboard.scenes : [];
  const absent = absentAssets(loaded);
  const authored = authoredScenes(loaded.roughCut);
  const fps = rateFor(loaded.project);

  const placed = [];
  const skipped = [];
  let clock = 0;

  scenes.forEach((scene, index) => {
    const id = sceneLabel(scene, index);
    const visual = scene?.visual;
    const named = typeof visual?.source === 'string' && visual.source !== '' ? visual.source : null;
    const drawn = DRAWN_TYPES.includes(visual?.type);
    const absentFinding = named === null ? null : (absent.get(id) ?? null);
    const reason = skipReason({ id, visual, drawn, source: named, absent: absentFinding });

    if (reason !== null) {
      skipped.push({ id, reason });
      return;
    }

    const written = durationOf(scene);
    if (written === null) {
      skipped.push({ id, reason: durationReason(id, scene?.duration_seconds) });
      return;
    }

    const decided = authored.get(id) ?? {};
    // A scene that has been spoken is placed at what its words came out to, and the length the
    // storyboard states is kept beside it: the first is what the film is, the second is what was
    // planned, and a film that runs long can name the scene and the difference. One rounding, in
    // `framesOf`, on whichever of the two the scene is placed at.
    const measured = measuredOf(scene);
    const frames = Math.max(1, framesOf(measured ?? written, fps));
    const writtenFrames = measured === null ? null : Math.max(1, framesOf(written, fps));
    const start = startFrames(decided.start_frame) ?? clock;
    const transition = typeof decided.transition_in === 'string' && decided.transition_in !== ''
      ? decided.transition_in
      : placed.length === 0
        ? OPENING_TRANSITION
        : CUT_TRANSITION;

    if (!TRANSITIONS.includes(transition)) {
      throw new AssembleError(
        `${ROUGH_CUT_FILE}: ${id} transition_in ${show(decided.transition_in)} is not one of ` +
          `${TRANSITIONS.join(', ')} - a cut only joins two scenes the renderer can draw`,
      );
    }

    placed.push({
      id,
      start_frame: start,
      frames,
      written_frames: writtenFrames,
      start_seconds: shownSeconds(start, fps),
      duration_seconds: shownSeconds(frames, fps),
      transition_in: transition,
      path: drawn ? null : named,
      state: visual?.status ?? null,
    });

    clock = start + frames;
  });

  const held = new Set(scenes.map((scene, index) => sceneLabel(scene, index)));
  const dropped = [...authored.keys()].filter((id) => !held.has(id));
  const last = placed[placed.length - 1];

  return {
    dir: loaded.dir,
    path: placed.length === 0 ? null : writeCut(loaded.dir, cutData(placed, loaded.roughCut, fps)),
    relative: ROUGH_CUT_FILE,
    scenes: placed,
    skipped,
    dropped,
    duration_seconds: last === undefined ? 0 : shownSeconds(last.start_frame + last.frames, fps),
  };
}

// The planner: a brief becomes a draft storyboard, and nothing is generated on the way.
//
// A model is deliberately not in this path. The first storyboard is derived from the brief a person
// wrote - its beats, in its words, in its order - so the draft can be read, edited and then filled
// scene by scene with whatever backend a later step brings. A planner that needed a model to repeat
// what the brief already says would add a second place to look when the draft is wrong, and would
// put a GPU in front of the first thing the tool does.
//
// Six decisions hold the module together:
//
//   the brief is the input    `brief.md`, in the shape `init` writes it: a title and three sections,
//                             of which `## What this is` is the prose the planner reads. Audience
//                             and constraints are context a person wrote, not beats - only the
//                             section that says what happens becomes scenes.
//   a beat is a scene         one sentence of that section, in order. A paragraph of four sentences
//                             is four scenes, so revising a scene is revising a sentence rather than
//                             a wall of narration.
//   time is shared out        the project's `target_duration_seconds` is divided between the beats in
//                             proportion to their length, every scene getting at least a second, and
//                             the shares add up to the target exactly rather than drifting past it.
//   a refusal, not a guess    a brief that is still what `init` wrote, a section that is missing, and
//                             more beats than the target can hold at a second each are refused with
//                             the two changes that would fix them. A storyboard written over a brief
//                             nobody filled in would look like a plan.
//   a script states itself    `plan <dir> --script <file.md>` reads a markdown file instead: `#` names
//                             the film, `##` opens a scene, and `duration`, `visual`, `narration`,
//                             `move`, `join` and `cue` are the `- key: value` lines under it. It is
//                             written through the same `draftStoryboard` the brief is, so a project
//                             planned either way is the same project afterwards. A scene is where its
//                             heading is, a key outside that set is refused rather than dropped, and a
//                             scene with nothing to say and nothing to show is refused rather than
//                             drawn empty. `move` and `join` are held to the two closed lists the
//                             renderer can draw, so a move or a join this build cannot make is refused
//                             with its line number before a file is written. No clock, hash or model is
//                             in the path - so the same file read twice is the same storyboard, which
//                             is what a run nobody is watching needs.
//   one project, one master  the storyboard records the file that planned it, under `source`, so a
//                             plan can tell a re-read of its own master from a different one. Only
//                             the second is refused in a sentence of its own, naming both files and
//                             `--overwrite`: two inputs writing one storyboard turns a re-read into a
//                             lost afternoon, and neither file would say a word about it.
//
// `docs/formats.md` is the contract the data answers to: every scene this module writes uses a
// documented `visual.type`, carries `status: planned`, and names no media - a planned scene has not
// been given a file yet. The brief this module reads is stated under `## The brief`, with the one
// section that becomes scenes and the three refusals held beside it by `test/formats.test.js`; the
// script is `## The script`, with the keys below.
//
// This module reads no flag and no working directory of its own. The caller names the project
// directory, the CLI is one caller of it, and a future GUI is a second caller rather than a second
// pipeline.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { SHOT_CAMERAS, TRANSITIONS } from './formats.js';
import { BRIEF_FILE, DEFAULTS } from './init.js';
import { STORYBOARD_FILE, plannedSource, readProject } from './project.js';
import { draftStoryboard, sceneId, writeStoryboard } from './storyboard.js';
import { TEMPLATES } from './templates/index.js';

/** The one section the planner reads. The other two are context, and become no scene. */
export const BRIEF_SECTION = 'What this is';

/** What `init` puts under that heading while nobody has filled the brief in. */
const SKELETON = 'What the video says, in one or two sentences.';

/** How much of a sentence fits on screen before it stops being something a person reads at a glance. */
export const SCREEN_TEXT_LIMIT = 48;

/**
 * The keys a script's scene may state, in the order `docs/formats.md` lists them.
 *
 * Closed for the reason the brief's section is fixed: a key this reader does not know is refused
 * rather than ignored, because a dropped `naration` is a film with a silent scene and nothing to
 * point at. `test/formats.test.js` holds the doc's table to this list.
 */
export const SCRIPT_KEYS = Object.freeze(['duration', 'visual', 'narration', 'move', 'join', 'cue']);

/**
 * The seconds a scene takes when its line states none: the shortest scene either shipped template
 * writes, so a default can never make a scripted film outlast a template of the same shape.
 */
export const SCRIPT_DEFAULT_SECONDS = 4;

/**
 * The longest a scene may state, in seconds: five minutes.
 *
 * A film is a sequence of clips, and a scene that runs longer than this is not one - it is a stream,
 * and a stream is a different thing to schedule, to caption and to watch. The bound is stated once,
 * in `docs/formats.md` beside the `duration` key, so the sentence a person reads and the refusal this
 * module gives cannot say two different numbers.
 */
export const SCRIPT_MAX_SECONDS = 300;

/** What a scene is for, by where it sits: the first promises, the last asks, the rest show. */
const PURPOSES = Object.freeze({
  first: 'Opening hook',
  middle: 'Show the point',
  last: 'Call to action',
});

/**
 * A brief the planner will not read, and the change that would let it.
 *
 * A refusal, not a `TypeError`: an unfilled brief, a missing section and a target too short for the
 * beats are all something the person who owns the project can fix in one edit.
 */
export class PlanError extends Error {
  constructor(message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'PlanError';
  }
}

/**
 * The brief split into its heading and its sections.
 *
 * A `Map` from section name to the lines under it, in the order the file writes them, with a list
 * marker and the indentation around it dropped - the prose is what a person meant, and the bullet is
 * how they typed it. No markdown library is involved and none is needed: the file `init` writes is a
 * heading and three sections, and a construct outside that shape is read as more prose rather than
 * refused, because a brief is the person's writing and not a format this tool owns.
 *
 * @param {string} text the whole of `brief.md`
 * @returns {{title: string | null, sections: Map<string, string[]>}}
 */
export function splitBrief(text) {
  const brief = { title: null, sections: new Map() };
  let open = null;

  for (const raw of String(text).replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (line === '') continue;

    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading !== null) {
      const name = heading[2].trim();
      if (heading[1] === '#' && brief.title === null) {
        brief.title = name;
        open = null;
        continue;
      }
      open = name;
      if (!brief.sections.has(name)) brief.sections.set(name, []);
      continue;
    }

    if (open !== null) brief.sections.get(open).push(line.replace(/^[-*]\s+/, ''));
  }

  return brief;
}

/**
 * The beats of the section the planner reads: one sentence each, in the order they were written.
 *
 * A paragraph is joined before it is split, so a sentence that wraps across two lines in the file is
 * one beat rather than two halves of one. Sentence endings are the three marks prose uses; anything
 * else - an abbreviation, a decimal - stays inside the beat it belongs to.
 */
export function beatsOf(brief) {
  const prose = (brief.sections.get(BRIEF_SECTION) ?? []).join(' ');
  return prose
    .split(/(?<=[.!?])\s+/)
    .map((beat) => beat.trim())
    .filter((beat) => beat !== '');
}

/** The words `init` leaves under the heading, so a brief nobody filled in is not read as prose. */
function placeholders() {
  return [SKELETON, ...Object.values(TEMPLATES).map((template) => template.summary)];
}

/** The target the project asks for, or the built-in default a project without one inherits. */
function effectiveTarget(project) {
  const chosen = project?.target_duration_seconds;
  if (typeof chosen === 'number' && Number.isFinite(chosen) && chosen > 0) return Math.floor(chosen);
  return DEFAULTS.target_duration_seconds;
}

/**
 * A beat as the text a scene puts on screen: the sentence without its full stop, cut at a word
 * boundary short enough to read at a glance, and never a dangling comma where it was cut.
 */
function screenTextOf(beat) {
  const text = beat.replace(/[.!?]+$/, '').trim();
  if (text.length <= SCREEN_TEXT_LIMIT) return text;

  const cut = text.slice(0, SCREEN_TEXT_LIMIT);
  const boundary = cut.lastIndexOf(' ');
  return (boundary === -1 ? cut : cut.slice(0, boundary)).replace(/[,;:]$/, '');
}

/**
 * The target divided between the beats, in whole seconds that add up to it exactly.
 *
 * Each share follows its beat's length, then the largest fractions take the seconds left over; a
 * scene that came out under a second is lifted to one, and a total pushed past the target by those
 * lifts is taken back from the longest scene. The caller has already refused a brief with more beats
 * than seconds, so every loop below finishes with every scene holding at least one.
 */
function shares(beats, target) {
  const weights = beats.map((beat) => beat.split(/\s+/).length);
  const counted = weights.reduce((carried, weight) => carried + weight, 0);
  const exact = weights.map((weight) => (weight / counted) * target);
  const seconds = exact.map((value) => Math.max(1, Math.floor(value)));

  const order = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((left, right) => right.fraction - left.fraction || left.index - right.index);

  let left = target - seconds.reduce((carried, value) => carried + value, 0);
  for (let step = 0; left > 0; step += 1) {
    seconds[order[step % order.length].index] += 1;
    left -= 1;
  }
  while (left < 0) {
    seconds[seconds.indexOf(Math.max(...seconds))] -= 1;
    left += 1;
  }

  return seconds;
}

/** What the scene at `index` is for, by where it sits in a storyboard of `count` scenes. */
function purposeOf(index, count) {
  if (index === 0) return PURPOSES.first;
  if (count > 1 && index === count - 1) return PURPOSES.last;
  return PURPOSES.middle;
}

/**
 * One scene: what it says, how long it lasts, and what fills it.
 *
 * The last scene of a storyboard is a `title_card` - type on a background, drawn at assembly time,
 * with no media file behind it - because a closing line is the one beat that is written rather than
 * filmed. Every other scene is a `generated_video`, which carries the prompt a backend will be asked
 * for: the beat itself, with the project's visual direction after it when the project has one.
 */
function sceneFor({ beat, index, count, seconds, direction }) {
  const scene = {
    id: sceneId(index),
    duration_seconds: seconds,
    purpose: purposeOf(index, count),
    narration: beat,
    on_screen_text: screenTextOf(beat),
  };

  const last = count > 1 && index === count - 1;
  scene.visual = last
    ? { type: 'title_card', status: 'planned' }
    : { type: 'generated_video', prompt: direction === null ? beat : `${beat} ${direction}`, status: 'planned' };

  return scene;
}

/**
 * The storyboard a brief asks for, as data: no file is read and none is written.
 *
 * `project` is `project.yaml` as `readProject` hands it over, or `null` for a caller that has only a
 * brief. The title written is the project's own when the project names one and the brief's heading
 * otherwise; when neither names one the storyboard carries no `title` line at all.
 *
 * Throws `PlanError` for a brief the planner will not read - no section, no words in it, still the
 * skeleton `init` wrote, or more beats than the target has seconds - and `TypeError` when it is
 * handed something that is not the text of a brief.
 */
export function planBrief({ brief, project = null } = {}) {
  if (typeof brief !== 'string') throw new TypeError('planBrief needs brief: the text of brief.md');

  const parsed = splitBrief(brief);
  const prose = (parsed.sections.get(BRIEF_SECTION) ?? []).join(' ').trim();

  if (!parsed.sections.has(BRIEF_SECTION)) {
    throw new PlanError(
      `brief.md has no "## ${BRIEF_SECTION}" section - it is where the planner reads the beats from, ` +
        'and a script named with --script <file.md> is the other input',
    );
  }
  if (prose === '') {
    throw new PlanError(
      `brief.md: "## ${BRIEF_SECTION}" holds no words - a scene is a sentence about what happens, ` +
        'or a `##` heading in a script named with --script',
    );
  }
  if (placeholders().includes(prose)) {
    throw new PlanError(
      `brief.md is still what init wrote - fill in "## ${BRIEF_SECTION}" with the beats the video ` +
        'should show, or name a script with --script <file.md>',
    );
  }

  const beats = beatsOf(parsed);
  const target = effectiveTarget(project);
  if (beats.length > target) {
    throw new PlanError(
      `brief.md holds ${beats.length} beats and target_duration_seconds is ${target} - every scene needs ` +
        'at least a second, so shorten the brief or raise target_duration_seconds in project.yaml',
    );
  }

  const seconds = shares(beats, target);
  const direction =
    typeof project?.style?.visual_direction === 'string' ? project.style.visual_direction : null;

  return draftStoryboard({
    title: typeof project?.title === 'string' && project.title !== '' ? project.title : parsed.title,
    source: recordedSource(BRIEF_FILE, 'brief'),
    scenes: beats.map((beat, index) =>
      sceneFor({ beat, index, count: beats.length, seconds: seconds[index], direction }),
    ),
  });
}

/**
 * A script as the lines it is made of: one line ending, and no empty tail from a final newline.
 *
 * The count matters in exactly one place - a file with no `##` heading at all - where it is the fact
 * that tells an empty file from a file whose headings are one level short. An empty text read zero
 * lines, and a file of one heading read one, which is what a person sees in their editor.
 */
function linesOf(text) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

/**
 * A script split into its title and its scenes: `#` names the film, `##` opens a scene, and the
 * `- key: value` lines under a heading are that scene's fields.
 *
 * Each field keeps the line it was written on, so a refusal can point at it rather than at the file.
 * A line that is neither a heading nor a field continues the value above it, so a sentence that
 * wraps in an editor is one narration rather than the first half of one - the join `beatsOf` makes
 * for a brief's prose. A field written before the first heading is kept in `loose` rather than
 * dropped here: refusing it is the reader's decision, and this function holds no sentence of its own.
 *
 * @param {string} text the whole of the script
 * @returns {{title: string | null, scenes: {heading: string, line: number, fields: {key: string, value: string, line: number}[]}[], loose: {key: string, value: string, line: number}[], lines: string[]}}
 */
export function splitScript(text) {
  const lines = linesOf(text);
  const script = { title: null, scenes: [], loose: [], lines };
  let scene = null;
  let entry = null;

  for (const [index, raw] of lines.entries()) {
    const line = raw.trim();
    if (line === '') continue;

    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading !== null) {
      entry = null;
      if (heading[1] === '#') {
        if (script.title === null) script.title = heading[2].trim();
        scene = null;
        continue;
      }
      if (heading[1] === '##') {
        scene = { heading: heading[2].trim(), line: index + 1, fields: [] };
        script.scenes.push(scene);
      }
      continue;
    }

    const field = /^[-*]\s+([A-Za-z_][A-Za-z0-9_-]*)\s*:\s*(.*)$/.exec(line);
    if (field !== null) {
      entry = { key: field[1], value: field[2].trim(), line: index + 1 };
      if (scene === null) script.loose.push(entry);
      else scene.fields.push(entry);
      continue;
    }

    if (entry !== null) entry.value = entry.value === '' ? line : `${entry.value} ${line}`;
  }

  return script;
}

/** The fields a scene states, by key, or the refusal for a key it says twice. */
function fieldsOf(scene, label) {
  const held = new Map();

  for (const entry of scene.fields) {
    const first = held.get(entry.key);
    if (first !== undefined) {
      throw new PlanError(
        `${label}: "## ${scene.heading}" states ${entry.key} twice (lines ${first.line} and ` +
          `${entry.line}) - a scene says it once`,
      );
    }
    held.set(entry.key, entry);
  }

  return held;
}

/**
 * One scene of a script: the heading it was written under, the words it states, and the picture.
 *
 * A scene that states no `visual` is a `placeholder` - the documented deliberately-empty scene, which
 * draws its on-screen text and asks no backend for a picture - and a stated one is a
 * `generated_video` with the project's visual direction after it, exactly as a brief's beat becomes.
 * A stated `move` is the shot's `visual.shot.camera`, a stated `join` is the scene's `transition_in`,
 * and a stated `cue` is the scene's own cue, each kept exactly as the line wrote it.
 */
function scriptScene({ heading, fields, index, seconds, direction }) {
  const narration = fields.get('narration')?.value ?? '';
  const visual = fields.get('visual')?.value ?? '';
  const move = fields.get('move')?.value ?? '';
  const join = fields.get('join')?.value ?? '';
  const cue = fields.get('cue')?.value ?? '';

  const scene = { id: sceneId(index), duration_seconds: seconds, purpose: heading };
  if (narration !== '') {
    scene.narration = narration;
    scene.on_screen_text = screenTextOf(narration);
  }
  if (join !== '') scene.transition_in = join;
  if (cue !== '') scene.cue = cue;
  scene.visual =
    visual === ''
      ? { type: 'placeholder', status: 'planned', ...(move === '' ? {} : { shot: { camera: move } }) }
      : {
          type: 'generated_video',
          prompt: direction === null ? visual : `${visual} ${direction}`,
          status: 'planned',
          ...(move === '' ? {} : { shot: { camera: move } }),
        };

  return scene;
}

/**
 * The storyboard a script asks for, as data, and the scenes that took the default length.
 *
 * `project` is `project.yaml` as `readProject` hands it over, or `null` for a caller that has only a
 * script. The title is the project's own when it names one and the script's `#` heading otherwise -
 * the precedence `planBrief` keeps - and a scene is where its `##` heading is, in the order the file
 * writes them.
 *
 * Throws `PlanError` for a script this reader will not read: a key before the first heading, no
 * heading at all, a key outside `SCRIPT_KEYS`, a key a scene says twice, a move outside
 * `SHOT_CAMERAS`, a join outside `TRANSITIONS`, a scene that states neither words nor a picture, a
 * duration that is not a positive number of seconds or is longer than `SCRIPT_MAX_SECONDS`.
 * `TypeError` when it is handed something that is not the text of a script. Nothing is read from disk
 * and nothing is written: `planProject` decides where the storyboard lands.
 */
export function planScript({ script, project = null, file = null } = {}) {
  if (typeof script !== 'string') throw new TypeError('planScript needs script: the text of a script');

  const label = file === null ? 'the script' : file;
  const parsed = splitScript(script);

  const loose = parsed.loose[0];
  if (loose !== undefined) {
    throw new PlanError(
      `${label}: line ${loose.line} states ${JSON.stringify(loose.key)} before the first "## " heading - ` +
        'a key belongs to a scene',
    );
  }
  if (parsed.scenes.length === 0) {
    const read = parsed.lines.length === 1 ? '1 line' : `${parsed.lines.length} lines`;
    throw new PlanError(
      `${label}: no "## " heading in the ${read} it read - a script is a "# " title, and a scene ` +
        'per "## " heading with the lines under it',
    );
  }

  const direction =
    typeof project?.style?.visual_direction === 'string' ? project.style.visual_direction : null;

  const filled = [];
  const scenes = parsed.scenes.map((scene, index) => {
    const fields = fieldsOf(scene, label);

    for (const key of fields.keys()) {
      if (SCRIPT_KEYS.includes(key)) continue;
      throw new PlanError(
        `${label}: "## ${scene.heading}" (line ${fields.get(key).line}) states ` +
          `${JSON.stringify(key)} - a scene states ${SCRIPT_KEYS.join(', ')}`,
      );
    }

    const move = fields.get('move');
    if (move !== undefined && !SHOT_CAMERAS.includes(move.value)) {
      throw new PlanError(
        `${label}: "## ${scene.heading}" (line ${move.line}) states move ` +
          `${JSON.stringify(move.value)} - a move this build can draw is one of ` +
          `${SHOT_CAMERAS.join(', ')}`,
      );
    }

    const join = fields.get('join');
    if (join !== undefined && !TRANSITIONS.includes(join.value)) {
      throw new PlanError(
        `${label}: "## ${scene.heading}" (line ${join.line}) states join ` +
          `${JSON.stringify(join.value)} - a join this build can draw is one of ` +
          `${TRANSITIONS.join(', ')}`,
      );
    }

    const words = fields.get('narration')?.value ?? '';
    const picture = fields.get('visual')?.value ?? '';
    if (words === '' && picture === '') {
      throw new PlanError(
        `${label}: "## ${scene.heading}" (line ${scene.line}) states neither narration nor visual - ` +
          'a scene is words, a picture, or both',
      );
    }

    const stated = fields.get('duration');
    let seconds = SCRIPT_DEFAULT_SECONDS;

    if (stated === undefined) {
      filled.push(sceneId(index));
    } else {
      seconds = Number(stated.value);
      if (!Number.isFinite(seconds) || seconds <= 0 || seconds > SCRIPT_MAX_SECONDS) {
        throw new PlanError(
          `${label}: "## ${scene.heading}" (line ${stated.line}) states duration ` +
            `${JSON.stringify(stated.value)} - a scene lasts a positive number of seconds, at most ` +
            `${SCRIPT_MAX_SECONDS}`,
        );
      }
    }

    return scriptScene({ heading: scene.heading, fields, index, seconds, direction });
  });

  return {
    storyboard: draftStoryboard({
      title: typeof project?.title === 'string' && project.title !== '' ? project.title : parsed.title,
      source: recordedSource(file, 'script'),
      scenes,
    }),
    defaulted: filled,
  };
}

/** The brief a project directory holds, or the refusal that says there is none. */
function readBrief(dir) {
  try {
    return readFileSync(join(dir, BRIEF_FILE), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new PlanError(
        `${dir}: no ${BRIEF_FILE} - init writes one, and a plan is a reading of it or of a script ` +
          'named with --script',
      );
    }
    throw new PlanError(`${BRIEF_FILE}: ${error.message}`, error);
  }
}

/**
 * What a plan records under `source`: the file it read, and which kind of input that file was.
 *
 * `file` is left out when the caller named none - `planScript` takes text, and a caller that has no
 * name for the file it read should not be given one - so `kind` alone is a source a reader can still
 * report and a comparison can still treat as unnamed.
 */
function recordedSource(file, kind) {
  return file === null || file === undefined || file === '' ? { kind } : { file, kind };
}

/**
 * Plan the project in `dir`: read its script when a caller names one, its brief otherwise, write
 * `storyboard.yaml`, and say what was written.
 *
 * `script` is the text of the file a caller read, `scriptPath` the name it reads in a report, and a
 * script scene that states no duration takes `SCRIPT_DEFAULT_SECONDS` - `defaulted` names those
 * scenes, so the run that filled them can say which ones.
 *
 * A storyboard that is already there is refused unless `overwrite` is true. The file is the thing a
 * person edits, and a plan that quietly replaced it would throw away what makes it theirs. One case
 * gets its own sentence: a storyboard whose `source` names a different file is a different master,
 * and the refusal names both files and `--overwrite` so the person reading it knows which decision
 * they are making. A storyboard that states no source - every one written before the key existed -
 * was planned from the brief, and it is refused the way any storyboard in the way is, never for the
 * absence it cannot help.
 *
 * Returns `{ dir, path, relative, title, scenes, overwritten, script, defaulted }` so a caller prints
 * the run rather than describing it, and `overwritten` tells the truth about what the file was before.
 *
 * Throws `ProjectError` from `readProject` when `dir` is not a usable project, and `PlanError` for a
 * storyboard in the way, a missing brief, a brief or a script the planner will not read.
 */
export function planProject({ dir, overwrite = false, script = null, scriptPath = null } = {}) {
  const loaded = readProject(dir);
  const existing = existsSync(join(loaded.dir, STORYBOARD_FILE));
  const source = recordedSource(script === null ? BRIEF_FILE : scriptPath, script === null ? 'brief' : 'script');

  if (existing && overwrite !== true) {
    const planned = plannedSource(loaded.storyboard);

    if (planned !== null && planned.file !== null && source.file !== null && planned.file !== source.file) {
      throw new PlanError(
        `${STORYBOARD_FILE} was planned from ${JSON.stringify(planned.file)} (${planned.kind}) and this ` +
          `run reads ${JSON.stringify(source.file)} (${source.kind}) - one project has one master, and ` +
          'a plan replaces a different one only when told to, with --overwrite',
      );
    }

    throw new PlanError(
      `${STORYBOARD_FILE} is already there - a plan replaces it only when told to, because the file ` +
        'is the one a person edits',
    );
  }

  let data;
  let defaulted = [];

  if (script === null) {
    data = planBrief({ brief: readBrief(loaded.dir), project: loaded.project });
  } else {
    const planned = planScript({ script, project: loaded.project, file: scriptPath });
    data = planned.storyboard;
    defaulted = planned.defaulted;
  }

  const written = writeStoryboard(loaded.dir, data);

  return {
    dir: loaded.dir,
    path: written.path,
    relative: written.relative,
    title: data.title ?? null,
    scenes: data.scenes,
    overwritten: existing,
    script: scriptPath,
    defaulted,
  };
}



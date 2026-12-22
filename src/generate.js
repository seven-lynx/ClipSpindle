// A scene filled from a backend: the decisions around `src/backends/`, which only knows how to make
// one file.
//
// Five decisions hold the module together, and each is one a person would otherwise have to remember:
//
//   work is a state            `docs/formats.md` names `planned` and `stale` as the two states a
//                              `generate` run treats as work to do, and that is the filter: a
//                              `ready` scene is left alone unless it is named, which is what makes a
//                              whole-project run cheap and a one-scene rerun possible at all.
//   the scene is the record    every step of the lifecycle is one `updateScene` call, so
//                              `storyboard.yaml` says `queued`, `generating`, `ready` or `failed`
//                              where a person reads it, and every other byte of the file is printed
//                              back as it was found. There is no second state file to fall out of
//                              step with the first.
//   refuse before the queue    a backend that is not on this machine refuses the run with the reason
//                              `inspect` gave, before any scene moves. The alternative is twenty
//                              scenes each written `failed` for one missing model, which is the same
//                              fact twenty times and a worse thing to read.
//   the cost is asked first    `estimate` answers per scene without loading anything, so a run's total
//                              is a fold over the queue rather than a side effect of filling it:
//                              seconds summed, memory at its highest, and `null` where a backend
//                              states neither. The caller is handed that total before the first scene
//                              moves, and a backend that cannot answer stops the run with nothing
//                              queued - the run that most needs a cost is the one that should never
//                              have started. A caller that gave the run a budget is refused with
//                              `BudgetError` when the total is over it, so the number can stop a run
//                              rather than decorate one; a total nobody can state is never over a
//                              budget, because a `null` read as a zero would stop every run on a
//                              backend that does not know.
//   one failure, one scene     a `BackendError` marks that scene `failed` and the run carries on:
//                              five scenes should not lose four to one bad prompt. A cancel is not a
//                              failure - nothing ran, so the scenes it had taken go back to the state
//                              they were in - and a `TypeError` out of a backend is a caller's bug
//                              and is left to surface where it stopped.
//
// `settingsFor` is the merge a backend records: the scene's own prompt and duration, then the output
// a project settles for every scene, and - when the scene states one - the shot it is written as.
// A card is described by six leaves and a shot is not: it says what the picture is of, what it does,
// how the camera moves and what it looks like, then what it must not contain, how long it runs in
// seconds and in frames, the seed it is asked for with, and the picture it must stay. Left out, a
// driver guesses those, and a guessed shot is a lottery rather than a take. The nine are added only
// where a shot is stated, so a scene that states a prompt still hands a backend exactly the object it
// handed back before. Where an asset's record is *saved* belongs to whoever owns the job record; this
// module hands the same settings to the backend and to nothing else.
//
// The voice is the second walk, and it belongs to `src/voice.js`: this module says when it happens -
// before the first picture, because a film is timed to what it hears - and wraps its refusal as a
// `GenerationError`, so a caller keeps one name for a run the project cannot have.
//
// This module reads no flag and no `process.argv`. The caller names the directory and the backend;
// the CLI is one caller of it, and a future GUI is a second caller rather than a second pipeline.

import { BackendError, CancelledError, SCENE_ID, assertBackend } from './backends/index.js';
import { kitLook, kitMotion } from './brand.js';
import { SHOT_CAMERAS, SHOT_STYLES } from './formats.js';
import { profileFor } from './profiles.js';
import { STORYBOARD_FILE, readProject, sceneLabel } from './project.js';
import { updateScene } from './storyboard.js';
import { VoiceError, audioFile, speakScenes, voiceKey } from './voice.js';

/**
 * The two visual types a model makes, and the ones a run asks for.
 *
 * One fact with three copies: `MOCK_TYPES` and `LOCAL_TYPES` in `src/backends/` each name the same
 * two keys, and `test/generate.test.js` fails when they drift. The rest of `VISUAL_TYPES` is
 * footage, drawing or deliberate emptiness, which is placed rather than generated.
 */
export const GENERATED_TYPES = Object.freeze(['generated_video', 'generated_image']);

/**
 * The states `docs/formats.md` calls the work a generate run has to do.
 *
 * `queued` and `generating` are included because a killed process leaves them behind: a scene with
 * no live run behind it and no finished asset is work a clean resume re-opens rather than a fact
 * that hides it from every later run.
 */
export const WORK_STATES = Object.freeze(['planned', 'stale', 'queued', 'generating']);

/**
 * A run the project or the machine cannot have, and why.
 *
 * A refusal rather than a `TypeError`, for the split `src/backends/index.js` draws: an id a typo
 * misspelled, a storyboard nobody planned yet and a model that is not installed are all things the
 * person who owns the project can see and act on.
 */
export class GenerationError extends Error {
  constructor(message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'GenerationError';
  }
}

/**
 * A run whose queue costs more than the budget it was given.
 *
 * A refusal rather than a `TypeError`, because the numbers are both real and the person holding them
 * is the one who can change either: the queue is the project's and the budget is the invocation's.
 * Nothing has been asked of a machine and nothing has been written when this is thrown - it is
 * raised where the cost is folded, which is the last moment before the first scene is queued - so a
 * caller can print it and leave the tree alone.
 *
 * The two numbers travel on the error as well as in the sentence: a caller naming the budget to
 * raise is arithmetic rather than a second fold, and a GUI showing the refusal has the same two
 * numbers the message has. The message names the fact only - which flag carries the budget is the
 * caller's vocabulary, and this module reads no flag.
 */
export class BudgetError extends GenerationError {
  constructor({ duration_seconds, max_seconds }) {
    super(`generate: ${seconds(duration_seconds)} to fill, over the budget of ${max_seconds}s`);
    this.name = 'BudgetError';
    this.duration_seconds = duration_seconds;
    this.max_seconds = max_seconds;
  }
}

/** A value as a message shows it: a string quoted, anything else as itself, nothing as a word. */
function show(value) {
  if (value === undefined) return 'nothing';
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

/** A setting a project states as a word, or `null` where it states none. */
const word = (value) => (typeof value === 'string' && value !== '' ? value : null);

/** A setting a project states as a number, or `null` where it states none. */
const count = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/** A setting a project states as a boolean, or `null` where it states none. */
const flag = (value) => (typeof value === 'boolean' ? value : null);

/** Seconds as a sentence shows them: milliseconds at most, the way the cost of a run is printed. */
const seconds = (value) => `${Math.round(value * 1000) / 1000}s`;

/**
 * The leaves a shot states and a card does not, in the order a driver reads them.
 *
 * One fact with two readers: `settingsFor` appends these to the settings a backend records, and the
 * paragraph `docs/formats.md` gives the task names them in this order, so a driver written from the
 * doc reads the block the engine writes. A prompt is one sentence and a shot is six decisions -
 * subject, action, camera, style, negative and length - and the first four of them are what a
 * sentence alone never held: `seed` and `reference` are what make the shot a take and a character
 * rather than a roll of the dice.
 */
export const SHOT_LEAVES = Object.freeze([
  'subject',
  'action',
  'camera',
  'style',
  'negative',
  'seconds',
  'frames',
  'seed',
  'reference',
  'talking',
]);

/** The two shot leaves that are names rather than prose, and the lists that hold them. */
const SHOT_NAME_LISTS = [
  ['camera', SHOT_CAMERAS, 'moves'],
  ['style', SHOT_STYLES, 'styles'],
];

/**
 * The leaves `visual.shot` states, or `null` where the scene states no shot.
 *
 * Read rather than invented, for the reason every other setting is: a shot that says nothing about
 * its `negative` is a shot nobody constrained, and an empty string sent in its place would be a
 * constraint nobody wrote. A `visual.shot` that is not a block is therefore no shot at all -
 * refusing its shape is `validate`'s sentence against the storyboard, and a second refusal here
 * would be two answers to one field.
 *
 * `camera` and `style` are names, so a value outside the closed lists is refused rather than
 * handed on: a driver written from the doc phrases the names it knows, and a name it has never
 * heard of buys a shot the writer of the scene did not ask for. The refusal is a `GenerationError`
 * naming the leaf, the value and the names there are, because it is a scene a person can fix - and
 * it is raised at the read, so the cost fold that runs before any scene moves stops the whole run
 * on it.
 */
function shotFor(scene) {
  const shot = scene?.visual?.shot;
  if (shot === null || typeof shot !== 'object' || Array.isArray(shot)) return null;

  const leaves = {
    subject: word(shot.subject),
    action: word(shot.action),
    camera: word(shot.camera),
    style: word(shot.style),
    negative: word(shot.negative),
    seconds: count(shot.seconds),
    frames: count(shot.frames),
    seed: count(shot.seed),
    reference: word(shot.reference),
    talking: flag(shot.talking),
  };

  for (const [leaf, names, kind] of SHOT_NAME_LISTS) {
    const value = leaves[leaf];
    if (value !== null && !names.includes(value)) {
      throw new GenerationError(
        `visual.shot.${leaf} ${show(value)} is not a ${leaf} this build draws - ` +
          `the ${kind} there are ${names.join(', ')}`,
      );
    }
  }

  return leaves;
}

/**
 * What a backend is asked for, as the settings it records.
 *
 * Built from `project.yaml` and the scene rather than from defaults, so a backend's record is what
 * the project asked for: the scene's prompt and duration, then the output shape and the profile
 * every scene shares, then - where the scene states one - the ten leaves of its shot. A setting
 * the project does not state is `null`, which is this engine's spelling of absent - not an invented
 * default a later reader would mistake for a choice.
 *
 * `reference` is the one leaf with a second place a project states it: `generation.reference` is
 * the picture every generated shot answers to - the robot in shot two is the robot in shot nine -
 * and a shot that names its own outranks it the way a scene outranks a file everywhere else. A
 * project that states neither carries no `reference` leaf at all: an ask with no picture attached
 * is the ask it was before references, and a null handed to a driver would read as a picture
 * somebody chose to leave blank.
 *
 * `look` is the kit's one look, read from `brands/default.yaml` by the run: a scene that states no
 * style inherits the kit's name, the prompt of every scene that states no style of its own carries
 * the kit's prefix - composed here, once, so the prompt the record holds is the whole prompt the
 * driver was given and a re-run off the record is the same shot - and a stated `grade` rides the
 * task as the leaf a color-grading driver reads. `motion` is the kit's default movement: a scene
 * that states no camera inherits its `move`, and its `grade` wins over the look's when both state
 * one. A kit that states no look or motion adds no leaf: the film is the film it was before looks
 * existed, leaf for leaf.
 */
export function settingsFor(project, scene, look = null, motion = null) {
  const output = project?.output ?? {};
  const generation = project?.generation ?? {};
  // The five numbers the profile states are what the backend is asked for when the project names
  // the profile, not a second opinion kept beside the task: a driver that reads `steps` or `size`
  // honours the profile it was given. A project that states no profile records none of the five,
  // the same absence its `profile` leaf is - no default invented into the record.
  const statedProfile = word(generation.profile);
  const profile = statedProfile === null ? null : profileFor(project);

  const shot = shotFor(scene);
  const own = shot !== null ? word(shot.style) : null;
  const prefix = own === null ? word(look?.style_prefix) : null;
  const base = word(scene?.visual?.prompt);
  const defaultMove = word(motion?.move);

  const settings = {
    prompt: prefix === null || base === null ? base : `${prefix}, ${base}`,
    duration_seconds: count(scene?.duration_seconds),
    resolution: word(output.resolution),
    aspect_ratio: word(output.aspect_ratio),
    fps: count(output.fps),
    profile: statedProfile,
    steps: profile === null ? null : profile.steps,
    size: profile === null ? null : profile.size,
    refine: profile === null ? null : profile.refine,
    interpolation: profile === null ? null : profile.interpolation,
  };

  const grade = word(motion?.grade) ?? word(look?.grade);
  const stated = word(look?.style);

  if (shot === null) {
    const fallback = word(generation.reference);
    if (fallback === null && prefix === null && grade === null && stated === null && defaultMove === null) {
      return settings;
    }
    return {
      ...settings,
      ...(stated !== null ? { style: stated } : {}),
      ...(defaultMove !== null ? { camera: defaultMove } : {}),
      ...(fallback !== null ? { reference: fallback } : {}),
      ...(grade !== null ? { grade } : {}),
    };
  }

  const leaves = { ...shot };
  if (leaves.camera === null && defaultMove !== null) leaves.camera = defaultMove;
  if (leaves.style === null && stated !== null) leaves.style = stated;
  if (leaves.reference === null) leaves.reference = word(generation.reference);

  return grade === null ? { ...settings, ...leaves } : { ...settings, ...leaves, grade };
}

/**
 * The scenes a run takes, and the ones it passes over with the reason.
 *
 * `ids` names scenes. When it is `null` the run takes every scene that is in a work state and of a
 * type a model makes; when it is a list the run takes exactly those, in storyboard order, which is
 * how a `failed` or a `ready` scene is regenerated on its own.
 *
 * A scene that cannot be filled is reported in `skipped` rather than refused, because a storyboard
 * ends in a `title_card` and asking for the whole project to be generated is not a mistake. An id
 * the storyboard does not hold *is* refused: a run that quietly filled nothing would look like one
 * that worked.
 */
export function selectScenes({ storyboard, ids = null } = {}) {
  if (ids !== null && !Array.isArray(ids)) {
    throw new TypeError(`ids is a list of scene ids, not ${show(ids)}`);
  }

  const scenes = Array.isArray(storyboard?.scenes) ? storyboard.scenes : [];
  const held = scenes.map((scene, index) => sceneLabel(scene, index));

  if (ids !== null) {
    const unknown = ids.filter((id) => !held.includes(id));
    if (unknown.length > 0) {
      throw new GenerationError(
        `${STORYBOARD_FILE} has no scene ${unknown.map((id) => show(id)).join(', ')} - ` +
          `the scenes it holds are ${held.length === 0 ? 'none' : held.join(', ')}`,
      );
    }
  }

  const work = [];
  const skipped = [];

  scenes.forEach((scene, index) => {
    const label = sceneLabel(scene, index);
    if (ids !== null && !ids.includes(label)) return;

    if (typeof scene?.id !== 'string' || !SCENE_ID.test(scene.id)) {
      skipped.push({ id: label, reason: `${label} has no id an asset can be named after - "scene-01" is` });
      return;
    }

    const type = scene?.visual?.type;
    if (!GENERATED_TYPES.includes(type)) {
      skipped.push({
        id: label,
        reason:
          type === undefined
            ? `${label} has no visual.type`
            : `${label} is ${show(type)} - a run fills ${GENERATED_TYPES.join(' or ')}, and the rest is ` +
              'placed at assembly time',
      });
      return;
    }

    const status = scene?.visual?.status;
    if (ids === null && !WORK_STATES.includes(status)) {
      skipped.push({
        id: label,
        reason:
          status === undefined
            ? `${label} has no visual.status - a run does ${WORK_STATES.slice(0, -1).join(', ')} or ${WORK_STATES.at(-1)}`
            : `${label} is ${show(status)}, not ${WORK_STATES.slice(0, -1).join(', ')} or ${WORK_STATES.at(-1)} - name it to regenerate it anyway`,
      });
      return;
    }

    work.push(scene);
  });

  return { work, skipped };
}

/**
 * A cost a backend stated, or `null` where it stated nothing.
 *
 * `0` folds to `null` rather than to itself: `src/backends/local.js` spells "nothing has declared
 * what this model needs" as a memory of `0`, so a zero carried through would print as a measured
 * zero and a person would read a run that needs no memory. One meaning of absent beats two.
 */
const statedCost = (value) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null);

/**
 * What a run of `scenes` will cost, folded from what `backend` says about each one.
 *
 * One question per scene, asked before anything is queued: `estimate` is the one call that answers
 * without loading a model or writing a file, which is why `src/backends/index.js` puts it before
 * `load`. Seconds are summed where they are stated and memory is the highest one stated - a run's
 * second is spent in turn and its memory is held all at once, so the two fold differently and both
 * are the truth a person is deciding with.
 *
 * `takes` is how many times the run will shoot each scene, so a stated cost is one shooting's and
 * the fold spends it `takes` times: `quality` shoots four, and a film is forty-eight generations
 * rather than twelve. The count rides on the answer beside the two numbers, so a caller can print
 * what the total bought.
 *
 * Returns `{ duration_seconds, memory_mb, takes, scenes }`, the ids being the ones the total
 * covers. A backend that states neither number gets `null` for it, because a project whose cost
 * nobody knows is a fact a caller can print; `0` there would be the one number no one could act
 * on. Throws what a backend throws, so a machine that cannot run is refused before a scene moves
 * rather than after eleven of them, and `TypeError` for a `takes` that is not a whole number of
 * shootings.
 */
export async function costOf({
  backend,
  project = null,
  scenes = [],
  takes = 1,
  look = null,
  motion = null,
} = {}) {
  const made = assertBackend(backend);
  if (!Array.isArray(scenes)) {
    throw new TypeError(`scenes is the list of scenes a run will fill, not ${show(scenes)}`);
  }
  if (!Number.isInteger(takes) || takes < 1) {
    throw new TypeError(`takes is a whole number of shootings of a scene, at least 1, not ${show(takes)}`);
  }

  const ids = [];
  let total = null;
  let memory = null;

  for (const [index, scene] of scenes.entries()) {
    const stated = await made.estimate({ scene, settings: settingsFor(project, scene, look, motion) });
    ids.push(sceneLabel(scene, index));

    const spent = statedCost(stated?.duration_seconds);
    if (spent !== null) total = (total ?? 0) + spent * takes;

    const held = statedCost(stated?.memory_mb);
    if (held !== null) memory = memory === null ? held : Math.max(memory, held);
  }

  return { duration_seconds: total, memory_mb: memory, takes, scenes: ids };
}

/**
 * What a run of `scenes` will cost, and the refusal when the budget it was given is under it.
 *
 * `costOf` is the fold and this is the decision the fold is for: a total over `max_seconds` stops the
 * run before the first scene is queued, with `BudgetError` naming both numbers. One function rather
 * than a comparison at each call site, because a run is priced in two places - this module, for a
 * caller that hands its backend straight to `generateProject`, and `src/jobs.js`, which has to
 * refuse before it writes a record - and two copies of the rule would be two answers to one
 * question.
 *
 * `max_seconds` is a whole number of seconds, or `null` for no budget. A total nobody can state is
 * never over a budget: `costOf` reports absence as `null` rather than as a zero, and refusing on a
 * zero would stop every run on a backend that declares nothing. Anything else that is not a whole
 * number is this module's `TypeError`, the way a `scenes` that is not a list is.
 */
export async function priceRun({
  backend,
  project = null,
  scenes = [],
  max_seconds = null,
  takes = 1,
  look = null,
  motion = null,
} = {}) {
  if (max_seconds !== null && (!Number.isInteger(max_seconds) || max_seconds < 0)) {
    throw new TypeError(`max_seconds is a whole number of seconds, or null for no budget, not ${show(max_seconds)}`);
  }

  const cost = await costOf({ backend, project, scenes, takes, look, motion });
  if (max_seconds !== null && cost.duration_seconds !== null && cost.duration_seconds > max_seconds) {
    throw new BudgetError({ duration_seconds: cost.duration_seconds, max_seconds });
  }

  return cost;
}

/**
 * Speak the scenes the project's voice covers, with this module's one refusal class around it.
 *
 * A `VoiceError` - a block that names no usable program, a machine without it, a program that exits
 * non-zero after its retries - leaves as a `GenerationError`, because a caller already knows one name
 * for a run the project cannot have and a second spelling of the same event would be a second thing
 * to handle. The sentence is the voice's own, unedited: it names the scene, the program and the last
 * lines it printed, and a re-wrap is the place that would lose one of the three.
 */
async function spoken({ dir, project, storyboard, onVoice, cancel, probe }) {
  try {
    return await speakScenes({ dir, project, storyboard, onEvent: onVoice, cancel, probe });
  } catch (error) {
    if (error instanceof VoiceError) throw new GenerationError(error.message, error);
    throw error;
  }
}

/**
 * Fill the scenes of the project in `dir` from `backend`.
 *
 * Returns `{ dir, backend, model, cost, budget, scenes, skipped, cancelled, unloaded }`: what each
 * scene the run touched ended as, the scenes it passed over and why, and whether the stop was a
 * cancel. `cost` is `costOf`'s fold over the queue, folded before the first scene moved - `null` when
 * the run owed nothing, since a run that fills nothing costs nothing to know about. A caller prints
 * that rather than describing it, and exits non-zero when a scene came out `failed`.
 *
 * `ids` limits the run to the scenes named - `['scene-02']` is the rerun one scene needs - and the
 * cost is folded over exactly those, so a one-scene rerun is priced as one scene. `onProgress` is
 * handed to the backend as the progress ticks arrive, and `onCost` is handed the fold as it lands,
 * before any scene is queued: the point of knowing a cost is knowing it while the run can still be
 * called off.
 *
 * `takes` is how many times one scene is shot: the backend is asked once per take, each ask named
 * by its `take` leaf so the driver writes beside the one before it rather than over it, and the
 * scene ends ready on its first take - the rest are the comparison a person approves against, and
 * none of them is deleted. One take is the run as it always was: no leaf is added and no path
 * moves, so a project under `low-memory` gets the task the task always was, byte for byte.
 *
 * `max_seconds` is the budget the run was given, or `null` for none. A total over it is refused with
 * `BudgetError` by `priceRun`, at the fold, so the run that could not afford its queue leaves the
 * project as it found it. A run that proceeds reports what the budget did in `budget` -
 * `{ max_seconds, applied, reason }` - where `applied` is false and `reason` names the absence when
 * no scene stated a cost, because a budget held against nothing is not a budget met.
 *
 * `voice` is `src/voice.js`'s report for the scenes that state narration - `null` for a project that
 * names no program to speak, which is every project written before the block existed. It runs before
 * the first picture and before the early return, because a film is timed to what it hears and a
 * project of cards and words owes no model while owing the walk. `onVoice` is handed each event the
 * walk reaches, in the log's vocabulary, and `cancel` is the marker a job holds so a stop reaches a
 * program that is already speaking.
 *
 * `resume` is the takes a job record already holds, keyed by scene id: a step a killed process left
 * partway hands back the takes whose files are still on disk, and the run skips those numbers rather
 * than asking the model for a second roll of the same seed. Each entry is `{ take, path, bytes }`;
 * an entry outside `1..takes` or naming no file is ignored, because the disk says what is left.
 *
 * A scene moves `planned|stale -> queued -> generating -> ready`, or to `failed` with the backend's
 * own reason in the report. Throws `GenerationError` for a project with no storyboard, an id the
 * storyboard does not hold and a backend that is not on this machine, `BudgetError` for a queue over
 * the budget, `TypeError` for a backend that is not one, a budget that is not whole seconds and a
 * take count that is not a whole number of shootings, and `ProjectError` from `readProject` for a
 * directory that is not a project.
 */
export async function generateProject({
  dir,
  backend,
  ids = null,
  onProgress,
  onCost,
  max_seconds = null,
  takes = 1,
  cancel = null,
  onVoice = null,
  probe = undefined,
  resume = null,
} = {}) {
  const made = assertBackend(backend);
  if (!Number.isInteger(takes) || takes < 1) {
    throw new TypeError(`takes is a whole number of shootings of a scene, at least 1, not ${show(takes)}`);
  }

  const loaded = readProject(dir);

  if (loaded.storyboard === null) {
    throw new GenerationError(`${STORYBOARD_FILE} is not there - there is nothing to fill yet; plan first`);
  }

  const { work, skipped } = selectScenes({ storyboard: loaded.storyboard, ids });
  const unloadAfter = loaded.project?.generation?.unload_model_after_job !== false;

  // The kit's one look, read once for the run: a prefix composed into a prompt here is composed
  // into the record too, so a re-run off the record asks the driver for the whole prompt it was
  // given rather than for a sentence plus a kit that may have moved since.
  const look = kitLook({ dir: loaded.dir });
  const motion = kitMotion({ dir: loaded.dir });

  const report = {
    dir: loaded.dir,
    backend: null,
    model: null,
    cost: null,
    budget: null,
    scenes: [],
    skipped,
    cancelled: false,
    unloaded: false,
    voice: null,
  };

  // The voice is spoken first, and before the early return: what a film is timed to is the audio, and
  // a walk that only spoke when a picture was owed would leave a project of cards silent while this
  // report said there was nothing to do. `ids` is not passed on, because it names the scenes a caller
  // wants filled from a model and the voice is not a model - every scene that states words is spoken,
  // and speaking an unchanged one again is the next step's question rather than this one's.
  report.voice = await spoken({
    dir: loaded.dir,
    project: loaded.project,
    storyboard: loaded.storyboard,
    onVoice,
    cancel,
    probe,
  });
  report.cancelled = report.voice.cancelled;

  if (work.length === 0) return report;

  // A talking shot is mouthed against the line, so the line has to be measured before a model is
  // asked for the picture. `speakScenes` has already run above; the storyboard on disk is where its
  // measurement landed. A scene whose line is not measured is refused here, before `inspect` and
  // `estimate`: the model is never asked for a shot nobody has a voice for yet. The scenes that do
  // have one are carried into the report as `narration_first`, so the record says the order.
  const afterVoice = readProject(loaded.dir);
  const measuredScenes = new Map(
    (Array.isArray(afterVoice.storyboard?.scenes) ? afterVoice.storyboard.scenes : []).map((scene) => [
      scene.id,
      scene,
    ]),
  );
  const talking = new Set();
  const voice = report.voice?.voice ?? null;

  for (const scene of work) {
    const fresh = measuredScenes.get(scene.id);
    if (fresh?.visual?.shot?.talking !== true) continue;

    const seconds = fresh?.visual?.measured_seconds;
    if (
      fresh?.visual?.measured === true &&
      typeof seconds === 'number' &&
      Number.isFinite(seconds) &&
      seconds > 0
    ) {
      talking.add(scene.id);
      continue;
    }

    const text = typeof fresh?.narration === 'string' ? fresh.narration.trim() : '';
    const recorded =
      typeof fresh?.visual?.audio === 'string' && fresh.visual.audio !== '' ? fresh.visual.audio : null;
    const waited =
      recorded ??
      (voice !== null && text !== '' ? audioFile(voiceKey({ text, voice })) : `assets/audio/${scene.id}.wav`);

    throw new GenerationError(
      `${scene.id}: visual.shot.talking waits for ${waited} - the line has no measured audio yet; ` +
        'speak it and record its measured length before the shot',
    );
  }

  const state = await made.inspect();
  if (state?.available !== true) {
    throw new GenerationError(
      `${state?.backend ?? 'the backend'} cannot run here: ${state?.reason ?? 'inspect did not say why'} - ` +
        `${work.length} ${work.length === 1 ? 'scene is' : 'scenes are'} still as you left them`,
    );
  }

  report.backend = state.backend ?? null;
  report.model = state.model ?? null;

  // The last question asked before anything moves, and the one that can still be answered with no
  // consequence: `estimate` loads nothing, so a run whose cost cannot be folded - or whose total the
  // budget will not cover - has queued no scene and left nothing to put back.
  report.cost = await priceRun({
    backend: made,
    project: loaded.project,
    scenes: work,
    max_seconds,
    takes,
    look,
    motion,
  });
  report.budget =
    max_seconds === null
      ? null
      : {
          max_seconds,
          applied: report.cost.duration_seconds !== null,
          reason: report.cost.duration_seconds === null ? 'no scene stated a cost' : null,
        };
  if (typeof onCost === 'function') onCost(report.cost);

  /** Put these scenes back where the run found them, for a stop that filled none of them. */
  const restore = (scenes) => {
    for (const scene of scenes) updateScene(loaded.dir, scene.id, { 'visual.status': scene.visual.status });
  };

  for (const scene of work) updateScene(loaded.dir, scene.id, { 'visual.status': 'queued' });

  let warm = false;
  try {
    await made.load();
    warm = true;

    for (const [index, scene] of work.entries()) {
      const narrationFirst = talking.has(scene.id);
      updateScene(loaded.dir, scene.id, { 'visual.status': 'generating' });

      try {
        const shots = [];
        const done = new Map(
          (Array.isArray(resume?.[scene.id]) ? resume[scene.id] : [])
            .filter(
              (entry) =>
                Number.isInteger(entry?.take) &&
                entry.take >= 1 &&
                entry.take <= takes &&
                typeof entry.path === 'string' &&
                entry.path !== '',
            )
            .map((entry) => [entry.take, entry]),
        );
        for (let take = 1; take <= takes; take += 1) {
          if (done.has(take)) {
            const entry = done.get(take);
            shots.push({ take, path: entry.path, bytes: entry.bytes ?? null });
            continue;
          }
          const settings = settingsFor(loaded.project, scene, look, motion);
          if (takes > 1) settings.take = take;
          shots.push(await made.run({ scene, settings }, { onProgress }));
        }

        // The scene ends ready on its first take: the rest are the comparison it is kept beside,
        // each already on disk under its own number, none of them deleted for nobody having
        // watched it yet. `approve` is the verb that names the one, and it moves the source.
        const first = shots[0];
        updateScene(loaded.dir, scene.id, { 'visual.status': 'ready', 'visual.source': first.path });
        report.scenes.push({
          id: scene.id,
          status: 'ready',
          path: first.path,
          bytes: first.bytes,
          reason: null,
          ...(narrationFirst ? { narration_first: true } : {}),
          ...(takes > 1 ? { takes: shots.map((shot, at) => ({ take: at + 1, path: shot.path, bytes: shot.bytes })) } : {}),
        });
      } catch (error) {
        if (error instanceof CancelledError) {
          // Nothing ran, so nothing failed: the scene and everything behind it go back to the state
          // they were found in, and the run says it was cancelled rather than that it passed them.
          restore(work.slice(index));
          for (const rest of work.slice(index + 1)) {
            report.skipped.push({ id: rest.id, reason: 'the run was cancelled before this scene' });
          }
          report.cancelled = true;
          report.scenes.push({
            id: scene.id,
            status: scene.visual.status,
            path: null,
            bytes: null,
            reason: error.message,
            ...(narrationFirst ? { narration_first: true } : {}),
          });
          break;
        }

        if (!(error instanceof BackendError)) throw error;

        updateScene(loaded.dir, scene.id, { 'visual.status': 'failed' });
        report.scenes.push({
          id: scene.id,
          status: 'failed',
          path: null,
          bytes: null,
          reason: error.message,
          ...(narrationFirst ? { narration_first: true } : {}),
        });
      }
    }
  } catch (error) {
    // A load that never finished leaves every scene queued for a job that will not run, and `queued`
    // is not a work state: the project would have no way back to them but an explicit id.
    if (!warm) restore(work);
    throw error;
  } finally {
    if (warm && unloadAfter) {
      await made.unload();
      report.unloaded = true;
    }
  }

  return report;
}

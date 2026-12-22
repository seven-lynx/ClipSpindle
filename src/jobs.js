// The record a run leaves behind: `jobs/<job>.yaml`, one step per scene a model makes, and what
// produced each asset - so a run that is interrupted resumes at the step it stopped on instead of
// asking the model for a scene it already filled.
//
// `docs/formats.md`'s `## Job record` works the file this module writes - the four keys, the keys a
// step may add, and the states those steps may be in - and `test/formats.test.js` reads `writeJob`'s
// output against it, so the shape is the doc's and this module answers to it. `src/init.js` still
// leaves `jobs/` to the step that writes into it, which is this one.
//
// Five decisions hold the module together:
//
//   the record is written from inside the run
//                              `generateProject` hands back its report after the last scene, and a
//                              record written then can resume nothing: a process that dies at scene
//                              nine of twenty would leave no trace of the eight it finished. So a
//                              job wraps the backend - it answers the same seven calls, hands each
//                              one to the backend it wraps, and writes the step an asset came back
//                              from before the next scene starts. The pipeline stays one: the loop
//                              is still `generateProject`'s.
//   one step, one asset, one producer
//                              `backend`, `model` and `software` sit on the step rather than on the
//                              job, because a resume may run under a different model, and the
//                              question of which settings produced an asset has one answer per
//                              asset.
//   the seed is the job's   `seedFor(job, sceneId)` is a hash of those two names: no clock, no
//                              `Math.random`, so the same project always asks for the same asset and
//                              a test can compare two runs. A second attempt is a second job name
//                              (`take-2`), which is what a job file is for. The seed rides in the
//                              settings a backend is handed, because that is the one channel a
//                              backend reads a setting from, and the settings block is what the
//                              record keeps.
//   a done step whose file is gone is work again
//                              presence is a fact rather than a claim, the way `src/project.js`
//                              treats a media path: a record that outlived its asset would leave a
//                              project `ready` with nothing to assemble.
//   absence is a fact       a setting a project does not state, a `software` a backend does not
//                              name and an asset a step never made leave no line, rather than a
//                              default a later reader would mistake for a choice.
//
// A job holds the work it ran: a scene that was already `ready` when the job opened is not a step,
// because nothing made it. A job with no step at all writes no record - the YAML subset has no empty
// sequence, and a file recording that nothing happened is not a record.
//
// Around that record sit the three things that make a long run survivable, and each is a module of
// its own:
//
//   the machine is taken first  a run takes `jobs/gpu.lock` (`src/profiles.js`) before it writes its
//                               record, so a refusal leaves no record, no log and no half-opened
//                               job behind - the same reason `src/init.js` refuses a directory before
//                               it writes a byte. The lock is released in a `finally`, and a lock a
//                               killed process left behind is stale when the record it names is not
//                               `running`.
//   the log says what happened `logs/<job>.log` (`src/logs.js`) holds one line per event, appended as
//                               the run reaches it. The record says what is still owed; the log says
//                               what was tried, including the attempts (`src/profiles.js` retries a
//                               `BackendError` under the profile) that the record never sees.
//   a stop is a marker          `src/jobs/cancel.js` writes `jobs/<job>.cancel`; this module asks
//                               before each step and on each progress tick, so a cancel reaches a run
//                               that is mid-scene as well as one between scenes, and the step it
//                               stopped on is recorded `pending` rather than `failed`.
//
// This module reads no flag and no `process.argv`. The caller names the directory, the backend and
// the job; the CLI is one caller of it, and a future GUI is a second caller rather than a second
// pipeline.

import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { BackendError, CancelledError, assertBackend } from './backends/index.js';
import { SCHEMA_VERSION } from './formats.js';
import { generateProject, priceRun, selectScenes } from './generate.js';
import { cancelSignal } from './jobs/cancel.js';
import { openLog } from './logs.js';
import { acquireSlot, profileFor, readSlot, retrying } from './profiles.js';
import { STORYBOARD_FILE, readProject, writeText } from './project.js';
import { updateScene } from './storyboard.js';
import { YamlError, fromValue, parse, stringify, toValue } from './yaml.js';

/** Where a job's record lives, at the directory `docs/formats.md` gives it. */
export const JOB_DIRECTORY = 'jobs';

/**
 * A job name as a file name: a bare word, for the reason `SCENE_ID` gives.
 *
 * A name that needed quoting is one a path, a shell or a URL would each spell differently, and a
 * name that climbs out of the project with `..` is not a name. The pattern carries no `g` or `y`
 * flag, so one shared copy keeps no position between calls.
 */
export const JOB_ID = /^[A-Za-z_][A-Za-z0-9_-]*$/;

/** The name a run of the whole project files itself under; a second attempt is `take-2`. */
export const DEFAULT_JOB = 'generate';

/** The states a step may be in, in the order a resume reads them: still owed, made, refused. */
export const STEP_STATES = Object.freeze(['pending', 'done', 'failed']);

/**
 * The states a job may be in.
 *
 * `running` is also what an interrupted record says: the run opened the record and did not close it,
 * which is exactly the fact a resume needs.
 */
export const JOB_STATES = Object.freeze(['running', 'complete', 'failed', 'cancelled']);

/**
 * A job the project cannot have, and why.
 *
 * A refusal rather than a `TypeError`, for the split `src/backends/index.js` draws: a storyboard
 * nobody planned and a record that will not read are things the person who owns the project can see
 * and act on, while a job name that is not a file name is a caller's bug and stays a `TypeError`.
 */
export class JobError extends Error {
  constructor(message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'JobError';
    if (cause && typeof cause.line === 'number') this.line = cause.line;
  }
}

/** A value as a message shows it: a string quoted, anything else as itself, nothing as a word. */
function show(value) {
  if (value === undefined) return 'nothing';
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

/** Refuse a job name that is not a file name. */
function assertJobName(job) {
  if (typeof job !== 'string' || !JOB_ID.test(job)) {
    throw new TypeError(`job names the record's file - a bare word such as "generate", not ${show(job)}`);
  }
}

/** The path a job's record is read from and written to. */
function jobPath(dir, job) {
  assertJobName(job);
  return join(dir, JOB_DIRECTORY, `${job}.yaml`);
}

/** The record's name as a person reads it: project-relative, spelled with `/`. */
const jobFile = (job) => `${JOB_DIRECTORY}/${job}.yaml`;

/**
 * The seed a scene in a job is asked for with.
 *
 * FNV-1a over `job/scene`, folded to 32 bits: the same pair always answers the same number, on every
 * machine, with no clock and no random source. That is what makes a re-run a re-run of *this* asset,
 * and a new idea a new job name rather than a new seed to remember.
 */
export function seedFor(job, sceneId) {
  let hash = 0x811c9dc5;
  for (const char of `${job}/${sceneId}`) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/**
 * The settings a backend recorded, without the leaves that say nothing.
 *
 * `null` is this engine's spelling of absent, so a line reading `profile:` would be a setting nobody
 * set, and a block with nothing left in it is no block at all.
 */
function statedSettings(settings) {
  const stated = {};
  for (const [key, value] of Object.entries(settings ?? {})) {
    if (value === null || value === undefined) continue;
    stated[key] = value;
  }
  return Object.keys(stated).length === 0 ? null : stated;
}

/** One step as this module holds it: every key present, `null` where the record says nothing. */
function heldStep(step) {
  const cost = typeof step.cost === 'number' && Number.isFinite(step.cost) && step.cost >= 0 ? step.cost : null;
  const currency =
    typeof step.currency === 'string' && step.currency.trim() !== '' ? step.currency.trim() : null;
  const priced = cost !== null && currency !== null;

  return {
    id: step.id,
    state: step.state,
    backend: step.backend ?? null,
    model: step.model ?? null,
    software: step.software ?? null,
    path: step.path ?? null,
    bytes: step.bytes ?? null,
    seconds: typeof step.seconds === 'number' && Number.isFinite(step.seconds) ? step.seconds : null,
    cost: priced ? cost : null,
    currency: priced ? currency : null,
    frames: Number.isInteger(step.frames) && step.frames >= 0 ? step.frames : null,
    steps: Number.isInteger(step.steps) && step.steps >= 1 ? step.steps : null,
    size: typeof step.size === 'string' && step.size !== '' ? step.size : null,
    refine: typeof step.refine === 'boolean' ? step.refine : null,
    reason: step.reason ?? null,
    settings: step.settings ?? null,
    takes: Array.isArray(step.takes) && step.takes.length > 0 ? step.takes : null,
    kept: Number.isInteger(step.kept) && step.kept >= 1 ? step.kept : null,
  };
}

/** One step as the file records it: a fixed key order, and no line for what is absent. */
function stepEntry(step) {
  const entry = { id: step.id, state: step.state };
  for (const key of [
    'backend',
    'model',
    'software',
    'path',
    'bytes',
    'seconds',
    'cost',
    'currency',
    'frames',
    'steps',
    'size',
    'refine',
    'reason',
    'settings',
    'takes',
    'kept',
  ]) {
    if (step[key] !== null && step[key] !== undefined) entry[key] = step[key];
  }
  return entry;
}

/**
 * How many frames the clip a step made runs: the shot's stated `frames` where it has one, else the
 * scene's `duration_seconds` at the project's `fps`, and one for a generated still.
 */
function framesOf(settings, type) {
  if (Number.isInteger(settings?.frames) && settings.frames >= 1) return settings.frames;
  if (type === 'generated_image') return 1;

  const duration = settings?.duration_seconds;
  const fps = settings?.fps;
  if (
    typeof duration === 'number' &&
    Number.isFinite(duration) &&
    duration > 0 &&
    typeof fps === 'number' &&
    Number.isFinite(fps) &&
    fps > 0
  ) {
    return Math.round(duration * fps);
  }

  return null;
}

/**
 * One step as a line a person reads, rather than the block the record keeps: what it spent, the
 * takes it made and kept, and what the profile bought - steps, size, refine and frames. `null` when
 * the record has nothing beyond the heading line.
 */
export function describeStep(step) {
  if (step === null || typeof step !== 'object') return null;

  const parts = [];
  if (typeof step.seconds === 'number' && Number.isFinite(step.seconds)) parts.push(`${step.seconds}s`);
  if (
    typeof step.cost === 'number' &&
    Number.isFinite(step.cost) &&
    typeof step.currency === 'string' &&
    step.currency !== ''
  ) {
    parts.push(`${step.cost} ${step.currency}`);
  }
  const takes = Array.isArray(step.takes) ? step.takes.length : 0;
  if (takes > 0) {
    parts.push(
      Number.isInteger(step.kept)
        ? `${takes} take${takes === 1 ? '' : 's'}, kept ${step.kept}`
        : `${takes} takes made`,
    );
  } else if (Number.isInteger(step.kept)) {
    parts.push(`kept ${step.kept}`);
  }
  if (Number.isInteger(step.steps)) parts.push(`${step.steps} steps`);
  if (typeof step.size === 'string' && step.size !== '') parts.push(step.size);
  if (step.refine === true) parts.push('refined');
  if (Number.isInteger(step.frames)) parts.push(`${step.frames} frames`);
  if (typeof step.reason === 'string' && step.reason !== '') parts.push(step.reason);

  return parts.length === 0 ? null : parts.join(', ');
}

/**
 * The morning screen's numbers, read from the record rather than a second history.
 *
 * Per scene: how many takes were made, the take kept (take one until a person names another), how
 * many takes were refused, and the seconds the step spent. Totals fold the same numbers, and
 * `next` names the one command that moves the project on: a run that is not complete is resumed
 * with `generate`, and a finished one is assembled.
 */
export function jobReport({ record = null, job = DEFAULT_JOB } = {}) {
  const steps = Array.isArray(record?.steps) ? record.steps : [];
  const scenes = steps.map((step) => {
    const listed = Array.isArray(step.takes) ? step.takes.length : 0;
    const made = listed > 0 ? listed : typeof step.path === 'string' && step.path !== '' ? 1 : 0;
    const kept = made === 0 ? 0 : Number.isInteger(step.kept) && step.kept >= 1 ? step.kept : 1;
    const refused = made === 0 ? 0 : made - 1;
    const seconds = typeof step.seconds === 'number' && Number.isFinite(step.seconds) ? step.seconds : 0;
    return { id: step.id, state: step.state, made, kept, refused, seconds };
  });
  const totals = {
    made: scenes.reduce((sum, scene) => sum + scene.made, 0),
    kept: scenes.filter((scene) => scene.made > 0).length,
    refused: scenes.reduce((sum, scene) => sum + scene.refused, 0),
    seconds: Math.round(scenes.reduce((sum, scene) => sum + scene.seconds, 0) * 10) / 10,
  };
  const flag = job === DEFAULT_JOB ? '' : ` --job ${job}`;
  const next = record !== null && record.state === 'complete' ? 'clipspindle assemble' : `clipspindle generate${flag}`;
  return { scenes, totals, next };
}

/**
 * Write the record whole.
 *
 * Whole rather than in place: a job record is a few lines, and a reader that met half of one would
 * have to guess which half. Rewriting it after each step is what leaves the finished steps on disk
 * when the process does not survive the next scene, and `writeText` is what makes the rewrite a
 * swap: a kill between the temporary and the rename leaves the record the last step wrote.
 */
function writeJob(dir, job, record) {
  if (record.steps.length === 0) return null;

  const path = jobPath(dir, job);
  mkdirSync(join(dir, JOB_DIRECTORY), { recursive: true });
  writeText(
    path,
    stringify(
      fromValue({
        schema_version: SCHEMA_VERSION,
        job,
        state: record.state,
        steps: record.steps.map(stepEntry),
      }),
    ),
  );

  return path;
}

/**
 * The job recorded under `job` in `dir`, as the data the file holds, or `null` when no run has
 * written one.
 *
 * Absent is `null` rather than a refusal: a project that has not been filled yet is a state to
 * report, not one to refuse - the line `src/project.js` draws around an optional storyboard. A
 * record that is there and will not read is a `JobError` naming the file and the line to fix.
 */
export function readJob({ dir, job = DEFAULT_JOB } = {}) {
  const path = jobPath(resolve(dir), job);

  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new JobError(`${jobFile(job)}: ${error.message}`, error);
  }

  try {
    return toValue(parse(text));
  } catch (error) {
    if (error instanceof YamlError) throw new JobError(`${jobFile(job)}: ${error.message}`, error);
    throw error;
  }
}

/** Whether the asset a step records is on disk, resolved against the project directory. */
function present(step, dir) {
  if (typeof step.path !== 'string' || step.path === '') return false;
  try {
    return statSync(resolve(dir, step.path)).isFile();
  } catch {
    return false;
  }
}

/**
 * The steps a resume still owes, in the order the record holds them.
 *
 * A step is owed when it is not `done`, and a `done` step is owed again when the file it names is no
 * longer there: the record says what a run did, and the disk says what is left of it.
 */
export function nextSteps(record, dir) {
  const steps = Array.isArray(record?.steps) ? record.steps : [];
  return steps.filter((step) => step.state !== 'done' || !present(step, dir));
}

/**
 * The job `job` would be in `dir`, before anything is written to `jobs/`.
 *
 * The steps are the scenes `generateProject` would take as work right now, so the job and the run
 * agree on what the job is about, plus every step the record already holds - a finished step is
 * still part of the job that filled it, and a reopen that dropped it would resume by filling that
 * scene a second time.
 *
 * Split out of `openJob` because `runJob` has to take the machine (`jobs/gpu.lock`) before it commits
 * a record: a job refused for a busy machine should leave nothing behind, and a refusal that wrote a
 * `running` record would read as an interrupted run to the next resume. Returns `{ dir, job, path,
 * relative, record, project, storyboard }` with `path` `null`, because nothing has been written yet.
 *
 * `storyboard` is the file the steps were planned against, carried out rather than re-read: `runJob`
 * prices the queue before it writes anything, and a second read of the same file would be a second
 * answer to what the run is about.
 */
function planJob({ dir, job }) {
  assertJobName(job);

  const loaded = readProject(dir);
  if (loaded.storyboard === null) {
    throw new JobError(`${STORYBOARD_FILE} is not there - a job fills the scenes of one; plan first`);
  }

  const held = readJob({ dir: loaded.dir, job });
  const steps = (Array.isArray(held?.steps) ? held.steps : []).map(heldStep);
  const recorded = new Set(steps.map((step) => step.id));

  for (const scene of selectScenes({ storyboard: loaded.storyboard }).work) {
    if (recorded.has(scene.id)) continue;
    steps.push(heldStep({ id: scene.id, state: 'pending' }));
  }

  return {
    dir: loaded.dir,
    job,
    path: null,
    relative: jobFile(job),
    record: { job, state: 'running', steps },
    project: loaded.project,
    storyboard: loaded.storyboard,
  };
}

/**
 * Open the job `job` in `dir`: create its record, or reopen the one a run left behind.
 *
 * Returns `{ dir, job, path, relative, record, project, storyboard }`, with `path` `null` when the job
 * holds no step and nothing was written, `project` the settings its steps were planned against and
 * `storyboard` the file they were read from. Refuses a project with no storyboard, and throws
 * `TypeError` for a job name that is not a file name.
 */
export function openJob({ dir, job = DEFAULT_JOB } = {}) {
  const opened = planJob({ dir, job });
  return { ...opened, path: writeJob(opened.dir, job, opened.record) };
}

/**
 * The options a backend is handed, with the progress callback watched for a cancel request.
 *
 * `src/jobs/cancel.js` is a marker file, so a stop arrives when the run next looks. The progress tick
 * is where a run is already looking: the backend reports one per scene it is filling, and asking the
 * backend to stop is the only way a scene that is half-made ends without a partial asset (both
 * backends check for a stop before they write). The caller's own `onProgress` still sees every tick,
 * after the stop has been asked for.
 */
function watched(options, made, signal) {
  const told = options?.onProgress;

  return {
    ...options,
    onProgress: async (tick) => {
      if (signal.requested()) await made.cancel();
      if (typeof told === 'function') told(tick);
    },
  };
}

/**
 * The backend a run is handed: the seven calls, each answered by `made`, the step an asset came back
 * from written into the record before the next scene starts, and one line of the log per event.
 *
 * `inspect` is the one call not passed straight through. What it says - which backend, which model,
 * which version - is the producer a step records, and asking again would be a second answer to one
 * question.
 *
 * A `BackendError` records the step as `failed` with the backend's own reason, because a later
 * resume has to know which scene to try again, and writes the same reason to the log, which is what
 * `docs/formats.md` promises a person reading a `failed` scene. A cancel records the step as
 * `pending` rather than `failed`: nothing ran, so nothing failed. Any other error is left to surface,
 * and the step stays owed for the next run.
 *
 * `signal.check` runs before each step, so a cancel asked for between two scenes costs nothing: no
 * model is asked, and the step is still `pending` when the run stops.
 */
function recording(made, opened, totalTakes = null) {
  const { log, signal } = opened;
  let producer = {};
  const pass = (method) => async (...args) => made[method](...args);

  return {
    inspect: async () => {
      const state = await made.inspect();
      producer = {
        backend: state?.backend ?? null,
        model: state?.model ?? null,
        software: state?.software ?? null,
      };
      return state;
    },
    estimate: pass('estimate'),
    load: pass('load'),
    progress: pass('progress'),
    cancel: pass('cancel'),
    unload: pass('unload'),

    run: async (task, options) => {
      const id = task?.scene?.id;
      const take = Number.isInteger(task?.settings?.take) && task.settings.take >= 1 ? task.settings.take : null;

      try {
        signal.check(id);
      } catch (error) {
        log.append('cancelled', { subject: id, detail: error.message });
        throw error;
      }

      log.append('stepped', { subject: id });
      // Take one is the shot a run without takes would have asked for, seed and all; the takes after
      // it are the same hash of `job/scene/2` and onward, so four shootings of one sentence are four
      // different rolls of it and the fifth run of them is the same four.
      const settings = {
        ...task?.settings,
        seed: seedFor(opened.job, take === null || take <= 1 ? id : `${id}/${take}`),
      };
      const started = Date.now();
      const prior = opened.record.steps.find((step) => step.id === id) ?? {};

      try {
        const asset = await made.run({ ...task, settings }, watched(options, made, signal));
        const held = Array.isArray(prior.takes) ? prior.takes : [];
        const spent = Math.round((Date.now() - started) / 100) / 10;

        // A take run records every shooting the moment it lands, and the step itself names the
        // first: the files beside it are the comparison, and `keepTake` is the verb that says which
        // one the film answers to. A take a killed process left behind is kept on the list and the
        // step stays `pending` until the last shooting lands, so a resume knows both what is done
        // and what is still owed.
        const takes =
          take === null
            ? null
            : [
                ...(take === 1 ? [] : held.filter((entry) => entry.take !== take)),
                { take, seed: settings.seed, path: asset?.path ?? null, bytes: asset?.bytes ?? null, seconds: spent },
              ].sort((left, right) => left.take - right.take);
        const complete = take === null || !Number.isInteger(totalTakes) || take >= totalTakes;
        const first = takes === null ? null : takes[0] ?? null;
        const recorded = asset?.settings ?? settings;
        const seconds =
          takes === null
            ? spent
            : Math.round(
                takes.reduce((sum, entry) => sum + (Number.isFinite(entry.seconds) ? entry.seconds : 0), 0) * 10,
              ) / 10;

        saveStep(opened, {
          id,
          state: complete ? 'done' : 'pending',
          ...producer,
          path: first?.path ?? asset?.path ?? null,
          bytes: first?.bytes ?? asset?.bytes ?? null,
          seconds,
          cost: asset?.cost?.amount ?? null,
          currency: asset?.cost?.currency ?? null,
          frames: framesOf(recorded, asset?.type ?? task?.scene?.visual?.type),
          steps: recorded?.steps ?? null,
          size: recorded?.size ?? null,
          refine: recorded?.refine ?? null,
          settings:
            take !== null && take > 1 && prior.settings !== null
              ? prior.settings
              : statedSettings(recorded),
          ...(take === null ? {} : { takes, kept: prior.kept ?? null }),
        });

        log.append('done', { subject: id, detail: asset?.path ?? null });
        return asset;
      } catch (error) {
        if (error instanceof CancelledError) {
          saveStep(opened, {
            id,
            state: 'pending',
            ...(Array.isArray(prior.takes) && prior.takes.length > 0 ? { takes: prior.takes } : {}),
          });
          log.append('cancelled', { subject: id, detail: error.message });
        } else if (error instanceof BackendError) {
          // The takes that landed are kept in the record even beside a failed step: a scene whose
          // third shooting fell over still has two shootings a person can judge, and the point of
          // the list is that none of them is deleted.
          saveStep(opened, {
            ...prior,
            id,
            state: 'failed',
            reason: error.message,
            ...(Array.isArray(prior.takes) && prior.takes.length > 0 ? { takes: prior.takes } : {}),
          });
          log.append('failed', { subject: id, detail: error.message });
        }
        throw error;
      }
    },
  };
}

/** Write one step into the record and put the file back on disk, whole. */
function saveStep(opened, entry) {
  const index = opened.record.steps.findIndex((step) => step.id === entry.id);
  if (index === -1) return;

  opened.record.steps[index] = heldStep(entry);
  writeJob(opened.dir, opened.job, opened.record);
}

/** How a run that came back closes its record: one step refused is `failed`, every step made is `complete`. */
function closed(record) {
  if (record.steps.some((step) => step.state === 'failed')) return 'failed';
  if (record.steps.every((step) => step.state === 'done')) return 'complete';
  return 'running';
}

/**
 * The names `jobs/gpu.lock` holds that no live run is behind, so `acquireSlot` can drop them.
 *
 * A job's record is the evidence: a lock naming a job whose record has closed - or was never written
 * - is a process that did not get to release it. The record of the job asking is not consulted,
 * because a resume takes its own lock back; and a record that will not read counts as gone, because
 * a broken record is not a run holding the machine.
 */
function staleSlot(dir, job) {
  const held = readSlot({ dir });
  if (held === null) return [];

  const stale = [];
  for (const name of held.jobs) {
    if (name === job) continue;

    let record = null;
    try {
      record = readJob({ dir, job: name });
    } catch {
      record = null;
    }

    if (record === null || record.state !== 'running') stale.push(name);
  }

  return stale;
}

/** How a run that came back describes itself in the log's last line. */
function closingDetail(record, report) {
  if (report === null) return 'nothing owed';
  if (report.cancelled) return 'stopped on request';

  const failed = record.steps.filter((step) => step.state === 'failed').length;
  if (failed > 0) return `${failed} of ${record.steps.length} steps failed`;

  return 'every step made';
}

/**
 * Run the job `job` in `dir`, resuming the one a previous run left behind.
 *
 * Returns `{ dir, job, path, relative, state, steps, resumed, report, log, profile, slot }`: the
 * record as it now stands, whether this run picked up where another stopped, `generateProject`'s own
 * report for the scenes it filled and the ones it passed over, the log it wrote (`src/logs.js`), the
 * profile it ran under (`src/profiles.js`) and the lock it held while it ran. `path`, `state`, `log`
 * and `slot` are `null` when the job holds no step, because nothing to fill writes no record and asks
 * no model for anything.
 *
 * The machine is taken before the record is written and released in a `finally`, so a job that cannot
 * have it is refused with `ProfileError` and leaves nothing on disk. The cancel marker is spent in
 * the same `finally`, so the next run of the same job starts clean. `onCost` is handed to
 * `generateProject` as it is, so a caller learns what the run will cost while the run is still
 * able to be called off. Throws what `generateProject` throws for a project it cannot run, and what
 * `planJob` throws for a project it cannot open; a step already written stays written, which is the
 * point of the record.
 *
 * `max_seconds` is the budget the run was given, or `null` for none, and a queue over it is refused
 * with `BudgetError` **before** the lock, the log and the record - the one refusal in this module that
 * leaves a project byte for byte as it was, because the invocation rather than the project is what
 * has to change. It is priced by `priceRun`, the function `generateProject` prices with, over the same
 * scenes, so the two cannot disagree about a queue one of them thought was affordable.
 */
export async function runJob({ dir, backend, job = DEFAULT_JOB, onCost = null, max_seconds = null } = {}) {
  const made = assertBackend(backend);
  const planned = planJob({ dir, job });
  const { record } = planned;

  /** The record as a caller reads it - the same data a re-read of the file hands back. */
  const filed = () => record.steps.map(stepEntry);

  if (record.steps.length === 0) {
    return {
      dir: planned.dir,
      job,
      path: null,
      relative: planned.relative,
      state: null,
      steps: [],
      resumed: false,
      report: null,
      log: null,
      profile: null,
      slot: null,
    };
  }

  const profile = profileFor(planned.project);
  const owed = nextSteps(record, planned.dir);
  const resumed = record.steps.some((step) => step.state === 'done');

  // A budget the queue does not fit is a run that must not begin. Everything below this line
  // outlives the decision - the lock is taken, the record is written, the log's `opened` line is
  // appended - so a refused run would leave a project that looks like one that started and stopped.
  // `estimate` loads nothing, so pricing here costs a question and no more, and it is the same
  // function `generateProject` prices with, over the same scenes.
  if (max_seconds !== null) {
    const { work } = selectScenes({ storyboard: planned.storyboard, ids: owed.map((step) => step.id) });
    await priceRun({ backend: made, project: planned.project, scenes: work, max_seconds, takes: profile.takes });
  }

  const slot =
    owed.length === 0 ? null : acquireSlot({ dir: planned.dir, job, profile, stale: staleSlot(planned.dir, job) });
  const signal = cancelSignal({ dir: planned.dir, job });

  try {
    const log = openLog({ dir: planned.dir, job });
    const opened = { ...planned, path: writeJob(planned.dir, job, record), log, signal };

    log.append('opened', {
      subject: profile.name,
      detail: owed.length === 0 ? 'nothing owed' : `${owed.length} of ${record.steps.length} steps owed`,
    });

    const answer = {
      dir: opened.dir,
      job,
      path: opened.path,
      relative: opened.relative,
      resumed,
      log: log.relative,
      profile: profile.name,
      slot: slot === null ? null : slot.relative,
    };

    if (owed.length === 0) {
      record.state = closed(record);
      writeJob(opened.dir, job, record);
      log.append('closed', { subject: record.state, detail: closingDetail(record, null) });

      return { ...answer, state: record.state, steps: filed(), report: null };
    }

    const report = await generateProject({
      dir: opened.dir,
      backend: recording(retrying(made, { profile, log }), opened, profile.takes),
      ids: owed.map((step) => step.id),
      onCost,
      max_seconds,
      // The same marker the backend is stopped by, handed to the walk that speaks: a person stopping
      // a run is one request, and a program that is already talking is as much part of the run as the
      // one drawing a clip. The events are the log's own words, so the voice's lines sit beside a
      // picture's in one file rather than in a second history.
      cancel: signal,
      onVoice: (event) => log.append(event.event, { subject: event.subject, detail: event.detail ?? null }),
      takes: profile.takes,
      resume: resumedTakes(owed, planned.dir, profile.takes),
    });

    record.state = report.cancelled ? 'cancelled' : closed(record);
    writeJob(opened.dir, job, record);
    log.append('closed', { subject: record.state, detail: closingDetail(record, report) });

    return { ...answer, state: record.state, steps: filed(), report };
  } finally {
    slot?.release();
    signal.clear();
  }
}

/**
 * The takes a killed process already landed, keyed by scene id, for `generateProject` to skip.
 *
 * A take counts only when its file is still on disk: the record is the claim and the tree is the
 * fact, the same rule `nextSteps` holds a done step to. A step that never ran, or whose takes are
 * all gone, contributes nothing and its scene is shot from take one.
 */
function resumedTakes(steps, dir, takes) {
  const resume = {};

  for (const step of steps) {
    const landed = (Array.isArray(step.takes) ? step.takes : [])
      .filter(
        (entry) =>
          Number.isInteger(entry?.take) &&
          entry.take >= 1 &&
          entry.take <= takes &&
          present({ path: entry.path }, dir),
      )
      .map((entry) => ({ take: entry.take, path: entry.path, bytes: entry.bytes ?? null }));

    if (landed.length > 0) resume[step.id] = landed;
  }

  return Object.keys(resume).length === 0 ? null : resume;
}

/**
 * Keep one take of one scene: the step names it, the scene points at it, and its bytes are approved.
 *
 * A run shoots takes and stops at the first one's file - the rest are the comparison, not the cut.
 * This is the call a person makes after watching them: `keepTake` moves `visual.source` to the named
 * take and sets the scene `ready`, which is the write that records the digest and the size, so the
 * approval is of the take kept rather than of a word about it, and the step's `kept` line says the
 * same number in the record a resume reads. The other takes stay on disk: a take that was not chosen
 * is the comparison the next prompt is judged against.
 *
 * Returns `{ dir, job, relative, scene, take, path, bytes, approval, revision }`. Throws `JobError`
 * for a job with no record, a record with no step for the scene, a step that shot no takes, and a
 * number the step never wrote - each naming what the record does hold, because the caller is a person
 * with a contact sheet, not a developer with a bug.
 */
export function keepTake({ dir, job = DEFAULT_JOB, scene, take } = {}) {
  if (!Number.isInteger(take) || take < 1) {
    throw new TypeError(`a kept take is a whole number of a shooting, at least 1, not ${show(take)}`);
  }

  const loaded = readProject(dir);
  const record = readJob({ dir: loaded.dir, job });
  if (record === null) {
    throw new JobError(`${jobFile(job)} is not there - takes are kept out of a run that wrote a record`);
  }

  const steps = Array.isArray(record.steps) ? record.steps : [];
  const step = steps.find((entry) => entry.id === scene);
  if (step === undefined) {
    const held = steps.map((entry) => entry.id).join(', ');
    throw new JobError(`${jobFile(job)} has no step ${show(scene)} - the steps it holds are ${held === '' ? 'none' : held}`);
  }

  const shots = Array.isArray(step.takes) ? step.takes : [];
  if (shots.length === 0) {
    throw new JobError(`${jobFile(job)}: ${show(scene)} shot no takes - there is nothing to keep but the asset it names`);
  }

  const entry = shots.find((shot) => shot.take === take);
  if (entry === undefined) {
    throw new JobError(
      `${jobFile(job)}: ${show(scene)} has no take ${take} - the takes it wrote are ${shots.map((shot) => shot.take).join(', ')}`,
    );
  }

  const edited = updateScene(loaded.dir, scene, { 'visual.source': entry.path, 'visual.status': 'ready' });

  step.kept = take;
  step.path = entry.path;
  step.bytes = entry.bytes;
  writeJob(loaded.dir, job, record);

  return {
    dir: loaded.dir,
    job,
    relative: jobFile(job),
    scene,
    take,
    path: entry.path,
    bytes: entry.bytes,
    approval: edited.approval,
    revision: edited.revision,
  };
}

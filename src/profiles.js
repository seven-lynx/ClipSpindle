// The resources a run may spend, and what a failed step does about it: `generation.profile` in
// `project.yaml`, given a behaviour instead of a name.
//
// `docs/formats.md` states the settings - `profile`, `max_parallel_jobs`, `unload_model_after_job` -
// and again promises that a `queued` scene is "waiting for the resources the profile allows". Its
// `## Profiles` section carries the closed catalog, the bundle each name stands for and the lock a run
// leaves in `jobs/`, and `test/formats.test.js` holds the three against this module.
//
// Six decisions hold the module together:
//
//   the catalog is closed   `RESOURCE_PROFILES` names the three profiles, for the reason
//                           `TEMPLATES` is closed: a profile the tool does not know is not a run it
//                           can schedule, so it is refused with the list rather than guessed at.
//   the knobs are the backend's  a profile is a promise to a person, not a claim about a machine:
//                           what fits in 8 GB is the backend's answer, so `takes`, `steps`, `size`,
//                           `refine` and `interpolation` are stated inside `backends.<name>` rather
//                           than as one table every backend inherits. A backend a profile does
//                           not state is refused with the ones it does.
//   the project wins        a profile is a bundle of defaults, and `project.yaml` is the record. A
//                           project that states `max_parallel_jobs` or `unload_model_after_job` gets
//                           what it states; a project that states neither inherits the profile's.
//   a stop is not a failure `retrying` re-runs a `BackendError` and never a `CancelledError`: a
//                           person asking a job to stop has to get a stopped job, not a job with two
//                           attempts still to go. A `TypeError` is not retried either - a caller that
//                           broke the interface will break it twice.
//   one GPU-heavy job at a time `jobs/gpu.lock` names the jobs holding the machine. A file rather
//                           than a variable, because the CLI and a GUI are two processes and the
//                           promise is between them; and because a file outlives the process that
//                           made it, which is why `acquireSlot` is told which names have gone stale
//                           rather than trusting what it finds.
//   no clock                 staleness is decided by the record a job left (`jobs/<job>.yaml`), never
//                           by a timestamp: `src/jobs.js` reads the records and passes the names in.
//
// This module reads no flag and no `process.argv`. The caller names the directory, the job and the
// profile; nothing here decides which of them it was given.

import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { BackendError, CancelledError, assertBackend } from './backends/index.js';
import { BACKEND_NAMES } from './backends/select.js';
import { writeText } from './project.js';

/** The profile a project that states none is read as, at the value `src/init.js` writes. */
export const DEFAULT_PROFILE = 'low-memory';

/** The backend a project that states none is read on, at the value `src/init.js` writes. */
export const DEFAULT_BACKEND = 'local';

/**
 * The five knobs a profile states for a backend, in the order `docs/formats.md` lists them.
 *
 * They are the trade a night buys: `takes` how many shootings of one scene, `steps` how many
 * sampling steps one shooting runs, `size` the `width x height` it is generated at, `refine`
 * whether a refining pass follows, and `interpolation` how many frames are made for each generated
 * one (`1` is none).
 */
export const PROFILE_KNOBS = Object.freeze(['takes', 'steps', 'size', 'refine', 'interpolation']);

/**
 * One set of the five knobs, frozen and stated for every backend `BACKEND_NAMES` carries.
 *
 * The backends this build has state the same numbers: `mock` is a placeholder of the same shape and
 * stands in for the run it replaces, so its record compares leaf by leaf with the real one. A later
 * backend that fits a different card states its own five in its own entry.
 */
function backendsOf(knobs) {
  return Object.freeze(Object.fromEntries(BACKEND_NAMES.map((name) => [name, Object.freeze({ ...knobs })])));
}

/**
 * What each profile asks of the machine, in terms a run can act on.
 *
 * `attempts` is the whole number of tries a step gets, so `2` is one retry. `max_parallel_jobs` and
 * `unload_model_after_job` are defaults for `project.yaml` to override, and they live here rather
 * than per backend because a profile is a promise made to the person running the tool, not a
 * capability a backend reports: `estimate` says what one task costs, and this says how many such
 * tasks may run at once.
 *
 * The five generation knobs under `backends` are where the card's arithmetic lives, and each
 * profile states them for every backend this build carries: `quality` is the night - four takes,
 * fifty steps, 704x1280, a refine pass and frame interpolation - and `low-memory` keeps the numbers
 * a run without knobs already used: one take, twenty-five steps, 480x848, no refine, none.
 */
export const RESOURCE_PROFILES = Object.freeze({
  'low-memory': Object.freeze({
    summary: 'one GPU-heavy job at a time, the model unloaded when the run ends, one retry, one take at 25 steps',
    max_parallel_jobs: 1,
    attempts: 2,
    unload_model_after_job: true,
    backends: backendsOf({ takes: 1, steps: 25, size: '480x848', refine: false, interpolation: 1 }),
  }),
  balanced: Object.freeze({
    summary: 'one GPU-heavy job at a time, the model kept warm, two retries, one take at 35 steps',
    max_parallel_jobs: 1,
    attempts: 3,
    unload_model_after_job: false,
    backends: backendsOf({ takes: 1, steps: 35, size: '576x1024', refine: false, interpolation: 1 }),
  }),
  quality: Object.freeze({
    summary: 'one GPU-heavy job at a time, the model kept warm, three retries, four takes at 50 steps with a refine pass',
    max_parallel_jobs: 1,
    attempts: 4,
    unload_model_after_job: false,
    backends: backendsOf({ takes: 4, steps: 50, size: '704x1280', refine: true, interpolation: 2 }),
  }),
});

/** The profile names, in the order `RESOURCE_PROFILES` lists them, which is the order a refusal prints. */
export const PROFILE_NAMES = Object.freeze(Object.keys(RESOURCE_PROFILES));

/** Where the one-job-at-a-time lock lives, inside the directory `docs/formats.md` gives `jobs/`. */
export const SLOT_DIRECTORY = 'jobs';

/** The lock a GPU-heavy job takes while it holds the machine, as a person and a message read it. */
export const SLOT_FILE = 'jobs/gpu.lock';

/**
 * A run the project or the machine cannot have, and why.
 *
 * A refusal rather than a `TypeError`, for the split `src/backends/index.js` draws: a profile name a
 * project misspelled and a machine already busy are things the person who owns the project can see
 * and act on. The busy half is a class of its own below, so a caller that answers a script can tell
 * the two apart without reading the sentence - and every catch that names this class still catches
 * both.
 */
export class ProfileError extends Error {
  constructor(message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'ProfileError';
  }
}

/**
 * The machine is held by another run, so this one cannot start: `jobs/gpu.lock` names a job whose
 * record says `running`.
 *
 * A `ProfileError` because it is the same sentence, the same page and the same person - and its own
 * class because it is the one refusal a script answers by waiting rather than by fixing the project.
 * `acquireSlot` is the only throw in this module that raises it: a profile a project misspelled and
 * a lock that will not read stay `ProfileError`, because those are the project's to change.
 */
export class SlotHeldError extends ProfileError {
  constructor(message, cause) {
    super(message, cause);
    this.name = 'SlotHeldError';
  }
}

/** A value as a message shows it: a string quoted, anything else as itself, nothing as a word. */
function show(value) {
  if (value === undefined) return 'nothing';
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

/**
 * The profile `name` names for `backend`, with its settings spelled out as
 * `{ name, summary, max_parallel_jobs, attempts, unload_model_after_job, backend, takes, steps,
 * size, refine, interpolation }`.
 *
 * A refusal, not a default: a project that says `profile: lowmem` has a typo in it, and running it
 * under `low-memory` would hide the typo behind a job that worked. A backend the profile states no
 * knobs for is refused the same way, with the backends it does state.
 */
export function resolveProfile(name = DEFAULT_PROFILE, backend = DEFAULT_BACKEND) {
  if (typeof name !== 'string' || !Object.hasOwn(RESOURCE_PROFILES, name)) {
    throw new ProfileError(
      `${show(name)} is not a resource profile - the profiles are ${PROFILE_NAMES.join(', ')}` +
        ' (generation.profile in project.yaml names one)',
    );
  }

  const { backends, ...shared } = RESOURCE_PROFILES[name];
  if (typeof backend !== 'string' || !Object.hasOwn(backends, backend)) {
    throw new ProfileError(
      `${show(name)} states no settings for backend ${show(backend)} - ` +
        `the backends it states are ${Object.keys(backends).join(', ')}`,
    );
  }

  return { name, ...shared, backend, ...backends[backend] };
}

/**
 * The profile a project runs under, with the settings the project states applied over it.
 *
 * `project` is what `readProject` returned, or the `generation` block itself. A value the project
 * does not state is the profile's; a value it states is the project's, whatever the profile says,
 * because the file is what a person edited.
 */
export function profileFor(project) {
  const generation = project?.generation ?? project ?? {};
  const stated =
    typeof generation.profile === 'string' && generation.profile !== '' ? generation.profile : DEFAULT_PROFILE;
  const backend =
    typeof generation.video_backend === 'string' && generation.video_backend !== ''
      ? generation.video_backend
      : DEFAULT_BACKEND;
  const profile = resolveProfile(stated, backend);

  const parallel =
    Number.isInteger(generation.max_parallel_jobs) && generation.max_parallel_jobs > 0
      ? generation.max_parallel_jobs
      : profile.max_parallel_jobs;
  const unload =
    typeof generation.unload_model_after_job === 'boolean'
      ? generation.unload_model_after_job
      : profile.unload_model_after_job;
  const takes =
    Number.isInteger(generation.takes) && generation.takes >= 1 ? generation.takes : profile.takes;

  return { ...profile, max_parallel_jobs: parallel, unload_model_after_job: unload, takes };
}

/**
 * The backend a run is handed when the profile decides a failed step gets another try.
 *
 * The six calls other than `run` are passed straight through, so this is a backend and not a
 * wrapper: `assertBackend` is what says so, and a caller written against a backend cannot tell it
 * apart from the model behind it. `run` re-asks until `profile.attempts` tries are spent, logging
 * each retry through `log` (the open log from `src/logs.js`) so a person can see the run that failed
 * and the one that did not.
 */
export function retrying(backend, { profile, log = null } = {}) {
  const made = assertBackend(backend, 'backend to retry');
  const tries = profile?.attempts ?? resolveProfile(DEFAULT_PROFILE).attempts;

  if (!Number.isInteger(tries) || tries < 1) {
    throw new TypeError(`a profile's attempts is a whole number of tries, at least 1, not ${show(tries)}`);
  }

  return assertBackend({
    inspect: () => made.inspect(),
    estimate: (task) => made.estimate(task),
    load: () => made.load(),
    progress: () => made.progress(),
    cancel: () => made.cancel(),
    unload: () => made.unload(),

    run: async (task, options) => {
      for (let attempt = 1; ; attempt += 1) {
        try {
          return await made.run(task, options);
        } catch (error) {
          if (error instanceof CancelledError) throw error;
          if (!(error instanceof BackendError)) throw error;
          if (attempt >= tries) throw error;

          const id = task?.scene?.id;
          if (log !== null && id !== undefined && id !== null) {
            log.append('retried', { subject: id, detail: `attempt ${attempt} of ${tries}: ${error.message}` });
          }
        }
      }
    },
  });
}

/** The lock's path, resolved against the project directory. */
function slotPath(dir) {
  return join(resolve(dir), SLOT_DIRECTORY, 'gpu.lock');
}

/**
 * The jobs `jobs/gpu.lock` names, or `null` when no run holds the machine.
 *
 * One bare job name per line rather than a YAML document: the lock is not project data - it is one
 * process telling the next which job is in flight - so it holds nothing a person edits. It reaches
 * the disk through `writeText`, the way every other file the tree reads back does, so the lock a
 * reader meets is the names the writer wrote or no lock at all: a name cut in half would block this
 * machine under a job nobody typed.
 */
export function readSlot({ dir } = {}) {
  if (typeof dir !== 'string' || dir === '') {
    throw new TypeError('readSlot needs dir: the project directory its jobs/ is read from');
  }

  const path = slotPath(dir);

  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new ProfileError(`${SLOT_FILE}: ${error.message}`, error);
  }

  const jobs = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');

  return { jobs, path, relative: SLOT_FILE };
}

/**
 * Take the machine for `job`, or refuse because another job holds it.
 *
 * `stale` names the jobs a caller has found are no longer running: this module cannot tell, because
 * telling means reading a job record and a record belongs to `src/jobs.js`. A lock naming `job`
 * itself is replaced rather than counted, so a job that stopped without releasing (a killed
 * process) is resumed by the run that takes its own slot back; two runs under one job name are the
 * backend's one-task-at-a-time rule to refuse, not this file's.
 *
 * Returns `{ dir, job, path, relative, jobs, release }`. `release` is the `finally` every caller
 * owes, and it leaves a lock the next job can take.
 */
export function acquireSlot({ dir, job, profile = null, stale = [] } = {}) {
  if (typeof dir !== 'string' || dir === '') {
    throw new TypeError('acquireSlot needs dir: the project directory its jobs/ is written into');
  }
  if (typeof job !== 'string' || job === '') {
    throw new TypeError(`acquireSlot takes the machine in a job's name, not ${show(job)}`);
  }

  const root = resolve(dir);
  const limit = profile?.max_parallel_jobs ?? resolveProfile(DEFAULT_PROFILE).max_parallel_jobs;
  const gone = new Set(Array.isArray(stale) ? stale : []);
  const held = readSlot({ dir: root });
  const kept = (held?.jobs ?? []).filter((name) => name !== job && !gone.has(name));

  if (kept.length >= limit) {
    throw new SlotHeldError(
      `${SLOT_FILE} names ${kept.map((name) => show(name)).join(', ')} - ${profile?.name ?? DEFAULT_PROFILE} ` +
        `runs ${limit} job${limit === 1 ? '' : 's'} at a time; cancel that job or wait for it to finish`,
    );
  }

  const jobs = [...kept, job];
  const path = slotPath(root);
  mkdirSync(join(root, SLOT_DIRECTORY), { recursive: true });
  writeText(path, `${jobs.join('\n')}\n`);

  return { dir: root, job, path, relative: SLOT_FILE, jobs, release: () => releaseSlot({ dir: root, job }) };
}

/**
 * Let `job` out of the lock, leaving the other names where they were.
 *
 * `true` when the lock named it, `false` when there was nothing to release: a release that finds no
 * lock is not a failure, because a run that never took the machine owes nothing back.
 */
export function releaseSlot({ dir, job } = {}) {
  if (typeof dir !== 'string' || dir === '') {
    throw new TypeError('releaseSlot needs dir: the project directory its jobs/ is read from');
  }

  const held = readSlot({ dir });
  if (held === null) return false;

  const kept = held.jobs.filter((name) => name !== job);
  if (kept.length === held.jobs.length) return false;

  if (kept.length === 0) {
    rmSync(held.path, { force: true });
    return true;
  }

  writeText(held.path, `${kept.join('\n')}\n`);
  return true;
}

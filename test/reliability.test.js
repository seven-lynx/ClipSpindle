// What makes a long job survivable (`src/jobs/cancel.js`, `src/logs.js`, `src/profiles.js`, and the
// run in `src/jobs.js` that holds the three together): a stop that keeps the work already done, a log
// a person can read after the fact, a failed step that gets another try, and one GPU-heavy job at a
// time.
//
// The fixtures are the ones `test/jobs.test.js` builds - a project `init` wrote and `plan` planned,
// filled by the mock - so a log line, a retry and a lock are the ones the tool really writes. A
// machine that runs out of memory, a person who changes their mind and a backend that falls over are
// states no test can reach with a real model.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { check as checkLedger } from '../scripts/retro-check.mjs';
import { check as checkVerifies, pages, why } from '../scripts/verify-lint.mjs';
import { BACKEND_METHODS, BackendError } from '../src/backends/index.js';
import { createMockBackend } from '../src/backends/mock.js';
import { BACKEND_NAMES } from '../src/backends/select.js';
import { initProject } from '../src/init.js';
import { CANCEL_ID, cancelFile, cancelRequested, cancelSignal, clearCancel, requestCancel } from '../src/jobs/cancel.js';
import { DEFAULT_JOB, JOB_ID, readJob, runJob } from '../src/jobs.js';
import { LOG_DIRECTORY, LOG_EVENTS, LOG_ID, LogError, logFile, readLog, renderLog } from '../src/logs.js';
import { planProject } from '../src/planner.js';
import {
  DEFAULT_BACKEND,
  DEFAULT_PROFILE,
  PROFILE_KNOBS,
  PROFILE_NAMES,
  ProfileError,
  RESOURCE_PROFILES,
  SLOT_FILE,
  acquireSlot,
  profileFor,
  readSlot,
  releaseSlot,
  resolveProfile,
} from '../src/profiles.js';
import { readProject } from '../src/project.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
import { render as renderStatus, status } from '../src/status.js';
import { updateScene } from '../src/storyboard.js';

/** A temporary directory, removed when the test ends. */
function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-reliability-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** The three beats the brief below holds, in the order the file writes them. */
const BEATS = [
  'Meet a clearer way to organize your work.',
  'Find the details you need, right when you need them.',
  'Try it today.',
];

/** A brief a person filled in: the skeleton `init` writes, with the section the planner reads. */
const BRIEF = ['# Spring feature launch', '', '## What this is', '', BEATS.join(' '), ''].join('\n');

/**
 * A project `init` wrote and `plan` planned: `scene-01` and `scene-02` are work, and `scene-03` is
 * the closing `title_card`, which no job holds a step for.
 *
 * `profile` rewrites `generation.profile` in `project.yaml`, the way a person with an editor would:
 * the run reads the file, so the test changes the file rather than the run.
 */
function planned(t, { template = 'product-ad', profile = 'low-memory' } = {}) {
  const dir = initProject({ name: 'spring-launch', cwd: workspace(t), template }).dir;
  writeFileSync(join(dir, 'brief.md'), BRIEF);
  // A template seeds a storyboard; the plan this test wants is the one that replaces it.
  planProject({ dir, overwrite: template !== null });

  if (profile !== null) {
    const file = join(dir, 'project.yaml');
    writeFileSync(file, readFileSync(file, 'utf8').replace(/^(  profile:).*$/m, `$1 ${profile}`));
    assert.equal(readProject(dir).project.generation.profile, profile, 'the project states the profile');
  }
  return dir;
}

/** The asset a filled scene lands in, resolved against the project. */
const assetOf = (dir, id) => join(dir, 'assets', 'generated', `${id}.mp4`);

/** A backend that writes down the calls a run makes, wrapping one that really answers them. */
function recorded(backend) {
  const calls = [];
  const proxy = { ...backend };

  for (const method of BACKEND_METHODS) {
    proxy[method] = async (...args) => {
      calls.push(method === 'run' ? `run ${args[0]?.scene?.id}` : method);
      return backend[method](...args);
    };
  }

  return { backend: proxy, calls };
}

/** The mock, with one scene answering something other than an asset: whatever the test staged. */
function staged(options, { on = 'scene-02', answer }) {
  const mock = createMockBackend(options);

  return {
    ...mock,
    run: async (task, progress) => {
      if (task.scene.id === on) return answer(task, () => mock.run(task, progress));
      return mock.run(task, progress);
    },
  };
}

/** A mock that asks for the job to stop once the scene `on` has been written. */
function cancelAfter(dir, { on = 'scene-01', job = DEFAULT_JOB } = {}) {
  return staged({ dir }, {
    on,
    answer: async (task, carryOn) => {
      const asset = await carryOn();
      requestCancel({ dir, job });
      return asset;
    },
  });
}

/** A mock that asks for the job to stop while the scene `on` is half-filled. */
function cancelDuring(dir, { on = 'scene-02', job = DEFAULT_JOB } = {}) {
  const mock = createMockBackend({ dir });

  return {
    ...mock,
    run: (task, options) =>
      mock.run(task, {
        ...options,
        onProgress: (tick) => {
          options?.onProgress?.(tick);
          if (task.scene.id === on && tick.fraction === 0.5) requestCancel({ dir, job });
        },
      }),
  };
}

/** A mock that refuses the scene `on` the first `times` times it is asked, then fills it. */
function flaky(dir, { on = 'scene-01', times = 1, reason = 'the model ran out of memory' } = {}) {
  const mock = createMockBackend({ dir });
  let asked = 0;

  return {
    ...mock,
    run: async (task, options) => {
      if (task.scene.id === on && (asked += 1) <= times) throw new BackendError(`${on}: ${reason}`);
      return mock.run(task, options);
    },
  };
}

test('the profiles, the log events and the job-name patterns are closed lists that agree', () => {
  assert.equal(DEFAULT_PROFILE, 'low-memory');
  assert.deepEqual(PROFILE_NAMES, ['low-memory', 'balanced', 'quality']);

  for (const name of PROFILE_NAMES) {
    const profile = resolveProfile(name);

    assert.equal(profile.name, name);
    assert.ok(Object.isFrozen(RESOURCE_PROFILES[name]), `${name} is frozen`);
    assert.equal(profile.max_parallel_jobs, 1, `${name} runs one GPU-heavy job at a time`);
    assert.ok(Number.isInteger(profile.attempts) && profile.attempts >= 2, `${name} retries a failed step`);
    assert.equal(typeof profile.unload_model_after_job, 'boolean');
    assert.equal(typeof profile.summary, 'string', `${name} says what it promises`);
  }

  assert.ok(
    resolveProfile('quality').attempts > resolveProfile('balanced').attempts &&
      resolveProfile('balanced').attempts > resolveProfile('low-memory').attempts,
    'the costlier profile tries hardest',
  );

  assert.throws(
    () => resolveProfile('lowmem'),
    (error) => error instanceof ProfileError && /the profiles are low-memory, balanced, quality/.test(error.message),
    'a name the tool does not know is refused with the list',
  );

  assert.ok(Object.isFrozen(LOG_EVENTS));
  assert.equal(new Set(LOG_EVENTS).size, LOG_EVENTS.length, 'no event is listed twice');
  for (const event of LOG_EVENTS) assert.match(event, /^[a-z]+$/);

  assert.equal(LOG_ID.source, JOB_ID.source, 'the log names its file the way the record does');
  assert.equal(CANCEL_ID.source, JOB_ID.source, 'and so does the cancel marker');
  assert.equal(LOG_DIRECTORY, 'logs');
  assert.equal(logFile('generate'), 'logs/generate.log');
  assert.equal(cancelFile('generate'), 'jobs/generate.cancel');
  assert.equal(SLOT_FILE, 'jobs/gpu.lock');
});

test('the profile a project states wins over the profile it names', () => {
  assert.equal(profileFor({}).name, DEFAULT_PROFILE, 'a project that states nothing gets the default');
  assert.equal(profileFor({ generation: { profile: 'balanced' } }).name, 'balanced');
  assert.equal(profileFor({ generation: {} }).attempts, resolveProfile(DEFAULT_PROFILE).attempts);

  const overridden = profileFor({
    generation: { profile: 'quality', max_parallel_jobs: 2, unload_model_after_job: true },
  });

  assert.equal(overridden.max_parallel_jobs, 2, 'the file is what a person edited');
  assert.equal(overridden.unload_model_after_job, true);
  assert.equal(
    overridden.attempts,
    resolveProfile('quality').attempts,
    'a value the project does not state is the profile\'s',
  );

  assert.throws(() => profileFor({ generation: { profile: 'nope' } }), ProfileError, 'a typo is refused, not rounded down');
});

test('each profile states the five knobs for every backend, and quality is the one that spends most', () => {
  const pixels = (size) => {
    const [width, height] = size.split('x').map(Number);
    return width * height;
  };
  const knobsOf = (name, backend) => RESOURCE_PROFILES[name].backends[backend];

  for (const name of PROFILE_NAMES) {
    assert.deepEqual(
      Object.keys(RESOURCE_PROFILES[name].backends),
      [...BACKEND_NAMES],
      `${name} states every backend this build carries`,
    );

    for (const backend of BACKEND_NAMES) {
      const knobs = knobsOf(name, backend);
      assert.deepEqual(
        Object.keys(knobs),
        [...PROFILE_KNOBS],
        `${name}/${backend} states takes, steps, size, refine and interpolation in the doc's order`,
      );
      assert.ok(Number.isInteger(knobs.takes) && knobs.takes >= 1, 'takes is a whole number of shootings');
      assert.ok(Number.isInteger(knobs.steps) && knobs.steps >= 1, 'steps is a whole number of sampling steps');
      assert.match(knobs.size, /^\d+x\d+$/, 'size is a width x height frame');
      assert.equal(typeof knobs.refine, 'boolean', 'refine says whether a refining pass follows');
      assert.ok(Number.isInteger(knobs.interpolation) && knobs.interpolation >= 1, 'interpolation is never less than one');
    }
  }

  for (const backend of BACKEND_NAMES) {
    const low = knobsOf('low-memory', backend);
    const mid = knobsOf('balanced', backend);
    const top = knobsOf('quality', backend);

    assert.deepEqual(
      low,
      { takes: 1, steps: 25, size: '480x848', refine: false, interpolation: 1 },
      `${backend}: low-memory keeps the numbers a run without knobs already used`,
    );
    assert.ok(top.takes > low.takes && top.takes > mid.takes, 'quality shoots the most takes');
    assert.ok(top.steps > mid.steps && mid.steps > low.steps, 'quality takes the most steps');
    assert.ok(pixels(top.size) > pixels(mid.size) && pixels(mid.size) > pixels(low.size), 'quality generates the largest frame');
    assert.equal(top.refine, true, 'quality runs the refine pass');
    assert.equal(low.refine, false, 'low-memory does not');
    assert.ok(top.interpolation > low.interpolation, 'quality interpolates frames');
  }
});

test('a project stating quality resolves the knobs for the backend it names', () => {
  assert.equal(DEFAULT_BACKEND, 'local', 'a project that names no backend resolves against local');

  const resolved = profileFor({ generation: { profile: 'quality', video_backend: 'local' } });
  assert.equal(resolved.name, 'quality');
  assert.equal(resolved.backend, 'local');
  assert.deepEqual(
    PROFILE_KNOBS.map((knob) => resolved[knob]),
    PROFILE_KNOBS.map((knob) => RESOURCE_PROFILES.quality.backends.local[knob]),
    'the resolved profile carries the numbers the catalog states for that backend',
  );
  assert.deepEqual(
    PROFILE_KNOBS.map((knob) => profileFor({ generation: { profile: 'quality', video_backend: 'mock' } })[knob]),
    PROFILE_KNOBS.map((knob) => RESOURCE_PROFILES.quality.backends.mock[knob]),
    'a project naming mock resolves the numbers mock states',
  );

  assert.throws(
    () => resolveProfile('quality', 'nowhere'),
    (error) => error instanceof ProfileError && /the backends it states are local, mock/.test(error.message),
    'a backend the profile does not state is refused with the list',
  );
});

test('a project stating generation.profile: quality sees those numbers in status', (t) => {
  const dir = planned(t, { profile: 'quality' });

  const report = status(dir);
  assert.deepEqual(
    report.profile,
    { name: 'quality', backend: 'local', takes: 4, steps: 50, size: '704x1280', refine: true, interpolation: 2 },
    'status carries the resolved bundle, not just the profile name',
  );

  const text = renderStatus(report);
  assert.match(text, /^profile {2}quality {2}\(local\)$/m, 'the section names the profile and its backend');
  assert.match(text, /^ {2}takes {2,}4$/m);
  assert.match(text, /^ {2}steps {2,}50$/m);
  assert.match(text, /^ {2}size {2,}"704x1280"$/m);
  assert.match(text, /^ {2}refine {2,}true$/m);
  assert.match(text, /^ {2}interpolation {2,}2$/m);
});

test('the cancel signal says what it stopped, and spends the marker it honoured', (t) => {
  const dir = workspace(t);
  const signal = cancelSignal({ dir, job: 'generate' });

  assert.equal(signal.requested(), false, 'a job nobody cancelled is the ordinary case');
  assert.doesNotThrow(() => signal.check('scene-01'));

  const asked = requestCancel({ dir, job: 'generate', note: 'changed my mind' });
  assert.equal(asked.relative, 'jobs/generate.cancel');
  assert.equal(signal.requested(), true);
  assert.match(
    readFileSync(asked.path, 'utf8'),
    /^cancel generate\nchanged my mind\n$/,
    'the marker is for a person to read too',
  );

  assert.throws(
    () => signal.check('scene-02'),
    (error) => error.cancelled === true && /^cancelled: scene-02 - jobs\/generate\.cancel was written/.test(error.message),
    'a stop throws the error the pipeline already records',
  );

  assert.equal(clearCancel({ dir, job: 'generate' }), true);
  assert.equal(cancelRequested({ dir, job: 'generate' }), false, 'a spent marker is gone');
  assert.equal(clearCancel({ dir, job: 'generate' }), false, 'nothing to spend is not an error');

  assert.throws(() => requestCancel({ dir, job: '../escape' }), TypeError, 'a job name is a file name');
});
test('every run writes a log a reader can follow, in the order the run happened', async (t) => {
  const dir = planned(t);
  const run = await runJob({ dir, backend: createMockBackend({ dir }) });

  assert.equal(run.log, 'logs/generate.log');
  assert.equal(run.profile, 'low-memory');
  assert.equal(run.slot, SLOT_FILE, 'the run held the machine for as long as it ran');

  const entries = readLog({ dir, job: 'generate' });
  assert.deepEqual(
    entries.map((entry) => [entry.seq, entry.event, entry.subject]),
    [
      [1, 'opened', 'low-memory'],
      [2, 'stepped', 'scene-01'],
      [3, 'done', 'scene-01'],
      [4, 'stepped', 'scene-02'],
      [5, 'done', 'scene-02'],
      [6, 'closed', 'complete'],
    ],
  );

  assert.equal(entries[0].detail, '2 of 2 steps owed');
  assert.equal(entries[2].detail, 'assets/generated/scene-01.mp4', 'a done line names the file it made');
  assert.equal(entries[5].detail, 'every step made');

  const text = readFileSync(join(dir, LOG_DIRECTORY, 'generate.log'), 'utf8');
  assert.equal(text, renderLog(entries), 'the file reads back as the entries the run wrote');
  assert.doesNotMatch(text, /\d{4}-\d{2}-\d{2}|\d{2}:\d{2}/, 'no clock: the same run logs the same bytes');
  assert.doesNotMatch(text, /null|undefined/);
});

test('a cancel between two scenes keeps every asset the run finished, and a resume fills only the rest', async (t) => {
  const dir = planned(t);
  const run = await runJob({ dir, backend: cancelAfter(dir, { on: 'scene-01' }) });

  assert.equal(run.state, 'cancelled');
  assert.equal(run.report.cancelled, true, 'a stop is reported rather than thrown');
  assert.deepEqual(run.steps.map((step) => [step.id, step.state]), [
    ['scene-01', 'done'],
    ['scene-02', 'pending'],
  ]);

  const asset = assetOf(dir, 'scene-01');
  assert.ok(existsSync(asset), 'the asset the run finished is still there');
  assert.equal(existsSync(assetOf(dir, 'scene-02')), false, 'nothing was made for the scene it stopped on');
  assert.equal(cancelRequested({ dir, job: 'generate' }), false, 'the run spent the marker it honoured');

  const [stopped] = readLog({ dir, job: 'generate' }).filter((entry) => entry.event === 'cancelled');
  assert.equal(stopped.subject, 'scene-02');
  assert.match(stopped.detail, /jobs\/generate\.cancel/, 'the log says what stopped it');

  // A marker where the asset was: a resume that filled the scene again would overwrite it.
  writeFileSync(asset, 'a marker the resume must not overwrite');

  const { backend, calls } = recorded(createMockBackend({ dir }));
  const resumed = await runJob({ dir, backend });

  assert.equal(resumed.state, 'complete');
  assert.deepEqual(calls.filter((call) => call.startsWith('run ')), ['run scene-02'], 'the finished scene is not made again');
  assert.equal(readFileSync(asset, 'utf8'), 'a marker the resume must not overwrite');
});

test('a cancel that lands while a scene is filling stops before the file is written', async (t) => {
  const dir = planned(t);
  const run = await runJob({ dir, backend: cancelDuring(dir, { on: 'scene-02' }) });

  assert.equal(run.state, 'cancelled');
  assert.deepEqual(run.steps.map((step) => [step.id, step.state]), [
    ['scene-01', 'done'],
    ['scene-02', 'pending'],
  ]);
  assert.ok(existsSync(assetOf(dir, 'scene-01')));
  assert.equal(existsSync(assetOf(dir, 'scene-02')), false, 'a half-filled scene leaves no partial asset');

  const stops = readLog({ dir, job: 'generate' }).filter((entry) => entry.event === 'cancelled');
  assert.equal(stops.length, 1, 'a stop is not retried');
  assert.match(stops[0].detail, /^cancelled: scene-02 at \d+% - nothing was written$/, "the backend's own reason");

  const resumed = await runJob({ dir, backend: createMockBackend({ dir }) });
  assert.equal(resumed.state, 'complete');
  assert.ok(existsSync(assetOf(dir, 'scene-02')));
});

test('a failed step retries under the profile it was given, and the log names every attempt', async (t) => {
  const dir = planned(t, { profile: 'balanced' });
  const run = await runJob({ dir, backend: flaky(dir, { on: 'scene-01', times: 2 }) });

  assert.equal(run.profile, 'balanced');
  assert.equal(run.state, 'complete', 'two refusals and a third ask make the asset');

  const entries = readLog({ dir, job: 'generate' });
  const retries = entries.filter((entry) => entry.event === 'retried');
  assert.deepEqual(retries.map((entry) => entry.subject), ['scene-01', 'scene-01']);
  assert.match(
    retries[0].detail,
    /^attempt 1 of 3: scene-01: the model ran out of memory$/,
    'the profile says how many tries there are',
  );
  assert.match(retries[1].detail, /^attempt 2 of 3: scene-01: /);
  assert.equal(entries.some((entry) => entry.event === 'failed'), false, 'a step that came good is not recorded as failed');

  const [step] = readJob({ dir, job: 'generate' }).steps;
  assert.equal(step.state, 'done');
  assert.equal(step.reason, undefined, 'and it has nothing to explain');
});

test("under low-memory a step gets one retry, and the reason it ends on is the backend's", async (t) => {
  const dir = planned(t);
  const run = await runJob({ dir, backend: flaky(dir, { on: 'scene-01', times: 5 }) });

  assert.equal(run.profile, 'low-memory');
  assert.equal(run.state, 'failed');

  const entries = readLog({ dir, job: 'generate' });
  const retries = entries.filter((entry) => entry.event === 'retried');
  assert.equal(retries.length, 1, 'low-memory tries twice, so it retries once');
  assert.match(retries[0].detail, /^attempt 1 of 2: /);

  const [refused] = entries.filter((entry) => entry.event === 'failed');
  assert.equal(refused.subject, 'scene-01');
  assert.match(refused.detail, /the model ran out of memory/, 'the reason is in the log, which is what the doc promises');

  const record = readJob({ dir, job: 'generate' });
  assert.equal(record.steps.find((step) => step.id === 'scene-01').state, 'failed');
  assert.equal(record.steps.find((step) => step.id === 'scene-02').state, 'done', 'one refused scene does not lose the run');
});
test('two GPU-heavy jobs cannot start at once under low-memory, and the lock is gone when the run ends', async (t) => {
  const dir = planned(t);

  // Both runs are asked for before either finishes, which is the moment two callers really contend:
  // the first has taken the machine and marked nothing yet, so the second still sees work to do.
  const first = runJob({ dir, backend: createMockBackend({ dir }) });
  const second = runJob({ dir, backend: createMockBackend({ dir }), job: 'take-2' });

  await assert.rejects(
    () => second,
    (error) =>
      error instanceof ProfileError && error.message.includes(SLOT_FILE) && error.message.includes('"generate"'),
    'a second job is refused by name, with the lock to look at',
  );
  assert.equal(existsSync(join(dir, 'jobs', 'take-2.yaml')), false, 'a refused job leaves no record to resume');

  assert.equal((await first).state, 'complete');
  assert.equal(readSlot({ dir }), null, 'the lock is released when the run ends');

  for (const id of ['scene-01', 'scene-02']) updateScene(dir, id, { 'visual.status': 'stale' });

  const later = await runJob({ dir, backend: createMockBackend({ dir }), job: 'take-2' });
  assert.equal(later.state, 'complete', 'the machine is free again');
  assert.equal(readSlot({ dir }), null);
});

test('a lock a killed process left behind is stale when the record it names has closed', (t) => {
  const dir = planned(t);
  const profile = resolveProfile('low-memory');
  mkdirSync(join(dir, 'jobs'), { recursive: true });
  writeFileSync(join(dir, 'jobs', 'gpu.lock'), 'generate\n');

  assert.throws(
    () => acquireSlot({ dir, job: 'take-2', profile }),
    (error) => error instanceof ProfileError && /cancel that job or wait for it to finish/.test(error.message),
    'a job that is still running holds the machine',
  );

  assert.deepEqual(acquireSlot({ dir, job: 'take-2', profile, stale: ['generate'] }).jobs, ['take-2']);

  const again = acquireSlot({ dir, job: 'take-2', profile });
  assert.deepEqual(again.jobs, ['take-2'], 'a job takes its own name back rather than listing it twice');

  assert.equal(again.release(), true);
  assert.equal(readSlot({ dir }), null, 'the last job out leaves no lock behind');
  assert.equal(releaseSlot({ dir, job: 'take-2' }), false, 'nothing to release is not an error');
});

test('a resumed run appends to the lines already there, and a log that will not read names the line', async (t) => {
  const dir = planned(t);
  mkdirSync(join(dir, LOG_DIRECTORY), { recursive: true });
  writeFileSync(join(dir, LOG_DIRECTORY, 'generate.log'), 'this is not a line\n');

  assert.throws(
    () => readLog({ dir, job: 'generate' }),
    (error) => error instanceof LogError && /^logs\/generate\.log: line 1: /.test(error.message),
    'a line a reader cannot place is refused, not skipped',
  );

  rmSync(join(dir, LOG_DIRECTORY, 'generate.log'));

  await runJob({ dir, backend: createMockBackend({ dir }) });
  const again = await runJob({ dir, backend: createMockBackend({ dir }) });

  assert.equal(again.state, 'complete');
  assert.equal(again.slot, null, 'a job with nothing owed asks no model for the machine');

  const entries = readLog({ dir, job: 'generate' });
  assert.deepEqual(
    entries.map((entry) => entry.seq),
    [1, 2, 3, 4, 5, 6, 7, 8],
    'the number continues where the last run stopped',
  );
  assert.deepEqual(entries.slice(6).map((entry) => [entry.event, entry.subject, entry.detail]), [
    ['opened', 'low-memory', 'nothing owed'],
    ['closed', 'complete', 'nothing owed'],
  ]);
});



// The retro ledger, published. The fold that counts recurrences lives in a profile outside every
// clone, so the rows this tree wrote are tracked in `docs/retro-ledger.jsonl` and held by
// `scripts/retro-check.mjs` - the spine's rules, run against the file rather than against a memory.
// A repeated id is the case that matters: the fold keys on it, so a second row under one id is a
// record the summary counts twice, which is how a class looked closed while it was still open.

test('the published retro ledger is green, and a repeated id turns the check red', () => {
  const ledger = readFileSync(join(ROOT, 'docs', 'retro-ledger.jsonl'), 'utf8');
  const green = checkLedger(ledger);
  assert.deepEqual(green.findings, [], 'the published ledger holds the spine');
  assert.ok(green.rows > 0, 'the ledger carries rows');

  const rows = ledger.split('\n').filter((line) => line.trim() !== '');
  const repeated = `${rows.join('\n')}\n${rows[0]}\n`;
  const red = checkLedger(repeated);
  assert.equal(red.findings.length, 1, 'one row, one finding');
  assert.match(red.findings[0].why, /^id already read at line 1$/, 'the finding names the first line');
  assert.equal(red.findings[0].id, JSON.parse(rows[0]).id, 'and the id it repeats');

  const sparse = checkLedger('{"v":1,"event":"occurrence","id":"RET-1","at":"2026-12-31T00:00:00.000Z"}\n');
  assert.deepEqual(
    sparse.findings.map((finding) => finding.why),
    ['no class', 'an occurrence says no what', 'an occurrence carries no evidence'],
    'a row missing what the fold reads is named field by field',
  );
});

test('the retro checker runs as a command over this tree', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-retro-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const copy = join(dir, 'retro-ledger.jsonl');
  writeFileSync(copy, readFileSync(join(ROOT, 'docs', 'retro-ledger.jsonl')));

  const ok = spawnSync(process.execPath, [join(ROOT, 'scripts', 'retro-check.mjs'), '--file', copy], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /^ok\s+read \d+ row\(s\), \d+ id\(s\), from docs\/retro-ledger\.jsonl$/m);

  writeFileSync(copy, `${readFileSync(copy, 'utf8')}${readFileSync(join(ROOT, 'docs', 'retro-ledger.jsonl'), 'utf8').split('\n')[0]}\n`);
  const no = spawnSync(process.execPath, [join(ROOT, 'scripts', 'retro-check.mjs'), '--file', copy], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(no.status, 1, 'a repeated id exits 1');
  assert.match(no.stderr, /id already read at line 1/);
});

// A verify that dies on its own text is not a failing step. The `cmd` class recurred 100 times after
// its closure, and every row is a command that could not start rather than a work that was never
// there; `scripts/verify-lint.mjs` refuses the three shapes this tree's own rows name.

/**
 * The show is a maintainer's local record, excluded from git on purpose, so a clone never has it.
 * The two tests that read it skip for that reason rather than fail, the way a missing `ffmpeg`
 * skips, and the reason says what the clone can still prove: every tracked test file.
 */
function showIsPresent(t) {
  if (existsSync(join(ROOT, '.rundown'))) return true;
  t.skip('no local step record in this clone, so the pages are unread and the tracked tests stand as the proof');
  return false;
}

test('every Verify: line in the show can start, and a climb out of the tree is refused', (t) => {
  if (!showIsPresent(t)) return;
  const show = pages(join(ROOT, '.rundown'));
  assert.ok(show.length > 100, `the show carries the step pages: ${show.length}`);
  const green = checkVerifies(show);
  assert.deepEqual(green.findings, [], 'every verify this tree carries can start');
  assert.equal(green.lines, show.length, 'one verify per step page, and each was read');

  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-verify-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const fixture = join(dir, 'steps');
  mkdirSync(fixture, { recursive: true });
  writeFileSync(join(fixture, '01-a-step.md'), '# A step\n\nVerify: cd ..\\test && node --test package.test.js\n');  writeFileSync(join(fixture, '02-another.md'), '# Another\n\nVerify: node --test bin/clipspindle.js\n');

  const red = checkVerifies(pages(fixture));
  assert.equal(red.findings.length, 1, 'one refusal, for the one line that cannot start');
  assert.match(red.findings[0].step, /steps\/01-a-step\.md$/);
  assert.match(red.findings[0].why, /^names a directory outside the tree: \.\.\\test$/);
  assert.equal(why('node --test test/no-such-file.test.js'), 'names a file the tree does not carry: test/no-such-file.test.js');
  assert.equal(why('node --test test/package.test.js'), null, 'a tracked test file starts');
  assert.equal(why('node .clipspindle-local\\scripts\\gate.mjs'), null, 'and a verify may name a local tool');
});

test('the verify linter runs as a command over this show', (t) => {
  if (!showIsPresent(t)) return;
  const ok = spawnSync(process.execPath, [join(ROOT, 'scripts', 'verify-lint.mjs')], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /^ok\s+\d+ Verify: line\(s\) over \d+ step page\(s\) can start$/m);

  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-verify-cmd-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, '01-a-step.md'), '# A step\n\nVerify: cd test\n');  const no = spawnSync(process.execPath, [join(ROOT, 'scripts', 'verify-lint.mjs'), '--show', dir], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(no.status, 1, 'a verify that cannot start exits 1');
  assert.match(no.stderr, /no\s+\S*01-a-step\.md:3: a bare `cd`/);
});

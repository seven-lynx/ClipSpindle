// The record a run leaves behind (`src/jobs.js`): what produced each asset, and the step a resume
// starts from. The fixtures are projects `init` wrote and `plan` planned, the way
// `test/generate.test.js` builds them, filled by the mock backend - so a step's settings, seed and
// asset are the ones the tool really writes. A scene that fails, a run that is cancelled and a
// backend that falls over with an error it never named are states a real model reaches on a machine
// nobody runs a test on.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { BACKEND_METHODS, BackendError, CancelledError } from '../src/backends/index.js';
import { createMockBackend } from '../src/backends/mock.js';
import { settingsFor } from '../src/generate.js';
import { initProject } from '../src/init.js';
import {
  DEFAULT_JOB,
  JOB_DIRECTORY,
  JOB_ID,
  JOB_STATES,
  JobError,
  STEP_STATES,
  describeStep,
  keepTake,
  nextSteps,
  openJob,
  readJob,
  runJob,
  seedFor,
} from '../src/jobs.js';
import { cancelRequested, requestCancel } from '../src/jobs/cancel.js';
import { readLog } from '../src/logs.js';
import { planProject } from '../src/planner.js';
import { acquireSlot, readSlot } from '../src/profiles.js';
import { readProject } from '../src/project.js';
import { updateScene } from '../src/storyboard.js';

/** A temporary directory, removed when the test ends. */
function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-jobs-'));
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
 * A project `init` wrote and `plan` planned: `scene-01` and `scene-02` are `generated_video`, and
 * `scene-03` is the closing `title_card` - the scene a job must not hold a step for.
 */
function planned(t) {
  const dir = initProject({ name: 'spring-launch', cwd: workspace(t), template: 'product-ad' }).dir;
  writeFileSync(join(dir, 'brief.md'), BRIEF);
  // The template seeded a storyboard; the plan this test wants is the one that replaces it.
  planProject({ dir, overwrite: true });

  // The fixture states the one-take profile it was written against; `quality(t)` asks for the other.
  const path = join(dir, 'project.yaml');
  writeFileSync(path, readFileSync(path, 'utf8').replace(/^(  profile:).*$/m, '$1 low-memory'));
  return dir;
}

/** One scene as the storyboard records it, by id. */
function sceneOf(dir, id) {
  const { storyboard } = readProject(dir);
  const found = storyboard.scenes.find((each) => each.id === id);
  assert.ok(found !== undefined, `the storyboard holds ${id}`);
  return found;
}

/** The settings a step records: what the project states, and the seed the job chose. */
function expectedSettings(project, scene, job) {
  const settings = {};
  for (const [key, value] of Object.entries(settingsFor(project, scene))) {
    if (value !== null) settings[key] = value;
  }
  settings.seed = seedFor(job, scene.id);
  return settings;
}

/** A backend that logs the calls a run makes, wrapping one that really answers them. */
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

/**
 * The mock, with one scene answering something other than an asset: the error to throw is whatever
 * the test staged, so a refusal and a stop are the same shape from the outside.
 */
function staged(options, { on = 'scene-02', fail }) {
  const mock = createMockBackend(options);

  return {
    ...mock,
    run: async (task, progress) => {
      if (task.scene.id === on) throw fail(task);
      return mock.run(task, progress);
    },
  };
}

/** The mock, logging each `run` as `scene/take` so a resume can be read off the calls it makes. */
function shootLog(dir) {
  const mock = createMockBackend({ dir });
  const seen = [];

  return {
    backend: {
      ...mock,
      run: async (task, progress) => {
        const take = Number.isInteger(task?.settings?.take) ? `/${task.settings.take}` : '';
        seen.push(`${task.scene.id}${take}`);
        return mock.run(task, progress);
      },
    },
    seen,
  };
}

test('the record lives under jobs/, and its two lists are closed', () => {
  assert.equal(JOB_DIRECTORY, 'jobs');
  assert.equal(DEFAULT_JOB, 'generate');
  assert.deepEqual(STEP_STATES, ['pending', 'done', 'failed'], 'the three states a resume reads');
  assert.deepEqual(JOB_STATES, ['running', 'complete', 'failed', 'cancelled']);

  for (const list of [STEP_STATES, JOB_STATES]) {
    assert.ok(Object.isFrozen(list), 'a caller cannot append a name to the list');
    assert.equal(new Set(list).size, list.length, 'no name is listed twice');
    for (const name of list) assert.match(name, /^[a-z][a-z0-9_]*$/, `${name} is snake_case`);
  }

  for (const name of ['generate', 'take-2', 'spring_launch']) assert.match(name, JOB_ID);
  for (const name of ['../escape', 'a/b', 'scene.01', '']) {
    assert.doesNotMatch(name, JOB_ID, `${JSON.stringify(name)} is not a file name`);
  }
});

test("the seed is the job's: the same job and scene always ask for the same asset", () => {
  assert.equal(seedFor('generate', 'scene-01'), seedFor('generate', 'scene-01'), 'a re-run asks for the same asset');

  for (const [job, id] of [['generate', 'scene-01'], ['generate', 'scene-02'], ['take-2', 'scene-01']]) {
    const seed = seedFor(job, id);
    assert.ok(
      Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff,
      `${job}/${id} is a 32-bit unsigned integer, not a float a backend cannot use`,
    );
  }

  assert.notEqual(seedFor('generate', 'scene-01'), seedFor('generate', 'scene-02'), 'a different scene is a different asset');
  assert.notEqual(seedFor('generate', 'scene-01'), seedFor('take-2', 'scene-01'), 'a second attempt is a second seed');
});

test('a run writes one step per scene a model makes, and each step names what produced its asset', async (t) => {
  const dir = planned(t);
  const { project } = readProject(dir);

  const run = await runJob({ dir, backend: createMockBackend({ dir }) });

  assert.equal(run.state, 'complete');
  assert.equal(run.resumed, false, 'nothing was there to resume');
  assert.equal(run.relative, 'jobs/generate.yaml');
  assert.equal(run.path, join(dir, 'jobs', 'generate.yaml'));
  assert.deepEqual(run.steps.map((step) => step.id), ['scene-01', 'scene-02'], 'the closing title card is not a step');

  const record = readJob({ dir, job: 'generate' });
  assert.equal(record.schema_version, 2);
  assert.equal(record.job, 'generate');
  assert.equal(record.state, 'complete');
  assert.deepEqual(record.steps, run.steps, 'the file reads back as the record the run reported');

  for (const step of record.steps) {
    const scene = sceneOf(dir, step.id);

    assert.equal(step.state, 'done');
    assert.equal(step.backend, 'mock');
    assert.equal(step.model, 'mock-video-1');
    assert.equal(step.software, 'unspecified', 'a backend with no version says so rather than inventing one');
    assert.equal(step.path, scene.visual.source, 'the record names the path the storyboard got');
    assert.ok(step.bytes > 0);
    assert.deepEqual(step.settings, expectedSettings(project, scene, 'generate'));
    assert.equal(step.reason, undefined, 'a step that made its asset has nothing to explain');
  }

  const written = readFileSync(join(dir, 'jobs', 'generate.yaml'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(written, /^  - id: scene-01$/m, 'the step is written where a person reads a list');
  assert.match(written, /^    state: done$/m);
  assert.match(written, new RegExp(`^      seed: ${seedFor('generate', 'scene-01')}$`, 'm'));
  assert.doesNotMatch(written, /null|undefined/, 'nothing absent is written as a word');
});

test('the seed a step records is the seed the backend was handed, so a second attempt is a different asset', async (t) => {
  const dir = planned(t);
  const asset = join(dir, 'assets', 'generated', 'scene-01.mp4');

  await runJob({ dir, backend: createMockBackend({ dir }) });
  const first = readFileSync(asset, 'utf8');

  assert.match(
    first,
    new RegExp(`^  seed: ${seedFor('generate', 'scene-01')}$`, 'm'),
    'the backend wrote the seed the job chose',
  );

  for (const id of ['scene-01', 'scene-02']) updateScene(dir, id, { 'visual.status': 'stale' });

  const second = await runJob({ dir, backend: createMockBackend({ dir }), job: 'take-2' });

  assert.equal(second.state, 'complete');
  assert.ok(existsSync(join(dir, 'jobs', 'take-2.yaml')), 'a second attempt is filed as its own job');
  assert.equal(readJob({ dir, job: 'generate' }).state, 'complete', 'the first record is left as it was');

  const after = readFileSync(asset, 'utf8');
  assert.notEqual(after, first, 'a different seed is a different asset');
  assert.match(after, new RegExp(`^  seed: ${seedFor('take-2', 'scene-01')}$`, 'm'));
});

test('a run hands its cost to the caller before it fills anything', async (t) => {
  const dir = planned(t);
  const { backend, calls } = recorded(createMockBackend({ dir }));
  const seen = [];

  const run = await runJob({ dir, backend, onCost: (cost) => seen.push({ cost, calls: [...calls] }) });

  assert.deepEqual(
    seen,
    [
      {
        cost: { duration_seconds: null, memory_mb: null, takes: 1, scenes: ['scene-01', 'scene-02'] },
        calls: ['inspect', 'estimate', 'estimate'],
      },
    ],
    'the total arrives before the model is loaded, before a step is filled and before a scene is touched',
  );
  assert.deepEqual(run.report.cost, seen[0].cost, 'and the report the caller prints carries the same numbers');
  assert.equal(run.state, 'complete', 'the run went on to fill the queue it had priced');
});

test('an interrupted run leaves the steps it finished, and a resume runs only the rest', async (t) => {
  const dir = planned(t);
  const asset = join(dir, 'assets', 'generated', 'scene-01.mp4');

  const fellOver = staged({ dir }, { fail: () => new TypeError('the runner fell over') });

  await assert.rejects(() => runJob({ dir, backend: fellOver }), /the runner fell over/);

  const interrupted = readJob({ dir, job: 'generate' });
  assert.equal(interrupted.state, 'running', 'a run that did not close its record says so');
  assert.deepEqual(
    interrupted.steps.map((step) => [step.id, step.state]),
    [
      ['scene-01', 'done'],
      ['scene-02', 'pending'],
    ],
    'the step that finished is on disk before the scene that did not',
  );
  assert.equal(interrupted.steps[0].path, 'assets/generated/scene-01.mp4');

  // A marker where the asset was: a resume that filled the scene again would overwrite it.
  writeFileSync(asset, 'a marker the resume must not overwrite');

  const { backend, calls } = recorded(createMockBackend({ dir }));
  const resumed = await runJob({ dir, backend });

  assert.equal(resumed.resumed, true);
  assert.deepEqual(calls.filter((call) => call.startsWith('run ')), ['run scene-02'], 'the finished scene is not made again');
  assert.equal(readFileSync(asset, 'utf8'), 'a marker the resume must not overwrite');
  assert.equal(resumed.state, 'complete');
  assert.deepEqual(resumed.steps.map((step) => step.state), ['done', 'done']);
});

test('a done step whose asset is gone is work again', async (t) => {
  const dir = planned(t);
  await runJob({ dir, backend: createMockBackend({ dir }) });

  const asset = join(dir, 'assets', 'generated', 'scene-02.mp4');
  rmSync(asset);

  const { backend, calls } = recorded(createMockBackend({ dir }));
  const resumed = await runJob({ dir, backend });

  assert.deepEqual(calls.filter((call) => call.startsWith('run ')), ['run scene-02'], 'only the scene whose file went');
  assert.ok(existsSync(asset), 'the asset is back');
  assert.equal(resumed.state, 'complete');
});

test('a cancelled run records the step it stopped on as pending, and the job as cancelled', async (t) => {
  const dir = planned(t);
  const stopped = staged({ dir }, { fail: () => new CancelledError('cancelled: scene-02 at 50% - nothing was written') });

  const run = await runJob({ dir, backend: stopped });

  assert.equal(run.state, 'cancelled');
  assert.equal(run.report.cancelled, true, 'a stop is reported rather than thrown');

  const record = readJob({ dir, job: 'generate' });
  assert.deepEqual(
    record.steps.map((step) => [step.id, step.state]),
    [
      ['scene-01', 'done'],
      ['scene-02', 'pending'],
    ],
    'nothing ran for the scene it stopped on, so nothing failed',
  );
  assert.equal(record.steps[1].path, undefined, 'a step nothing was written for names no asset');
});

test("a failed step records the backend's own reason, and a resume retries it", async (t) => {
  const dir = planned(t);
  const failing = staged({ dir }, { on: 'scene-01', fail: () => new BackendError('scene-01: the model ran out of memory') });

  const run = await runJob({ dir, backend: failing });

  assert.equal(run.state, 'failed');

  const record = readJob({ dir, job: 'generate' });
  const failed = record.steps.find((step) => step.id === 'scene-01');
  assert.equal(failed.state, 'failed');
  assert.equal(failed.reason, 'scene-01: the model ran out of memory', 'the reason is the backend\'s, not this module\'s');
  assert.equal(failed.path, undefined, 'a step that made nothing names no asset');
  assert.equal(
    record.steps.find((step) => step.id === 'scene-02').state,
    'done',
    'one refused scene does not lose the one the run went on to fill',
  );

  const resumed = await runJob({ dir, backend: createMockBackend({ dir }) });

  assert.equal(resumed.state, 'complete');
  assert.equal(
    readJob({ dir, job: 'generate' }).steps.find((step) => step.id === 'scene-01').state,
    'done',
    'a retried step is replaced, not appended',
  );
});

test('the steps still owed are the ones not done, and a done step whose file went is owed again', (t) => {
  const dir = workspace(t);
  mkdirSync(join(dir, 'assets'), { recursive: true });
  writeFileSync(join(dir, 'assets', 'made.mp4'), 'a placeholder, which is all this test needs it to be');

  const record = {
    job: 'generate',
    state: 'running',
    steps: [
      { id: 'scene-01', state: 'pending' },
      { id: 'scene-02', state: 'done', path: 'assets/made.mp4' },
      { id: 'scene-03', state: 'done', path: 'assets/gone.mp4' },
      { id: 'scene-04', state: 'failed', reason: 'the model said no' },
    ],
  };

  assert.deepEqual(nextSteps(record, dir).map((step) => step.id), ['scene-01', 'scene-03', 'scene-04'], 'in record order');
  assert.deepEqual(nextSteps({ steps: [] }, dir), [], 'a job that holds no step owes nothing');
});

test('a job refuses a storyboard nobody planned, a name that is not a file name, and a record that will not read', async (t) => {
  const unplanned = initProject({ name: 'no-plan', cwd: workspace(t) }).dir;

  assert.throws(
    () => openJob({ dir: unplanned }),
    (error) => error instanceof JobError && /storyboard\.yaml is not there/.test(error.message),
    'a job fills the scenes of a storyboard',
  );
  assert.equal(existsSync(join(unplanned, 'jobs')), false, 'a refusal writes no record');

  const dir = planned(t);
  await assert.rejects(() => runJob({ dir, job: '../escape', backend: createMockBackend({ dir }) }), TypeError);
  assert.throws(() => readJob({ dir, job: 'a/b' }), TypeError, 'a job name is a file name');
  assert.equal(readJob({ dir, job: 'never-ran' }), null, 'a project no run has filled has no record, and that is not a refusal');

  mkdirSync(join(dir, 'jobs'), { recursive: true });
  writeFileSync(join(dir, 'jobs', 'broken.yaml'), 'steps:\n');

  assert.throws(
    () => readJob({ dir, job: 'broken' }),
    (error) => error instanceof JobError && /^jobs\/broken\.yaml: line 1/.test(error.message),
    'a record that will not read is a refusal naming the file and the line',
  );
});

test('a project that states no settings records no invented ones', async (t) => {
  const dir = workspace(t);
  writeFileSync(join(dir, 'project.yaml'), 'schema_version: 1\ntitle: bare\n');
  writeFileSync(
    join(dir, 'storyboard.yaml'),
    [
      'schema_version: 1',
      'scenes:',
      '  - id: scene-01',
      '    duration_seconds: 5',
      '    visual:',
      '      type: generated_video',
      '      status: planned',
      '',
    ].join('\n'),
  );

  const run = await runJob({ dir, backend: createMockBackend({ dir }) });

  assert.equal(run.state, 'complete');
  const [step] = readJob({ dir, job: 'generate' }).steps;
  assert.deepEqual(
    step.settings,
    { duration_seconds: 5, seed: seedFor('generate', 'scene-01') },
    'no prompt, resolution, ratio, rate or profile nobody stated',
  );
});

test('a job with nothing to fill writes no record', async (t) => {
  const dir = workspace(t);
  writeFileSync(join(dir, 'project.yaml'), 'schema_version: 1\ntitle: cards\n');
  writeFileSync(
    join(dir, 'storyboard.yaml'),
    [
      'schema_version: 1',
      'scenes:',
      '  - id: scene-01',
      '    duration_seconds: 3',
      '    visual:',
      '      type: title_card',
      '      status: ready',
      '      source: assets/title.png',
      '',
    ].join('\n'),
  );

  const run = await runJob({ dir, backend: createMockBackend({ dir }) });

  assert.deepEqual(run.steps, [], 'a title card is placed, not generated');
  assert.equal(run.path, null);
  assert.equal(run.state, null, 'a record of nothing is not a record');
  assert.equal(existsSync(join(dir, 'jobs')), false, 'and the directory waits for the run that needs it');
});

// The record, the lock and the cancel marker are the three files a run leaves that nobody can type
// again from memory: a record a person half-wrote is a resume that starts in the wrong place, a lock
// half-written blocks the machine under a name nobody typed, and a marker half-written is a stop
// nobody asked for. Each is asked here the way `test/project.test.js` asks the writer - by making the
// write fail rather than by reading the code for it - with a directory wearing the temporary's name.

test('a record that cannot be written leaves the one the last step wrote', async (t) => {
  const dir = planned(t);
  await runJob({ dir, backend: createMockBackend({ dir }) });

  const path = join(dir, 'jobs', 'generate.yaml');
  const before = readFileSync(path);
  mkdirSync(`${path}.tmp`);

  assert.throws(() => openJob({ dir }), 'a directory is not a file to write through');

  assert.deepEqual(readFileSync(path), before, 'the record `job` reads is the one the run left');
  assert.deepEqual(
    readJob({ dir, job: 'generate' }).steps.map((step) => step.state),
    ['done', 'done'],
    'so a resume opens a record with the finished work still finished',
  );
});

test('a lock that cannot be written leaves the names the machine is holding', (t) => {
  const dir = workspace(t);
  const profile = { name: 'room-for-two', max_parallel_jobs: 2 };

  mkdirSync(join(dir, 'jobs'), { recursive: true });
  writeFileSync(join(dir, 'jobs', 'gpu.lock'), 'generate\n');
  mkdirSync(join(dir, 'jobs', 'gpu.lock.tmp'));

  assert.throws(() => acquireSlot({ dir, job: 'take-2', profile }), 'a directory is not a file to write through');

  assert.deepEqual(readSlot({ dir }).jobs, ['generate'], 'the machine is still held by the job that took it');
  assert.equal(readFileSync(join(dir, 'jobs', 'gpu.lock'), 'utf8'), 'generate\n', 'and not by a name cut in half');
});

test('a cancel request that cannot be written leaves no marker to honour', (t) => {
  const dir = workspace(t);
  mkdirSync(join(dir, 'jobs', 'generate.cancel.tmp'), { recursive: true });

  assert.throws(() => requestCancel({ dir, job: 'generate' }), 'a directory is not a file to write through');

  assert.equal(cancelRequested({ dir, job: 'generate' }), false, 'a run that looks for a stop finds none');
});

/** The same project under the profile that shoots rather than rolls: `quality`, at four takes. */
function quality(t) {
  const dir = planned(t);
  const text = readFileSync(join(dir, 'project.yaml'), 'utf8');
  writeFileSync(join(dir, 'project.yaml'), text.replace('low-memory', 'quality'));
  return dir;
}

// A take is one shooting of one scene under its own seed, and four shootings are the comparison a
// person keeps one take out of. The record is where the four are named: each take's seed, file,
// size and the seconds it spent - so a night's work reads back as four lines beside the step, and
// none of the four is deleted for nobody having watched them yet.
test('a quality run shoots four takes of each scene, and the record says what each cost', async (t) => {
  const dir = quality(t);

  const run = await runJob({ dir, backend: createMockBackend({ dir }) });
  assert.equal(run.profile, 'quality');
  assert.equal(run.state, 'complete');

  const record = readJob({ dir, job: 'generate' });
  for (const step of record.steps) {
    assert.equal(step.state, 'done');
    assert.deepEqual(step.takes.map((entry) => entry.take), [1, 2, 3, 4], 'four shootings in the record');

    for (const entry of step.takes) {
      assert.match(
        entry.path,
        new RegExp(`^assets/generated/${step.id}\\.${entry.take}\\.mp4$`),
        'each take lands beside the others, named by its number',
      );
      assert.ok(entry.bytes > 0, 'and every one of them landed');
      assert.ok(Number.isFinite(entry.seconds) && entry.seconds >= 0, 'the seconds it spent are in the line');
      assert.ok(
        existsSync(join(dir, 'assets', 'generated', `${step.id}.${entry.take}.mp4`)),
        'nothing of the four is deleted',
      );
    }

    assert.equal(step.path, step.takes[0].path, 'the step names the first take until a person keeps another');
    assert.equal(step.kept, undefined, 'nobody has chosen, so the record says nothing');
    assert.equal(step.settings.seed, seedFor('generate', step.id), 'take one is the shot a run without takes asks for');
    assert.equal(step.takes[1].seed, seedFor('generate', `${step.id}/2`), 'take two is the same hash of job/scene/2');
  }

  const source = readProject(dir).storyboard.scenes[0].visual.source;
  assert.equal(source, 'assets/generated/scene-01.1.mp4', 'the storyboard points at the default candidate');
});

test('the same prompt and take count reproduce the same four clips', async (t) => {
  const a = quality(t);
  const b = quality(t);

  await runJob({ dir: a, backend: createMockBackend({ dir: a }) });
  await runJob({ dir: b, backend: createMockBackend({ dir: b }) });

  const seeds = (dir) => readJob({ dir, job: 'generate' }).steps.map((step) => step.takes.map((entry) => entry.seed));
  assert.deepEqual(seeds(a), seeds(b), 'the fifth run of them is the same four');

  for (const id of ['scene-01', 'scene-02']) {
    for (const take of [1, 2, 3, 4]) {
      const name = join('assets', 'generated', `${id}.${take}.mp4`);
      assert.deepEqual(readFileSync(join(a, name)), readFileSync(join(b, name)), `${name} is the same clip`);
    }
  }
});

test('a run killed between takes resumes the rest, never the finished ones, and leaves the lock released', async (t) => {
  const dir = quality(t);
  const base = createMockBackend({ dir });
  const dying = {
    ...base,
    run: async (task, progress) => {
      if (task.scene.id === 'scene-01' && task.settings.take === 2) throw new TypeError('the process fell over');
      return base.run(task, progress);
    },
  };

  await assert.rejects(() => runJob({ dir, backend: dying }), /the process fell over/);

  const interrupted = readJob({ dir, job: 'generate' });
  assert.equal(interrupted.state, 'running', 'a killed run left its record open');
  const [first] = interrupted.steps;
  assert.equal(first.state, 'pending', 'a step partway through its takes is not done');
  assert.deepEqual(first.takes.map((entry) => entry.take), [1], 'the take that landed is on the record');
  assert.equal(readSlot({ dir }), null, 'the lock is released even when the run fell over');
  assert.equal(sceneOf(dir, 'scene-01').visual.status, 'generating', 'the killed run left the scene generating');

  const marker = join(dir, 'assets', 'generated', 'scene-01.1.mp4');
  writeFileSync(marker, 'a marker the resume must not overwrite');
  const { backend, seen } = shootLog(dir);
  const resumed = await runJob({ dir, backend });

  assert.equal(resumed.state, 'complete');
  assert.deepEqual(
    seen,
    [
      'scene-01/2',
      'scene-01/3',
      'scene-01/4',
      'scene-02/1',
      'scene-02/2',
      'scene-02/3',
      'scene-02/4',
    ],
    'finished takes are not shot again; the queued scene and the rest of the takes are',
  );
  assert.equal(readFileSync(marker, 'utf8'), 'a marker the resume must not overwrite');
  assert.equal(readSlot({ dir }), null, 'and the resumed run leaves the lock released');
  for (const step of readJob({ dir, job: 'generate' }).steps) {
    assert.equal(step.state, 'done');
    assert.deepEqual(step.takes.map((entry) => entry.take), [1, 2, 3, 4]);
  }
});

test('a cancel between takes keeps the takes that landed, and the resume shoots only the rest', async (t) => {
  const dir = quality(t);
  const base = createMockBackend({ dir });
  const stopping = {
    ...base,
    run: async (task, progress) => {
      if (task.scene.id === 'scene-01' && task.settings.take === 3) {
        throw new CancelledError('cancelled: scene-01 at 50% - nothing was written');
      }
      return base.run(task, progress);
    },
  };

  const run = await runJob({ dir, backend: stopping });

  assert.equal(run.state, 'cancelled');
  const step = readJob({ dir, job: 'generate' }).steps.find((entry) => entry.id === 'scene-01');
  assert.equal(step.state, 'pending');
  assert.deepEqual(step.takes.map((entry) => entry.take), [1, 2], 'the takes before the stop are kept');
  assert.equal(readSlot({ dir }), null, 'a stop leaves the lock released');

  const marker = join(dir, 'assets', 'generated', 'scene-01.2.mp4');
  writeFileSync(marker, 'a marker the resume must not overwrite');
  const { backend, seen } = shootLog(dir);
  const resumed = await runJob({ dir, backend });

  assert.equal(resumed.state, 'complete');
  assert.deepEqual(seen, [
    'scene-01/3',
    'scene-01/4',
    'scene-02/1',
    'scene-02/2',
    'scene-02/3',
    'scene-02/4',
  ]);
  assert.equal(readFileSync(marker, 'utf8'), 'a marker the resume must not overwrite');
});

test('a scene that keeps failing is written down, the night goes on, and a resume does not repeat its finished takes', async (t) => {
  const dir = quality(t);
  const base = createMockBackend({ dir });
  const refused = {
    ...base,
    run: async (task, progress) => {
      if (task.scene.id === 'scene-01' && task.settings.take === 2) {
        throw new BackendError('scene-01: the model ran out of memory');
      }
      return base.run(task, progress);
    },
  };

  const run = await runJob({ dir, backend: refused });

  assert.equal(run.state, 'failed');
  const record = readJob({ dir, job: 'generate' });
  const [first, second] = record.steps;
  assert.equal(first.state, 'failed');
  assert.equal(first.reason, 'scene-01: the model ran out of memory');
  assert.deepEqual(first.takes.map((entry) => entry.take), [1], 'the take already landed stays');
  assert.equal(second.state, 'done');
  assert.deepEqual(second.takes.map((entry) => entry.take), [1, 2, 3, 4], 'the night went on to the next scene');
  const retries = readLog({ dir, job: 'generate' }).filter(
    (entry) => entry.event === 'retried' && entry.subject === 'scene-01',
  );
  assert.equal(retries.length, 3, 'quality has four attempts, so the second take was tried four times');
  assert.equal(readSlot({ dir }), null, 'a failed scene leaves the lock released');

  const marker = join(dir, 'assets', 'generated', 'scene-01.1.mp4');
  writeFileSync(marker, 'a marker the resume must not overwrite');
  const { backend, seen } = shootLog(dir);
  const resumed = await runJob({ dir, backend });

  assert.equal(resumed.state, 'complete');
  assert.deepEqual(
    seen,
    ['scene-01/2', 'scene-01/3', 'scene-01/4'],
    'the failed scene resumes at the take it stopped on; the finished scene is left alone',
  );
  assert.equal(readFileSync(marker, 'utf8'), 'a marker the resume must not overwrite');
});

test('keepTake names one shooting: the scene points at it, the record keeps the number, the bytes are approved', async (t) => {
  const dir = quality(t);
  await runJob({ dir, backend: createMockBackend({ dir }) });

  const file = join(dir, 'assets', 'generated', 'scene-01.3.mp4');
  const kept = keepTake({ dir, scene: 'scene-01', take: 3 });

  assert.equal(kept.approval.bytes, statSync(file).size, "the size is the kept take's");
  assert.equal(
    kept.approval.digest,
    `sha256:${createHash('sha256').update(readFileSync(file)).digest('hex')}`,
    "the digest is of the kept take's bytes",
  );

  const scene = readProject(dir).storyboard.scenes[0];
  assert.equal(scene.visual.source, 'assets/generated/scene-01.3.mp4', 'the scene moved to the named file');
  assert.equal(scene.visual.status, 'ready');

  const step = readJob({ dir, job: 'generate' }).steps.find((entry) => entry.id === 'scene-01');
  assert.equal(step.kept, 3, 'the record says which one');
  assert.equal(step.path, 'assets/generated/scene-01.3.mp4', "and names it as the step's asset");
  assert.equal(step.takes.length, 4, 'the rest stay: a take not kept is the comparison the next prompt reads');
});

test('keepTake refuses a take the run never wrote, a scene the job never held, and a run that shot one', async (t) => {
  const dir = quality(t);
  await runJob({ dir, backend: createMockBackend({ dir }) });

  assert.throws(() => keepTake({ dir, scene: 'scene-01', take: 9 }), (error) => {
    assert.ok(error instanceof JobError);
    assert.match(error.message, /has no take 9 - the takes it wrote are 1, 2, 3, 4/);
    return true;
  });

  assert.throws(
    () => keepTake({ dir, scene: 'scene-07', take: 1 }),
    (error) => error instanceof JobError && /has no step "scene-07"/.test(error.message),
    'a scene the record holds no step for is named as one',
  );

  const plain = planned(t);
  await runJob({ dir: plain, backend: createMockBackend({ dir: plain }) });
  assert.throws(
    () => keepTake({ dir: plain, scene: 'scene-01', take: 1 }),
    (error) => error instanceof JobError && /shot no takes/.test(error.message),
    'a single shooting has nothing to keep out of',
  );

  assert.throws(() => keepTake({ dir, scene: 'scene-01', take: 1.5 }), TypeError, 'a half take is a caller bug');
});

// What a render spent and what it bought is a per-step record: seconds, the frames that came out,
// and the profile's steps, size and refine - so tomorrow's decision reads a measurement rather
// than a memory of one.
test('the record states what a render cost: seconds, frames, steps, size and refine', async (t) => {
  const dir = planned(t);
  const { project } = readProject(dir);
  await runJob({ dir, backend: createMockBackend({ dir }) });

  const record = readJob({ dir, job: 'generate' });
  const { storyboard } = readProject(dir);
  for (const step of record.steps) {
    const scene = storyboard.scenes.find((each) => each.id === step.id);
    assert.equal(typeof step.seconds, 'number', 'seconds spent is a measurement');
    assert.ok(step.seconds >= 0);
    assert.equal(
      step.frames,
      Math.round(scene.duration_seconds * project.output.fps),
      'frames are the scene at the project rate',
    );
    assert.equal(step.steps, 25, 'low-memory states its 25 steps');
    assert.equal(step.size, '480x848', 'and its frame size');
    assert.equal(step.refine, false, 'and that no refine pass ran');
    assert.equal(step.takes, undefined, 'one shooting is not a takes list');
    assert.equal(step.kept, undefined, 'and nothing was kept out of one');
  }
});

test('the record keeps the money a rented program reported beside its seconds', async (t) => {
  const dir = planned(t);
  const base = createMockBackend({ dir });
  const charging = {
    ...base,
    run: async (task, options) => ({
      ...(await base.run(task, options)),
      cost: { amount: 0.12, currency: 'USD' },
    }),
  };
  await runJob({ dir, backend: charging });

  const record = readJob({ dir, job: 'generate' });
  for (const step of record.steps) {
    assert.equal(step.cost, 0.12, 'the money the program reported is recorded');
    assert.equal(step.currency, 'USD', 'in the currency it named');
    assert.equal(typeof step.seconds, 'number', 'beside the seconds the run measured');
  }

  const plain = planned(t);
  await runJob({ dir: plain, backend: createMockBackend({ dir: plain }) });
  for (const step of readJob({ dir: plain, job: 'generate' }).steps) {
    assert.equal(step.cost, undefined, 'a program that named no price lands no money line');
    assert.equal(step.currency, undefined, 'and no currency line either');
  }
});

test('two runs under different profiles compare leaf by leaf in the record', async (t) => {
  const low = planned(t);
  const high = quality(t);
  await runJob({ dir: low, backend: createMockBackend({ dir: low }) });
  await runJob({ dir: high, backend: createMockBackend({ dir: high }) });

  const [once] = readJob({ dir: low, job: 'generate' }).steps;
  const [four] = readJob({ dir: high, job: 'generate' }).steps;

  assert.equal(once.steps, 25);
  assert.equal(four.steps, 50);
  assert.equal(once.size, '480x848');
  assert.equal(four.size, '704x1280');
  assert.equal(once.refine, false);
  assert.equal(four.refine, true);
  assert.equal(once.settings.interpolation, 1);
  assert.equal(four.settings.interpolation, 2);

  assert.equal(once.takes, undefined, 'low-memory shot one take, recorded as the single shot');
  assert.deepEqual(four.takes.map((entry) => entry.take), [1, 2, 3, 4], 'quality shot four');
  assert.equal(four.kept, undefined, 'the first take is the default until a person chooses');
  assert.equal(
    four.seconds,
    Math.round(four.takes.reduce((sum, entry) => sum + entry.seconds, 0) * 10) / 10,
    'the step seconds are the sum of the takes it made',
  );
  assert.ok(once.seconds >= 0 && four.seconds >= 0);
  assert.equal(once.frames, four.frames, 'the same scene at the same rate runs the same frame count');

  keepTake({ dir: high, scene: 'scene-01', take: 2 });
  const [kept] = readJob({ dir: high, job: 'generate' }).steps;
  assert.equal(kept.kept, 2, 'the record keeps the take a person chose');
  assert.equal(kept.takes.length, 4, 'beside every take made');
});

test('a step prints as one line of what it cost rather than its block', () => {
  const line = describeStep({
    id: 'scene-01',
    state: 'done',
    seconds: 2.4,
    frames: 61,
    steps: 50,
    size: '704x1280',
    refine: true,
    takes: [{ take: 1 }, { take: 2 }, { take: 3 }, { take: 4 }],
    kept: 2,
  });

  assert.equal(line, '2.4s, 4 takes, kept 2, 50 steps, 704x1280, refined, 61 frames');
  assert.equal(
    describeStep({ id: 'scene-01', state: 'done', seconds: 12.5, cost: 0.12, currency: 'USD' }),
    '12.5s, 0.12 USD',
    'the money reads beside the seconds',
  );
  assert.equal(describeStep({ id: 'scene-02', state: 'pending' }), null, 'an untouched step adds no line');
  assert.equal(describeStep(null), null, 'and nothing is not a step');
});

// The voice: the second program a project may name, driven the way a project drives it - a project
// that states `generation.voice`, and a program that turns one scene's words into one file.
//
// Nothing here needs a voice engine. The program is a script the test writes into the temporary
// project and runs with `process.execPath`, so a run is a real child process - spawned, retried,
// stopped - on every platform CI has, and what it writes is the words it was handed. The fixtures are
// projects `init` wrote, the same way `test/local-backend.test.js` builds them, so `assets/audio/` is
// the directory the tool really creates.
//
// The contract being tested is the one in the module header: two words filled once each, one file per
// narrated scene, a bound and a retry count taken from the block, and a stop that reaches the child.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

import { createMockBackend } from '../src/backends/mock.js';
import { GenerationError, generateProject } from '../src/generate.js';
import { initProject } from '../src/init.js';
import { runJob } from '../src/jobs.js';
import { readLog } from '../src/logs.js';
import { readProject } from '../src/project.js';
import {
  AUDIO_DIRECTORY,
  DEFAULT_VOICE_LIMIT_MS,
  VOICE_EXTENSION,
  VoiceError,
  audioFile,
  narratedScenes,
  speakScenes,
  voiceFor,
} from '../src/voice.js';

/** A temporary directory, removed when the test ends. */
function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-voice-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** A project `init` wrote, so `assets/audio/` is the directory the tool creates. */
const project = (t) => initProject({ name: 'spring-launch', cwd: workspace(t), template: 'product-ad' }).dir;

/** Put one file in the project, making the directories above it. */
function put(dir, rel, text) {
  const path = join(dir, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

/**
 * The project's `project.yaml` with a voice block in it.
 *
 * Inserted beside the settings `init` writes rather than appended, because `generation:` is one block
 * and a second one in the same file is a duplicate key the reader refuses. The anchor is asserted, so
 * a template that stops writing `max_parallel_jobs` fails here rather than in a voice test that
 * quietly ran with no block.
 */
function withVoice(dir, lines) {
  const path = join(dir, 'project.yaml');
  const text = readFileSync(path, 'utf8');
  const anchor = '  max_parallel_jobs: 1';

  assert.ok(text.includes(anchor), 'the project `init` wrote states its generation block as expected');
  writeFileSync(path, text.replace(anchor, `${lines}\n${anchor}`));
  return dir;
}

/** The block a project states for the program `made`, with the bounds a test wants to add. */
const voiceOf = (made, extra = []) =>
  [
    '  voice:',
    '    runtime:',
    `      command: ${JSON.stringify(made.command)}`,
    '      args:',
    ...made.args.map((arg) => `        - ${JSON.stringify(arg)}`),
    ...extra,
  ].join('\n');

let programs = 0;

/** A program the walk can run: a script written into the project, and the node that runs it. */
function program(dir, body, args = ['{text}', '{output}']) {
  programs += 1;
  const script = join(dir, `voice-${programs}.mjs`);
  writeFileSync(script, body);
  return { command: process.execPath, args: [script, ...args] };
}

/** What every fixture program starts with: the two words, as this project hands them. */
const PREAMBLE = [
  "import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';",
  "import { dirname } from 'node:path';",
  '',
  'const [, , text, output] = process.argv;',
  '',
].join('\n');

/**
 * A voice that works: it writes the file it was told to, and what it writes is the words it was told
 * - so a test can prove both words arrived in one argument each.
 */
const SPEAKS = `${PREAMBLE}
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, \`RIFF\${text}\`);
`;

/** A voice that refuses: a sentence of its own, and an exit code. */
const REFUSES = `${PREAMBLE}
process.stderr.write("the engine refused the words\\n");
process.exit(3);
`;

/**
 * A voice that refuses once and then works: the flag is the test's, and the program spends it.
 *
 * This is the one shape that proves a retry is a retry rather than a second scene, because the file
 * a person finally gets was written by an attempt after the first.
 */
const REFUSES_ONCE = (flag) => `${PREAMBLE}
if (existsSync(${JSON.stringify(flag)})) {
  rmSync(${JSON.stringify(flag)});
  process.stderr.write("the engine was not ready\\n");
  process.exit(4);
}
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, \`RIFF\${text}\`);
`;

/** A voice that never answers while the flag is there: a program a stop has to reach. */
const HANGS = (flag) => `${PREAMBLE}
if (existsSync(${JSON.stringify(flag)})) {
  setInterval(() => {}, 1000);
} else {
  writeFileSync(output, \`RIFF\${text}\`);
}
`;

/** A storyboard with the words a test states, and a scene with nothing to say between the two. */
const STORYBOARD = (narration) =>
  [
    'schema_version: 2',
    'scenes:',
    '  - id: scene-01',
    '    duration_seconds: 4',
    `    narration: ${JSON.stringify(narration)}`,
    '    visual:',
    '      type: placeholder',
    '      status: planned',
    '  - id: scene-02',
    '    duration_seconds: 3',
    '    visual:',
    '      type: placeholder',
    '      status: planned',
    '  - id: scene-03',
    '    duration_seconds: 5',
    '    narration: "Try it today."',
    '    visual:',
    '      type: placeholder',
    '      status: planned',
    '',
  ].join('\n');

/** A project with a voice, a storyboard, and the program the block names. */
function voiced(t, { body = SPEAKS, extra = [], narration = 'Meet a clearer way to organize your work.' } = {}) {
  const dir = project(t);
  const made = program(dir, body);
  withVoice(dir, voiceOf(made, extra));
  put(dir, 'storyboard.yaml', STORYBOARD(narration));
  return { dir, made };
}

test('a narrated scene is spoken and a scene with nothing to say is not', async (t) => {
  const { dir } = voiced(t);
  const loaded = readProject(dir);

  const report = await speakScenes({ dir, project: loaded.project, storyboard: loaded.storyboard });

  assert.deepEqual(report.spoken.map((scene) => scene.id), ['scene-01', 'scene-03'], 'the scenes that state words');
  assert.deepEqual(report.spoken.map((scene) => scene.path), [audioFile('scene-01'), audioFile('scene-03')]);
  assert.ok(existsSync(join(dir, AUDIO_DIRECTORY, `scene-01.${VOICE_EXTENSION}`)));
  assert.equal(
    existsSync(join(dir, AUDIO_DIRECTORY, `scene-02.${VOICE_EXTENSION}`)),
    false,
    'a silent file and no file are the same to a renderer, and only one of them is honest',
  );
  assert.equal(report.attempts, 2, 'one program per scene, and no second try');
  assert.match(report.skipped.find((scene) => scene.id === 'scene-02').reason, /states no narration/);
});

test('each scene is handed its own words and its own file, in one argument each', async (t) => {
  const words = 'Say "hi"; it is fine.';
  const { dir } = voiced(t, { narration: words });
  const loaded = readProject(dir);

  await speakScenes({ dir, project: loaded.project, storyboard: loaded.storyboard });

  const written = readFileSync(join(dir, AUDIO_DIRECTORY, `scene-01.${VOICE_EXTENSION}`), 'utf8');
  assert.equal(
    written,
    `RIFF${words}`,
    'the quotes and the semicolon are the words rather than a second command, because no shell is started',
  );
});

test('a refused program is tried again the number of times the block states', async (t) => {
  const dir = project(t);
  const flag = join(dir, 'refuse-once.flag');
  writeFileSync(flag, '');
  const made = program(dir, REFUSES_ONCE(flag));
  withVoice(dir, voiceOf(made, ['    retries: 1']));
  put(dir, 'storyboard.yaml', STORYBOARD('Meet a clearer way to organize your work.'));

  const loaded = readProject(dir);
  const events = [];
  const report = await speakScenes({
    dir,
    project: loaded.project,
    storyboard: loaded.storyboard,
    onEvent: (event) => events.push(event.event),
  });

  assert.equal(existsSync(flag), false, 'the first attempt was the one that was refused');
  assert.deepEqual(report.spoken.map((scene) => scene.id), ['scene-01', 'scene-03'], 'and the second attempt spoke');
  assert.deepEqual(events.slice(0, 3), ['stepped', 'retried', 'done'], 'each try is a line of the log');
  assert.equal(report.attempts, 3, 'two for the refused scene, one for the scene after it');
});

test('a program that never answers is the run\'s refusal, naming the scene and the lines it printed', async (t) => {
  const { dir } = voiced(t, { body: REFUSES });
  const loaded = readProject(dir);

  await assert.rejects(
    () => speakScenes({ dir, project: loaded.project, storyboard: loaded.storyboard }),
    (error) => {
      assert.ok(error instanceof VoiceError, 'a refusal, not a crash');
      assert.match(error.message, /^scene-01: the program exited 3 - the engine refused the words$/);
      return true;
    },
  );
});

test('a voice a project cannot have leaves generate as a GenerationError', async (t) => {
  const { dir } = voiced(t, { body: REFUSES });
  const backend = createMockBackend({ dir });

  await assert.rejects(
    () => generateProject({ dir, backend }),
    (error) => {
      assert.ok(error instanceof GenerationError, 'one name for a run the project cannot have');
      assert.match(error.message, /scene-01: the program exited 3/);
      return true;
    },
  );
});

test('a program this machine does not have is refused once, before the first scene', async (t) => {
  const dir = project(t);
  withVoice(
    dir,
    [
      '  voice:',
      '    runtime:',
      '      command: "clipspindle-no-such-program"',
      '      args:',
      '        - "{text}"',
    ].join('\n'),
  );
  put(dir, 'storyboard.yaml', STORYBOARD('Meet a clearer way to organize your work.'));

  const loaded = readProject(dir);

  await assert.rejects(
    () => speakScenes({ dir, project: loaded.project, storyboard: loaded.storyboard }),
    (error) =>
      error instanceof VoiceError &&
      /no program "clipspindle-no-such-program" is on this machine/.test(error.message),
  );
});

test('a project that states no voice starts no program', async (t) => {
  const dir = project(t);
  put(dir, 'storyboard.yaml', STORYBOARD('Words a person will record.'));
  const loaded = readProject(dir);

  const report = await speakScenes({ dir, project: loaded.project, storyboard: loaded.storyboard });

  assert.equal(report.voice, null, 'a project written before the block existed has no voice to run');
  assert.deepEqual(report.spoken, []);
  assert.equal(existsSync(join(dir, AUDIO_DIRECTORY, `scene-01.${VOICE_EXTENSION}`)), false);
});

test('a stop reaches a program that is already speaking, and no partial audio is kept', async (t) => {
  const dir = project(t);
  const flag = join(dir, 'hang.flag');
  writeFileSync(flag, '');
  const made = program(dir, HANGS(flag));
  withVoice(dir, voiceOf(made, ['    timeout_ms: 30000']));
  put(dir, 'storyboard.yaml', STORYBOARD('Meet a clearer way to organize your work.'));

  const marker = join(dir, 'generate.cancel');
  const loaded = readProject(dir);
  const asked = { requested: () => existsSync(marker) };
  const later = setTimeout(() => writeFileSync(marker, 'cancel generate\n'), 300);

  try {
    const report = await speakScenes({
      dir,
      project: loaded.project,
      storyboard: loaded.storyboard,
      cancel: asked,
    });

    assert.equal(report.cancelled, true, 'the walk comes back stopped rather than failed');
    assert.match(report.skipped.find((scene) => scene.id === 'scene-01').reason, /^cancelled: scene-01/);
    assert.equal(
      existsSync(join(dir, AUDIO_DIRECTORY, `scene-01.${VOICE_EXTENSION}`)),
      false,
      'the program was killed before it wrote, so there is no half a sentence on disk',
    );
    assert.deepEqual(report.spoken, [], 'and nothing after it was started');
  } finally {
    clearTimeout(later);
    rmSync(flag, { force: true });
  }
});

test('a job writes the voice\'s tries into the log it already keeps', async (t) => {
  const dir = project(t);
  const flag = join(dir, 'refuse-once.flag');
  writeFileSync(flag, '');

  const made = program(dir, REFUSES_ONCE(flag));
  withVoice(dir, voiceOf(made, ['    retries: 1']));
  put(
    dir,
    'storyboard.yaml',
    [
      'schema_version: 2',
      'scenes:',
      '  - id: scene-01',
      '    duration_seconds: 4',
      '    narration: "Meet a clearer way to organize your work."',
      '    visual:',
      '      type: generated_video',
      '      prompt: "A bright workspace, slow push in"',
      '      status: planned',
      '',
    ].join('\n'),
  );

  const run = await runJob({ dir, backend: createMockBackend({ dir }) });

  const log = readLog({ dir, job: 'generate' });
  const retried = log.filter((entry) => entry.event === 'retried');

  assert.equal(retried.length, 1, 'one refused try, in the story the log already tells');
  assert.equal(retried[0].subject, 'scene-01');
  assert.match(retried[0].detail, /^attempt 2 of 2$/);
  assert.ok(
    log.some((entry) => entry.event === 'done' && entry.subject === 'scene-01'),
    'and the try that worked says what it wrote',
  );
  assert.deepEqual(run.report.voice.spoken.map((scene) => scene.id), ['scene-01']);
  assert.equal(run.state, 'complete', 'the job that spoke and drew is finished');
});

test('generate speaks the words of a project no model is asked for', async (t) => {
  // Every scene is a placeholder, so `selectScenes` owes no picture and the run returns early - and
  // the voice still runs, because a film of cards is spoken before it is drawn.
  const { dir } = voiced(t);
  const backend = createMockBackend({ dir });

  const report = await generateProject({ dir, backend });

  assert.deepEqual(report.scenes, [], 'no scene asked a model for anything');
  assert.deepEqual(report.voice.spoken.map((scene) => scene.id), ['scene-01', 'scene-03']);
  assert.equal(report.cancelled, false);
});

// The two readers under the walk, tested where a storyboard is the whole input: which scenes it takes,
// and what a block a run can use looks like once the defaults are in it.
test('the walk takes the scenes that state words, and the block is read with its bounds', () => {
  const storyboard = {
    scenes: [
      { id: 'scene-01', narration: '  Say this.  ', visual: { type: 'placeholder' } },
      { id: 'scene-02', narration: '   ', visual: { type: 'placeholder' } },
      { id: 'scene-03', visual: { type: 'placeholder' } },
    ],
  };

  const { work, skipped } = narratedScenes({ storyboard });

  assert.deepEqual(work, [{ id: 'scene-01', text: 'Say this.' }], 'the words are trimmed, and nothing else is taken');
  assert.deepEqual(skipped.map((scene) => scene.id), ['scene-02', 'scene-03']);

  const voice = voiceFor({
    generation: { voice: { runtime: { command: 'say', args: ['{text}', '{output}'] }, timeout_ms: 5000, retries: 2 } },
  });

  assert.deepEqual(voice, {
    command: 'say',
    args: ['{text}', '{output}'],
    timeout_ms: 5000,
    retries: 2,
  });

  assert.deepEqual(
    voiceFor({ generation: { voice: { runtime: { command: 'say', args: ['{output}'] } } } }),
    { command: 'say', args: ['{output}'], timeout_ms: DEFAULT_VOICE_LIMIT_MS, retries: 0 },
    'a block that states no bounds takes the hour a generator is held to and no second try',
  );

  assert.equal(voiceFor({}), null, 'no block is no voice');
  assert.throws(
    () => voiceFor({ generation: { voice: { runtime: { command: 'say' } } } }),
    (error) => error instanceof VoiceError && /names neither \{text\} nor \{output\}/.test(error.message),
  );
});

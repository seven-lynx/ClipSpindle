// The first release has to be one fact in more than one place, and the loop it promises has to run
// through the command line on real media. The version surfaces are read from the tracked files a
// reader meets; the loop is a local backend whose program writes a playable clip with ffmpeg, then
// generate, assemble, preview and export as a person would type them. On a machine with no ffmpeg
// the loop reports a skip and the gate still exits 0.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { initProject } from '../src/init.js';
import { planProject } from '../src/planner.js';
import { localFacts, releaseCheck } from '../scripts/release-check.mjs';
import { readStoryboardTree, updateScene } from '../src/storyboard.js';
import { toValue } from '../src/yaml.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BIN = join(ROOT, 'bin', 'clipspindle.js');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const PROGRAM = 'ffmpeg';
const PROBE = 'ffprobe';

/** The first line a program prints for `-version`, or `null` when this machine cannot run it. */
function versionOf(program) {
  const run = spawnSync(program, ['-version'], { encoding: 'utf8', windowsHide: true });
  if (run.error !== undefined || run.status !== 0) return null;
  return String(run.stdout ?? '').split('\n')[0].trim();
}

function installed(t) {
  for (const program of [PROGRAM, PROBE]) {
    if (versionOf(program) === null) {
      t.skip(`no ${program} on this machine, so the release loop is unproved here`);
      return false;
    }
  }
  return true;
}

function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-release-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function cli(args) {
  return spawnSync(process.execPath, [BIN, ...args], { cwd: ROOT, encoding: 'utf8', windowsHide: true });
}

function measured(file) {
  const run = spawnSync(
    PROBE,
    [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=avg_frame_rate:format=duration',
      '-of',
      'json',
      file,
    ],
    { encoding: 'utf8', windowsHide: true },
  );
  assert.equal(run.status, 0, `the probe read ${file} back: ${run.stderr}`);
  const probed = JSON.parse(run.stdout);
  const [numerator, denominator] = String(probed.streams[0].avg_frame_rate).split('/').map(Number);
  return { seconds: Number(probed.format.duration), rate: numerator / denominator };
}

/**
 * A local generator that writes a playable clip: the task names the output, duration, size and
 * rate, and ffmpeg's colour source honours all four without a model on this machine.
 */
const GENERATOR = [
  "import { spawnSync } from 'node:child_process';",
  "import { mkdirSync, readFileSync } from 'node:fs';",
  "import { dirname } from 'node:path';",
  "const task = JSON.parse(readFileSync(process.argv[2], 'utf8'));",
  'const { duration_seconds, resolution, fps } = task.settings;',
  'mkdirSync(dirname(task.output), { recursive: true });',
  "const made = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i',",
  '  `color=c=#123456:s=${resolution}:r=${fps}:d=${duration_seconds}`,',
  "  '-pix_fmt', 'yuv420p', '-y', task.output], { encoding: 'utf8', windowsHide: true });",
  'if (made.status !== 0) {',
  "  process.stderr.write(made.stderr || 'ffmpeg failed\\n');",
  '  process.exit(1);',
  '}',
  'console.log(JSON.stringify({ fraction: 0.5 }));',
  'console.log(JSON.stringify({ fraction: 1 }));',
  '',
].join('\n');

test('the release version agrees across the package, lock, changelog, README and guide', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/, 'the package states a semver version');
  assert.notEqual(pkg.version, '0.0.0', 'the first release has a version of its own');

  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, pkg.version, 'the lock states the package version');
  assert.equal(lock.packages?.['']?.version, pkg.version, 'and so does its root entry');

  const opened = /^## (\d+\.\d+\.\d+) — (\d{4}-\d{2}-\d{2})$/m.exec(read('CHANGELOG.md'));
  assert.ok(opened, 'the changelog opens a version with its date');
  assert.equal(opened[1], pkg.version, 'the changelog names the version the package states');

  assert.ok(read('README.md').includes(`v${pkg.version}`), 'the README names the tagged install');
  assert.ok(
    read('docs/user-guide.md').includes(`Version researched: ${pkg.version}`),
    'the user guide names the released version',
  );
});

test('the release notes state the version, the date, the install and the limits', () => {
  const pkg = JSON.parse(read('package.json'));
  const notes = read(`docs/release-notes/v${pkg.version}.md`);
  assert.match(
    notes,
    new RegExp(`^# ClipSpindle ${pkg.version.replace(/\./g, '\\.')}$`, 'm'),
    'the notes open on the version',
  );
  const opened = /^## \d+\.\d+\.\d+ \u2014 (\d{4}-\d{2}-\d{2})$/m.exec(read('CHANGELOG.md'));
  assert.ok(opened, 'the changelog opens the release with its date');
  assert.ok(
    notes.includes(`Released ${opened[1]}.`),
    'the notes carry the date the changelog gives the release',
  );
  assert.match(notes, /git checkout v\d+\.\d+\.\d+/, 'the notes carry the tagged install');
  assert.match(notes, /generation\.local/, 'the notes state what a local run needs');
  assert.match(notes, /mock/, 'the notes state what a mock asset is not');
  assert.ok(
    read('README.md').includes(`docs/release-notes/v${pkg.version}.md`),
    'the README links the notes',
  );
});

test('a local generation renders, previews and exports through the command line', async (t) => {
  if (!installed(t)) return;

  const dir = initProject({ name: 'release-proof', cwd: workspace(t), template: 'product-ad' }).dir;
  writeFileSync(
    join(dir, 'brief.md'),
    ['# Release proof', '', '## What this is', '', 'Meet a clearer way. Try it today.', ''].join('\n'),
  );
  planProject({ dir, overwrite: true });

  const ids = toValue(readStoryboardTree(dir).tree).scenes.map((scene) => scene.id);
  assert.equal(ids.length, 2, 'a two-sentence brief plans two scenes');
  for (const id of ids) updateScene(dir, id, { 'visual.type': 'generated_video', duration_seconds: 1 });

  const node = process.execPath.replace(/\\/g, '/');
  let project = readFileSync(join(dir, 'project.yaml'), 'utf8');
  assert.match(project, /^ {2}video_backend: local$/m, 'the template asks for the local backend');
  project = project.replace(
    /^ {2}video_backend: local$/m,
    [
      '  video_backend: local',
      '  local:',
      '    model:',
      '      name: release-proof',
      '      file: assets/models/release-proof.ckpt',
      '    runtime:',
      `      command: "${node}"`,
      '      args:',
      '        - "scripts/generate.mjs"',
    ].join('\n'),
  );
  project = project.replace(
    'require_approval_before_final_export: true',
    'require_approval_before_final_export: false',
  );
  // The proof is the pipeline, not the profile: one take names the file the assertions read.
  project = project.replace(/^(  profile:).*$/m, '$1 low-memory');
  writeFileSync(join(dir, 'project.yaml'), project);

  mkdirSync(join(dir, 'assets', 'models'), { recursive: true });
  writeFileSync(join(dir, 'assets', 'models', 'release-proof.ckpt'), 'weights');
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  writeFileSync(join(dir, 'scripts', 'generate.mjs'), GENERATOR);

  const generated = cli(['generate', dir, '--json']);
  assert.equal(generated.status, 0, `generate exited ${generated.status}: ${generated.stderr}`);
  const run = JSON.parse(generated.stdout);
  assert.equal(run.state, 'complete', 'the generation job finished');
  for (const id of ids) {
    const asset = join(dir, 'assets', 'generated', `${id}.mp4`);
    assert.ok(existsSync(asset), `the local program wrote ${id}.mp4`);
    assert.ok(statSync(asset).size > 0, 'and the clip holds bytes');
  }

  const assembled = cli(['assemble', dir]);
  assert.equal(assembled.status, 0, `assemble exited ${assembled.status}: ${assembled.stderr}`);
  assert.ok(existsSync(join(dir, 'edit', 'rough-cut.yaml')), 'assemble wrote the cut');

  const previewed = cli(['preview', dir, '--json']);
  assert.equal(previewed.status, 0, `preview exited ${previewed.status}: ${previewed.stderr}`);
  const preview = JSON.parse(previewed.stdout);
  const previewFile = join(dir, preview.relative);
  assert.ok(existsSync(previewFile), 'preview wrote edit/preview.mp4');
  assert.ok(measured(previewFile).seconds > 0, 'and the probe reads a film back');

  const exported = cli(['export', dir, '--json']);
  assert.equal(exported.status, 0, `export exited ${exported.status}: ${exported.stderr}`);
  const delivery = JSON.parse(exported.stdout);
  const exportFile = join(dir, delivery.relative);
  assert.ok(existsSync(exportFile), 'export wrote the delivery');
  assert.equal(delivery.record.duration_seconds, 2, 'the delivery record states the cut length');
  const version = JSON.parse(read('package.json')).version;
  assert.equal(delivery.record.software, `clipspindle ${version}`, 'the record names the release');

  const probed = measured(exportFile);
  assert.ok(Math.abs(probed.seconds - 2) <= 1 / probed.rate + 1e-9, 'the film lasts what the cut says');
});

// A release is a claim about a server, and the checks that read one read files. `release-check.mjs`
// folds the three facts a file states and the two only origin can answer. The local three are proved
// here on a fixture both ways; the remote pair is proved by what a clone with no `gh` reports, which
// is the half CI has, and the live run is the command a maintainer reads.

test('the release check reads the version, the heading and the notes off the tree', () => {
  const facts = localFacts(ROOT);
  assert.deepEqual(
    facts.map((fact) => fact.name),
    ['version', 'heading', 'notes'],
    'three local lines, in the order a reader meets them',
  );
  for (const fact of facts) {
    assert.equal(fact.state, 'ok', `${fact.name} reads clean here: ${fact.detail}`);
  }
});

test('a fixture whose package states a version the changelog does not head is red, naming both', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-release-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'docs', 'release-notes'), { recursive: true });
  for (const file of ['package.json', 'package-lock.json', 'CHANGELOG.md']) {
    writeFileSync(join(dir, file), read(file));
  }
  writeFileSync(join(dir, 'docs', 'release-notes', `v${JSON.parse(read('package.json')).version}.md`), read(`docs/release-notes/v${JSON.parse(read('package.json')).version}.md`));
  assert.equal(releaseCheck(dir, { offline: true }).code, 0, 'the same files in a tmpdir read clean');

  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  pkg.version = '0.2.0';
  writeFileSync(join(dir, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);

  const red = releaseCheck(dir, { offline: true });
  assert.equal(red.code, 1, 'a version the changelog does not head is a failure');
  const heading = red.lines.find((line) => line.includes('heading'));
  assert.match(heading, /0\.2\.0/, 'the line names the number the package states');
  assert.match(heading, /0\.1\.0/, 'and the one the changelog opens on');
  assert.match(red.lines.at(-1), /^release: \d+ check\(s\) failed/, 'the verdict says how many');
});

test('a clone with no gh reports the remote pair as skip, and the local three still decide', (t) => {
  // The check asks `gh --version` first; on a machine that has it, this test proves the shape of the
  // pair rather than the skip, because a skip invented on a machine that can reach origin is a lie.
  const result = releaseCheck(ROOT);
  assert.ok(result.lines.length >= 4, 'at least the local three and a verdict');
  for (const name of ['tag', 'page']) {
    const line = result.lines.find((entry) => entry.includes(` ${name} `));
    assert.ok(line !== undefined, `${name} is always printed, answered or skipped`);
    assert.match(line, /^(ok|fail|skip)\s/, `${name} states what it found`);
  }
  // The verdict says how many ran and how many were skipped, whichever machine asked. On one that
  // can reach origin the pair is answered; on a runner that ships `gh` and never logs it in, the pair
  // is skipped - and a verdict written as `run` alone was true only on the first kind of machine.
  assert.match(
    result.lines.at(-1),
    /^release: \d+ check\(s\) (?:run, \d+ skipped, all recorded|failed)/,
    'the verdict counts both',
  );
});

// A CI runner ships `gh` and does not log it in. The command then answers, and its answer is that it
// cannot ask origin - the same absence as a clone with no `gh`. Read as a fact about origin, that
// answer said `origin has no v0.1.0`, and every push was red on two runners for a check that had
// never been made. This pins the skip to the command's own words, so the shape cannot drift back.
test('a gh that cannot log in is a skip, not a claim that origin has no tag', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-release-gh-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  copyFileSync(join(ROOT, 'package.json'), join(dir, 'package.json'));
  copyFileSync(join(ROOT, 'package-lock.json'), join(dir, 'package-lock.json'));
  copyFileSync(join(ROOT, 'CHANGELOG.md'), join(dir, 'CHANGELOG.md'));
  mkdirSync(join(dir, 'docs', 'release-notes'), { recursive: true });
  copyFileSync(join(ROOT, 'docs', 'release-notes', 'v0.1.0.md'), join(dir, 'docs', 'release-notes', 'v0.1.0.md'));
  // Origin has to be a github.com URL, or the check skips before it ever asks `gh`.
  spawnSync('git', ['init', '--quiet'], { cwd: dir });
  spawnSync('git', ['remote', 'add', 'origin', 'https://github.com/seven-lynx/ClipSpindle.git'], { cwd: dir });

  // A program named `gh` that answers `--version` and refuses everything else, as a runner's does.
  const bin = join(dir, 'bin');
  mkdirSync(bin, { recursive: true });
  const script = join(bin, process.platform === 'win32' ? 'gh.cmd' : 'gh');
  const body = process.platform === 'win32'
    ? '@echo off\r\nif "%~1"=="--version" (echo gh version 2.0.0 & exit /b 0)\r\necho To get started with GitHub CLI, please run: gh auth login 1>&2\r\nexit /b 4\r\n'
    : '#!/bin/sh\nif [ "$1" = "--version" ]; then echo gh version 2.0.0; exit 0; fi\necho "To get started with GitHub CLI, please run: gh auth login" >&2\nexit 4\n';
  writeFileSync(script, body);
  chmodSync(script, 0o755);

  const before = process.env.PATH;
  process.env.PATH = `${bin}${delimiter}${before}`;
  t.after(() => {
    process.env.PATH = before;
  });

  const result = releaseCheck(dir);
  for (const name of ['tag', 'page']) {
    const line = result.lines.find((entry) => entry.includes(` ${name} `));
    assert.match(line, /^skip\s/, `${name} is skipped when gh cannot log in: ${line}`);
    assert.match(line, /not logged in/, 'and the reason says which absence it is');
  }
  assert.match(result.lines.at(-1), /^release: 3 check\(s\) run, 2 skipped, all recorded/, 'the local three still decide');
});

// A release note is a reader's document, and a sentence in it that the program contradicts is worse
// than no sentence: the v0.1.0 notes said a delivery is levelled to -14 LUFS while the shipped
// template's export prints `skipped: loudness`, and carried an "Added since the tag" section no
// reader of the tag can act on. The README said the template assembles "the four scenes" while
// `assemble` prints twelve. These are held to what the commands print.
test('the release notes and the README say what the program prints', () => {
  const notes = readFileSync(join(ROOT, 'docs', 'release-notes', 'v0.1.0.md'), 'utf8');
  assert.ok(!/Added since the tag/.test(notes), 'no section a reader of the tag cannot use');
  assert.match(notes, /skipped\b[\s\S]{0,80}loudness|loudness[\s\S]{0,80}skipped/, 'the loudness skip is stated');
  assert.match(notes, /Roll back: `git checkout v0\.1\.0 && npm ci`/, 'rollback is a command, not a wish');
  assert.match(notes, /nothing is code-signed/, 'the release says it is unsigned');
  assert.match(notes, /not applicable[\s\S]{0,120}auto-update feed/i, 'and that the updater feed is not applicable');

  const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
  assert.ok(!/the four scenes/.test(readme), 'the template is not described as four scenes');
  assert.match(readme, /12 scenes, 30s/, 'the README quotes what assemble prints');
  assert.match(readme, /Roll back\.\*\* `git checkout v0\.1\.0 && npm ci`/, 'the README carries rollback too');
  assert.match(readme, /the source, and nothing built from it/i, 'and says what the release is');
});

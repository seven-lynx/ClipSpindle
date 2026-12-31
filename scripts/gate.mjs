// The gate: the three checks a commit runs, stated once.
//
// The rules name them - the show cannot be committed, every commit lands in the changelog, the suite
// is green - and until this file existed they were three commands a person retyped from a rule file
// a clone does not carry. A gate re-derived each turn is a gate that drifts, and the drift is silent
// because the three commands still look alike.
//
// This file is published, so it names no tree a clone has not got. Two of the three checks are local
// tools, and their paths are not written here: the caller that has them names them, through the
// `tools` argument. A clone with neither gets `skip` and the reason, and only the checks that
// actually ran can turn the gate red. A green gate over a skipped check is a green gate over what
// was checked, which the line says.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { SHOW } from './verify-lint.mjs';

/** The tree the checks run in: the repository this file is committed to. */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * The checks, in the order the rules give them.
 *
 * `needs` is what has to be in the tree for the check to mean anything: a path the caller named, or
 * a tracked file. A check whose path was not named by the caller is skipped with that reason, and a
 * check whose tracked file is missing is skipped with the file. Either way the reason is printed
 * rather than remembered.
 */
export const CHECKS = Object.freeze([
  Object.freeze({ name: 'guard', why: 'the show cannot be committed', tool: 'guard' }),
  Object.freeze({ name: 'changelog', why: 'every commit lands in the changelog', tool: 'changelog' }),
  Object.freeze({ name: 'test', why: 'the suite is green', tool: null }),
]);

/** One line per check: what it did, and the line a reader compares. */
const line = (state, name, detail) => `${state.padEnd(4)} ${name.padEnd(10)} ${detail}`;

/**
 * Run one check. `test` goes through `npm test`, because that is the script a caller runs and a
 * second spelling of the suite would be a second thing to keep in step. The other two are programs
 * the caller names in `tools`, run with the working directory and the root pinned to this tree.
 *
 * `tools` is `{ guard, changelog }`, each a path or absent. The published script cannot know where a
 * local tool lives - that is the caller's tree - so it asks rather than guesses.
 */
function runCheck(check, root, { spawn = spawnSync, env = process.env, tools = {} } = {}) {
  if (check.tool === null) {
    if (!existsSync(path.join(root, 'package.json'))) {
      return { name: check.name, code: 0, skipped: true, detail: 'package.json not here' };
    }
    const result = spawn('npm', ['test', '--silent'], { cwd: root, encoding: 'utf8', shell: true });
    const code = result.status ?? 1;
    const tail = counts(result.stdout ?? '');
    return { name: check.name, code, skipped: false, detail: `exit ${code}${tail === '' ? '' : `  ${tail}`}` };
  }

  const tool = tools[check.tool];
  if (typeof tool !== 'string' || tool === '' || !existsSync(tool)) {
    return { name: check.name, code: 0, skipped: true, detail: `${check.name} has no script here` };
  }

  const result = spawn(process.execPath, [tool], {
    cwd: root,
    encoding: 'utf8',
    env: { ...env, RUNDOWN_ROOT: root },
  });
  const code = result.status ?? 1;
  return { name: check.name, code, skipped: false, detail: `exit ${code}` };
}

/** The pass/fail counts a suite printed, so a green line says how much green. */
export function counts(output) {
  const pass = /^\u2139 tests (\d+)$/m.exec(output) ?? /^# tests (\d+)$/m.exec(output);
  const fail = /^\u2139 fail (\d+)$/m.exec(output) ?? /^# fail (\d+)$/m.exec(output);
  if (pass === null && fail === null) return '';
  return `${pass?.[1] ?? '?'} pass, ${fail?.[1] ?? '?'} fail`;
}

/**
 * The gate. It runs every check rather than stopping at the first, because a commit that fixes one
 * thing and is told about the second in the next run is two turns for one answer; the exit code is
 * still decided by the first that failed.
 */
export function gate(root = ROOT, { spawn = spawnSync, tools = {} } = {}) {
  const results = CHECKS.map((check) => runCheck(check, root, { spawn, tools }));
  const lines = results.map((result) =>
    result.skipped
      ? line('skip', result.name, result.detail)
      : line(result.code === 0 ? 'ok' : 'no', result.name, result.detail),
  );
  const failed = results.filter((result) => !result.skipped && result.code !== 0);
  const ran = results.filter((result) => !result.skipped).length;
  const skipped = results.length - ran;
  const verdict =
    failed.length === 0
      ? `\ngate: ${ran} check(s) run, ${skipped} skipped, all green`
      : `\ngate: ${failed[0].name} failed (exit ${failed[0].code}); ${failed.length} of ${ran} run check(s) red`;
  return { code: failed.length === 0 ? 0 : 1, lines: [...lines, verdict], results };
}

/**
 * The entry point. `--tools <dir>` is the directory holding the two local scripts, which the caller
 * names because this file does not know where they live. Without it the two say skip, which is the
 * truth for a clone and is also how the flag is discovered.
 */
const USAGE = [
  'gate  the three checks a commit runs, in the order the rules give',
  '',
  '  node scripts/gate.mjs                     the show, the changelog, the suite; exit 1 on a red',
  '  node scripts/gate.mjs --tools <dir>       where the two local checks live',
  '  node scripts/gate.mjs --segment <id>      read one segment page before closing it',
  '        [--show <dir>]                      where the segment pages are; default .rundown/segments',
  '  node scripts/gate.mjs --help',
  '',
  `  ${CHECKS.map((check) => check.name).join(', ')}`,
  'a check whose tree is not here says skip and why; only a check that ran can fail the gate',
];

/** The sentence the segment scaffold writes, kept here so a refusal can quote it. */
export const SCAFFOLD = [
  'What this slice finishes, in one sentence.',
  'the observable that means this slice is finished',
];

/**
 * One segment page, read as the close it is. The scaffold writes prose that reads like a definition,
 * so a slice could close on a sentence nobody wrote - the `claim` class in a page instead of a
 * report. A bullet has to name a command, a flag or a path for a reader to run, which is the one
 * shape a placeholder cannot imitate by accident.
 */
export function segmentProblem(page, id) {
  if (page.includes(SCAFFOLD[0])) return `the page still carries the scaffold's "${SCAFFOLD[0]}"`;
  const at = page.indexOf('## Definition of done');
  if (at < 0) return 'the page has no Definition of done';
  const body = page.slice(at).split(/\n## /)[0].split('\n').slice(1);
  const bullets = body.filter((line) => /^\s*[-*]\s+\S/.test(line)).map((line) => line.replace(/^\s*[-*]\s+/, '').trim());
  if (bullets.length === 0) return 'the Definition of done carries no bullet';
  for (const bullet of bullets) {
    if (bullet === SCAFFOLD[1]) return `the bullet is the scaffold's own: "${SCAFFOLD[1]}", which names no command or path`;
    if (!/`[^`]+`|\bnode\s|\bnpm\s/.test(bullet)) {
      return `the bullet names no command or path a reader could run: "${bullet}"`;
    }
  }
  return { bullets };
}

export function main(argv = [], { stdout = () => {}, stderr = () => {} } = {}, root = ROOT) {
  if (argv.includes('--help') || argv.includes('-h')) {
    for (const text of USAGE) stdout(text);
    return 0;
  }

  let toolsDir = '';
  let segment = '';
  let show = path.join(SHOW, 'segments');
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === '--tools') {
      toolsDir = argv[index + 1] ?? '';
      index += 1;
    } else if (flag.startsWith('--tools=')) {
      toolsDir = flag.slice('--tools='.length);
    } else if (flag === '--segment') {
      segment = argv[index + 1] ?? '';
      index += 1;
    } else if (flag.startsWith('--segment=')) {
      segment = flag.slice('--segment='.length);
    } else if (flag === '--show') {
      show = argv[index + 1] ?? '';
      index += 1;
    } else if (flag.startsWith('--show=')) {
      show = flag.slice('--show='.length);
    } else {
      stderr(`gate: not a flag: ${flag}`);
      return 2;
    }
  }
  if (argv.includes('--tools') && toolsDir === '') {
    stderr('gate: --tools wants a directory');
    return 2;
  }
  if (argv.includes('--segment') && segment === '') {
    stderr('gate: --segment wants a segment id');
    return 2;
  }
  if (segment !== '') return close(root, segment, show, { stdout, stderr });
  if (show !== path.join(SHOW, 'segments')) {
    stderr('gate: --show is only read beside --segment');
    return 2;
  }

  const tools =
    toolsDir === ''
      ? {}
      : {
          guard: path.join(path.resolve(root, toolsDir), 'guard.mjs'),
          changelog: path.join(path.resolve(root, toolsDir), 'changelog.mjs'),
        };

  const result = gate(root, { tools });
  const out = result.code === 0 ? stdout : stderr;
  for (const text of result.lines) out(text);
  return result.code;
}

/** `--segment`: read one page and say what it says, or refuse the sentence that is not one. */
function close(root, id, show, { stdout, stderr }) {
  const page = path.join(path.resolve(root, show), id, 'segment.md');
  let text;
  try {
    text = readFileSync(page, 'utf8');
  } catch {
    stderr(`gate: no segment page at ${show}/${id}/segment.md`);
    return 1;
  }
  const read = segmentProblem(text, id);
  if (typeof read === 'string') {
    stderr(`segment ${id}: ${read}`);
    return 1;
  }
  stdout(`segment ${id}: ${read.bullets.length} bullet(s) read`);
  for (const bullet of read.bullets) stdout(`  ${bullet}`);
  return 0;
}

/** This file's own path, resolved: a copied file is invoked from a path this module cannot guess. */
function isEntry(file) {
  if (typeof file !== 'string' || file === '') return false;
  try {
    return pathToFileURL(path.resolve(file)).href === pathToFileURL(fileURLToPath(import.meta.url)).href;
  } catch {
    return false;
  }
}

if (isEntry(process.argv[1])) {
  process.exit(
    main(process.argv.slice(2), {
      stdout: (text) => process.stdout.write(`${text}\n`),
      stderr: (text) => process.stderr.write(`${text}\n`),
    }),
  );
}

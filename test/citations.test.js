// Published files name no local-only record: the guidance trees, the show and the plan are
// excluded from git, so a tracked file that cites one is a broken instruction in every other
// clone. The walk skips the gate itself and the directories that exist only in one checkout.

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { describeVerify, verifyLine, verifyProblem } from '../src/verify.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

/** Directories that are local-only, generated, or the gate that names these patterns. */
const LOCAL_DIRS = new Set([
  '.git',
  '.openclaw',
  '.rundown',
  '.clinerules',
  '.clipspindle-local',
  'node_modules',
  'demos',
  'test',
]);
/** The skills tree is local-only too, and skipped before its parent is read. */
const LOCAL_PATHS = new Set(['.github/skills']);
/** Text files a clone ships; binary media and images carry no citation. */
const TEXT = /\.(?:md|txt|json|jsonl|ya?ml|js|mjs|cjs|ts|css|html|svg)$|^(?:LICENSE|NOTICE|\.gitignore)$/;
/** The names a published file may not carry: the guidance trees, the show, the plan, the tool. */
const LOCAL = /\.clinerules\b|\.clipspindle-local\b|\.github[\\/]skills\b|\brundown\b/i;

/** Every text path under `dir` a clone would carry, in sorted order. */
function published(dir, rel = '') {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const here = rel === '' ? entry.name : `${rel}/${entry.name}`;
    if (entry.isDirectory()) {
      if (LOCAL_DIRS.has(entry.name) || LOCAL_PATHS.has(here)) continue;
      found.push(...published(path.join(dir, entry.name), here));
    } else if (entry.isFile() && TEXT.test(entry.name)) {
      found.push(here);
    }
  }
  return found.sort();
}

const files = published(ROOT);

test('the walk reads the published files a clone carries', () => {
  assert.ok(files.includes('CONTRIBUTING.md'), 'a root doc is in the walk');
  assert.ok(files.includes('docs/formats.md'), 'a docs page is in the walk');
  assert.ok(files.includes('.github/workflows/ci.yml'), 'the workflow is in the walk');
  assert.ok(!files.some((file) => file.startsWith('test/')), 'the gate itself is not read as prose');
});

test('no published file cites a local-only record', () => {
  const found = [];
  for (const file of files) {
    for (const [index, line] of read(file).split(/\r\n|\n|\r/).entries()) {
      if (LOCAL.test(line)) found.push(`${file}:${index + 1}: ${line.trim()}`);
    }
  }
  assert.deepEqual(found, [], `a published file cites a local-only path:\n${found.join('\n')}`);
});

test('CONTRIBUTING names the steps a clone can run', () => {
  const text = read('CONTRIBUTING.md');
  assert.match(text, /npm ci/, 'the locked install is named');
  assert.match(text, /npm test/, 'the suite a contributor runs is named');
  assert.match(text, /CHANGELOG\.md/, 'the changelog rule is named');
});

// The gate is three checks and the page that describes a change described one of them for a while -
// `npm test` - so a contributor's first branch could be green here and red at the rule. The page now
// names the gate, and this holds it to naming the command and to that command existing: a page
// pointing at a script nobody published is the same defect as a page citing a directory nobody has.
test('CONTRIBUTING names the gate, and the gate it names is here', () => {
  const text = read('CONTRIBUTING.md');
  const named = /node scripts\/gate\.mjs/.exec(text);
  assert.ok(named, `CONTRIBUTING tells a contributor the gate:\n${text.slice(0, 400)}`);
  assert.ok(existsSync(new URL('../scripts/gate.mjs', import.meta.url)), 'and the gate it names is tracked');

  // The page explains the two checks a clone meets, so a contributor reading a `skip` line knows it
  // is the expected answer rather than a broken checkout.
  assert.match(text, /skip/, 'the page says a clone skips the checks it cannot run');
});

test('a guide citation names the identifier its line carries', () => {
  const cited = read('docs/user-guide.md')
    .split(/\r\n|\n|\r/)
    .flatMap((line) => [...line.matchAll(/`([A-Z][A-Z0-9_]+)`[^\w`]{1,3}(?:src|gui|bin)\/[\w./-]+:\d+/g)])
    .map(([, name]) => name);
  assert.ok(cited.length > 0, 'the guide names an identifier beside the file it lives in');
  assert.ok(cited.includes('DEFAULT_RENDERER'), 'the default renderer is cited by name');
  assert.ok(cited.includes('SCHEMA_VERSION'), 'the schema version is cited by name');
});

// A `Verify:` runs through `cmd.exe`, so the line is a command and nothing else. Backticks around a
// test file are markdown, and a page carrying them was refused only when its step came up in the
// order - five pages rewritten by hand before this reader existed.
test('a Verify line is read as the shell will run it, and markdown is refused', () => {
  const page = (line) => `# A step\n\nid: s/01\n\nOwns: src/x.js\nDone means: the thing.\nVerify: ${line}\n`;
  assert.equal(verifyLine(page('node --test test/x.test.js')), 'node --test test/x.test.js', 'the line is the command');
  assert.equal(verifyLine('# A step\n\nVerify:\n'), '', 'an empty tail is the empty command');
  assert.equal(verifyLine('# A step\n\nno verify here\n'), null, 'a page with no line says so');

  assert.equal(verifyProblem(page('node --test test/x.test.js')), null, 'a plain command is a command');
  assert.equal(verifyProblem(page('node --test test/x.test.js && node scripts/check.mjs')), null, 'and so is a chain');
  assert.notEqual(verifyProblem(page('`node --test test/x.test.js`')), null, 'a backtick is refused');
  assert.match(verifyProblem(page('`node --test test/x.test.js`')), /backtick/, 'a backtick is named');
  assert.match(verifyProblem(page('**node --test test/x.test.js**')), /emphasis/, 'so is emphasis');
  assert.match(verifyProblem(page('node --test test/x.test.js <<EOF')), /here-string/, 'and a here-string');
  assert.match(verifyProblem(page('-')), /placeholder/, 'and an unfilled scaffold');
  assert.match(verifyProblem('# A step\n\nno verify here\n'), /no Verify: line/, 'and a page with no line at all');
});

test('a Verify refusal is one line a script can read', () => {
  const ok = describeVerify('seg/01', '# A step\n\nVerify: node --test test/x.test.js\n');
  assert.deepEqual(ok, { line: 'ok seg/01', code: 0 }, 'a runnable page is ok, and says nothing more');
  const bad = describeVerify('seg/01', '# A step\n\nVerify: `node --test test/x.test.js`\n');
  assert.equal(bad.code, 1, 'a page the prompt cannot run exits 1');
  assert.ok(bad.line.startsWith('no seg/01: '), 'and the line opens with the id it refused');
  assert.match(bad.line, /backtick/, 'and says which character stopped it');
});

// A stranger cloning this repository meets no product brief at all until it is published: the plan
// lived in a directory git excludes, so the first thing a reader needs was the one thing the tree
// did not carry. `PLAN.md` is that brief, tracked, at the root, and the README points at it.
test('the product brief is tracked at the root, and the README points at it', () => {
  assert.ok(existsSync(`${ROOT}${path.sep}PLAN.md`), 'PLAN.md is at the root');
  const brief = read('PLAN.md');
  for (const heading of ['Non-goals', 'Done', 'Verification', 'First slice', 'Roadmap']) {
    assert.match(brief, new RegExp(`^## ${heading}$`, 'm'), `the brief carries ## ${heading}`);
  }
  assert.match(brief, /^User:\s*\S/m, 'the User line names one person rather than a category');
  assert.match(brief, /^Problem:\s*\S/m, 'the Problem line states the complaint');
  assert.match(read('README.md'), /\]\(PLAN\.md\)/, 'the README links the brief');
});

// The Roadmap block is how a stranger sees what is still owed, so a row that quietly drops out is
// a promise nobody carries. Each remaining release-readiness row is named once, and a row this tree
// cannot pay says why rather than vanishing.
test('the Roadmap names every remaining release-readiness row, and says what it cannot pay', () => {
  const brief = read('PLAN.md');
  const start = brief.indexOf('## Roadmap');
  assert.ok(start !== -1, 'the Roadmap block is there');
  const block = brief.slice(start);
  for (const row of ['RR-01', 'RR-10', 'RR-17', 'RR-21', 'RR-24', 'RR-26', 'RR-28', 'RR-29', 'RR-30', 'RR-33']) {
    assert.match(block, new RegExp(`^- ${row}:`, 'm'), `the Roadmap names ${row}`);
  }
  assert.match(block, /Not applicable: RR-11/, 'an installer-less release says RR-11 is not applicable');
  assert.match(block, /RR-16/, 'so does the row about data leaving the machine');
  assert.match(block, /RR-31/, 'and the updater row');
});

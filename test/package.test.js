// The gate every build turn runs, and the one test a clone can run on its own: it names only
// files that are tracked, so CI has everything it needs and nothing local is required.
//
// `node --test` exits 1 when it finds no test file at all, so this is also what keeps
// `npm test` meaningful from the first commit instead of green by absence.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { PROGRESS_ID, PLATFORM_ID, badgesOf, deriveProgress, fromChangelog, render } from '../scripts/badges.mjs';
import { CHECKS, ROOT, gate } from '../scripts/gate.mjs';
import { platformIds, platformOf, platformProblem, readPlatforms } from '../src/platforms-entry.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const exists = (rel) => existsSync(new URL(`../${rel}`, import.meta.url));

test('the package is an ESM node project', () => {
  const doc = JSON.parse(read('package.json'));
  assert.equal(doc.name, 'clipspindle');
  assert.equal(doc.type, 'module');
  assert.match(doc.engines.node, />=\s*22/);
  assert.equal(doc.scripts.test, 'node --test');
});

test('the README opens with the product name and says what it is', () => {
  const text = read('README.md');
  assert.match(text, /^# ClipSpindle$/m, 'the README opens with a title');
  assert.match(text, /local-first/, 'the README says what the tool is');
});

test('the working tree is not the record: nothing tracked names the plan tool', () => {
  const text = read('.gitignore');
  assert.match(text, /^node_modules\/$/m);
  assert.doesNotMatch(text, /rundown/i, 'a tracked file must not name the local record');
});

// The demo programmes' projects are data - nine projects, their exports and the screenshots they were
// cut from - and they live inside this tree so the owner's home directory is not the record of where the
// work stands. One line is what keeps `git add -A` from carrying them, so one line is what is held.
test('the demo projects are data, and the index cannot carry them', () => {
  assert.match(read('.gitignore'), /^demos\/$/m);
});

// The README is the front page of a published repository, so it is held to the thing it claims: the
// verbs it lists are the verbs the command line dispatches, the requirements are the ones the
// package states, the doc it points at is in the tree, and its licence is the same one in all three
// places that state it. Each pair is read from both sides, so a change to one that leaves the other
// behind fails here rather than in review.

/** The verbs `bin/clipspindle.js` dispatches, from its own usage block: `  init <name>`, `  plan [dir]`. */
function dispatched() {
  return [...read('bin/clipspindle.js').matchAll(/^ {2}([a-z]+) (?:<[a-z]+>|\[dir\])/gm)].map(
    (match) => match[1],
  );
}

/** The verbs the README's command table lists, from its first column: ``| `init <name>` | ...``. */
function listed() {
  return [...read('README.md').matchAll(/^\| `([a-z]+)(?: <[a-z]+>| \[dir\])` \|/gm)].map(
    (match) => match[1],
  );
}

test('the README names every verb the command line dispatches, and no other', () => {
  const verbs = dispatched();
  assert.ok(verbs.length >= 11, `the command line has verbs to list: ${verbs.length}`);
  assert.deepEqual(
    listed().sort(),
    verbs.sort(),
    'the front page and the usage block name the same commands',
  );
});
// The exit codes are the second pair read from both sides, and the same kind of fact: the usage block
// prints them on one line because a person runs `--help`, the README states them in a sentence because
// a person reads the front page first, and a script is meant to read neither - it reads the number.
// What has to agree is the set, because a fifth code added to one side and not the other is the drift
// a person introduces by documenting the thing they just wrote.
//
// The held machine is the one code that is not about the project at all, so the doc that describes the
// lock has to say what a caller does with it. That doc is prose rather than a list, so the check is the
// number beside the waiting rather than a table copied a third time.

/** The codes the usage block prints: `Exit codes: 0 done, 1 refused, 2 usage, 3 the machine is ...`. */
function printed() {
  const line = /^Exit codes: (.+)$/m.exec(read('bin/clipspindle.js'))?.[1];
  assert.ok(line, 'the usage block states the exit codes on one line');

  return line.split(', ').map((part) => {
    const code = /^(\d+) \S/.exec(part);
    assert.ok(code, `"${part}" starts with the code it names`);
    return Number(code[1]);
  });
}

/** The codes the README's exit paragraph names in backticks, from the sentence that opens it. */
function stated() {
  const text = read('README.md');
  const at = text.indexOf('The exit codes');
  assert.notEqual(at, -1, 'the README says what an exit code means');

  const paragraph = text.slice(at).split(/\n\s*\n/)[0];
  return [...paragraph.matchAll(/`(\d+)`/g)].map((match) => Number(match[1]));
}

test('the README names the exit codes the usage block prints, and no other', () => {
  const codes = printed();
  assert.ok(codes.length >= 3, `the command line answers more than one code: ${codes.length}`);
  assert.deepEqual(
    stated().sort((a, b) => a - b),
    codes.sort((a, b) => a - b),
    'the front page and the usage block name the same exit codes',
  );
});

test('the lock section says a held run is waited for rather than fixed', () => {
  const line = /^Exit codes: (.+)$/m.exec(read('bin/clipspindle.js'))?.[1] ?? '';
  const held = line.split(', ').find((part) => /held/.test(part));
  assert.ok(held, 'the usage block has a code for a machine another job holds');
  const code = /^(\d+)/.exec(held)[1];

  const text = read('docs/formats.md');
  const at = text.indexOf('### The lock file');
  assert.notEqual(at, -1, 'the doc has a section for the lock');

  const rest = text.slice(at);
  const end = rest.search(/\n##/);
  const section = end === -1 ? rest : rest.slice(0, end);

  assert.ok(
    section.includes(`\`${code}\``),
    `the lock section names the code a held run exits (${code})`,
  );
  assert.match(
    section,
    /\bwait(?:s|ing)?\b/i,
    'and says a caller waits rather than fixing a project that was never the fault',
  );
});



test('the README states the requirement the package states', () => {
  const doc = JSON.parse(read('package.json'));
  const text = read('README.md');
  const major = />=\s*(\d+)/.exec(doc.engines.node)?.[1];

  assert.ok(major, 'the package states the node version it needs');
  assert.ok(text.includes(`Node ${major}`), `the README asks for Node ${major}, as the package does`);

  // Two sides of one claim: what the front page says the tree depends on, and what `package.json`
  // installs. A dependency added without a line in the README, and a README line naming a package the
  // file does not install, both fail here rather than in somebody's install.
  const dependencies = Object.keys(doc.dependencies ?? {});
  assert.deepEqual(dependencies, ['fontkit'], 'the package names the one thing it depends on at runtime');

  for (const name of dependencies) assert.ok(text.includes(name), `the README names ${name}`);
  assert.doesNotMatch(text, /no runtime dependencies/, 'and no longer claims to install nothing');
});

test('the README points at the doc that describes a project', () => {
  assert.match(read('README.md'), /docs\/formats\.md/, 'the contract is named where a reader starts');
  assert.ok(exists('docs/formats.md'), 'and it is in the tree');
});

test('the licence is one id, in the three places that state it', () => {
  const stated = JSON.parse(read('package.json')).license;
  const text = read('README.md');

  assert.match(stated, /^[A-Za-z0-9.-]+$/, 'package.json holds an SPDX id rather than prose');
  assert.ok(text.includes(stated), `the README states ${stated}`);
  assert.match(read('LICENSE'), /^ {20}GNU AFFERO GENERAL PUBLIC LICENSE$/m);
  // The mapping is written out rather than derived: a licence change is a decision, and this line
  // is where the suite is told about it. The file's title is the only part of 34kB of verbatim text
  // worth pinning - the rest is the licence's own, and not a line of it is ours to edit.
  assert.equal(stated, 'AGPL-3.0-only', 'the LICENSE title and the SPDX id agree');
});

test('the front page is product documentation: it names no local record', () => {
  for (const file of ['README.md', 'CHANGELOG.md']) {
    assert.doesNotMatch(
      read(file),
      /rundown|clipspindle-local|clinerules|github\/skills/i,
      `${file} cites a path that is not published`,
    );
  }
});

test('the README keeps the house line length, tables and fences aside', () => {
  const source = read('README.md');
  const lines = source.split(/\r\n|\n|\r/);
  const long = [];

  // A table row and a command inside a fence are as long as their content makes them; the prose
  // around them is what wraps, at the same hundred columns the changelog is held to.
  let fenced = false;
  for (const [index, line] of lines.entries()) {
    if (/^```/.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (!fenced && !line.startsWith('|') && line.length > 100) long.push(`${index + 1}: ${line.length}`);
  }

  assert.deepEqual(long, [], 'a line past 100 columns wraps');
  assert.deepEqual(lines.filter((line) => line !== line.trimEnd()), [], 'no trailing whitespace');
  assert.ok(source.endsWith('\n'), 'the file ends with a newline');
});

// The workflow is the same kind of fact as the verbs and the licence: it says what the published
// repository does with a change, so it is read from the tree rather than trusted. What it is held
// to is the promise the README already makes - a clone has everything the gate needs - because a
// workflow that reaches for a local directory, a secret or a cached path is a workflow that only
// runs on the machine it was written on, and a stranger's red run is the first anyone hears of it.

/** The one workflow, read as text: one file, so the suite needs no YAML parser to see it. */
const WORKFLOW = '.github/workflows/ci.yml';

test('a clone runs the gate: the workflow runs the suite on every push', () => {
  assert.ok(exists(WORKFLOW), `${WORKFLOW} is what runs the gate on a change`);

  // Read once, with the line endings this repository is checked out on folded away, so every
  // pattern below reads as the file a person sees rather than as the platform they are on.
  const text = read(WORKFLOW).replace(/\r\n/g, '\n');

  // Both doors into `main`: a push to a branch, and a pull request against one. A filter on
  // either would put work back to "it runs when someone remembers", which is the absence this
  // file exists to end.
  const opening = text.split('\n').indexOf('on:');
  assert.notEqual(opening, -1, 'the workflow states the events it runs on');
  const events = [];
  for (const line of text.split('\n').slice(opening + 1)) {
    if (line.trim() === '') continue;
    if (!line.startsWith(' ')) break;
    events.push(line.trim());
  }

  assert.ok(events.includes('push:'), 'every push runs the suite');
  assert.ok(events.includes('pull_request:'), 'and so does every pull request');
  assert.doesNotMatch(events.join(' '), /branches:/, 'neither is narrowed to the branches that already pass');

  // The version is the one `engines` states, read from the package rather than repeated here, so
  // a bump that leaves the workflow on the old major fails on the side that moved.
  const doc = JSON.parse(read('package.json'));
  const major = />=\s*(\d+)/.exec(doc.engines.node)?.[1];
  assert.ok(major, 'the package states the node version it needs');
  assert.match(text, /actions\/setup-node/, 'the workflow pins a version with the action that does it');
  assert.match(
    text,
    new RegExp(`node-version:\\s*['"]?${major}['"]?\\s*$`, 'm'),
    `the workflow pins Node ${major}, as the package does`,
  );

  for (const os of ['ubuntu-latest', 'windows-latest']) {
    assert.ok(text.includes(os), `the suite runs on ${os}`);
  }
  assert.match(text, /^ {8}run: npm test$/m, 'and the job is the suite, run through the script that names it');

  // Three ways a job starts depending on one machine: a secret, a cache of a directory that only
  // a clone has, and a path under a tree that is not published. The last is the same list
  // `rundown guard` keeps out of tracked files, read here from the other side so the two cannot
  // disagree about what a local path is.
  assert.doesNotMatch(text, /secrets\./, 'a job that needs a secret is not one a stranger can run');
  assert.doesNotMatch(text, /cache:/, 'and a cache of a local directory is the same dependence');
  assert.doesNotMatch(
    text,
    /clipspindle-local|rundown|clinerules|github\/skills/i,
    'nothing published names a tree that lives only in a local clone',
  );

  // The job has to be able to go red: a step that swallows its own exit is a green run over a red
  // suite, which is the failure worse than no workflow at all.
  assert.doesNotMatch(text, /continue-on-error/, 'a failing step fails the job');
});

// The lock is the other half of the same claim. `package.json` states the range a project depends on,
// and the lock states the tree that range resolved to, so a clone, a runner and the machine a change
// was written on install one tree rather than three. `npm ci` is the install that reads it and refuses
// when it disagrees with the manifest, so both doors in - the fence a reader copies and the job that
// runs on every push - go through it, and this test reads them rather than trusting the install that
// wrote the lock.

/** The tree the range resolved to, as the installs read it. */
const LOCKFILE = 'package-lock.json';

test('the lock pins the tree the package states, and every install reads it', () => {
  assert.ok(exists(LOCKFILE), `${LOCKFILE} is tracked, so a clone installs the tree it names`);

  const doc = JSON.parse(read('package.json'));
  const lock = JSON.parse(read(LOCKFILE));
  const root = lock.packages?.[''];

  assert.ok(Number.isInteger(lock.lockfileVersion), 'the lock states the format it was written in');
  assert.ok(root, 'and the root package, which is what `npm ci` holds the manifest against');
  assert.equal(root.name, doc.name, 'the lock names the package the manifest names');
  assert.equal(root.version, doc.version, 'at the version the manifest states');
  assert.deepEqual(
    root.dependencies ?? {},
    doc.dependencies ?? {},
    'and the ranges it states, so the install cannot resolve a tree nobody asked for',
  );

  // A lock nothing installs from is a file rather than a pin: the job is the half that fails when a
  // range and a lock drift apart, and the front page is the half a person copies.
  assert.match(read('README.md'), /^npm ci$/m, 'the front page installs from the lock');
  assert.match(
    read(WORKFLOW).replace(/\r\n/g, '\n'),
    /^ {8}run: npm ci$/m,
    'and the job installs from it rather than resolving the range again',
  );
});

// A tool that decodes media and serves a page needs a door that is not the issue tracker, because
// an issue is public the moment it is written. The policy is a published file, so it is held the
// way the README is - to the thing it claims - and to one more: a policy nobody links is a policy a
// reporter never finds, so the front page has to point at it before a reader installs anything.

/** The private channel, as the link a reporter follows rather than as a sentence about one. */
const ADVISORY = /github\.com\/seven-lynx\/clipspindle\/security\/advisories\/new/;

test('a hole is reported privately, and the front page says where', () => {
  assert.ok(exists('SECURITY.md'), 'SECURITY.md is where a hole is reported');

  const policy = read('SECURITY.md');
  assert.match(policy, ADVISORY, 'the private advisory flow is named as a link that can be followed');
  assert.match(policy, /^## What is a hole$/m, 'what counts as one is stated');
  assert.match(policy, /^## What is not$/m, 'and so is what does not, so a reporter is not guessing');
  assert.match(
    policy,
    /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) days\b/i,
    'and a reporter is told when to expect an answer',
  );

  // The policy is only reachable if the page a reader opens first says so, and it has to be before
  // the install instructions: a person who has already installed has nothing left to read it for.
  const readme = read('README.md');
  const at = readme.indexOf('SECURITY.md');
  assert.ok(at !== -1, 'the front page points at the policy');
  assert.ok(
    at < readme.indexOf('## Get it'),
    'in the part of the front page a reader reaches before installing',
  );

  // Published prose, like the rest of the front page: it names no tree that only a clone has.
  assert.doesNotMatch(
    policy,
    /clipspindle-local|rundown|clinerules|github\/skills/i,
    'the policy cites no path that is not published',
  );
});

// A report arrives as "it does not work", and the two facts that would make it answerable are the
// version and the command the person has already run. The forms ask for both, so the first reply
// is about the fault rather than about what the fault was. Each template is read as the form it is:
// one block per question, and a question that stops being required is the regression nobody sees.

/** The questions a form asks, each with the block of text it owns. */
function questions(source) {
  const found = [];
  for (const block of source.replace(/\r\n/g, '\n').split(/\n(?= {2}- type: )/)) {
    const id = /^ {4}id: (\S+)$/m.exec(block);
    if (id !== null) found.push({ id: id[1], block });
  }
  return found;
}

/** The questions a person cannot submit without answering, in the order the form asks them. */
const insisted = (source) =>
  questions(source)
    .filter(({ block }) => /^ {6}required: true$/m.test(block))
    .map(({ id }) => id);

test('a bug report asks for the version, the command and what it printed', () => {
  const form = '.github/ISSUE_TEMPLATE/bug_report.yml';
  assert.ok(exists(form), `${form} is the form a fault arrives through`);

  const text = read(form);
  assert.deepEqual(
    insisted(text),
    ['version', 'command', 'printed', 'expected'],
    'the four facts that make a report answerable are the four the form insists on',
  );

  // Every question is asked as a question, in words a person would use: a field labelled
  // "Description" is the one that comes back holding a feeling rather than a fault.
  for (const { id, block } of questions(text)) {
    assert.match(block, /^ {6}label: \S.*\?$/m, `${id} is asked as a question a person would answer`);
  }

  // The command is the line the gate already ran, so the field reads it as one rather than as prose.
  assert.match(text, /^ {6}render: powershell$/m, 'and the command is taken as the line it was');
});

test('a feature request asks for the verb, and a hole goes somewhere private', () => {
  const feature = '.github/ISSUE_TEMPLATE/feature_request.yml';
  const config = '.github/ISSUE_TEMPLATE/config.yml';
  assert.ok(exists(feature), `${feature} is the form an idea arrives through`);
  assert.ok(exists(config), `${config} is what keeps the blank issue off`);

  assert.deepEqual(
    insisted(read(feature)),
    ['verb', 'intent'],
    'a feature arrives as the command that got in the way and what it was for',
  );

  // Two doors, and neither of them blank: a report that skips the forms is the report that has to
  // be answered twice, and a hole reported as an issue is one published before it is fixed.
  const settings = read(config);
  assert.match(settings, /^blank_issues_enabled: false$/m, 'the blank issue is off');
  assert.match(settings, ADVISORY, 'and the private channel is offered beside the forms');
  assert.doesNotMatch(settings, /url:.*\/issues\/new/, 'with no link that sends a hole to the tracker');
});

// The pull request template is the third form in the tree and the only one nothing read. It is prose
// with headings rather than a YAML form, so the reader is the headings and the section each owns. The
// Verification section is the one that makes a promise instead of asking a question - it says the
// command, the exit and the counts are copied from the done event's evidence - so it is held to naming
// the fields that evidence has. A heading dropped in a tidy-up takes its question with it, which is
// the failure the issue forms were already protected against and this one was not.

/** Every `## ` heading in the template, in the order it appears. */
const HEADINGS = ['What', 'Why', 'Steps', 'Verification', 'Behavior', 'Docs', 'Refs', 'Ruling'];

/** The template cut into one block per heading, holding the prose under it and nothing else. */
function templateSections(source) {
  const found = [];
  let current = null;
  for (const line of source.replace(/\r\n/g, '\n').split('\n')) {
    const heading = /^## (.+)$/.exec(line);
    if (heading !== null) {
      current = { heading: heading[1].trim(), lines: [] };
      found.push(current);
    } else if (current !== null) {
      current.lines.push(line);
    }
  }
  return found.map(({ heading, lines }) => ({ heading, body: lines.join('\n').trim() }));
}

test('the pull request template keeps its eight headings, in order', () => {
  const form = '.github/pull_request_template.md';
  assert.ok(exists(form), `${form} is the form a branch is described by`);

  const sections = templateSections(read(form));
  assert.deepEqual(
    sections.map(({ heading }) => heading),
    HEADINGS,
    'the headings are the eight questions a branch answers, and a body is read against them',
  );

  // Every heading owns prose: a heading with nothing under it is a question a reviewer asks in the
  // pull request instead, which is the reply this template exists to save.
  for (const { heading, body } of sections) {
    assert.notEqual(body, '', `## ${heading} says what it is asking for`);
  }
});

test('the Verification section asks for the evidence a done event carries', () => {
  const { body } = templateSections(read('.github/pull_request_template.md')).find(
    ({ heading }) => heading === 'Verification',
  );

  // The section is filled from the recorded event rather than from memory, so it names the event and
  // the three fields a reader compares it against: the command, its exit, and what it printed.
  assert.match(body, /done\s+event/i, 'it names the event the numbers come from');
  for (const field of ['Verify:', 'exit', 'counts']) {
    assert.match(body, new RegExp(field.replace(':', '\\s*:'), 'i'), `it asks for the ${field} the event records`);
  }
  assert.match(body, /Red-first/i, 'and for the red-first counts, which a green run cannot show');
  assert.match(body, /A check not run/, 'and says that a check not run says so');
});

// The gate is three checks and it was three commands in a rule file no clone carries, retyped each
// turn. `scripts/gate.mjs` states them once. What a test can hold is the half that fails silently: a
// script that prints a green line over a check that returned non-zero is worse than no script, so the
// reader here is the exit code and the words, not the code path.

test('the command line prints the version it ships', () => {
  const doc = JSON.parse(read('package.json'));
  const run = spawnSync(process.execPath, [join(ROOT, 'bin', 'clipspindle.js'), '--version'], {
    encoding: 'utf8',
  });
  assert.equal(run.status, 0, `--version exits 0: ${run.stderr}`);
  assert.equal(
    run.stdout.trim(),
    doc.version,
    'the version printed is the one package.json states, so nobody types the number twice',
  );
});

test('the gate runs the three checks in the order the rules give', () => {
  assert.ok(exists('scripts/gate.mjs'), 'the gate is a tracked script rather than a rule');
  assert.deepEqual(
    CHECKS.map(({ name }) => name),
    ['guard', 'changelog', 'test'],
    'the show, then the changelog, then the suite - the order a failing run is read in',
  );
  for (const check of CHECKS) assert.ok(check.why !== '', `${check.name} says what it proves`);
});

test('a check that fails turns the gate red and is named', () => {
  // A stubbed spawn: the test is the reading of the exit, not a second copy of the checks it runs.
  // `changelog` is the one that goes red; the other two answer clean. The stub reads the argv the
  // script builds, so it fails for the same reason the real tool would.
  const spawn = (command, args) => {
    if (args?.some((arg) => String(arg).includes('gate-changelog'))) return { status: 1, stdout: '' };
    return { status: 0, stdout: '\u2139 tests 3\n\u2139 fail 0\n' };
  };

  // The two local scripts are passed as the paths the caller would pass. They are named from the
  // tree rather than written out, because this file is published and the directory is not.
  const tools = {
    guard: join(ROOT, 'test', 'fixtures', 'gate-guard.mjs'),
    changelog: join(ROOT, 'test', 'fixtures', 'gate-changelog.mjs'),
  };
  const result = gate(ROOT, { spawn, tools });
  assert.equal(result.code, 1, 'one red check is a red gate');
  assert.ok(
    result.lines.some((text) => /^no\s+changelog\b/.test(text)),
    `the failing check is named in its own line:\n${result.lines.join('\n')}`,
  );
  assert.match(result.lines.at(-1), /changelog failed/, 'and the verdict says which one stopped the commit');
});

test('a check whose tree is not here says skip, and the gate is green over what it ran', () => {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-gate-'));
  try {
    const result = gate(dir, { spawn: () => ({ status: 0, stdout: '' }) });
    const skipped = result.lines.filter((text) => /^skip\b/.test(text));
    assert.equal(skipped.length, 3, `an empty tree skips every check it cannot run:\n${result.lines.join('\n')}`);
    assert.equal(result.code, 0, 'nothing that ran failed, so the gate is green and says what it skipped');
    assert.match(result.lines.at(-1), /0 check\(s\) run, 3 skipped/, 'and the count makes the gap visible');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// A green run is a claim, and a claim a reader cannot check is a slogan. What the suite does not
// prove is the half a person has to know before trusting it, so the README carries the list - and
// the list is read against the suite rather than believed: a test file that gains a skip and is not
// named there fails here, which is the pairing `test/formats.test.js` keeps between the doc and the
// closed lists it prints.

/** The test files that can skip a case, read from the directory rather than listed in this file. */
function skipping() {
  return readdirSync(new URL('../test/', import.meta.url))
    .filter((name) => name.endsWith('.test.js'))
    .filter((name) => /\bt\.skip\(/.test(read(`test/${name}`)))
    .map((name) => `test/${name}`)
    .sort();
}

test('the README says what a green run does not prove', () => {
  assert.ok(skipping().length > 0, 'the suite skips something, so there is a list to keep');

  const readme = read('README.md');
  const opened = readme.indexOf('## Test');
  const closed = readme.indexOf('## Licence');
  assert.ok(opened !== -1 && closed > opened, 'the test section is where a reader deciding looks');

  const section = readme.slice(opened, closed);

  // The four gaps a person weighing a green run has to know about. Each one is paired with what
  // would cover it, because a list without that second half is a disclaimer rather than an account.
  const gaps = ['No program is called', 'No model is loaded', 'No connection is opened', 'No media is decoded'];
  for (const gap of gaps) assert.ok(section.includes(gap), `the list names "${gap}"`);

  // Counted with the wrapping folded away, because where a line breaks is the README's business and
  // whether a gap says what would cover it is the list's.
  const covering = (section.replace(/\s+/g, ' ').match(/What covers it:/g) ?? []).length;
  assert.equal(
    (section.match(/^- \*\*/gm) ?? []).length,
    covering,
    'every gap in the list says what would cover it',
  );

  // And the list cannot drift behind the suite: a file that can skip a case is a file it names.
  for (const file of skipping()) {
    assert.ok(section.includes(file), `${file} can skip a case, so the list of unproven things names it`);
  }
});

// The badges are committed images beside the count and the state they show, so a stale one is a
// claim nobody re-read. The `badges` job runs `scripts/badges.mjs --check`; this is the same
// comparison in the suite every build turn runs, written over normalized line endings so a Windows
// checkout - CRLF in the working copy, LF in the file the renderer writes - fails only when the
// image itself stopped matching its entry.
//
// The count is read from the entry and compared to the image here; the entry's own figure is compared
// to the tree in the test below, because this one runs in CI where the plan tool is not checked out.
test('the committed badges are the ones docs/platforms.json asks for', () => {
  const wanted = badgesOf(JSON.parse(read('docs/platforms.json')));
  assert.ok(wanted.length > 0, 'the entry asks for at least one image');

  for (const { file, text } of wanted) {
    assert.ok(exists(file), `${file} is committed beside the entry that asks for it`);
    assert.equal(
      read(file).replace(/\r\n/g, '\n'),
      text,
      `${file} is the image its entry asks for`,
    );
  }
});

// The count a stranger reads on the front page used to be a number a person typed, which is why it
// said 48/48 twelve merged segments later. It is derived now, from two sources that measure different
// things: the segment pages say how many slices closed, and a clone without them says how many commits
// the changelog records. Neither figure is written in this test, which is the point - the number moves
// when the tree does.
test('the progress count is derived from the tree, not typed beside it', () => {
  const data = JSON.parse(read('docs/platforms.json'));
  const derived = deriveProgress(ROOT);
  assert.equal(derived.source, 'CHANGELOG.md', 'a clone has the changelog and not the show');
  assert.ok(derived.total > 0, 'the changelog names at least one commit');
  assert.equal(
    derived.closed + derived.open.length,
    derived.total,
    `every commit ${derived.source} names is recorded or waiting`,
  );

  // And the source it names in this workspace is the pages, which count a different thing: a slice
  // closed, not a commit recorded. Nothing here compares the two - only the run that knows both does.
  const show = join(ROOT, 'docs', 'rundown', 'segments');
  if (existsSync(show)) {
    const pages = deriveProgress(ROOT, show);
    assert.equal(pages.source, 'docs/rundown/segments', 'a tree with the pages reads them');
    assert.ok(pages.total > 0, 'the pages state a count');
    assert.equal(pages.closed + pages.open.length, pages.total, 'every page is closed or named open');
    assert.equal(pages.total, readdirSync(show).length, 'and the count is the directories the pages sit in');
  }

  // The count is not a constant: a file with one more recorded commit and one waiting is a
  // different figure, so a number that never moves cannot be the one the check is comparing.
  assert.deepEqual(fromChangelog('- **abc1234** x\n- **pending** y\n'), { closed: 1, total: 2, open: 1 });
  assert.deepEqual(fromChangelog('nothing recorded\n'), { closed: 0, total: 0, open: 0 });
  assert.ok(data.progress.total > 0, 'the committed entry carries a count at all');
});

// A checkout may turn a committed SVG CRLF while the renderer writes LF, so the check has
// to compare the text rather than the bytes; a changed image still has to read as stale. The count is
// written from the same run, so a fixture whose count moved twice is the case that proves both halves.
test('the badge check reads a CRLF working copy as current, and a changed count or image as stale', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-badge-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const show = join(dir, 'segments');
  mkdirSync(join(show, '01-one'), { recursive: true });
  mkdirSync(join(show, '02-two'), { recursive: true });
  writeFileSync(join(show, '01-one', 'segment.md'), '# 01-one\n\n## Gate\n\nnode --test\n');
  writeFileSync(join(show, '02-two', 'segment.md'), '# 02-two\n\nnothing closed yet\n');
  const entry = {
    progress: { closed: 99, total: 99 },
    platforms: [{ id: 'cli', name: 'cli', state: 'live' }],
  };
  mkdirSync(join(dir, 'docs'), { recursive: true });
  writeFileSync(join(dir, 'docs', 'platforms.json'), `${JSON.stringify(entry)}\n`);

  // A write derives the figure from the pages: one of the two carries its gate, so it is 1/2.
  assert.equal(render(dir, { show }).code, 0, 'the renderer writes the entry');
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'docs', 'platforms.json'), 'utf8')).progress, {
    closed: 1,
    total: 2,
  });

  // A Windows checkout: the committed images are CRLF, the renderer writes LF, and it is current.
  const wanted = badgesOf(JSON.parse(readFileSync(join(dir, 'docs', 'platforms.json'), 'utf8')));
  mkdirSync(join(dir, 'docs', 'badges'), { recursive: true });
  for (const { file, text } of wanted) {
    writeFileSync(join(dir, ...file.split('/')), text.replace(/\n/g, '\r\n'));
  }
  assert.equal(render(dir, { check: true, show }).code, 0, 'a CRLF working copy is current');

  // The second page closes, so the tree now counts 2/2 and the entry still says 1/2.
  writeFileSync(join(show, '02-two', 'segment.md'), '# 02-two\n\n## Gate\n\nnode --test\n');
  const moved = render(dir, { check: true, show });
  assert.equal(moved.code, 1, 'the entry moved behind the tree is stale');
  assert.ok(
    moved.lines.some((line) => line.includes('count 2/2')),
    `the derived figure is printed:\n${moved.lines.join('\n')}`,
  );
  assert.ok(
    moved.lines.some((line) => line.includes('entry  1/2')),
    'and the typed one beside it, so the reader sees both numbers',
  );

  // The count put back, and the picture changed: the image is still the thing that fails.
  assert.equal(render(dir, { show }).code, 0, 'the renderer rewrites the entry');
  const changed = wanted[0].file;
  writeFileSync(join(dir, ...changed.split('/')), 'changed\r\n');
  const stale = render(dir, { check: true, show });
  assert.equal(stale.code, 1, 'a changed image is stale');
  assert.ok(stale.lines.includes(`stale ${changed}`), 'and the stale image is named');
});

test('a platform entry carries one state: override when set, else its own state', () => {
  const data = JSON.parse(read('docs/platforms.json'));
  assert.equal(Object.hasOwn(data, 'states'), false, 'the derived states map is not published');
  for (const platform of data.platforms) {
    assert.ok(typeof platform.state === 'string', `${platform.id} states its state in the entry`);
  }
  const entry = {
    progress: { closed: 1, total: 2 },
    states: { web: 'building', extension: 'live' },
    platforms: [
      { id: 'web', name: 'Web app', state: 'live' },
      { id: 'extension', name: 'Browser extension', state: 'live', override: 'paused' },
    ],
  };
  const wanted = badgesOf(entry);
  assert.match(wanted[0].text, />live</, 'an old states map no longer decides the badge');
  assert.match(wanted[1].text, />paused</, 'a person override wins over the entry state');
});

// A step page states `Platform: <id>`, and the id has to be one the entry names, because a badge is
// drawn for each and `done` refuses a page naming one it has not got. That refusal used to arrive
// after the step was green - a page said `Platform: node` when the entry's only id is `cli` - so the
// list itself is proved here, on the turn the page is written.
test('the platform ids are the ones docs/platforms.json carries, and no other', () => {
  const entry = readPlatforms(new URL('../docs/platforms.json', import.meta.url));
  const ids = platformIds(entry);
  assert.ok(ids.length > 0, 'the entry names at least one platform');
  for (const id of ids) assert.match(id, PLATFORM_ID, `${id} is an id the badge renderer can draw`);
  assert.equal(new Set(ids).size, ids.length, 'no two platforms share an id');
  assert.ok(!ids.includes(PROGRESS_ID), 'no platform claims the count badge');

  // The ids the docs and the pages may name are exactly the entry's, so a doc naming a platform this
  // tree draws no badge for is the same mistake as a page naming one.
  assert.deepEqual(platformIds({ platforms: entry.platforms }), ids, 'the list is the entry read one way');
  assert.deepEqual(platformIds({}), [], 'an entry with no platforms names none');
});

test('a page naming a platform the entry has not got is refused, and one that has it is not', () => {
  const entry = { platforms: [{ id: 'cli' }, { id: 'web' }] };
  const page = (id) => `# A step\n\nid: s/01\n\nPlatform: ${id}\n\nOwns: src/x.js\n`;

  assert.equal(platformOf(page('cli')), 'cli', 'the header is the id after it');
  assert.equal(platformOf('# A step\n\nno header\n'), null, 'a page with no header says so');
  assert.equal(platformProblem(page('cli'), entry), null, 'an id the entry names is accepted');
  assert.equal(platformProblem('# A step\n\nno header\n', entry), null, 'a page stating none is not refused');
  assert.match(platformProblem(page('node'), entry), /not a platform id/, 'an id it has not got is refused');
  assert.match(platformProblem(page('node'), entry), /"web"/, 'and the sentence names the ids it does have');
});

// A gate is a command before it is a function. The three tests above read `gate()`; these read the
// process, because the half a stranger hits is the entry point - a flag parsed into a variable, a
// spawn that throws, an exit code - and none of that is visible from the function.

test('the gate runs as a command, and its last line is the verdict', () => {
  const run = spawnSync(process.execPath, [join(ROOT, 'scripts', 'gate.mjs')], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 300000,
  });
  // `npm test` inside the gate is the suite that is running this test, so the child is held to the
  // verdict rather than to the exit: a red exit here is the suite it re-ran, not the entry point.
  const out = `${run.stdout}${run.stderr}`;
  assert.match(out, /^gate: \d+ check\(s\) run, \d+ skipped, .*$/m, `a verdict line is printed:\n${out}`);
  assert.match(out, /^(ok|no|skip)\s+(guard|changelog|test)\b/m, 'and one line per check');
});

test('a named tools directory that goes red is an exit, not a crash', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-gate-tools-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'guard.mjs'), 'process.exit(1);\n');
  writeFileSync(join(dir, 'changelog.mjs'), 'process.exit(0);\n');

  const run = spawnSync(process.execPath, [join(ROOT, 'scripts', 'gate.mjs'), `--tools=${dir}`], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 300000,
  });
  const out = `${run.stdout}${run.stderr}`;
  assert.equal(run.status, 1, `a red guard is exit 1, not a stack trace:\n${out}`);
  assert.match(out, /^no\s+guard\b/m, 'the check is named');
  assert.match(out, /^gate: guard failed \(exit 1\)/m, 'and the verdict says which one');
});

// A segment closes on its Definition of done, and the scaffold writes a sentence that looks like one.
// Nothing refused it, so a slice could close on "the observable that means this slice is finished",
// which is the `claim` class in a page rather than in a report. `gate --segment` reads the page and
// quotes the bullet it accepted.
//
// The page this test reads is the show, a maintainer's local record excluded from git on purpose, so
// a clone never has it. The half that reads the real page skips for that reason; the half that
// refuses the scaffold sentence builds its own page, so it runs everywhere.
const SCAFFOLD = [
  '# 55-a-slice',
  '',
  'Owns: the definition of done.',
  '',
  '## Definition of done',
  '',
  '- the observable that means this slice is finished',
  '',
].join('\n');

test('a segment close reads the Definition of done, and refuses the scaffold sentence', (t) => {
  const page = join(ROOT, '.rundown', 'segments', '54-the-recurrence-is-gated', 'segment.md');
  if (existsSync(page)) {
    const ok = spawnSync(process.execPath, [join(ROOT, 'scripts', 'gate.mjs'), '--segment', '54-the-recurrence-is-gated'], {
      cwd: ROOT,
      encoding: 'utf8',
      timeout: 120000,
    });
    const out = `${ok.stdout}${ok.stderr}`;
    assert.equal(ok.status, 0, `this slice's own page closes:\n${out}`);
    assert.match(out, /^segment\s+54-the-recurrence-is-gated: \d+ bullet\(s\) read/m, 'and says how many it read');
    const firstBullet = readFileSync(page, 'utf8')
      .split('## Definition of done')[1]
      .split(/\r?\n\s*\r?\n/)[1]
      .replace(/^\s*-\s+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    assert.ok(
      out.replace(/\s+/g, ' ').includes(firstBullet.slice(0, 60)),
      `the first bullet is quoted back:\n${out}`,
    );
  } else {
    t.skip('no local step record in this clone, so the real segment page is unread');
  }

  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-segments-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, '55-a-slice'), { recursive: true });
  writeFileSync(join(dir, '55-a-slice', 'segment.md'), SCAFFOLD);

  const no = spawnSync(
    process.execPath,
    [join(ROOT, 'scripts', 'gate.mjs'), '--segment', '55-a-slice', '--show', dir],
    { cwd: ROOT, encoding: 'utf8', timeout: 120000 },
  );
  assert.equal(no.status, 1, 'the scaffold sentence is a refusal');
  assert.match(no.stderr, /the observable that means this slice is finished/, 'and the refusal quotes it');
  assert.match(no.stderr, /names no command or path/, 'saying what the sentence is missing');
});

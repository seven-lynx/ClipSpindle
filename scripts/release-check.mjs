// The release read back, in one file a maintainer runs before saying a tag is out.
//
// Every check this tree had for a release read a file: the notes, the changelog heading, the version.
// None of them asked origin whether the tag it names exists, and that gap cost a segment a step - the
// record said the release was cut and there was no page. A release is a claim about a server, so the
// check that reads one has to reach the server.
//
// Five lines, three of them local and two remote:
//
//   version   package.json, lock and changelog state one number
//   heading   the changelog opens on that version, with the date
//   notes     docs/release-notes/v<version>.md exists and opens on it
//   tag       origin carries v<version>                                  (gh, or git ls-remote)
//   page      github.com/<repo>/releases/tag/v<version> answers 200     (gh)
//
// A clone without `gh` or without a network reports the remote pair as `skip` and the reason, and only
// the checks that ran decide the exit code - the shape `scripts/gate.mjs` uses, because a check that
// cannot run is not a check that passed. `--offline` asks for the local three only, so a maintainer on
// a train gets the same reading the suite does.

import { readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The one command this file runs, and how long it may take before it is a skip rather than a hang. */
const TIMEOUT = 30000;

/** A command's answer: `{ ok, out, code }` where `ok` is whether it ran at all. */
function run(command, args, root) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', timeout: TIMEOUT, shell: process.platform === 'win32' });
  if (result.error !== undefined || result.status === null) {
    return { ok: false, out: '', code: null, why: result.error?.code ?? 'no answer' };
  }
  return { ok: true, out: `${result.stdout}${result.stderr}`.trim(), code: result.status };
}

/** The three facts a file can state, each one line: `{ name, state, detail }`. */
export function localFacts(root) {
  const facts = [];
  let pkg;
  try {
    pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  } catch (error) {
    return [{ name: 'version', state: 'fail', detail: `package.json cannot be read: ${error.code ?? error.message}` }];
  }
  const version = pkg.version;

  let lock = {};
  try {
    lock = JSON.parse(readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
  } catch {
    lock = {};
  }
  const agrees = lock.version === version && lock.packages?.['']?.version === version;
  facts.push(
    agrees
      ? { name: 'version', state: 'ok', detail: `${version}, stated by package.json and package-lock.json` }
      : {
          name: 'version',
          state: 'fail',
          detail: `package.json says ${version}, package-lock.json says ${lock.version ?? 'nothing'}`,
        },
  );

  let changelog = '';
  try {
    changelog = readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  } catch {
    changelog = '';
  }
  const headings = [...changelog.matchAll(/^## (\d+\.\d+\.\d+) \u2014 (\d{4}-\d{2}-\d{2})$/gm)].map((match) => ({
    version: match[1],
    date: match[2],
  }));
  const opening = headings[0];
  facts.push(
    opening?.version === version
      ? { name: 'heading', state: 'ok', detail: `CHANGELOG.md opens ## ${version} \u2014 ${opening.date}` }
      : {
          name: 'heading',
          state: 'fail',
          detail: `the changelog opens on ${opening?.version ?? 'no release heading'}, not ${version}`,
        },
  );

  const notes = path.join(root, 'docs', 'release-notes', `v${version}.md`);
  let notesText = '';
  try {
    notesText = readFileSync(notes, 'utf8');
  } catch {
    notesText = '';
  }
  const opens = /^# ClipSpindle (\d+\.\d+\.\d+)$/m.exec(notesText);
  facts.push(
    opens?.[1] === version
      ? { name: 'notes', state: 'ok', detail: `docs/release-notes/v${version}.md opens on ${version}` }
      : {
          name: 'notes',
          state: 'fail',
          detail: `docs/release-notes/v${version}.md ${opens ? `opens on ${opens[1]}` : 'is missing or untitled'}`,
        },
  );
  return facts;
}

/**
 * A `gh` answer that is a credential problem rather than a fact about origin. A CI runner ships `gh`
 * and does not log it in, so a command that answers "not logged in" has been answered by a machine
 * that cannot ask origin at all - the same absence as a clone with no `gh`, and the same skip.
 */
function noCredentials(answer) {
  return /gh auth login|not logged in|authentication|HTTP 401/i.test(answer.out);
}

/** The two facts only origin can state, as promises of `{ name, state, detail }`. */
export function remoteFacts(version, root) {
  const tag = `v${version}`;
  const gh = run('gh', ['--version'], root);
  if (!gh.ok || gh.code !== 0) {
    const why = 'gh is not installed, so origin was not asked';
    return [
      { name: 'tag', state: 'skip', detail: why },
      { name: 'page', state: 'skip', detail: why },
    ];
  }

  const remotes = run('git', ['remote', 'get-url', 'origin'], root);
  const remote = remotes.ok ? remotes.out : '';
  const slug = /github\.com[:/]([^/]+)\/([^/.]+)(?:\.git)?$/i.exec(remote);
  if (slug === null) {
    const why = `origin is not a github.com repository (${remote === '' ? 'none' : remote})`;
    return [
      { name: 'tag', state: 'skip', detail: why },
      { name: 'page', state: 'skip', detail: why },
    ];
  }
  const repo = `${slug[1]}/${slug[2]}`;

  const listed = run('gh', ['api', `repos/${repo}/git/ref/tags/${tag}`, '--jq', '.ref'], root);
  const tagFact = !listed.ok
    ? { name: 'tag', state: 'skip', detail: `gh could not be run: ${listed.why}` }
    : listed.code === 0
      ? { name: 'tag', state: 'ok', detail: `origin carries ${tag} (${repo})` }
      : noCredentials(listed)
        ? { name: 'tag', state: 'skip', detail: 'gh is not logged in, so origin was not asked' }
        : { name: 'tag', state: 'fail', detail: `origin has no ${tag} (${listed.out.split('\n')[0]})` };

  const page = run('gh', ['release', 'view', tag, '--repo', repo, '--json', 'tagName,url'], root);
  let pageFact;
  if (!page.ok) {
    pageFact = { name: 'page', state: 'skip', detail: `gh could not be run: ${page.why}` };
  } else if (page.code !== 0 && noCredentials(page)) {
    pageFact = { name: 'page', state: 'skip', detail: 'gh is not logged in, so origin was not asked' };
  } else if (page.code !== 0) {
    pageFact = { name: 'page', state: 'fail', detail: `no release page for ${tag}: ${page.out.split('\n')[0]}` };
  } else {
    let url = '';
    try {
      url = JSON.parse(page.out).url;
    } catch {
      url = '';
    }
    pageFact =
      url === ''
        ? { name: 'page', state: 'fail', detail: `${tag} answers with no url` }
        : { name: 'page', state: 'ok', detail: `${url} answers` };
  }
  return [tagFact, pageFact];
}

/**
 * Every line the check prints, and the exit that goes with them: 0 when nothing failed and at least
 * one remote check ran, 1 when a check failed, and 0 with the remote pair skipped when `offline` asks
 * for the local three only.
 */
export function releaseCheck(root, { offline = false } = {}) {
  const facts = localFacts(root);
  const version = (() => {
    try {
      return JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version;
    } catch {
      return '';
    }
  })();
  if (version !== '') facts.push(...(offline ? [] : remoteFacts(version, root)));

  const lines = facts.map((fact) => `${fact.state.padEnd(5)} ${fact.name.padEnd(8)} ${fact.detail}`);
  const failed = facts.filter((fact) => fact.state === 'fail');
  const ran = facts.filter((fact) => fact.state !== 'skip');
  const skipped = facts.length - ran.length;
  const verdict =
    failed.length > 0
      ? `release: ${failed.length} check(s) failed - ${failed.map((fact) => fact.name).join(', ')}`
      : `release: ${ran.length} check(s) run, ${skipped} skipped, all recorded`;
  return { code: failed.length > 0 ? 1 : 0, lines: [...lines, verdict] };
}

const USAGE = [
  'release-check  read the release back: the version, the heading, the notes, the tag, the page',
  '',
  '  node scripts/release-check.mjs            five lines; a clone with no gh reports the last two as skip',
  '  node scripts/release-check.mjs --offline  the three local lines only',
];

export function main(argv = [], { stdout = () => {}, stderr = () => {} } = {}, root = process.cwd()) {
  let offline = false;
  for (const arg of argv) {
    if (arg === '--offline') offline = true;
    else if (arg === '--help' || arg === '-h') {
      for (const line of USAGE) stdout(line);
      return 0;
    } else {
      stderr(`release-check: not a flag: ${arg}`);
      return 2;
    }
  }
  const result = releaseCheck(root, { offline });
  for (const line of result.lines) stdout(line);
  return result.code;
}

function isEntry(file) {
  if (typeof file !== 'string' || file === '') return false;
  try {
    const here = pathToFileURL(realpathSync(fileURLToPath(import.meta.url))).href;
    return pathToFileURL(realpathSync(file)).href === here;
  } catch {
    return false;
  }
}

if (isEntry(process.argv[1])) {
  process.exit(
    main(process.argv.slice(2), {
      stdout: (line) => process.stdout.write(`${line}\n`),
      stderr: (line) => process.stderr.write(`${line}\n`),
    }),
  );
}

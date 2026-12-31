// The spine, held against a file in this tree.
//
// The retro ledger lives at `<profile>/.rundown/retro.jsonl`, outside every clone: a session reading
// it finds its own rows mixed with every other tree's, and a stranger can read none of it. So the
// rows this repository wrote are published in `docs/retro-ledger.jsonl`, and this file applies the
// spine's rules to them - the same five the fold checks, minus the two that need the whole profile:
// a row is an object with the fields the fold reads, `class` and `cost` are in the vocabulary, a row
// carries what it is evidence of, and no id is used twice for the same event.
//
// The rules are the point. A ledger nobody reads is a promise to be careful, and this tree has paid
// for that twice: `claim` and `cmd` kept recurring after their closures because nothing turned the
// records red.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The tree this file is committed to. */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Where the published rows live, relative to the tree. */
export const LEDGER = 'docs/retro-ledger.jsonl';

/** What a row has to say. `key` is on an occurrence, `target` and `by` on a close. */
const FIELDS = Object.freeze(['v', 'event', 'id', 'at', 'class']);

/** The classes the fold counts, and the one word each costs when it happens. */
export const CLASSES = Object.freeze(['cmd', 'gate', 'tool', 'rule', 'claim', 'scope', 'read', 'ask']);
export const COSTS = Object.freeze(['turn', 'small']);
export const EVENTS = Object.freeze(['occurrence', 'close']);

/**
 * Read a ledger as rows. A line that is not an object is its own finding rather than an exception:
 * the file is published, so a hand edit is one of the ways it can go wrong, and the report should
 * name the line rather than a stack trace.
 */
export function read(text) {
  const rows = [];
  const findings = [];
  const lines = text.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line === '') continue;
    let row;
    try {
      row = JSON.parse(line);
    } catch (error) {
      findings.push({ line: index + 1, why: `not JSON: ${error.message}` });
      continue;
    }
    if (row === null || typeof row !== 'object' || Array.isArray(row)) {
      findings.push({ line: index + 1, why: 'not an object' });
      continue;
    }
    rows.push({ row, line: index + 1 });
  }
  return { rows, findings };
}

/**
 * The spine's rules over the rows. Each finding is `{ line, id, why }`, so a reader can go to the
 * line it is about; the id is blank only when the row could not be read far enough to have one.
 */
export function check(text) {
  const { rows, findings } = read(text);
  const seen = new Map();
  for (const { row, line } of rows) {
    const id = typeof row.id === 'string' ? row.id : '';
    for (const field of FIELDS) {
      if (row[field] === undefined || row[field] === '') {
        findings.push({ line, id, why: `no ${field}` });
      }
    }
    if (row.event !== undefined && !EVENTS.includes(row.event)) {
      findings.push({ line, id, why: `event is not ${EVENTS.join(' or ')}: ${String(row.event)}` });
    }
    if (row.class !== undefined && !CLASSES.includes(row.class)) {
      findings.push({ line, id, why: `class is not in the vocabulary: ${String(row.class)}` });
    }
    if (row.cost !== undefined && !COSTS.includes(row.cost)) {
      findings.push({ line, id, why: `cost is not ${COSTS.join(' or ')}: ${String(row.cost)}` });
    }
    if (row.event === 'occurrence' && (typeof row.what !== 'string' || row.what.trim() === '')) {
      findings.push({ line, id, why: 'an occurrence says no what' });
    }
    if (row.event === 'occurrence' && (typeof row.evidence !== 'string' || row.evidence.trim() === '')) {
      findings.push({ line, id, why: 'an occurrence carries no evidence' });
    }
    if (row.event === 'close') {
      if (typeof row.by !== 'string' || row.by.trim() === '') {
        findings.push({ line, id, why: 'a close names no by' });
      }
      if (!['gate', 'script', 'rule', 'skill', 'declined'].includes(row.target)) {
        findings.push({ line, id, why: `a close names no rung: ${String(row.target)}` });
      }
    }
    // One id is one row. The fold keys on the id, so a second row under the same one is a record the
    // summary double-counts rather than reads.
    if (id !== '') {
      const first = seen.get(id);
      if (first === undefined) {
        seen.set(id, line);
      } else {
        findings.push({ line, id, why: `id already read at line ${first}` });
      }
    }
  }
  return { rows: rows.length, ids: [...seen.keys()], findings };
}

/** The whole ledger, checked, and the line a reader compares. */
export function main(argv = [], { stdout = () => {}, stderr = () => {} } = {}, root = ROOT) {
  if (argv.includes('--help') || argv.includes('-h')) {
    for (const text of [
      'retro-check  the published retro ledger against the spine\'s rules',
      '',
      `  node scripts/retro-check.mjs              read ${LEDGER} and hold it`,
      '  node scripts/retro-check.mjs --file <p>   a ledger somewhere else, for a fixture',
      '',
      'exits 1 naming the line, the id and the rule a row broke',
    ]) {
      stdout(text);
    }
    return 0;
  }

  let file = path.join(root, LEDGER);
  const at = argv.indexOf('--file');
  if (at !== -1) {
    const named = argv[at + 1];
    if (named === undefined || named === '') {
      stderr('retro-check: --file wants a path');
      return 2;
    }
    file = path.resolve(root, named);
  } else if (argv.length > 0) {
    stderr(`retro-check: not a flag: ${argv[0]}`);
    return 2;
  }

  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    stderr(`retro-check: ${LEDGER} is not here: ${error.code ?? error.message}`);
    return 1;
  }

  const result = check(text);
  if (result.findings.length > 0) {
    for (const finding of result.findings) {
      const id = finding.id === '' ? '(no id)' : finding.id;
      stderr(`no   line ${finding.line} ${id}: ${finding.why}`);
    }
    stderr(`retro-check: ${result.findings.length} finding(s) over ${result.rows} row(s)`);
    return 1;
  }
  stdout(`ok   read ${result.rows} row(s), ${result.ids.length} id(s), from ${LEDGER}`);
  return 0;
}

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

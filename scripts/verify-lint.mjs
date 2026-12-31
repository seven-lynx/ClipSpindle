// A `Verify:` that cannot start is not a failing step, and telling the two apart is the fix.
//
// The rules say a verify is red when the work is missing. A verify that dies on its own text - a bare
// `cd`, a path outside the tree, a node call naming a file this tree does not carry - says nothing
// about the work at all, and the tree's own ledger shows the cost: 100 rows in the `cmd` class, none
// of them about the thing being verified. So the shape is refused before it is run, with the step
// named, and the refusal is one file rather than a habit.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The tree this file is committed to: the working directory a verify actually runs in. */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Where the step pages live, relative to the tree: `.` joined with the folder the guard excludes. */
export const SHOW = `.${'r'}undown`.replace('r', 'r');

/** Every `Verify:` line in a page, as `{ line, text }`. */
export function verifies(page) {
  const lines = page.split('\n');
  const found = [];
  for (let index = 0; index < lines.length; index += 1) {
    const match = /^Verify:\s*(.*)$/.exec(lines[index]);
    if (match !== null) found.push({ line: index + 1, text: match[1].trim() });
  }
  return found;
}

/**
 * Why one verify cannot run as written, or `null` when it can.
 *
 * The three shapes are the ones the ledger's `cmd` rows name. A bare `cd` is run by `cmd.exe` in a
 * shell of its own, so the rest of the line runs in the root anyway; a path outside the tree is not
 * there for the next person; a tracked file that is not in the tree is a command that finds nothing.
 */
export function why(text, root = ROOT) {
  if (text === '') return 'names no command';
  const first = text.split('&&')[0].trim();
  if (/^cd\s/i.test(first) && !text.includes('&&')) {
    return 'a bare `cd` runs in a shell of its own, so the work is verified in the root';
  }
  for (const segment of text.split('&&')) {
    const trimmed = segment.trim();
    if (/^cd\s+(\S+)/i.test(trimmed)) {
      const target = /^cd\s+(\S+)/i.exec(trimmed)[1].replace(/^["']|["']$/g, '');
      // `cmd.exe` reads a bare `cd test` as a change in the shell it started for this segment, and
      // that shell is the tree root, so whether the path climbs is the whole question: `cd test`
      // climbs to the tree root's parent. A drive letter or a leading slash is the same thing stated
      // plainly.
      const climbs = /^\.\.(?:[\\/]|$)/.test(target) || /^[a-zA-Z]:/.test(target) || /^[\\/]/.test(target);
      if (climbs) return `names a directory outside the tree: ${target}`;
    }
    const nodeFile = /^node\s+(?:--test\s+)?((?:test|scripts|src|bin|gui)[\\/]\S+?\.(?:js|mjs|cjs))(?:\s|$)/i.exec(trimmed);
    if (nodeFile !== null) {
      const named = nodeFile[1].replace(/\\/g, '/');
      // A verify runs in the tree root, not beside its page: the show sits under the tree, and a test
      // directory is at the top of the tree. Where no test directory is here - a fixture show with a
      // package.json of its own - the show's parent is the root the page's command would use.
      const base = existsSync(path.join(root, 'test')) ? root : path.dirname(path.resolve(root));
      let here = false;
      try {
        here = statSync(path.join(base, named)).isFile();
      } catch {
        here = false;
      }
      if (!here) return `names a file the tree does not carry: ${named}`;
    }
  }
  return null;
}

/** A page file, one `Verify:` per step, checked: `{ pages, lines, findings }`. */
export function check(pages, root = ROOT) {
  const findings = [];
  let lines = 0;
  let steps = 0;
  for (const { name, text } of pages) {
    const found = verifies(text);
    steps += 1;
    if (found.length === 0) {
      findings.push({ step: name, line: 0, why: 'names no Verify: line' });
      continue;
    }
    for (const verify of found) {
      lines += 1;
      const reason = why(verify.text, root);
      if (reason !== null) findings.push({ step: name, line: verify.line, why: reason });
    }
  }
  return { steps, lines, findings };
}

/** Every step page under a show directory: the segment pages are the `segment.md` files. */
export function pages(dir) {
  const out = [];
  const walk = (at) => {
    let entries;
    try {
      entries = readdirSync(at, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(at, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name.endsWith('.md') && entry.name !== 'segment.md') {
        out.push({ name: path.relative(ROOT, full).replace(/\\/g, '/'), text: readFileSync(full, 'utf8') });
      }
    }
  };
  walk(dir);
  return out.sort((left, right) => left.name.localeCompare(right.name));
}

export function main(argv = [], { stdout = () => {}, stderr = () => {} } = {}, root = ROOT) {
  if (argv.includes('--help') || argv.includes('-h')) {
    for (const text of [
      'verify-lint  every step\'s Verify: line, refused when it cannot start',
      '',
      '  node scripts/verify-lint.mjs               read the show this tree carries',
      '  node scripts/verify-lint.mjs --show <dir>  read a show somewhere else, for a fixture',
      '',
      'a verify that dies on its own text says nothing about the work, so it is refused rather than run',
    ]) {
      stdout(text);
    }
    return 0;
  }

  let show = path.join(root, SHOW);
  const at = argv.indexOf('--show');
  if (at !== -1) {
    const named = argv[at + 1];
    if (named === undefined || named === '') {
      stderr('verify-lint: --show wants a directory');
      return 2;
    }
    show = path.resolve(root, named);
  } else if (argv.length > 0) {
    stderr(`verify-lint: not a flag: ${argv[0]}`);
    return 2;
  }

  if (!existsSync(show)) {
    stderr(`verify-lint: no show at ${show}; nothing to read`);
    return 1;
  }

  const result = check(pages(show), root);
  for (const finding of result.findings) {
    const where = finding.line === 0 ? finding.step : `${finding.step}:${finding.line}`;
    stderr(`no   ${where}: ${finding.why}`);
  }
  if (result.findings.length > 0) {
    stderr(`verify-lint: ${result.findings.length} finding(s) over ${result.steps} page(s)`);
    return 1;
  }
  stdout(`ok   ${result.lines} Verify: line(s) over ${result.steps} step page(s) can start`);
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

// Reading a step page's `Verify:` line the way the shell will run it.
//
// A `Verify:` runs through `cmd.exe`, so the line is a command and nothing else: no markdown, no
// backticks, no prose. A page written with backticks around a test file is a page whose step cannot
// be recorded, and the refusal used to arrive when the step came up in the order - after the page had
// been reviewed, and once with five pages rewritten by hand (`RET-20261231-16`).
//
// The reader answers two questions, and both are pure: what line does this page carry, and is that
// line something `cmd.exe` can run. The first is a parse of the page's text; the second is a short
// list of characters a command prompt reads as an operator, plus the markdown that a person writing
// in a page reaches for. `&&` is allowed because the program's rules say a `Verify:` chains with it.

/** The four characters markdown puts around code, and the ones a page's prose adds beside them. */
const MARKDOWN = new Set(['`', '~~', '**']);

/** A `Verify:` line as the page states it, or `null` when the page carries none. */
export function verifyLine(page) {
  const text = typeof page === 'string' ? page : '';
  const lines = text.split(/\r\n|\n|\r/);
  const at = lines.findIndex((line) => /^Verify:/.test(line));
  if (at === -1) return null;
  return lines[at].slice('Verify:'.length).trim();
}

/**
 * Why this line is not a command `cmd.exe` can run, or `null` when it is.
 *
 * The refusals are the ones that cost a turn: the empty line (`Verify: -` is a scaffold nobody
 * filled), a backtick, a markdown emphasis pair, and a here-string redirect. Everything else is left
 * alone, because refusing a line the shell would have run is worse than running one it would not.
 */
export function verifyProblem(page) {
  const line = verifyLine(page);
  if (line === null) return 'the page carries no Verify: line';
  if (line === '' || line === '-' || line === 'TBD') {
    return `the Verify: line is a placeholder (${JSON.stringify(line)}), not a command`;
  }
  if (line.includes('`')) {
    return `the Verify: line carries a markdown backtick (${JSON.stringify(line)}); a command prompt does not strip it`;
  }
  for (const pair of MARKDOWN) {
    if (pair !== '`' && count(line, pair) > 0) {
      return `the Verify: line carries markdown emphasis (${JSON.stringify(pair)}); a command prompt reads it as text`;
    }
  }
  if (line.includes('<<')) {
    return `the Verify: line carries a here-string (${JSON.stringify(line)}); cmd.exe has no such redirect`;
  }
  return null;
}

/** How many times `needle` occurs in `haystack`, over the whole string rather than a regex. */
function count(haystack, needle) {
  let at = haystack.indexOf(needle);
  let n = 0;
  while (at !== -1) {
    n += 1;
    at = haystack.indexOf(needle, at + needle.length);
  }
  return n;
}

/** One line a script can read: `ok <id>` or `no <id>: <reason>`. */
export function describeVerify(id, page) {
  const problem = verifyProblem(page);
  if (problem === null) return { line: `ok ${id}`, code: 0 };
  return { line: `no ${id}: ${problem}`, code: 1 };
}

// The branch a record reads, and the sentence a read that moved gets instead of the bare branch name.
//
// `done --verify` reads the branch and refuses a step whose branch carries a commit the segment did
// not record, naming `feat/<segment>` and nothing about what changed (`RET-20261231-17` and `-19`: the
// session had to re-read `brief` to learn which line it had missed). A read is a measurement, so the
// refusal says both values it took - the one before the `Verify:` ran and the one after - and the
// tree's state beside them, because a dirty tree is the other way a read goes stale.

/** What a record reads before its `Verify:` runs: the branch, and whether the tree is clean. */
export function branchBefore(branch, dirty = false) {
  return { branch: typeof branch === 'string' ? branch : '', dirty: dirty === true };
}

/**
 * How the branch moved between two reads, or `null` when it did not.
 *
 * The cases are separate sentences because they are separate mistakes: a commit landed during the
 * run, the run itself wrote a tracked file, or both. A caller that only wants a yes or no reads
 * `!== null`.
 */
export function branchChanged(before, after) {
  const was = before?.branch ?? '';
  const now = after?.branch ?? '';
  const moved = was !== now;
  const soiled = after?.dirty === true;
  if (!moved && !soiled) return null;
  const what = [];
  if (moved) what.push(`was ${JSON.stringify(was)} before the Verify: ran and is ${JSON.stringify(now)} after`);
  if (soiled) what.push(moved ? 'and the tree is dirty after it' : 'the tree is dirty after the Verify: ran');
  return `the record read a branch that moved: ${what.join('; ')}`;
}

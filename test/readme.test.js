// The front page answers the three questions a reader asks before the guide: what went wrong,
// what to copy to keep a project, and where to report a defect. Each section is read from the
// README rather than trusted to stay after a reflow.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

/** The body of one `## Heading` section, up to the next heading of the same or higher level. */
function section(heading) {
  const at = readme.indexOf(`\n## ${heading}\n`);
  assert.notEqual(at, -1, `README has a "## ${heading}" section`);
  const rest = readme.slice(at + 1);
  const end = rest.slice(1).search(/\n## /);
  return end === -1 ? rest : rest.slice(0, end + 1);
}

test('the README troubleshooting names the common refusals and links the guide', () => {
  const body = section('Troubleshooting');
  assert.match(body, /docs\/user-guide\.md/);
  assert.match(body, /no project\.yaml/);
  assert.match(body, /mock asset/i);
  assert.match(body, /render-font-missing/);
  assert.match(body, /exit 3/i);
});

test('the README backup section says a project is a directory and what is derived', () => {
  const body = section('Backup and restore');
  assert.match(body, /is a directory/);
  assert.match(body, /copy/i);
  assert.match(body, /exports\//);
  assert.match(body, /assets\/generated\//);
});

test('the README feedback section names the issue tracker and the security route', () => {
  const body = section('Feedback');
  assert.match(body, /https:\/\/github\.com\/seven-lynx\/clipspindle\/issues/);
  assert.match(body, /SECURITY\.md/);
});

test('the README licence section points at the third-party notices', () => {
  const body = readme.slice(readme.indexOf('\n## Licence\n'));
  assert.match(body, /NOTICE/);
});

// What a green run does not prove is a list the README keeps, and a list nobody checks drifts. Each
// paragraph claims a test and a reason; this reads both and fails when either moves, so the honesty
// section is the tree's own statement rather than a sentence somebody wrote once.
//
// It reads `README.md` and the `test/*.test.js` it names, so CI needs nothing local.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const exists = (rel) => existsSync(new URL(`../${rel}`, import.meta.url));

/** The section's body: from its heading to the next heading of the same level. */
function section(source, heading) {
  const lines = source.split(/\r\n|\n|\r/);
  const start = lines.findIndex((line) => line.trim() === heading);
  assert.notEqual(start, -1, `${heading} is a heading in README.md`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^##\s/.test(line));
  return end === -1 ? rest.join('\n') : rest.slice(0, end).join('\n');
}

const body = section(read('README.md'), '## Test');

/** The bullets, each a paragraph of wrapped lines, cut on the dash that opens it. */
function bullets(source) {
  const found = [];
  let lines = null;
  for (const line of source.split(/\r\n|\n|\r/)) {
    if (line.startsWith('- **')) {
      lines = [line];
      found.push(lines);
    } else if (lines && line.trim() !== '') {
      lines.push(line);
    } else if (lines) {
      lines = null;
    }
  }
  return found.map((wrapped) => wrapped.map((line) => line.trim()).join(' ').replace(/\s+/g, ' '));
}

const claims = bullets(body);

test('the honesty list names what a green run does not prove', () => {
  assert.ok(claims.length >= 5, `the list keeps its five claims, found ${claims.length}`);
  for (const claim of claims) {
    assert.match(claim, /\*\*No .+\.\*\*/, `each bullet opens with a bold claim: ${claim.slice(0, 60)}`);
  }
});

test('every claim names what covers it', () => {
  for (const claim of claims) {
    assert.match(claim, /What covers it:/, `a claim with no cover is a warning nobody reads: ${claim.slice(0, 60)}`);
  }
});

test('every test a claim names is in the tree', () => {
  const named = new Set(claims.flatMap((claim) => [...claim.matchAll(/`(test\/[\w.-]+\.test\.js)`/g)].map(([, file]) => file)));
  assert.ok(named.size > 0, 'a claim names the test that covers it');
  for (const file of named) assert.ok(exists(file), `${file} is cited and is not here`);
});

test('a claim that says a test skips names the skip it reads', () => {
  // A paragraph that promises "skips" is only honest if the named file really skips, so the word in
  // the README and `t.skip` in the file are held together rather than trusted.
  const promising = claims.filter((claim) => /\bskips?\b/.test(claim));
  assert.ok(promising.length > 0, 'the list states the skips it knows about');
  for (const claim of promising) {
    const files = [...claim.matchAll(/`(test\/[\w.-]+\.test\.js)`/g)].map(([, file]) => file);
    assert.ok(files.length > 0, `a skip claim names the file that skips: ${claim.slice(0, 60)}`);
    for (const file of files) {
      assert.match(read(file), /\.skip\(/, `${file} is said to skip and calls no t.skip`);
    }
  }
});

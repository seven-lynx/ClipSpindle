// The review sidecar (`src/review.js`): comments anchored to frames, decisions bound to the digest
// they approved, and one file per cut revision.
//
// The fixture is a project `init` wrote, `plan` planned and `assemble` cut, then a `writeTimeline`
// revision bumped when a test needs a second version. The digest expected in a decision is computed
// here with `node:crypto`, so the module cannot agree with itself about a wrong hash.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { assembleProject } from '../src/assemble.js';
import { initProject } from '../src/init.js';
import { planProject } from '../src/planner.js';
import { PREVIEW_FILE } from '../src/render.js';
import {
  REVIEW_DECISIONS,
  ReviewError,
  addComment,
  addDecision,
  resolveComment,
  reviewReport,
  reviewViews,
} from '../src/review.js';
import { updateScene } from '../src/storyboard.js';
import { timelineOf, writeTimeline } from '../src/timeline.js';
import * as reviewModule from '../src/review.js';

/** A temporary directory, removed when the test ends. */
function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-review-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const BEATS = [
  'Meet a clearer way to organize your work.',
  'Find the details you need, right when you need them.',
  'Try it today.',
];

const BRIEF = ['# Spring feature launch', '', '## What this is', '', BEATS.join(' '), ''].join('\n');
const IDS = ['scene-01', 'scene-02', 'scene-03'];

function planned(t) {
  const dir = initProject({ name: 'spring-launch', cwd: workspace(t), template: 'product-ad' }).dir;
  writeFileSync(join(dir, 'brief.md'), BRIEF);
  planProject({ dir, overwrite: true });
  return dir;
}

function filled(dir, id) {
  const relative = `assets/generated/${id}.mp4`;
  mkdirSync(join(dir, 'assets/generated'), { recursive: true });
  writeFileSync(join(dir, relative), `not really a video: ${id}`);
  updateScene(dir, id, { 'visual.status': 'ready', 'visual.source': relative });
  return relative;
}

function cut(t) {
  const dir = planned(t);
  filled(dir, 'scene-01');
  filled(dir, 'scene-02');
  updateScene(dir, 'scene-03', { on_screen_text: 'Try it today' });
  assembleProject({ dir });
  return dir;
}

/** Give the cut revision 1, the first written revision a review can be keyed by. */
function firstRevision(dir) {
  return writeTimeline({ dir, scenes: timelineOf({ dir }).scenes.map((scene) => ({ id: scene.id })) });
}

/** Bump the cut from revision 1 to revision 2 with the same scene order. */
function bumpRevision(dir) {
  return writeTimeline({
    dir,
    scenes: timelineOf({ dir }).scenes.map((scene) => ({ id: scene.id })),
    revision: 1,
  });
}

test('a comment anchors to a frame and survives a version bump', (t) => {
  const dir = cut(t);
  firstRevision(dir);
  assert.equal(reviewReport({ dir }).version, 1, 'the first written revision is version 1');

  const added = addComment({
    dir,
    scene: 'scene-01',
    frame: 12,
    end_frame: 24,
    body: 'Hold the opening a beat longer',
    author: 'Maya',
    at: '2026-12-22T12:00:00.000Z',
  });

  assert.equal(added.version, 1);
  assert.equal(added.entry.id, 'c1');
  assert.equal(added.entry.scene, 'scene-01');
  assert.equal(added.entry.frame, 12);
  assert.equal(added.entry.end_frame, 24);
  assert.equal(added.entry.resolved, false);
  assert.ok(existsSync(join(dir, 'reviews', '1.yaml')), 'the sidecar is text at reviews/1.yaml');

  const beforeBump = reviewReport({ dir });
  assert.equal(beforeBump.comments.length, 1);
  assert.equal(beforeBump.comments[0].frame, 12);
  assert.equal(beforeBump.views.proxy.relative, PREVIEW_FILE, 'the derived proxy is exposed');

  bumpRevision(dir);
  assert.equal(timelineOf({ dir }).revision, 2, 'the cut moved to revision 2');

  const afterBump = reviewReport({ dir });
  assert.equal(afterBump.version, 2, 'the new revision has its own sidecar');
  assert.deepEqual(afterBump.comments, [], 'the new version starts a clean slate');
  assert.deepEqual(afterBump.decisions, []);
  assert.equal(afterBump.history.length, 1, 'the old version remains readable as history');
  assert.equal(afterBump.history[0].version, 1);
  assert.equal(afterBump.history[0].comments[0].id, 'c1');
  assert.equal(afterBump.history[0].comments[0].frame, 12);
  assert.equal(afterBump.history[0].comments[0].end_frame, 24);
  assert.equal(
    reviewReport({ dir, version: 1 }).comments[0].body,
    'Hold the opening a beat longer',
    'asking for the older version still returns the comment',
  );
});

test('a decision names the digest it approved, and no latest shortcut exists', (t) => {
  const dir = cut(t);
  const take = 'the bytes a person watched\n';
  const relative = 'exports/landscape.mp4';
  mkdirSync(join(dir, 'exports'), { recursive: true });
  writeFileSync(join(dir, relative), take);
  const digest = `sha256:${createHash('sha256').update(take).digest('hex')}`;

  const decided = addDecision({
    dir,
    decision: 'approve',
    file: relative,
    note: 'Watched the whole cut',
    at: '2026-12-22T12:05:00.000Z',
  });

  assert.equal(decided.entry.decision, 'approve');
  assert.equal(decided.entry.digest, digest, 'the decision names the sha256 of the bytes it approved');
  assert.equal(decided.entry.bytes, Buffer.byteLength(take));
  assert.equal(decided.entry.note, 'Watched the whole cut');

  const report = reviewReport({ dir });
  assert.equal(report.decisions.length, 1);
  assert.equal(report.decisions[0].digest, digest);
  assert.ok(readFileSync(join(dir, 'reviews', '1.yaml'), 'utf8').includes(digest));

  addDecision({ dir, decision: 'request_changes', digest, bytes: Buffer.byteLength(take) });
  assert.deepEqual(
    reviewReport({ dir }).decisions.map((entry) => entry.decision),
    ['approve', 'request_changes'],
  );

  assert.throws(
    () => addDecision({ dir, decision: 'approve', note: 'No bytes named' }),
    (error) => error instanceof ReviewError && /names the bytes/.test(error.message),
    'a decision without a file or a digest is refused',
  );
  assert.throws(
    () => addDecision({ dir, decision: 'reject', digest }),
    (error) => error instanceof ReviewError && /not one of comment, approve, request_changes/.test(error.message),
  );
  assert.deepEqual(REVIEW_DECISIONS, ['comment', 'approve', 'request_changes']);
  assert.equal(
    Object.keys(reviewModule).some((name) => /latest/i.test(name)),
    false,
    'the module exports no approve-latest shortcut',
  );
});

test('a resolved comment is a todo state and a refused id names the ids there are', (t) => {
  const dir = cut(t);
  const added = addComment({ dir, scene: 'scene-01', frame: 0, body: 'Trim here' });
  const resolved = resolveComment({ dir, id: added.entry.id });

  assert.equal(resolved.entry.resolved, true);
  assert.equal(reviewReport({ dir }).comments[0].resolved, true);
  assert.throws(
    () => resolveComment({ dir, id: 'c9' }),
    (error) => error instanceof ReviewError && /no comment "c9"/.test(error.message) && /c1/.test(error.message),
  );
  assert.throws(
    () => addComment({ dir, scene: 'scene-01', frame: -1, body: 'Bad anchor' }),
    TypeError,
  );
  assert.throws(
    () => addComment({ dir, scene: 'scene-01', frame: 10, end_frame: 5, body: 'Backwards' }),
    (error) => error instanceof ReviewError && /range ends at 5 before its start at 10/.test(error.message),
  );
});

test('the report exposes the proxy, contact sheet and compare view paths', (t) => {
  const dir = cut(t);
  const views = reviewViews({ dir, version: 1 });

  assert.equal(views.proxy.relative, PREVIEW_FILE);
  assert.equal(views.proxy.exists, false);
  assert.equal(views.contact_sheet.relative, 'reviews/1/contact-sheet.png');
  assert.equal(views.compare.relative, 'reviews/1/compare.html');
  assert.equal(views.contact_sheet.path, join(dir, 'reviews', '1', 'contact-sheet.png'));

  mkdirSync(join(dir, 'edit'), { recursive: true });
  writeFileSync(join(dir, PREVIEW_FILE), 'a proxy');
  assert.equal(reviewViews({ dir, version: 1 }).proxy.exists, true, 'a rendered proxy is exposed as present');
  assert.equal(reviewReport({ dir }).views.proxy.relative, PREVIEW_FILE);
});

test('the review sidecar is stated in docs/formats.md', () => {
  const doc = readFileSync(new URL('../docs/formats.md', import.meta.url), 'utf8');
  assert.match(doc, /^## Review$/m);
  for (const token of ['reviews/<version>.yaml', 'end_frame', 'request_changes', 'contact-sheet.png', 'compare.html']) {
    assert.ok(doc.includes(token), `docs/formats.md names ${token}`);
  }
});

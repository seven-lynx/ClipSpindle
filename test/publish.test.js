// The places a film is posted, and what this build can say about a delivery before it goes there.
//
// A platform is a closed list of four rules - a shape, a title cap, a tag cap and the length past
// which a film there is a different kind of post - and the list is held here from both ends: the
// module's table against `ASPECT_RATIOS`, and against the table `docs/formats.md` prints, so a cap
// that moved in one copy and not the other fails rather than packing a film nobody can post.
//
// The check itself is held from three sides: a delivery inside every rule is answered with nothing,
// a delivery outside one is answered with a sentence that names both numbers, and a name the list
// does not hold is refused before a frame is drawn. The last is the one a caller sees first, so it
// is held through `exportProject` as well as the module.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { assembleProject } from '../src/assemble.js';
import { EXPORTS_DIRECTORY, exportProject } from '../src/export.js';
import { initProject } from '../src/init.js';
import { planProject } from '../src/planner.js';
import {
  PLATFORMS,
  PLATFORM_NAMES,
  PlatformError,
  platformCheck,
  platformFor,
} from '../src/platforms.js';
import { ASPECT_RATIOS } from '../src/project.js';
import { updateScene } from '../src/storyboard.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

/** The beats and the brief `test/quality.test.js` plans with: three scenes that state words. */
const BEATS = [
  'Meet a clearer way to organize your work.',
  'Find the details you need, right when you need them.',
  'Try it today.',
];

const BRIEF = ['# Spring feature launch', '', '## What this is', '', BEATS.join(' '), ''].join('\n');

/** A temporary directory, removed when the test ends. */
function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-publish-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** A project with a cut and no sound: the shape `9:16`, sixteen seconds, three scenes of words. */
function cut(t) {
  const dir = initProject({ name: 'spring-launch', cwd: workspace(t), template: 'product-ad' }).dir;
  writeFileSync(join(dir, 'brief.md'), BRIEF);
  planProject({ dir, overwrite: true });
  mkdirSync(join(dir, 'assets/generated'), { recursive: true });
  for (const id of ['scene-01', 'scene-02']) {
    const relative = `assets/generated/${id}.mp4`;
    writeFileSync(join(dir, relative), `not really a video: ${id}`);
    updateScene(dir, id, { 'visual.status': 'ready', 'visual.source': relative });
  }
  [5, 7, 4].forEach((seconds, index) =>
    updateScene(dir, ['scene-01', 'scene-02', 'scene-03'][index], { duration_seconds: seconds }),
  );
  updateScene(dir, 'scene-03', { on_screen_text: 'Try it today' });
  assembleProject({ dir });
  return dir;
}

/** The renderer a machine has, as the rest of the suite writes it: `node` draws, and a probe reads. */
let programs = 0;
function program(dir) {
  programs += 1;
  const path = join(dir, `renderer-${programs}.mjs`);
  const probePath = join(dir, `probe-${programs}.mjs`);
  writeFileSync(
    path,
    `import { writeFileSync } from 'node:fs';\n` +
      'writeFileSync(process.argv.at(-1), JSON.stringify(process.argv.slice(2)));\n',
  );
  writeFileSync(
    probePath,
    `import { readFileSync } from 'node:fs';\n` +
      "const drawn = JSON.parse(readFileSync(process.argv.at(-1), 'utf8'));\n" +
      "const [, width, height] = /scale=(\\d+):(\\d+)/.exec(drawn[drawn.indexOf('-filter_complex') + 1]);\n" +
      'process.stdout.write(JSON.stringify({ streams: [{ width: Number(width), height: Number(height) }], ' +
      'format: { duration: drawn.at(-2) } }));\n',
  );
  return {
    command: process.execPath,
    args: [path],
    probe: { command: process.execPath, args: [probePath] },
  };
}

/** The cells of the `### Platforms` table, with the backticks a name is written in stripped. */
function platformTable(doc) {
  const start = doc.indexOf('### Platforms');
  assert.ok(start >= 0, '`## Exports` holds a `### Platforms`');
  const rest = doc.slice(start + '### Platforms'.length);
  const end = rest.search(/^#{2,3} /m);
  const body = end < 0 ? rest : rest.slice(0, end);

  return body
    .split(/\r?\n/)
    .filter((line) => line.startsWith('| `'))
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim().replace(/`/g, '')));
}

// The list is what makes the check possible, so the four facts each entry must carry are the test:
// a platform without a shape, a cap or a length is a platform nothing can be checked against.
test('every platform states its shape, its two caps and the length that changes the post', () => {
  assert.deepEqual([...PLATFORM_NAMES], ['shorts', 'tiktok', 'reels', 'feed', 'wide']);

  for (const name of PLATFORM_NAMES) {
    const platform = PLATFORMS[name];
    assert.ok(platform.label.length > 0, `${name} names itself in a sentence`);
    assert.ok(ASPECT_RATIOS.includes(platform.ratio), `${name} is a shape a film can be drawn in`);
    assert.ok(Number.isInteger(platform.title_cap) && platform.title_cap > 0, `${name} has a title cap`);
    assert.ok(Number.isInteger(platform.tag_cap) && platform.tag_cap > 0, `${name} has a tag cap`);
    assert.ok(
      platform.max_seconds === null || Number.isInteger(platform.max_seconds),
      `${name} states the length past which a post is a different kind of post`,
    );
    assert.ok(platform.note.length > 0, `${name} carries the sentence nobody finds anywhere else`);
  }

  assert.ok(
    Object.isFrozen(PLATFORMS) && Object.isFrozen(PLATFORMS.shorts),
    'a caller cannot edit the list',
  );
  assert.deepEqual(platformFor('wide'), { name: 'wide', ...PLATFORMS.wide });
});

// The doc prints the same facts, in the same order, so a cap edited in one copy and not the other
// fails here rather than packing a film for a page that has moved on.
test('the doc and the module print the same table', () => {
  const rows = platformTable(read('docs/formats.md'));

  assert.deepEqual(rows.map(([name]) => name), [...PLATFORM_NAMES], 'the doc lists them in order');
  rows.forEach(([name, shape, titles, tags, rest], index) => {
    const platform = PLATFORMS[PLATFORM_NAMES[index]];
    assert.equal(shape, platform.ratio, `${name} states its shape`);
    assert.equal(titles, String(platform.title_cap), `${name} states its title cap`);
    assert.equal(tags, String(platform.tag_cap), `${name} states its tag cap`);
    const length = platform.max_seconds === null ? 'no limit' : `${platform.max_seconds}s`;
    assert.ok(rest.startsWith(length), `${name} states its length: ${length}`);
  });
});


// The one refusal in this slice: a word the list does not hold is answered with the words it does,
// which is a sentence a person can act on rather than a `null` they would have to guess about.
test('a name outside the list is refused with the names it holds', () => {
  assert.throws(
    () => platformFor('poster'),
    (error) => {
      assert.ok(error instanceof PlatformError);
      for (const name of PLATFORM_NAMES) assert.match(error.message, new RegExp(name));
      assert.match(error.message, /no platform "poster"/);
      return true;
    },
  );
  assert.throws(() => platformCheck({ platform: null }), PlatformError);
});

// A delivery inside every rule is answered with nothing at all - not a `pass`, because there is
// nothing to say, and the empty list is what a caller reads as "post it".
test('a delivery inside every rule is answered with nothing', () => {
  assert.deepEqual(
    platformCheck({
      platform: 'shorts',
      delivery: { aspect_ratio: '9:16', duration_seconds: 60, titles: ['Try it today'], tags: ['a', 'b'] },
    }),
    [],
  );
});

// Outside a rule, one sentence per disagreement, each naming both numbers - the shape, the length
// that changes what the post is, the title, and the tag count.
test('a delivery outside a rule is answered in both numbers', () => {
  const findings = platformCheck({
    platform: 'shorts',
    delivery: {
      aspect_ratio: '16:9',
      duration_seconds: 61,
      titles: ['x'.repeat(112)],
      tags: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'],
    },
  });

  assert.equal(findings.length, 4, 'one sentence for each rule broken');
  assert.match(findings[0], /16:9.*9:16/, 'the shape, both numbers');
  assert.match(findings[1], /61s.*60s/, 'the length, both numbers');
  assert.match(findings[1], /different kind of post/, 'and what that length means');
  assert.match(findings[2], /112 characters.*100/, 'the title, both numbers');
  assert.match(findings[3], /9 tags.*3.*6 would not appear/, 'the tags, both counts and the loss');
});


// The flag reaches the engine's answer: a platform is carried on the delivery, its findings with it,
// and the shape is the film's rather than the flag's - so the same file is inside the rules on one
// platform and outside them on another.
test('an export carries the platform and what the delivery breaks there', async (t) => {
  const dir = cut(t);

  const inside = await exportProject({ dir, platform: 'shorts', renderer: program(dir) });
  assert.equal(inside.platform, 'shorts');
  assert.deepEqual(inside.platformFindings, [], 'a vertical minute inside 9:16 breaks nothing');

  const outside = await exportProject({ dir, platform: 'wide', renderer: program(dir) });
  assert.equal(outside.platformFindings.length, 1, 'the same film is not a wide one');
  assert.match(outside.platformFindings[0], /9:16.*16:9/);

  const unnamed = await exportProject({ dir, renderer: program(dir) });
  assert.equal(unnamed.platform, null, 'naming none packs for nowhere');
  assert.deepEqual(unnamed.platformFindings, []);
});

// The name is checked before the project is read, so a typo costs no frames and says what it could
// have been - the rule every other closed list in this tree keeps.
test('a platform this build does not hold is refused before a render', async (t) => {
  const dir = cut(t);

  await assert.rejects(
    () => exportProject({ dir, platform: 'poster', renderer: program(dir) }),
    (error) => {
      assert.ok(error instanceof PlatformError);
      assert.match(error.message, /shorts/);
      return true;
    },
  );
  assert.equal(existsSync(join(dir, EXPORTS_DIRECTORY)), false, 'nothing was written');
});


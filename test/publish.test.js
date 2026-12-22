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
import { PUBLISH_TAG_LIMIT, publishName, tagsOf, titlesOf } from '../src/publish.js';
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


/** `project.yaml` with one line replaced, so a test reads as the setting it changed. */
function setting(dir, name, value) {
  const path = join(dir, 'project.yaml');
  const text = readFileSync(path, 'utf8');
  const next = text.replace(new RegExp(`^${name}: .*$`, 'm'), `${name}: ${value}`);
  assert.notEqual(next, text, `project.yaml states ${name}`);
  writeFileSync(path, next);
}

/** The copy an export wrote, read back as the text a person would see. */
const copyOf = (dir, name) => readFileSync(join(dir, EXPORTS_DIRECTORY, publishName(name)), 'utf8');

// The pack is the artefact a person holds, so the file has to be there beside the film and carry every
// section the doc states - a file of five headings and nothing under them would pass a weaker test.
test('a delivery writes the copy a person pastes, beside the film and its record', async (t) => {
  const dir = cut(t);
  const exported = await exportProject({ dir, renderer: program(dir) });

  assert.ok(existsSync(exported.publishPath), 'the copy is written');
  const text = copyOf(dir, exported.name);
  for (const heading of ['Titles', 'Tags', 'AI-generated content', 'Credits', 'Quality']) {
    assert.match(text, new RegExp(`^${heading}$`, 'm'), `the file holds ${heading}`);
  }
  assert.match(text, /^Spring launch$/m, 'the title is the first line and the first candidate');
  assert.match(text, /2 of 3 scenes were drawn by a model/, 'the label counts what a model made');
  assert.match(text, /assets\/generated\/scene-01\.mp4 - generated video, scene-01/, 'the credits name the file');
  assert.match(text, /^warn - the film carries no audio track/m, 'and the report is the last block');
  assert.match(text, /no platform named, so nothing was cut/, 'naming none cuts nothing');
  assert.doesNotMatch(text, /^Platform: /m, 'and there is no platform block to be wrong about');
});

// The credits are where an upload form takes attribution: the fields a scene states for its file
// reach the copy, and a file whose scene states neither is not given a credit nobody wrote.
test('the credits print the author and license a scene states, and invent none', async (t) => {
  const dir = cut(t);
  updateScene(dir, 'scene-01', {
    'visual.author': 'Mara Voss',
    'visual.license': 'CC-BY-4.0',
  });

  const exported = await exportProject({ dir, renderer: program(dir) });
  const text = copyOf(dir, exported.name);

  assert.match(
    text,
    /- assets\/generated\/scene-01\.mp4 - generated video, scene-01, author: Mara Voss, license: CC-BY-4\.0/,
    'the credits name the author and license the scene states',
  );
  assert.match(
    text,
    /- assets\/generated\/scene-02\.mp4 - generated video, scene-02(?:\r?\n|$)/,
    'a clip that states neither prints only the file, type and scene',
  );
  assert.doesNotMatch(text, /scene-02.*author/, 'and no author is invented for it');
});

// A named platform is what a cap comes from: the long title is cut to its sentence, the tag list to
// its count, and the file says both numbers rather than discarding words quietly.
test('a named platform cuts the titles and the tags, and the file says how many were lost', async (t) => {
  const dir = cut(t);
  setting(dir, 'title', `"${'A title nobody would read to the end of, '}${'x'.repeat(80)}"`);

  const exported = await exportProject({ dir, platform: 'shorts', renderer: program(dir) });
  const text = copyOf(dir, exported.name);

  assert.match(text, /titles cut to 100: 1/, 'the title was cut, and the cap is named');
  assert.match(text, /tags kept: 3 of 8/, 'the tags were cut, and both counts are named');
  const kept = text.split('\n').find((line) => line.startsWith('#'));
  assert.equal(kept.split(' ').length, 3, 'the tag line holds the platform count and no more');

  assert.match(text, /^Platform: shorts \(9:16, 100-character titles, 3 tags\)$/m);
  assert.match(text, /a Short runs a minute or less/, "the platform's own note is in its own words");
  assert.match(text, /the film is inside every rule this build checks/, 'and what it breaks is said');
});

// A delivery outside a rule is still packed: the sentences it breaks are in the file a person opens
// before they upload, and the film is written anyway.
test('a delivery outside a rule carries the sentences into the pack', async (t) => {
  const dir = cut(t);
  const exported = await exportProject({ dir, platform: 'wide', renderer: program(dir) });

  const text = copyOf(dir, exported.name);
  assert.match(text, /what this film breaks here/);
  assert.match(text, /- the film is 9:16 and YouTube shows 16:9/, 'the sentence, printed verbatim');
});


// The words in the file are the film's: a project that states Turkish gets Turkish headings, and the
// platform's own note stays in the platform's words, because that is the page it came from.
test("the copy follows the film's language, and the platform rules do not", async (t) => {
  const dir = cut(t);
  setting(dir, 'language', 'tr');

  const exported = await exportProject({ dir, platform: 'shorts', renderer: program(dir) });
  const text = copyOf(dir, exported.name);

  assert.match(text, /^Başlıklar$/m, 'the headings are the film language');
  assert.match(text, /^Etiketler$/m);
  assert.match(text, /a Short runs a minute or less/, "the platform's note is not translated");
  assert.match(text, /film bu derlemenin denetlediği her kuralın içinde/, 'and the block around it is');
});

// A language this build has no headings for gets English rather than a file with the words missing,
// which is what the doc promises and what `wordsFor` does.
test('a language this build does not write falls back to English', async (t) => {
  const dir = cut(t);
  setting(dir, 'language', 'fr');

  const exported = await exportProject({ dir, renderer: program(dir) });
  assert.match(copyOf(dir, exported.name), /^Titles$/m);
});

// The titles and the tags are derived from what the project already holds, which is the whole reason a
// person does not retype them: the title, the line each scene shows, and the words it says.
test('the titles and the tags come from the project, not from a caller', () => {
  const loaded = {
    project: { title: 'Spring launch', language: 'en' },
    storyboard: {
      scenes: [
        { id: 'scene-01', on_screen_text: 'Meet a clearer way', narration: 'Meet a clearer way to organize your work.' },
        { id: 'scene-02', on_screen_text: 'Find the details', narration: 'Find the details you need.' },
        { id: 'scene-03', on_screen_text: 'Meet a clearer way', narration: 'Meet a clearer way again.' },
      ],
    },
  };

  assert.deepEqual(titlesOf({ loaded }), ['Spring launch', 'Meet a clearer way', 'Find the details']);

  const tags = tagsOf({ loaded });
  assert.ok(tags.length <= PUBLISH_TAG_LIMIT, 'the list stops at the limit');
  assert.equal(tags.filter((tag) => tag === 'meet').length, 1, 'a word is taken once');
  assert.equal(tags.includes('the'), false, 'a stop word is not a tag');
  assert.ok(tags.includes('spring'), 'and the title is part of what it draws on');
});

// The doc is the surface a person reads before pasting, so every section the file holds is stated
// there, with the two things a person could be surprised by: the tag limit and the attribution.
test('the doc states the pack, its sections and what is cut', () => {
  const doc = read('docs/formats.md');
  const start = doc.indexOf('### The pack');
  assert.ok(start >= 0, '`## Exports` holds a `### The pack`');

  const rest = doc.slice(start + '### The pack'.length);
  const end = rest.search(/^#{2,3} /m);
  const text = (end < 0 ? rest : rest.slice(0, end)).replace(/\s+/g, ' ');

  assert.ok(text.includes(publishName('<format>')), 'the file is named');
  for (const heading of ['titles', 'tags', 'credits', 'quality']) {
    assert.ok(text.includes(`**${heading}`), `the doc names the ${heading} section`);
  }
  assert.ok(text.includes(`at most ${PUBLISH_TAG_LIMIT}`), 'the tag limit is stated');
  assert.match(text, /the `author` and `license` the scene's visual states/, 'and where the credits come from');
  assert.match(text, /nothing in this tree uploads it/, 'and that nothing leaves the machine');
});


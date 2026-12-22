// The variation mode and the brand kit (`src/variants.js`, `src/brand.js`): alternates recorded against
// the project they belong to, and a kit of colours, logo, fonts and end card applied by name.
//
// The fixtures are projects `init` wrote and `plan` planned, with the brand files a person copies in
// afterwards, so what a report places is what the engine really leaves behind. The states a test has
// to stage are the ones a person reaches on a machine nobody runs a test on: a logo deleted between
// the run that made the kit and the export, a path that points out of the project, a colour typed as
// a name, a card longer than the safe area holds, a variant that still names a scene the storyboard
// no longer has.

import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { assembleProject } from '../src/assemble.js';
import {
  BRAND_DIRECTORY,
  BrandError,
  COLOR_PATTERN,
  COLOR_ROLES,
  DEFAULT_KIT,
  KIT_EXTENSION,
  LOGO_CORNERS,
  LOGO_DEFAULTS,
  LOGO_RANGES,
  applyBrand,
  kitLook,
  kitMotion,
  listBrandKits,
  readBrandKit,
  writeBrandKit,
} from '../src/brand.js';
import { GRADES, SHOT_CAMERAS, TRANSITIONS } from '../src/formats.js';
import { settingsFor } from '../src/generate.js';
import { initProject } from '../src/init.js';
import { overlayFrame } from '../src/overlays.js';
import { planProject } from '../src/planner.js';
import { ProjectError, readProject } from '../src/project.js';
import { updateScene } from '../src/storyboard.js';
import {
  VARIANTS_FILE,
  VARIANT_TARGETS,
  VariantsError,
  planVariant,
  readVariants,
  recordVariant,
} from '../src/variants.js';

/** A temporary directory, removed when the test ends. */
function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-variants-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** The three beats the brief below holds, in the order the file writes them. */
const BEATS = [
  'Meet a clearer way to organize your work.',
  'Find the details you need, right when you need them.',
  'Try it today.',
];

/** A brief a person filled in: the skeleton `init` writes, with the section the planner reads. */
const BRIEF = ['# Spring feature launch', '', '## What this is', '', BEATS.join(' '), ''].join('\n');

/** A project `init` wrote and `plan` planned: three scenes, each with the words the brief gave it. */
function planned(t) {
  const dir = initProject({ name: 'spring-launch', cwd: workspace(t), template: 'product-ad' }).dir;
  writeFileSync(join(dir, 'brief.md'), BRIEF);
  // The template seeded a storyboard; the plan these tests want is the one that replaces it.
  planProject({ dir, overwrite: true });
  return dir;
}

/** A logo and a font in the directory `style.brand_assets` names, the way a person drops them in. */
function brandFiles(dir) {
  writeFileSync(join(dir, 'assets/graphics/brand/logo.svg'), 'not really a logo');
  writeFileSync(join(dir, 'assets/graphics/brand/inter.ttf'), 'not really a font');
}

/** The kit the tests apply: the four things a kit of this build holds, all of them on disk. */
const KIT = {
  colors: { background: '#0b1f3a', text: '#ffffff', accent: '#f5a524' },
  logo: 'assets/graphics/brand/logo.svg',
  fonts: [{ family: 'Inter', path: 'assets/graphics/brand/inter.ttf' }],
  end_card: { text: 'Spring is here. Start free today.', held_seconds: 4 },
};

/** A planned project with a logo, a font and the kit above recorded as `default`. */
function brandProject(t) {
  const dir = planned(t);
  brandFiles(dir);
  writeBrandKit({ dir, kit: KIT });
  return dir;
}

/** The kit file a name is, as the constants say: `brands/default.yaml`. */
const kitPath = (dir, name = DEFAULT_KIT) =>
  join(dir, BRAND_DIRECTORY, `${name}${KIT_EXTENSION}`);

test('the lists a kit and a variant answer to are closed and frozen', () => {
  for (const list of [COLOR_ROLES, VARIANT_TARGETS]) {
    assert.ok(Object.isFrozen(list));
    assert.ok(list.length > 0);
    assert.equal(new Set(list).size, list.length, 'no role and no target is named twice');
  }

  assert.deepEqual([...COLOR_ROLES], ['background', 'text', 'accent'], 'the roles a renderer tints');
  assert.deepEqual([...VARIANT_TARGETS], ['hook', 'call-to-action'], 'the beats a role names');
  assert.deepEqual(
    [...LOGO_CORNERS],
    ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    'the corners a logo may sit in',
  );
  assert.ok(Object.isFrozen(LOGO_CORNERS));
  assert.ok(Object.isFrozen(LOGO_DEFAULTS));
  assert.ok(Object.isFrozen(LOGO_RANGES));
  assert.deepEqual([...GRADES], ['house', 'warm_print'], 'the grades a kit may name');
  assert.ok(Object.isFrozen(GRADES));

  assert.match('#0b1f3a', COLOR_PATTERN);
  assert.doesNotMatch('navy', COLOR_PATTERN, 'a colour is hex, not a name');

  assert.equal(BRAND_DIRECTORY, 'brands');
  assert.equal(VARIANTS_FILE, 'edit/variants.yaml', 'variants sit beside the cut, not in it');
  for (const relative of [BRAND_DIRECTORY, VARIANTS_FILE]) {
    assert.doesNotMatch(relative, /^([A-Za-z]:|\\|\/)/, `${relative} is project-relative`);
  }
});

test('a kit is written as text and read back by name', (t) => {
  const dir = brandProject(t);
  const text = readFileSync(kitPath(dir), 'utf8');

  const order = ['colors:', 'logo:', 'fonts:', 'end_card:'].map((block) => text.indexOf(`\n${block}`));
  assert.deepEqual(order, [...order].sort((a, b) => a - b), "the blocks print in the module's order");
  assert.match(text, /background: "#0b1f3a"/, 'a colour is quoted, because # would read as a comment');
  assert.deepEqual(listBrandKits({ dir }), [DEFAULT_KIT]);

  const read = readBrandKit({ dir });
  assert.equal(read.relative, 'brands/default.yaml');
  assert.equal(read.path, kitPath(dir));
  assert.deepEqual(read.kit, KIT, 'the data read back is the data written');
});

test('one kit is applied to a vertical frame and a landscape one, and there is still one kit', (t) => {
  const dir = brandProject(t);
  const portrait = applyBrand({ dir, frame: overlayFrame({ output: { resolution: '720x1280' } }) });
  const wide = applyBrand({ dir, frame: overlayFrame({ output: { resolution: '1280x720' } }) });

  assert.equal(portrait.ok, true, portrait.findings.map((finding) => finding.message).join('; '));
  assert.deepEqual(portrait.colors, KIT.colors);
  assert.deepEqual(wide.colors, portrait.colors, 'the same colours at every frame');
  assert.deepEqual(wide.logo, portrait.logo);
  assert.deepEqual(wide.fonts, portrait.fonts);
  assert.equal(portrait.logo.presence, 'present');
  assert.deepEqual(portrait.fonts, [{ family: 'Inter', path: KIT.fonts[0].path, presence: 'present' }]);

  const frames = [
    [portrait, overlayFrame({ output: { resolution: '720x1280' } })],
    [wide, overlayFrame({ output: { resolution: '1280x720' } })],
  ];
  for (const [report, frame] of frames) {
    const rect = report.end_card.rect;
    assert.equal(report.end_card.placed, true);
    assert.equal(rect.x, frame.margin);
    assert.equal(rect.width, frame.width - frame.margin * 2);
    assert.ok(rect.y >= 0 && rect.y + rect.height <= frame.height, 'the card is inside its own frame');
  }

  assert.notDeepEqual(portrait.end_card.rect, wide.end_card.rect, 'each frame is placed in its pixels');
  assert.deepEqual(readdirSync(join(dir, BRAND_DIRECTORY)), ['default.yaml'], 'one kit, two frames');
  assert.match(portrait.summary, /^default: 3 colours, a logo, 1 font, end card placed$/);
});

test('a logo block states the path, corner, size and opacity the kit draws', (t) => {
  const dir = brandProject(t);
  const logo = {
    path: KIT.logo,
    corner: 'bottom-left',
    size: 0.18,
    opacity: 0.7,
  };
  writeBrandKit({ dir, kit: { ...KIT, logo } });

  const read = readBrandKit({ dir });
  const report = applyBrand({ dir });

  assert.deepEqual(read.kit.logo, logo, 'the placement is data the file keeps');
  assert.deepEqual(report.logo, { ...logo, presence: 'present' });
  assert.deepEqual(report.findings, []);
  assert.deepEqual(applyBrand({ dir }).logo, report.logo);
});

test('a logo path without placement uses the default corner, size and opacity', (t) => {
  const report = applyBrand({ dir: brandProject(t) });

  assert.deepEqual(report.logo, {
    path: KIT.logo,
    presence: 'present',
    ...LOGO_DEFAULTS,
  });
  assert.deepEqual(report.findings, [], 'the defaults are this build\'s, not a fault');
});

test('a logo placement the kit cannot draw is reported by field', (t) => {
  const dir = brandProject(t);
  writeBrandKit({
    dir,
    kit: {
      ...KIT,
      logo: {
        path: KIT.logo,
        corner: 'middle',
        size: 2,
        opacity: -1,
      },
    },
  });

  const report = applyBrand({ dir });

  assert.deepEqual(
    report.findings.map((finding) => [finding.code, finding.field]),
    [
      ['brand-logo-invalid', 'logo.corner'],
      ['brand-logo-invalid', 'logo.size'],
      ['brand-logo-invalid', 'logo.opacity'],
    ],
  );
  assert.deepEqual(report.logo, {
    path: KIT.logo,
    presence: 'present',
    ...LOGO_DEFAULTS,
  });
});

test('the frame a kit is applied to is the project own when a caller names none', (t) => {
  const dir = brandProject(t);
  const report = applyBrand({ dir });
  const stated = overlayFrame(readProject(dir).project);

  assert.deepEqual(report.end_card.rect, applyBrand({ dir, frame: stated }).end_card.rect);
  assert.equal(report.end_card.held_seconds, 4);
  assert.equal(report.end_card.text, KIT.end_card.text);
});

test('a name no kit carries is refused with the kits there are', (t) => {
  const dir = brandProject(t);
  writeBrandKit({ dir, name: 'winter', kit: KIT });

  assert.throws(() => readBrandKit({ dir, name: 'spring' }), (error) => {
    assert.ok(error instanceof BrandError);
    assert.match(error.message, /no brand kit "spring"/);
    assert.match(error.message, /brands\/ holds default, winter$/);
    return true;
  });
});

test('a logo and a font that are not there are reported in the words validate used', (t) => {
  const dir = brandProject(t);
  rmSync(join(dir, 'assets/graphics/brand/logo.svg'));
  rmSync(join(dir, 'assets/graphics/brand/inter.ttf'));

  const report = applyBrand({ dir });

  assert.equal(report.ok, false);
  assert.deepEqual(report.findings.map((finding) => finding.code), ['asset-missing', 'asset-missing']);
  assert.equal(report.findings[0].file, 'brands/default.yaml');
  assert.equal(
    report.findings[0].message,
    'brands/default.yaml: logo "assets/graphics/brand/logo.svg" is not a file',
  );
  assert.match(report.findings[1].message, /^brands\/default\.yaml: fonts\[0\]\.path .* is not a file$/);
  assert.equal(report.logo.presence, 'missing');
  assert.deepEqual(report.colors, KIT.colors, 'the colours still apply');
  assert.equal(report.end_card.placed, true, 'the card still places');
  assert.match(report.summary, /2 problems$/);
});

test('a path that leaves the project is outside, not missing', (t) => {
  const dir = brandProject(t);
  writeBrandKit({ dir, kit: { ...KIT, logo: '../elsewhere/logo.svg' } });

  const report = applyBrand({ dir });

  assert.deepEqual(report.findings.map((finding) => finding.code), ['asset-outside-project']);
  assert.equal(report.logo.presence, 'outside');
  assert.equal(report.logo.path, '../elsewhere/logo.svg', 'the path is reported as written');
  assert.match(report.findings[0].message, /leaves the project/);
});

test('a colour that is not #rrggbb is reported by role, and does not apply', (t) => {
  const dir = brandProject(t);
  writeBrandKit({
    dir,
    kit: { ...KIT, colors: { background: '#0b1f3a', accent: 'blue', highlight: '#ffffff' } },
  });

  const report = applyBrand({ dir });

  assert.deepEqual(report.colors, { background: '#0b1f3a' }, 'only the colour that is one applies');
  assert.deepEqual(report.findings.map((finding) => finding.field), ['colors.accent', 'colors.highlight']);
  assert.deepEqual(report.findings.map((finding) => finding.code), [
    'brand-color-invalid',
    'brand-color-invalid',
  ]);
  assert.match(report.findings[0].message, /"blue" is not a #rrggbb colour/);
  assert.match(report.findings[1].message, /a kit tints background, text, accent$/);
  assert.equal(report.findings[0].role, 'accent');
});

test('an end card longer than the safe area is reported, not cropped', (t) => {
  const dir = brandProject(t);
  const text = 'Spring is here, and everything that comes with it, for everyone who wants it, on every screen you own.';
  writeBrandKit({ dir, kit: { ...KIT, end_card: { text, held_seconds: 4 } } });

  const report = applyBrand({ dir });

  const [finding] = report.findings;
  assert.equal(finding.code, 'overlay-overflow');
  assert.equal(finding.reason, 'too-many-lines');
  assert.equal(finding.field, 'end_card.text');
  assert.equal(report.end_card.placed, false);
  assert.equal(report.end_card.rect, null, 'no rectangle, because there is nowhere it fits');
  assert.deepEqual(report.end_card.lines.join(' '), text, 'every word is still there, in order');
  assert.match(finding.message, /reported rather than cropped/);
  assert.match(report.summary, /end card reported, 1 problem$/);
});

test('a card length that is not a positive number is reported as a duration', (t) => {
  const dir = brandProject(t);
  writeBrandKit({ dir, kit: { ...KIT, end_card: { text: 'Start free', held_seconds: 0 } } });

  const report = applyBrand({ dir });

  assert.deepEqual(report.findings.map((finding) => finding.code), ['duration-invalid']);
  assert.equal(report.end_card.held_seconds, null, 'a length nobody stated is absent');
  assert.match(report.findings[0].message, /end_card held_seconds 0 is not a positive number of seconds/);
});

test('a kit whose blocks are not blocks is refused rather than drawn', (t) => {
  const dir = brandProject(t);
  writeFileSync(kitPath(dir, 'broken'), 'colors: red\n');

  assert.throws(() => readBrandKit({ dir, name: 'broken' }), (error) => {
    assert.ok(error instanceof BrandError);
    assert.match(error.message, /brands\/broken\.yaml: colors is not a block/);
    return true;
  });
  assert.throws(() => applyBrand({ dir, name: 'broken' }), /colors is not a block/);
});

test('a name that is not a word cannot leave the brands directory', (t) => {
  const dir = brandProject(t);

  assert.throws(() => readBrandKit({ dir, name: '../escape' }), (error) => {
    assert.ok(error instanceof BrandError);
    assert.match(error.message, /is not a kit name/);
    return true;
  });
  assert.equal(existsSync(join(dir, 'escape.yaml')), false);
});

test('two alternates of one project are recorded in one file, and nothing else moves', (t) => {
  const dir = planned(t);
  const storyboard = readFileSync(join(dir, 'storyboard.yaml'), 'utf8');
  const entries = readdirSync(dir).sort();

  const hook = recordVariant({
    dir,
    name: 'alt-hook',
    patch: { hook: { narration: 'Meet a calmer inbox.', on_screen_text: 'A calmer inbox' } },
  });
  recordVariant({ dir, name: 'alt-cta', patch: { 'call-to-action': { on_screen_text: 'Start free' } } });

  assert.equal(hook.relative, VARIANTS_FILE);
  assert.equal(hook.path, join(dir, VARIANTS_FILE));
  assert.deepEqual(hook.targets, ['hook']);
  assert.equal(readFileSync(join(dir, 'storyboard.yaml'), 'utf8'), storyboard, 'the storyboard is untouched');
  assert.deepEqual(readdirSync(dir).sort(), entries, 'no second project was made to hold a second hook');
  assert.deepEqual(Object.keys(readVariants({ dir }).variants), ['alt-hook', 'alt-cta']);

  const text = readFileSync(join(dir, VARIANTS_FILE), 'utf8');
  assert.equal(text.match(/^variants:$/gm).length, 1, 'one file holds both alternates');
});

test('a dotted field records, is written quoted, and reads back as the field it is', (t) => {
  const dir = planned(t);
  recordVariant({ dir, name: 'alt-visual', patch: { hook: { 'visual.prompt': 'a calmer doorway, dawn' } } });

  const text = readFileSync(join(dir, VARIANTS_FILE), 'utf8');
  assert.match(text, /"visual\.prompt": "a calmer doorway, dawn"/, 'the dotted key is quoted, not refused');

  const held = readVariants({ dir }).variants['alt-visual'].hook;
  assert.deepEqual(Object.keys(held), ['visual.prompt']);

  const report = planVariant({ dir, name: 'alt-visual' });
  assert.equal(report.ok, true);
  assert.deepEqual(report.changes, [{ scene: 'scene-01', field: 'visual.prompt' }]);
  assert.equal(report.storyboard.scenes[0].visual.prompt, 'a calmer doorway, dawn');
});

test('a variant is the storyboard with its alternates applied, scene by scene', (t) => {
  const dir = planned(t);
  recordVariant({
    dir,
    name: 'alt-hook',
    patch: {
      hook: { narration: 'Meet a calmer inbox.', on_screen_text: 'A calmer inbox' },
      'scene-02': { duration_seconds: 9 },
    },
  });

  const before = readProject(dir).storyboard;
  const report = planVariant({ dir, name: 'alt-hook' });

  assert.equal(report.ok, true);
  assert.deepEqual(report.changes, [
    { scene: 'scene-01', field: 'narration' },
    { scene: 'scene-01', field: 'on_screen_text' },
    { scene: 'scene-02', field: 'duration_seconds' },
  ]);
  assert.equal(report.summary, 'alt-hook: 2 scenes changed, 3 fields');
  assert.deepEqual(
    report.storyboard.scenes.map((scene) => scene.id),
    before.scenes.map((scene) => scene.id),
    'the scenes, their order and their ids are the project ones',
  );
  assert.equal(report.storyboard.scenes[0].narration, 'Meet a calmer inbox.');
  assert.equal(report.storyboard.scenes[0].on_screen_text, 'A calmer inbox');
  assert.equal(report.storyboard.scenes[1].duration_seconds, 9);
  assert.deepEqual(report.storyboard.scenes[2], before.scenes[2], 'a scene the variant names is untouched');
  assert.notEqual(before.scenes[0].narration, 'Meet a calmer inbox.', 'the project keeps its own words');
  assert.equal(report.storyboard.schema_version, before.schema_version);
});

test('a target the storyboard no longer holds is reported while the rest apply', (t) => {
  const dir = planned(t);
  recordVariant({
    dir,
    name: 'alt-hook',
    patch: {
      'scene-07': { narration: 'A scene that was cut' },
      hook: { narration: 'Meet a calmer inbox.' },
    },
  });

  const report = planVariant({ dir, name: 'alt-hook' });

  assert.equal(report.ok, false);
  assert.deepEqual(report.findings.map((finding) => finding.code), ['variant-target-missing']);
  assert.equal(report.findings[0].variant, 'alt-hook');
  assert.deepEqual(report.changes, [{ scene: 'scene-01', field: 'narration' }]);
  assert.equal(report.storyboard.scenes[0].narration, 'Meet a calmer inbox.');
  assert.match(
    report.findings[0].message,
    /neither hook nor call-to-action nor a scene this storyboard holds \(scene-01, scene-02, scene-03\)/,
  );
  assert.match(report.summary, /1 problem$/);
});

test('a field an edit may not change is the caller bug', (t) => {
  const dir = planned(t);

  assert.throws(
    () => recordVariant({ dir, name: 'alt-hook', patch: { hook: { id: 'scene-09' } } }),
    (error) => {
      assert.ok(error instanceof TypeError);
      assert.match(error.message, /a scene id is not an edit/);
      return true;
    },
  );
  assert.throws(
    () => recordVariant({ dir, name: 'alt-hook', patch: { hook: { tempo: 'fast' } } }),
    (error) => {
      assert.ok(error instanceof TypeError);
      assert.match(error.message, /"tempo" is not a field an edit may change/);
      return true;
    },
  );
  assert.throws(() => recordVariant({ dir, name: 'alt-hook', patch: {} }), /at least one target/);
  assert.equal(existsSync(join(dir, VARIANTS_FILE)), false, 'a refused variant writes nothing');
});

test('a variant the file does not hold is refused with the names it has', (t) => {
  const dir = planned(t);
  recordVariant({ dir, name: 'alt-hook', patch: { hook: { narration: 'Meet a calmer inbox.' } } });

  assert.throws(() => planVariant({ dir, name: 'alt-cta' }), (error) => {
    assert.ok(error instanceof VariantsError);
    assert.match(error.message, /no variant "alt-cta" - edit\/variants\.yaml holds alt-hook$/);
    return true;
  });
});

test('a variant name is a word, so a variant cannot leave its file', (t) => {
  const dir = planned(t);

  assert.throws(
    () => recordVariant({ dir, name: '../escape', patch: { hook: { narration: 'x' } } }),
    (error) => {
      assert.ok(error instanceof VariantsError);
      assert.match(error.message, /is not a variant name/);
      return true;
    },
  );
  assert.equal(existsSync(join(dir, 'escape')), false);
});

test('a project with no variants file has none, and a variant with no storyboard is refused', (t) => {
  const dir = initProject({ name: 'blank', cwd: workspace(t) }).dir;
  const read = readVariants({ dir });

  assert.deepEqual(read.variants, {});
  assert.equal(read.path, null, 'no file, rather than an empty one');
  assert.equal(existsSync(join(dir, VARIANTS_FILE)), false);

  assert.throws(() => planVariant({ dir, name: 'alt-hook' }), (error) => {
    assert.ok(error instanceof VariantsError);
    assert.match(error.message, /storyboard\.yaml is not there/);
    return true;
  });
});

test('both modules refuse what is not a project, and a directory that is not a path', (t) => {
  const empty = workspace(t);

  for (const call of [
    () => applyBrand({ dir: empty }),
    () => readBrandKit({ dir: empty }),
    () => listBrandKits({ dir: empty }),
    () => readVariants({ dir: empty }),
    () => planVariant({ dir: empty, name: 'alt-hook' }),
  ]) {
    assert.throws(call, (error) => {
      assert.ok(error instanceof ProjectError);
      assert.match(error.message, /no project\.yaml$/);
      return true;
    });
  }

  for (const call of [
    () => applyBrand({ dir: 42 }),
    () => readVariants({ dir: 42 }),
    () => planVariant({ dir: 42, name: 'alt-hook' }),
    () => recordVariant({ dir: 42, name: 'alt-hook', patch: { hook: { narration: 'x' } } }),
  ]) {
    assert.throws(call, TypeError, 'a directory that is not a path is a caller bug');
  }
});

// A look is a property of the film rather than of the scene: one kit block reaches every shot the
// film shoots, a variant's scene wears it without restating it, and a kit that states no look is the
// absence `generate` reads as "nobody said" rather than a default it invented.
test("a kit states one look the film wears, and a variant's scene inherits it unprompted", (t) => {
  const dir = planned(t);
  writeBrandKit({
    dir,
    kit: { look: { style: 'cinematic', style_prefix: 'low light, held close', grade: 'warm_print' } },
  });

  const look = kitLook({ dir });
  assert.deepEqual(look, { style: 'cinematic', style_prefix: 'low light, held close', grade: 'warm_print' });

  const { project, storyboard } = readProject(dir);
  const base = settingsFor(project, storyboard.scenes[0], look);
  assert.equal(
    base.prompt,
    `low light, held close, ${storyboard.scenes[0].visual.prompt}`,
    'the prompt a run records is the whole prompt the driver was given, prefix included',
  );
  assert.equal(base.style, 'cinematic', 'a scene stating no style inherits the kit\'s');
  assert.equal(base.grade, 'warm_print', 'and the grade rides the task beside it');

  recordVariant({ dir, name: 'alt-hook', patch: { hook: { duration_seconds: 6 } } });
  const alt = planVariant({ dir, name: 'alt-hook' });
  const asked = settingsFor(project, alt.storyboard.scenes[0], look);
  assert.equal(
    asked.prompt,
    `low light, held close, ${alt.storyboard.scenes[0].visual.prompt}`,
    'the variant scene still wears the film look, composed with the sentence the project wrote',
  );
  assert.equal(alt.storyboard.scenes[0].duration_seconds, 6, 'and its own patched field is unchanged by it');
  assert.equal(asked.style, 'cinematic');
});

test('a project with no kit has no look, which is an absence rather than a fault', (t) => {
  assert.equal(kitLook({ dir: planned(t) }), null, 'no brands directory, no look, no finding');
});

test('a kit states one motion the film wears, and scenes stating none inherit it', (t) => {
  const dir = planned(t);
  for (const id of ['scene-01', 'scene-02', 'scene-03']) {
    updateScene(dir, id, { 'visual.type': 'title_card' });
  }
  writeBrandKit({
    dir,
    kit: { motion: { move: 'push_in', join: 'dissolve', grade: 'warm_print' } },
  });

  const motion = kitMotion({ dir });
  assert.deepEqual(motion, { move: 'push_in', join: 'dissolve', grade: 'warm_print' });

  const brand = applyBrand({ dir });
  assert.deepEqual(brand.motion, motion, 'the kit report carries the motion block');
  assert.equal(brand.grade, 'warm_print', 'and resolves its grade');

  const { project, storyboard } = readProject(dir);
  const inherited = settingsFor(project, storyboard.scenes[0], null, motion);
  assert.equal(inherited.camera, 'push_in', 'a scene stating no camera inherits the kit\'s move');
  assert.equal(inherited.grade, 'warm_print', 'and the grade rides the task');

  const own = settingsFor(
    project,
    {
      id: 'scene-01',
      visual: { type: 'generated_video', prompt: 'a doorway', shot: { camera: 'pan' } },
    },
    null,
    motion,
  );
  assert.equal(own.camera, 'pan', 'a scene stating its own move keeps it');

  const cut = assembleProject({ dir });
  assert.deepEqual(
    cut.scenes.map((scene) => scene.transition_in),
    ['fade', 'dissolve', 'dissolve'],
    'the opening fades and every later scene inherits the kit\'s join',
  );

  recordVariant({ dir, name: 'alt-motion', patch: { hook: { duration_seconds: 6 } } });
  const alt = planVariant({ dir, name: 'alt-motion' });
  const asked = settingsFor(project, alt.storyboard.scenes[0], null, motion);
  assert.equal(asked.camera, 'push_in', 'a variant scene inherits the kit\'s move unprompted');
  assert.equal(asked.grade, 'warm_print');
});

test('a motion block a kit cannot draw is refused by name', (t) => {
  const dir = planned(t);

  assert.throws(
    () => writeBrandKit({ dir, name: 'wild', kit: { motion: { move: 'dolly_zoom' } } }),
    (error) =>
      error instanceof BrandError &&
      /motion\.move "dolly_zoom" is not a move this build draws/.test(error.message) &&
      error.message.includes(SHOT_CAMERAS.join(', ')),
    'a move outside the closed list is refused with the moves there are',
  );

  assert.throws(
    () => writeBrandKit({ dir, name: 'wild', kit: { motion: { join: 'teleport' } } }),
    (error) =>
      error instanceof BrandError &&
      /motion\.join "teleport" is not a join this build draws/.test(error.message) &&
      error.message.includes(TRANSITIONS.join(', ')),
    'a join outside the closed list is refused with the joins there are',
  );

  assert.throws(
    () => writeBrandKit({ dir, name: 'wild', kit: { motion: { grade: 'sepia' } } }),
    (error) =>
      error instanceof BrandError &&
      /motion\.grade "sepia" is not a grade this build draws/.test(error.message) &&
      error.message.includes(GRADES.join(', ')),
    'a grade outside the closed list is refused with the grades there are',
  );

  assert.throws(
    () => writeBrandKit({ dir, name: 'wild', kit: { motion: 'slow' } }),
    (error) => error instanceof BrandError && /motion is not a block/.test(error.message),
  );

  assert.throws(
    () => writeBrandKit({ dir, name: 'wild', kit: { motion: { tempo: 'fast' } } }),
    (error) => error instanceof BrandError && /motion\.tempo is not a field of a motion/.test(error.message),
  );
});

test('a look that is not a look is refused naming the file and the field', (t) => {
  const dir = planned(t);

  assert.throws(() => writeBrandKit({ dir, name: 'wild', kit: { look: 'cinematic' } }), (error) => {
    assert.ok(error instanceof BrandError);
    assert.match(error.message, /look is not a block/);
    return true;
  });

  assert.throws(
    () => writeBrandKit({ dir, name: 'wild', kit: { look: { style: 'grainy stuff' } } }),
    (error) => error instanceof BrandError && /look\.style .* is not a style this build draws/.test(error.message),
    'a style outside the shot styles is refused with the ones there are',
  );

  assert.throws(
    () => writeBrandKit({ dir, name: 'wild', kit: { look: { tint: 'warm' } } }),
    (error) => error instanceof BrandError && /look\.tint is not a field of a look/.test(error.message),
    'a field a look does not hold is a refusal, not a swatch nobody draws',
  );

  assert.throws(
    () => writeBrandKit({ dir, name: 'wild', kit: { look: { grade: 'very warm indeed' } } }),
    (error) =>
      error instanceof BrandError &&
      /look\.grade "very warm indeed" is not a grade this build draws/.test(error.message),
    'a grade outside the closed list is refused with the grades there are',
  );
});

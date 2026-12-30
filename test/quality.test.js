// The verdict a delivery carries beside its record: a fold of checks, each with a sentence.
//
// Two things are held here, and the second is what makes the first worth having. The fold is held
// from the outside - a `warn` beside a `fail` is a `fail`, a `warn` alone is a `warn`, nothing at all
// is a `pass`, and a caller cannot hand in a status - so the one rule `docs/formats.md` states is the
// one the file obeys. And the file is held against a real export: the report is read back off the
// disk, beside the record it was written after, because a module that folds correctly and a command
// that never calls it would pass every test in the first half.
//
// The renderer here is a script this suite writes and `node` runs - the pair `test/render.test.js`
// uses, for the reason it gives: a delivery is a real child process and a measurement, without a
// video tool installed anywhere the suite runs.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { assembleProject } from '../src/assemble.js';
import { EXPORTS_DIRECTORY, exportProject, previewProject } from '../src/export.js';
import { initProject } from '../src/init.js';
import { planProject } from '../src/planner.js';
import { LOUDNESS_TARGET_LUFS, LOUDNESS_TOLERANCE_LUFS, REPORT_STATUSES, fold, item, qualityReport, reportName } from '../src/quality.js';
import { updateScene } from '../src/storyboard.js';
import { parse, toValue } from '../src/yaml.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

/** A temporary directory, removed when the test ends. */
function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clipspindle-quality-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** The scene ids a planned `product-ad` project holds, in storyboard order. */
const IDS = ['scene-01', 'scene-02', 'scene-03'];

/** The three beats the brief below holds, in the order the file writes them. */
const BEATS = [
  'Meet a clearer way to organize your work.',
  'Find the details you need, right when you need them.',
  'Try it today.',
];

/** A brief a person filled in: the skeleton `init` writes, with the section the planner reads. */
const BRIEF = ['# Spring feature launch', '', '## What this is', '', BEATS.join(' '), ''].join('\n');

/** A project `init` wrote and `plan` planned, so every scene states one of the beats as narration. */
function planned(t) {
  const dir = initProject({ name: 'spring-launch', cwd: workspace(t), template: 'product-ad' }).dir;
  writeFileSync(join(dir, 'brief.md'), BRIEF);
  planProject({ dir, overwrite: true });
  return dir;
}

/** A scene a generate run filled: the asset on disk and the storyboard naming it `ready`. */
function filled(dir, id) {
  const relative = `assets/generated/${id}.mp4`;
  mkdirSync(join(dir, 'assets/generated'), { recursive: true });
  writeFileSync(join(dir, relative), `not really a video: ${id}`);
  updateScene(dir, id, { 'visual.status': 'ready', 'visual.source': relative });
  return relative;
}

/** A project with a cut and no sound at all: both scenes drawn, the card placed, sixteen seconds. */
function cut(t) {
  const dir = planned(t);
  filled(dir, 'scene-01');
  filled(dir, 'scene-02');
  [5, 7, 4].forEach((seconds, index) =>
    updateScene(dir, IDS[index], { duration_seconds: seconds }),
  );
  updateScene(dir, 'scene-03', { on_screen_text: 'Try it today' });
  assembleProject({ dir });
  return dir;
}

/** The same cut, with a narration track under it - a film that carries the words it was written for. */
function narrated(t) {
  const dir = cut(t);
  const relative = 'assets/audio/narration.wav';
  mkdirSync(join(dir, 'assets/audio'), { recursive: true });
  writeFileSync(join(dir, relative), 'not really audio: narration');
  const path = join(dir, 'edit', 'rough-cut.yaml');
  const text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n').replace(/\n*$/, '\n');
  writeFileSync(path, `${text}audio:\n  narration: "${relative}"\n`);
  return dir;
}

/** That film with its captions turned on, so the words are in the picture rather than only in a file. */
function subtitled(t) {
  const dir = narrated(t);
  const path = join(dir, 'edit', 'rough-cut.yaml');
  const text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n').replace(/\n*$/, '\n');
  writeFileSync(path, `${text}captions:\n  enabled: true\n  language: "en"\n`);
  return dir;
}

/**
 * The renderer a machine has: a script this suite writes and `node` runs, so a render is a real child
 * process - a probe beside it that reports the frame and the length the plan drew, and a meter that
 * reports the loudness `ebur128` prints at the end of its pass.
 */
let programs = 0;
function program(dir, body, meterBody = METERS) {
  programs += 1;
  const path = join(dir, `renderer-${programs}.mjs`);
  const probePath = join(dir, `probe-${programs}.mjs`);
  const meterPath = join(dir, `meter-${programs}.mjs`);
  writeFileSync(path, body);
  writeFileSync(probePath, MEASURES);
  writeFileSync(meterPath, meterBody);
  return {
    command: process.execPath,
    args: [path],
    probe: { command: process.execPath, args: [probePath] },
    meter: { command: process.execPath, args: [meterPath] },
  };
}

/** A program that draws the film, and keeps the argv it was handed as the film's bytes. */
const WRITES = `import { writeFileSync } from 'node:fs';
writeFileSync(process.argv.at(-1), JSON.stringify(process.argv.slice(2)));
`;

/**
 * A probe that reports what the plan asked for: the frame the graph scales to, and the length `-t`
 * closes the output at. That is what a real probe says about a film drawn as it was told to be.
 */
const MEASURES = `import { readFileSync } from 'node:fs';
const drawn = JSON.parse(readFileSync(process.argv.at(-1), 'utf8'));
const [, width, height] = /scale=(\\d+):(\\d+)/.exec(drawn[drawn.indexOf('-filter_complex') + 1]);
process.stdout.write(JSON.stringify({ streams: [{ width: Number(width), height: Number(height) }], format: { duration: drawn.at(-2) } }));
`;

/**
 * A meter that says what `ebur128` says when a pass over a film ends: a summary block, and the
 * integrated loudness with it. The number is the target, so a test that is about something else gets
 * a delivery that measures exactly where this build aims.
 */
const METERS = `process.stderr.write('Summary: Integrated loudness: I: -14.2 LUFS Threshold: -24.7 LUFS\\n');
`;

/** A meter that is handed a filter it does not know: the answer a build without `ebur128` gives. */
const NO_FILTER = `process.stderr.write('No such filter: ebur128\\n');
process.exit(1);
`;

/** A meter that exits clean and reports nothing, which is worse than a refusal and needs an item. */
const SILENT_METER = `process.stderr.write('Opening input.\\n');
`;

/** A program that refuses the graph, the way a renderer does: its own line, and an exit code. */
const FAILS = `process.stderr.write('Error opening filterscript: no such label "v"\\n');
process.exit(1);
`;

/** The report an export wrote, read back as the data the file holds. */
const reportFile = (dir, name) =>
  toValue(parse(readFileSync(join(dir, EXPORTS_DIRECTORY, reportName(name)), 'utf8')));

/** The audio item of a report, so a test can read one sentence rather than the whole file. */
const audioOf = (report) => report.items.find((one) => one.id === 'audio');

/** The loudness item of a report, for the same reason. */
const loudnessOf = (report) => report.items.find((one) => one.id === 'loudness');

/** The captions item of a report, for the same reason. */
const captionsOf = (report) => report.items.find((one) => one.id === 'captions');

/** The beat item of a report, for the same reason. */
const beatOf = (report) => report.items.find((one) => one.id === 'beat');

/** The pictures item of a report, for the same reason. */
const picturesOf = (report) => report.items.find((one) => one.id === 'pictures');

/** A scheduled scene the model shot, and the storyboard row that states the shot behind it. */
const shotFilm = ({ beat = 2.7083333333333335, shotSeconds = 1.0416666666666667, slow = 1 } = {}) => ({
  frame: { resolution: '1080x1920', fps: 24 },
  duration_seconds: 16,
  audio: { narration: null, music: null },
  scenes: [
    {
      id: 'scene-02',
      duration_seconds: beat,
      drawn: false,
      still: false,
      path: 'assets/generated/shot-main.mp4',
    },
  ],
});

const shotStory = ({ shotSeconds = 1.0416666666666667, slow = 1 } = {}) => ({
  storyboard: {
    scenes: [
      {
        id: 'scene-02',
        narration: 'A robot walks through a doorway.',
        visual: {
          type: 'generated_video',
          source: 'assets/generated/shot-main.mp4',
          shot: { seconds: shotSeconds },
          clip: { slow_down: slow, hold: true },
        },
      },
    ],
  },
});

/** A film whose generated scenes name the files they were cut from, one path per scene. */
const picturesFilm = (...paths) => ({
  frame: { resolution: '1080x1920', fps: 24 },
  duration_seconds: 12,
  audio: { narration: null, music: null },
  scenes: paths.map((path, index) => ({
    id: `scene-0${index + 1}`,
    duration_seconds: 1,
    drawn: false,
    still: false,
    path,
  })),
});

const picturesStory = (...ids) => ({
  storyboard: { scenes: ids.map((id) => ({ id, visual: { type: 'generated_video' } })) },
});

/** A rendered film with no sound at all: the three facts the fold reads off a render. */
const silent = {
  frame: { resolution: '1080x1920', fps: 30 },
  duration_seconds: 16,
  audio: { narration: null, music: null },
};

/** The project half of a report: `beats` scenes whose words exist whether or not the film has sound. */
const stated = (beats) => ({
  storyboard: {
    scenes: Array.from({ length: beats }, (unused, index) => ({
      id: `scene-0${index + 1}`,
      narration: BEATS[index % 3],
    })),
  },
});


// The one rule the doc states, held from four sides: nothing failed and nothing warned, a warning
// alone, a failure beside a warning, and the two counts that go with each. A fold this file got wrong
// would make every report below it agree with itself and be wrong together.
test('a report is folded from its items and from nothing else', () => {
  const passes = [item({ id: 'resolution', status: 'pass', message: 'the film is 1080x1920' })];
  assert.deepEqual(fold(passes), {
    status: 'pass',
    warnings: 0,
    failures: 0,
    items: passes,
    skipped: null,
  });

  const warned = [...passes, item({ id: 'audio', status: 'warn', message: 'the film is silent' })];
  assert.equal(fold(warned).status, 'warn');
  assert.equal(fold(warned).warnings, 1);
  assert.equal(fold(warned).failures, 0);

  const failed = [...warned, item({ id: 'captions', status: 'fail', message: 'no caption at all' })];
  assert.equal(fold(failed).status, 'fail', 'a failure is the report, whatever else it holds');
  assert.equal(fold(failed).warnings, 1, 'and the warning is still counted');
  assert.equal(fold(failed).failures, 1);
});

// An item is the unit a sentence is phrased in, so its three fields are the whole of it - and a fourth
// status is refused here rather than written into a file a reader would have to guess at.
test('an item answers for three fields, and a status the list does not hold is a bug', () => {
  assert.deepEqual(item({ id: 'audio', status: 'warn', message: 'the film is silent' }), {
    id: 'audio',
    status: 'warn',
    message: 'the film is silent',
  });
  assert.deepEqual([...REPORT_STATUSES], ['pass', 'warn', 'fail'], 'the three the doc states');

  assert.throws(() => item({ id: 'audio', status: 'ok', message: 'fine' }), TypeError);
  assert.throws(() => item({ id: '', status: 'pass', message: 'fine' }), TypeError);
  assert.throws(() => item({ id: 'audio', status: 'pass', message: '' }), TypeError);
});

// The promise `Done means` makes: no caller states a status. A caller that tries is ignored rather
// than obeyed, so the file cannot say `pass` because somebody asked it to.
test('no caller can state the status a report carries', () => {
  const report = qualityReport({ rendered: silent, loaded: stated(2), status: 'pass' });

  assert.equal(report.status, 'fail', 'the scenes state words, the film has none, and a caller was ignored');
  assert.deepEqual(Object.keys(report), ['status', 'warnings', 'failures', 'items', 'skipped']);
});

// The audio item is the case the whole report was built for, so its three states are held here: words
// with no track, a track that carries them, and a film that was never meant to speak.
test('the audio item says whether the words in the storyboard reached the film', () => {
  const unspoken = audioOf(qualityReport({ rendered: silent, loaded: stated(3) }));
  assert.equal(unspoken.status, 'warn');
  assert.match(unspoken.message, /carries no audio track/);
  assert.match(unspoken.message, /3 scenes state narration/);
  assert.match(unspoken.message, /never spoken/);

  const single = audioOf(qualityReport({ rendered: silent, loaded: stated(1) }));
  assert.match(single.message, /1 scene states narration/, 'one scene is one scene');

  const carried = audioOf(
    qualityReport({
      rendered: { ...silent, audio: { narration: { absolute: '/tmp/voice.wav' }, music: null } },
      loaded: stated(3),
    }),
  );
  assert.equal(carried.status, 'pass');
  assert.match(carried.message, /carries a narration track/);

  const quiet = audioOf(qualityReport({ rendered: silent, loaded: stated(0) }));
  assert.equal(quiet.status, 'pass');
  assert.match(quiet.message, /no scene states narration/);
});



// The half that makes the fold worth having: a real delivery, read back off the disk. The project is
// the `product-ad` template planned from a brief, so every scene states one of its beats as narration
// and the film - which has no audio track - is exactly the case the report is for.
test('a delivery writes its report beside its record, and both say the same verdict', async (t) => {
  const dir = cut(t);
  const exported = await exportProject({ dir, renderer: program(dir, WRITES) });

  assert.equal(exported.name, 'vertical', 'the shape project.yaml states');
  assert.ok(existsSync(join(dir, EXPORTS_DIRECTORY, 'vertical.yaml')), 'the record is beside the film');
  assert.ok(existsSync(exported.reportPath), 'and the report beside the record');

  const report = reportFile(dir, exported.name);
  assert.deepEqual(Object.keys(report), ['status', 'warnings', 'failures', 'items', 'skipped']);
  assert.deepEqual(report.items.map((one) => one.id), [
    'resolution',
    'duration',
    'audio',
    'captions',
    'pictures',
  ]);
  for (const one of report.items) {
    assert.deepEqual(Object.keys(one), ['id', 'status', 'message']);
    assert.ok(REPORT_STATUSES.includes(one.status), `${one.id} carries a status the doc states`);
    assert.ok(one.message.length > 0, `${one.id} carries a sentence of its own`);
  }

  assert.deepEqual(
    report.skipped,
    [
      { id: 'beat', message: 'no generated scene states the seconds of its shot' },
      { id: 'loudness', message: 'the film carries no audio track' },
    ],
    'a check that could not be made is stated rather than left out',
  );

  // Three scenes state beats and the cut burns none of them in: the film is whole and would arrive
  // with no words, which is the one `fail` this build writes and the reason the report exists.
  assert.equal(report.status, 'fail');
  assert.equal(report.failures, 1);
  assert.equal(report.warnings, 1, 'and the silent film is still a warning of its own');
  assert.match(captionsOf(report).message, /^scene-01 states narration/);
  assert.match(captionsOf(report).message, /`captions\.enabled` is off/);
  assert.equal(exported.report.status, report.status, 'a caller reads the same verdict as the file');
});

// A film that carries its narration and burns its captions in is the pass this build wants: the words
// are in the picture everywhere it plays, the track carries the sound, and its loudness is measured
// against the one target this build states.
test('a film that carries its narration is a pass, and the sentence names the track', async (t) => {
  const dir = subtitled(t);
  const exported = await exportProject({ dir, renderer: program(dir, WRITES) });

  const report = reportFile(dir, exported.name);
  assert.equal(report.status, 'pass');
  assert.equal(report.warnings, 0);
  assert.match(audioOf(report).message, /carries a narration track/);
  assert.deepEqual(
    report.skipped,
    [{ id: 'beat', message: 'no generated scene states the seconds of its shot' }],
    'a check that could not be made is stated rather than left out',
  );
  assert.deepEqual(report.items.map((one) => one.id), [
    'resolution',
    'duration',
    'audio',
    'captions',
    'pictures',
    'loudness',
  ]);
  assert.match(captionsOf(report).message, /caption lines burnt into the picture/);
  assert.equal(captionsOf(report).status, 'pass');
  assert.match(loudnessOf(report).message, /-14\.2 LUFS against a target of -14 LUFS/);
  assert.equal(loudnessOf(report).status, 'pass', 'within the tolerance this build states');
});

// The phone sees a frozen frame before it reads a sentence: a clip shorter than its beat is held on
// its last frame, and the report names the seconds rather than leaving a person to find them.
test('a shot shorter than its beat is a warn with both seconds', () => {
  const report = qualityReport({
    rendered: shotFilm(),
    loaded: shotStory(),
  });
  const beat = beatOf(report);

  assert.equal(beat.status, 'warn');
  assert.match(beat.message, /1 generated scene stops? before the beat ends/);
  assert.match(beat.message, /scene-02 shows 1\.042s of picture in a 2\.708s beat/);
  assert.match(beat.message, /the last 1\.667s holds one frame/);
});

test('a shot that fills its beat passes, and a slow-down counts as picture', () => {
  const filled = qualityReport({
    rendered: shotFilm({ beat: 2.7083333333333335, shotSeconds: 3 }),
    loaded: shotStory({ shotSeconds: 3 }),
  });
  assert.equal(beatOf(filled).status, 'pass');
  assert.match(beatOf(filled).message, /fills? its beat/);

  const slowed = qualityReport({
    rendered: shotFilm({ beat: 2.7083333333333335, shotSeconds: 1.5, slow: 2 }),
    loaded: shotStory({ shotSeconds: 1.5, slow: 2 }),
  });
  assert.equal(beatOf(slowed).status, 'pass', '3 seconds of picture fills a 2.708 second beat');
});

test('a generated scene that states no seconds is a skipped check, not a pass', () => {
  const report = qualityReport({
    rendered: shotFilm(),
    loaded: { storyboard: { scenes: [{ id: 'scene-02', visual: { type: 'generated_video', shot: {} } }] } },
  });

  assert.equal(beatOf(report), undefined);
  assert.deepEqual(
    report.skipped.find((one) => one.id === 'beat'),
    { id: 'beat', message: 'no generated scene states the seconds of its shot' },
  );
});

test('a picture used by more than one generated scene is named with the scenes', () => {
  const report = qualityReport({
    rendered: picturesFilm(
      'assets/generated/shot-main.mp4',
      'assets/generated/shot-b.mp4',
      'assets/generated/shot-main.mp4',
    ),
    loaded: picturesStory('scene-01', 'scene-02', 'scene-03'),
  });
  const pictures = picturesOf(report);

  assert.equal(pictures.status, 'warn');
  assert.match(pictures.message, /3 generated scenes are cut from 2 pictures/);
  assert.match(
    pictures.message,
    /assets\/generated\/shot-main\.mp4 is scene-01 and scene-03/,
  );
});

test('a generated picture per scene passes, and a film of cards has none to repeat', () => {
  const distinct = qualityReport({
    rendered: picturesFilm('assets/generated/one.mp4', 'assets/generated/two.mp4'),
    loaded: picturesStory('scene-01', 'scene-02'),
  });
  assert.equal(picturesOf(distinct).status, 'pass');
  assert.match(picturesOf(distinct).message, /2 generated scenes are cut from 2 pictures/);

  const cards = qualityReport({ rendered: silent, loaded: stated(2) });
  assert.equal(picturesOf(cards).status, 'pass');
  assert.match(picturesOf(cards).message, /no scene is drawn from a model/);
});

// A mix nine units under its neighbours is the case the measurement exists for: the film is whole, it
// uploads, and nobody watches it. A `warn` with the distance in the sentence, never a `fail` - the mix
// is the person's.
test('a film mixed under the target is a warn, and the sentence says by how much', async (t) => {
  const dir = subtitled(t);
  const quiet = `process.stderr.write('I: -23.0 LUFS\\n');\n`;
  const exported = await exportProject({ dir, renderer: program(dir, WRITES, quiet) });

  const report = reportFile(dir, exported.name);
  assert.equal(loudnessOf(report).status, 'warn');
  assert.match(loudnessOf(report).message, /-23 LUFS against a target of -14 LUFS/);
  assert.match(loudnessOf(report).message, /9 out/);
  assert.equal(report.status, 'warn', 'and the film is still a delivery');
  assert.equal(report.failures, 0);
});

// A build whose renderer has no `ebur128` cannot measure anything, and that is a sentence rather than
// a refusal: the film is fine, the machine is short one filter, and the person can still post it.
test('a meter that cannot measure is a warn naming what could not be measured', async (t) => {
  const dir = subtitled(t);
  const exported = await exportProject({ dir, renderer: program(dir, WRITES, NO_FILTER) });

  const report = reportFile(dir, exported.name);
  assert.equal(loudnessOf(report).status, 'warn');
  assert.match(loudnessOf(report).message, /could not be measured/);
  assert.match(loudnessOf(report).message, /No such filter: ebur128/);
  assert.equal(report.failures, 0, 'a missing filter is not a broken film');
});

// A meter that exits clean and prints nothing is the worse case, because it looks like a measure of
// zero: it is a `warn` too, and it says the summary never came.
test('a meter that reports no summary is a warn too', async (t) => {
  const dir = subtitled(t);
  const exported = await exportProject({ dir, renderer: program(dir, WRITES, SILENT_METER) });

  assert.match(loudnessOf(reportFile(dir, exported.name)).message, /printed no loudness summary/);
});

// Three states of a film's words, held against the project each one is: in the picture, in the
// storyboard and nowhere else, and not there at all. The middle one is the failure this build writes,
// and its sentence names the field that changes it and no code path reaches for.
test('the captions item says where the words ended up', () => {
  const inThePicture = qualityReport({
    rendered: { ...silent, captions: { enabled: true, cues: [{}, {}] } },
    loaded: stated(2),
  });
  assert.equal(captionsOf(inThePicture).status, 'pass');
  assert.match(captionsOf(inThePicture).message, /2 caption lines burnt into the picture/);

  const nowhere = qualityReport({ rendered: { ...silent, captions: { enabled: false, cues: [] } }, loaded: stated(2) });
  assert.equal(captionsOf(nowhere).status, 'fail');
  assert.match(captionsOf(nowhere).message, /^scene-01 states narration and the film carries no caption/);
  assert.match(captionsOf(nowhere).message, /1 more scene said the same/);

  const nothing = qualityReport({ rendered: silent, loaded: stated(0) });
  assert.equal(captionsOf(nothing).status, 'pass');
  assert.match(captionsOf(nothing).message, /no scene states narration/);
});

// A render that failed is refused before a measurement, so there is nothing to be a verdict about -
// and a report written there would be one about a film nobody has.
test('a delivery whose render failed writes neither record nor report', async (t) => {
  const dir = cut(t);
  await assert.rejects(() => exportProject({ dir, renderer: program(dir, FAILS) }), /filterscript/);

  assert.equal(existsSync(join(dir, EXPORTS_DIRECTORY, 'vertical.yaml')), false, 'no record');
  assert.equal(
    existsSync(join(dir, EXPORTS_DIRECTORY, reportName('vertical'))),
    false,
    'no report',
  );
});

// `preview` claims nothing, and now that there is a verdict to claim that is a second thing it must
// not write: the film lands under `edit/`, and `exports/` is left to the deliveries.
test('a preview writes neither record nor report', async (t) => {
  const dir = cut(t);
  const preview = await previewProject({ dir, renderer: program(dir, WRITES) });

  assert.equal('record' in preview || 'report' in preview, false, 'a preview answers with the film');
  assert.equal(
    existsSync(join(dir, EXPORTS_DIRECTORY, reportName('vertical'))),
    false,
    'and leaves no verdict behind',
  );
});

// One read of the doc, because the file above is only as good as the section that states it: every
// item and every status it can carry is named there, and the fold is written out in the words the
// module keeps.
test('the doc states the items, the three statuses and the fold', () => {
  const doc = read('docs/formats.md');
  const start = doc.indexOf('### The report');
  assert.ok(start >= 0, '`## Exports` holds a `### The report`');

  const rest = doc.slice(start + '### The report'.length);
  const end = rest.search(/^#{2,3} /m);
  const text = (end < 0 ? rest : rest.slice(0, end)).replace(/\s+/g, ' ');

  for (const id of ['resolution', 'duration', 'audio', 'loudness', 'captions', 'pictures', 'beat']) {
    assert.ok(text.includes(`\`${id}\``), `the doc names the ${id} item`);
  }
  for (const status of REPORT_STATUSES) {
    assert.ok(text.includes(`\`${status}\``), `the doc names the ${status} status`);
  }
  assert.match(text, /`fail` if any item failed, `warn` if none did and something warned, `pass` otherwise/, 'the fold, stated once');
  assert.match(text, /preview` writes neither/, 'and what claims nothing');
  assert.ok(
    text.includes(`\`${LOUDNESS_TARGET_LUFS}\` LUFS`),
    'the one target the module holds is the one the doc states',
  );
  assert.ok(
    text.includes(`\`${LOUDNESS_TOLERANCE_LUFS}\``),
    'and so is the tolerance around it',
  );
  assert.match(text, /`skipped` list says why/, 'and what a skipped check says');
});


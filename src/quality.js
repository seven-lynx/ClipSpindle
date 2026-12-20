// The verdict a delivery never had: what the film is, folded into one word.
//
// `src/export.js` answers a delivery with a film, a record of what the render used, and a refusal in
// its own words when the two disagree - and none of those is an answer to the question a person
// holding the folder asks. A script watching a nightly run had two things to read and no rule
// joining them; a person had a pack and no sentence saying "this one is fine" or "this one is fine
// except the sound". This module is that sentence, and the rule that makes it worth having.
//
// Three decisions hold it together:
//
//   the status is a fold       every check is an item with an `id`, a `status` and a sentence of its
//                              own, and the report's status is read off the items: `fail` if any
//                              failed, `warn` if none did and something warned, `pass` otherwise. No
//                              caller may state a status, so no check can disagree with the report it
//                              sits in - a report whose status came from outside would be a second
//                              opinion about the same film, and the file is meant to be the first.
//   a fact, then a sentence    an item names the number it is about - the frame the film really has,
//                              the length it really runs, the scenes whose words were never spoken -
//                              because "the audio is wrong" is not something a person can act on.
//   a warning is not a refusal a film that is fine to keep and wrong to publish is kept. Everything
//                              here is written after a render and after the measurement that refuses
//                              an arithmetic disagreement, so a `fail` is never a film that is
//                              broken: it is one that is whole and would arrive wrong. The pack is
//                              the artefact that carries it either way, and the person deciding is
//                              holding the pack.
//
// The items are facts the render and the storyboard already hold - `resolution`, `duration` and
// `audio` here, with `loudness` and `captions` added by the steps that measure them. Nothing in this
// module spawns a program, reads a file or knows a platform: it folds what a caller measured, which
// is what lets `test/quality.test.js` hold the fold without a video tool anywhere on the machine.
//
// `docs/formats.md` states the item list, the three statuses and the fold under `## Exports`.

/** The extension the report beside a delivery carries. */
export const REPORT_EXTENSION = '.report.yaml';

/**
 * The three statuses a report and its items may carry, weakest last.
 *
 * Closed, for the reason `TRANSITIONS` is: a word outside this list is a report a reader cannot fold,
 * and a fourth would be a decision rather than a typo. A script learns one vocabulary for a report
 * and for the delivery that wrote it, because a `fail` here is a film that shipped and should not be
 * published, not one that did not ship.
 */
export const REPORT_STATUSES = Object.freeze(['pass', 'warn', 'fail']);

/** The file a delivery's report is written to, beside the record and the film. */
export function reportName(name) {
  return `${name}${REPORT_EXTENSION}`;
}

/** A value as a message shows it: a string quoted, anything else as itself, nothing as a word. */
function show(value) {
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

/**
 * One check, as the report holds it.
 *
 * A status outside `REPORT_STATUSES` is a caller's bug rather than a project's, and stays a
 * `TypeError` for the split `src/backends/index.js` draws: a check this module never heard of is
 * nothing a person holding a project could fix.
 */
export function item({ id, status, message }) {
  if (typeof id !== 'string' || id === '') {
    throw new TypeError(`a quality item needs an id - got ${show(id)}`);
  }
  if (!REPORT_STATUSES.includes(status)) {
    throw new TypeError(
      `quality item ${JSON.stringify(id)}: no status ${show(status)} - ` +
        `one of ${REPORT_STATUSES.join(', ')}`,
    );
  }
  if (typeof message !== 'string' || message === '') {
    throw new TypeError(
      `quality item ${JSON.stringify(id)} needs a sentence - got ${show(message)}`,
    );
  }

  return Object.freeze({ id, status, message });
}

/**
 * The report as a file holds it: the status, how many items warned and failed, and the items in the
 * order the checks were made.
 *
 * The counts are written rather than left to a reader to add, because a script that opens the file
 * should not have to walk the list to answer "did anything fail" - and both numbers are read off the
 * same fold that wrote `status`, so the three cannot disagree.
 */
export function fold(items) {
  return {
    status: items.some((one) => one.status === 'fail')
      ? 'fail'
      : items.some((one) => one.status === 'warn')
        ? 'warn'
        : 'pass',
    warnings: items.filter((one) => one.status === 'warn').length,
    failures: items.filter((one) => one.status === 'fail').length,
    items,
  };
}

/**
 * The frame the film really fills, against the one the plan drew.
 *
 * A `pass` because `assertDelivered` in `src/export.js` refuses a film of another shape before this
 * report exists - the item is the fact a reader can check, not a second gate. A `fail` here would be
 * a status no delivery could ever write.
 */
function resolutionItem({ rendered }) {
  return item({
    id: 'resolution',
    status: 'pass',
    message: `the film is ${rendered.frame.resolution}, the frame the plan drew`,
  });
}

/** The length the film really runs, against the one the plan drew - a `pass` for the reason above. */
function durationItem({ rendered }) {
  return item({
    id: 'duration',
    status: 'pass',
    message:
      `the film runs ${rendered.duration_seconds}s at ${rendered.frame.fps} fps, ` +
      'and the record says the same length',
  });
}

/** The scenes a storyboard states words for: the ones a silent film leaves unspoken. */
function spokenScenes(loaded) {
  const scenes = Array.isArray(loaded?.storyboard?.scenes) ? loaded.storyboard.scenes : [];
  return scenes.filter(
    (scene) => typeof scene?.narration === 'string' && scene.narration.trim() !== '',
  );
}

/** The tracks a film carries, as the words a sentence uses: none, one, or both. */
function tracksOf(audio) {
  const tracks = [];
  if (audio?.narration !== null && audio?.narration !== undefined) tracks.push('a narration track');
  if (audio?.music !== null && audio?.music !== undefined) tracks.push('a music bed');
  return tracks;
}

/** `3 scenes`, `1 scene`: one number and the word that fits it. */
function counted(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/**
 * Whether the film carries the sound the storyboard asked for.
 *
 * A silent film over scenes that state narration is the case this report exists for: nothing in the
 * tree is broken - the picture is right, the record is right, the export is one a person asked for -
 * and the film would arrive without a word of what it was written to say. It is a `warn` rather than
 * a `fail` because a silent film is a real film: a person may be mixing the voice somewhere this tool
 * cannot see, and a tool that refuses to hand the picture over is a tool editing somebody's work.
 */
function audioItem({ rendered, loaded }) {
  const tracks = tracksOf(rendered.audio);
  if (tracks.length > 0) {
    return item({ id: 'audio', status: 'pass', message: `the film carries ${tracks.join(' and ')}` });
  }

  const spoken = spokenScenes(loaded);
  if (spoken.length > 0) {
    return item({
      id: 'audio',
      status: 'warn',
      message:
        `the film carries no audio track while ${counted(spoken.length, 'scene')} ` +
        `state${spoken.length === 1 ? 's' : ''} narration - the words were written and never spoken`,
    });
  }

  return item({
    id: 'audio',
    status: 'pass',
    message: 'the film carries no audio track, and no scene states narration',
  });
}

/**
 * The report of one delivery: every check this build makes, folded.
 *
 * `rendered` is what `renderProject` answered with - the film's frame, length, audio and captions -
 * and `loaded` is the project `src/export.js` already read, because whether the storyboard stated
 * narration is a fact about the project rather than about the file. Neither is optional: a report
 * made from nothing would be a verdict about a film nobody drew.
 */
export function qualityReport({ rendered, loaded }) {
  return fold([
    resolutionItem({ rendered }),
    durationItem({ rendered }),
    audioItem({ rendered, loaded }),
  ]);
}


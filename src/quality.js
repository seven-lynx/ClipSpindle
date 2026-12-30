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
// The items are facts the render and the storyboard already hold - `resolution`, `duration`,
// `audio`, `loudness` and `captions`. Nothing in this module spawns a program, reads a file or
// knows a platform: it folds what a caller measured, which is what lets `test/quality.test.js` hold
// the fold without a video tool anywhere on the machine.
//
// `docs/formats.md` states the item list, the three statuses and the fold under `## Exports`.

/** The extension the report beside a delivery carries. */
export const REPORT_EXTENSION = '.report.yaml';

/**
 * The integrated loudness a delivery aims at, in LUFS, and the tolerance around it.
 *
 * One target for every platform, because a target per platform would be an invention: none of them
 * publishes a number, and a second constant would only look like knowledge. This is the level a
 * short video's mix is usually made to, and `docs/formats.md` states it in the same words.
 */
export const LOUDNESS_TARGET_LUFS = -14;

/** How far from the target a film may measure and still be a `pass`: one unit of loudness either way. */
export const LOUDNESS_TOLERANCE_LUFS = 1;

/**
 * How much of a beat a shot may leave unfilled before the report names it, in seconds.
 *
 * Two frames at 24 fps is a tenth of a second: less than that is a rounding the cut already absorbs,
 * and more is a frame a phone holds still long enough to read as a still.
 */
export const HELD_FRAME_TOLERANCE_SECONDS = 0.1;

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
export function fold(items, skipped = []) {
  return {
    status: items.some((one) => one.status === 'fail')
      ? 'fail'
      : items.some((one) => one.status === 'warn')
        ? 'warn'
        : 'pass',
    warnings: items.filter((one) => one.status === 'warn').length,
    failures: items.filter((one) => one.status === 'fail').length,
    items,
    // A check that could not be made is a fact about the film too, and a report that simply left it
    // out would read as a check that passed. `null` rather than an empty list because the YAML subset
    // has no form for one, and a line with nothing to say is not written.
    skipped: skipped.length === 0 ? null : skipped,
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
  return scenes
    .map((scene, index) => ({
      scene,
      id: typeof scene?.id === 'string' && scene.id !== '' ? scene.id : `scene ${index + 1}`,
    }))
    .filter(
      ({ scene }) => typeof scene?.narration === 'string' && scene.narration.trim() !== '',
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
 * Whether the film's words are in the picture, in a file, or nowhere at all.
 *
 * Three states a delivery can be in, and the middle one is the reason this item exists. A film whose
 * captions are burnt in plays with them everywhere. A film that states narration and carries no cue
 * plays with nothing - and nothing in the tree is broken when it does: the picture is right, the
 * record is right, the export is the one somebody asked for, and the words arrived at the platform as
 * a soft subtitle track, which every platform this build packs for drops on upload.
 *
 * The sentence names `captions.enabled`, because that is the field that changes it and this build
 * will not change it itself: a person may be delivering a file for a platform with subtitles of its
 * own, and editing somebody's cut because of where it might go is the kind of help nobody asked for.
 */
function captionsItem({ rendered, loaded }) {
  const cues = Array.isArray(rendered.captions?.cues) ? rendered.captions.cues : [];
  if (cues.length > 0) {
    return item({
      id: 'captions',
      status: 'pass',
      message: `${counted(cues.length, 'caption line')} burnt into the picture`,
    });
  }

  const spoken = spokenScenes(loaded);
  if (spoken.length > 0) {
    const why =
      rendered.captions?.enabled === true
        ? 'the cut places no cue for it'
        : '`captions.enabled` is off, and a platform that drops a soft subtitle track shows nothing';
    return item({
      id: 'captions',
      status: 'fail',
      message:
        `${spoken[0].id} states narration and the film carries no caption - ${why}` +
        (spoken.length === 1 ? '' : `, and ${spoken.length - 1} more scene${spoken.length === 2 ? '' : 's'} said the same`),
    });
  }

  return item({
    id: 'captions',
    status: 'pass',
    message: 'no scene states narration, so there is no caption to place',
  });
}

/** A number as the beat item shows it: three decimals, which is the frame grid's precision. */
function precise(value) {
  return String(Math.round(value * 1000) / 1000);
}

/**
 * The scenes the model shot, with the storyboard row that states the picture behind each one.
 *
 * The render knows how long a scene is in the cut; the storyboard knows how long the shot is. The two
 * numbers are held together here rather than in the renderer, because the beat is a fact about the
 * delivery and not about the graph that drew it.
 */
function generatedScenes({ rendered, loaded }) {
  const byId = new Map(
    (Array.isArray(loaded?.storyboard?.scenes) ? loaded.storyboard.scenes : []).map((scene) => [
      scene?.id,
      scene,
    ]),
  );

  return (Array.isArray(rendered?.scenes) ? rendered.scenes : [])
    .map((scene) => ({ scene, source: byId.get(scene?.id) ?? null }))
    .filter(({ source }) => source?.visual?.type === 'generated_video');
}

/** `a, b and c` - the order a person reads a list of scene ids in. */
function andList(items) {
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * The pictures a film is made of, against the scenes that show them.
 *
 * A generated clip is expensive, so a cut often takes several windows from one file: the same
 * picture returns in scene after scene and the film reads as a loop at arm's length. The item counts
 * the generated scenes and the distinct files behind them, and names every file a second scene
 * shows. A recording or a still used twice is not counted - the item is about the model's output,
 * which is the part a film cannot hide.
 */
function picturesOf({ rendered, loaded }) {
  const rows = generatedScenes({ rendered, loaded }).filter(
    ({ scene }) => typeof scene?.path === 'string' && scene.path !== '',
  );

  if (rows.length === 0) {
    return item({
      id: 'pictures',
      status: 'pass',
      message: 'no scene is drawn from a model, so no picture can repeat',
    });
  }

  const byPath = new Map();
  for (const { scene } of rows) {
    if (!byPath.has(scene.path)) byPath.set(scene.path, []);
    byPath.get(scene.path).push(scene.id);
  }

  const repeated = [...byPath.entries()].filter(([, ids]) => ids.length > 1);
  const verb = rows.length === 1 ? 'is cut' : 'are cut';
  const pictures = `${byPath.size} picture${byPath.size === 1 ? '' : 's'}`;

  if (repeated.length === 0) {
    return item({
      id: 'pictures',
      status: 'pass',
      message:
        `${counted(rows.length, 'generated scene')} ${verb} from ${pictures} - ` +
        'no picture is used twice',
    });
  }

  return item({
    id: 'pictures',
    status: 'warn',
    message:
      `${counted(rows.length, 'generated scene')} ${verb} from ${pictures} - ` +
      repeated.map(([path, ids]) => `${path} is ${andList(ids)}`).join('; '),
  });
}

/**
 * Whether the picture the model made lasts as long as the beat it fills.
 *
 * A generated clip is often shorter than the beat it fills, and the renderer holds its last frame for
 * the rest (`tpad` in `src/render.js`). A still frame at arm's length is the tell the nine-film note
 * named, so the report states the scene, the seconds of picture and the seconds the last frame is
 * held. The slow-down a scene states counts as picture: `slow_down: 2` makes one second fill two.
 *
 * A film with no generated scene has no beat to measure, and a generated scene that states no
 * seconds cannot be measured - the item is a pass and a skipped check respectively, never a guess.
 */
function beatOf({ rendered, loaded }) {
  const rows = generatedScenes({ rendered, loaded });

  if (rows.length === 0) {
    return {
      item: item({
        id: 'beat',
        status: 'pass',
        message: 'no scene is drawn from a model, so no beat waits on a shot',
      }),
    };
  }

  const stated = rows.filter(
    ({ source }) => Number.isFinite(source?.visual?.shot?.seconds) && source.visual.shot.seconds > 0,
  );

  if (stated.length === 0) {
    return { skipped: { id: 'beat', message: 'no generated scene states the seconds of its shot' } };
  }

  const frozen = stated
    .map(({ scene, source }) => {
      const slow = source?.visual?.clip?.slow_down;
      const rate = Number.isFinite(slow) && slow > 0 ? slow : 1;
      const filled = source.visual.shot.seconds * rate;
      return {
        id: scene.id,
        beat: scene.duration_seconds,
        filled,
        held: scene.duration_seconds - filled,
      };
    })
    .filter((row) => row.held > HELD_FRAME_TOLERANCE_SECONDS)
    .sort((left, right) => right.held - left.held);

  if (frozen.length === 0) {
    return {
      item: item({
        id: 'beat',
        status: 'pass',
        message:
          `${counted(stated.length, 'generated scene')} ` +
          `fill${stated.length === 1 ? 's' : ''} its beat from the picture it holds`,
      }),
    };
  }

  const worst = frozen[0];
  const all = frozen.length === stated.length;
  const total =
    all
      ? counted(stated.length, 'generated scene')
      : `${frozen.length} of ${counted(stated.length, 'generated scene')}`;
  return {
    item: item({
      id: 'beat',
      status: 'warn',
      message:
        `${total} stop${all && stated.length === 1 ? 's' : ''} before the beat ends - ` +
        `${worst.id} shows ${precise(worst.filled)}s of picture in a ${precise(worst.beat)}s beat, ` +
        `and the last ${precise(worst.held)}s holds one frame`,
    }),
  };
}

/**
 * The loudness of a film against the one target, and the sentence that carries all three numbers.
 *
 * `warn` outside the tolerance rather than `fail`: a quiet film is still a film, and the mix is the
 * person's - this build can measure it and cannot own it. A meter that could not answer is a `warn`
 * naming what could not be measured, for the same reason: a build without `ebur128` is not a reason
 * to hold a delivery back.
 */
function loudnessItem({ loudness }) {
  if (!Number.isFinite(loudness?.lufs)) {
    return item({
      id: 'loudness',
      status: 'warn',
      message: `loudness could not be measured - ${loudness?.reason ?? 'nothing measured it'}`,
    });
  }

  const drift = Math.abs(loudness.lufs - LOUDNESS_TARGET_LUFS);
  const target =
    `${loudness.lufs} LUFS against a target of ${LOUDNESS_TARGET_LUFS} LUFS, ` +
    `within ${LOUDNESS_TOLERANCE_LUFS}`;

  return item({
    id: 'loudness',
    status: drift <= LOUDNESS_TOLERANCE_LUFS ? 'pass' : 'warn',
    message:
      drift <= LOUDNESS_TOLERANCE_LUFS
        ? `the film measures ${target}`
        : `the film measures ${target}, ${round(drift)} out - a quiet film is one an audience leaves`,
  });
}

/** A number as a sentence shows it: one decimal, without a trailing `.0`. */
function round(value) {
  return String(Math.round(value * 10) / 10);
}

/**
 * The report of one delivery: every check this build makes, folded.
 *
 * `rendered` is what `renderProject` answered with - the film's frame, length, audio and captions -
 * `loaded` is the project `src/export.js` already read, because whether the storyboard stated
 * narration is a fact about the project rather than about the file, and `loudness` is what the meter
 * measured, `{ lufs, reason }`, or `null` when a caller measured nothing. A film with no audio track
 * skips the loudness check and the report says why, because a check silently left out reads as one
 * that passed.
 */
export function qualityReport({ rendered, loaded, loudness = null }) {
  const items = [
    resolutionItem({ rendered }),
    durationItem({ rendered }),
    audioItem({ rendered, loaded }),
    captionsItem({ rendered, loaded }),
  ];
  const skipped = [];

  items.push(picturesOf({ rendered, loaded }));

  const beat = beatOf({ rendered, loaded });
  if (beat.item !== undefined) items.push(beat.item);
  else skipped.push(beat.skipped);

  if (tracksOf(rendered.audio).length > 0) {
    items.push(loudnessItem({ loudness }));
  } else {
    skipped.push({ id: 'loudness', message: 'the film carries no audio track' });
  }

  return fold(items, skipped);
}


// What each place a film is posted holds: a shape, a title cap, a tag cap, and the one rule that
// changes what a film *is*.
//
// The list exists so the check can exist. A delivery is what `src/export.js` writes, and a person
// holding it retypes the title on an upload page, retypes the tags, and learns afterwards that a
// sixty-one second film is not a Short or that a landscape film posted vertically arrives
// letterboxed. Every one of those is a comparison between a fact the run already holds and a rule
// the place publishes - and a rule in a list is a rule `validate`'s register can name.
//
// Three decisions hold the module together:
//
//   the list is closed         a name this file does not hold is refused with the names it does, for
//                              the reason `EXPORT_FORMATS` is: a platform invented for a word nobody
//                              checked would be a cap nobody measured. Adding one is a decision, and
//                              it is made here.
//   a shape is one of six      every `ratio` below is a value `ASPECT_RATIOS` holds, asserted in the
//                              suite beside the formats table, so a place this build can pack for is
//                              a shape it can draw - a platform in `4:5` and a delivery in `4:5` are
//                              the same frame.
//   it reports, not refuses    a delivery outside a rule is answered with sentences and the pack is
//                              written anyway. A person may be posting somewhere this build has never
//                              heard of, and the pack is the one artefact that carries everything
//                              either way; a refusal would make this tool the obstacle between a film
//                              and its audience. The failure that matters - uploading a film as a
//                              Short and learning it is not one - is closed by a sentence in a file a
//                              person opens before they upload.
//
// The numbers are this build's reading of what each place states, written down once so a second
// sentence cannot disagree with the first. A person who knows the page better edits the entry, and
// `docs/formats.md` carries the same table.

/** The error a name outside the list is refused with: the person who typed it can act on it. */
export class PlatformError extends Error {
  constructor(message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'PlatformError';
  }
}

/**
 * The platforms this build packs for, each as the five facts it can check: the name a sentence uses,
 * the shape it shows, the title and tag counts it holds, and the length past which a film there is a
 * different kind of post.
 *
 * `max_seconds` is the one that changes what a film *is* rather than how it is presented: past it the
 * same file is a different kind of post, and that is the mistake a person cannot see until the upload
 * has already happened. `null` is a place with no such rule, and `note` is what that rule means in the
 * words a person would use - the one sentence nobody finds anywhere else.
 */
export const PLATFORMS = Object.freeze({
  shorts: Object.freeze({
    label: 'Shorts',
    ratio: '9:16',
    title_cap: 100,
    tag_cap: 3,
    max_seconds: 60,
    note: 'a Short runs a minute or less - past that the same file is a regular video',
  }),
  tiktok: Object.freeze({
    label: 'TikTok',
    ratio: '9:16',
    title_cap: 2200,
    tag_cap: 5,
    max_seconds: 600,
    note: 'a video stops at ten minutes, and a caption shows about 55 characters before the fold',
  }),
  reels: Object.freeze({
    label: 'Reels',
    ratio: '9:16',
    title_cap: 2200,
    tag_cap: 5,
    max_seconds: 90,
    note: 'a Reel runs ninety seconds or less, and a longer file posts as a feed video',
  }),
  feed: Object.freeze({
    label: 'Instagram feed',
    ratio: '4:5',
    title_cap: 2200,
    tag_cap: 5,
    max_seconds: 60,
    note: 'a feed post shows 4:5, and a wider film is letterboxed in the column',
  }),
  wide: Object.freeze({
    label: 'YouTube',
    ratio: '16:9',
    title_cap: 100,
    tag_cap: 10,
    max_seconds: null,
    note: 'a title past 100 characters is cut in most feeds, and the first line is all a list shows',
  }),
});

/** The names, in the order the table states them - what a refusal and the doc both read. */
export const PLATFORM_NAMES = Object.freeze(Object.keys(PLATFORMS));

/** A value as a message shows it: a string quoted, anything else as itself, nothing as a word. */
function show(value) {
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

/**
 * One platform's rules, by name, or a refusal naming the ones there are.
 *
 * The refusal is `PlatformError` rather than a `TypeError` for the split every other closed list
 * draws: a name a person typed is something they can fix, and the sentence tells them with what.
 */
export function platformFor(name) {
  if (typeof name !== 'string' || !Object.hasOwn(PLATFORMS, name)) {
    throw new PlatformError(
      `no platform ${show(name)} - this build packs for ${PLATFORM_NAMES.join(', ')}`,
    );
  }

  return { name, ...PLATFORMS[name] };
}

/**
 * What one delivery breaks against one platform, as a sentence each - and nothing when it breaks
 * nothing.
 *
 * `delivery` is what the run already holds: the shape the film was drawn in, the length it really
 * runs, and the titles and tags a person would paste. Every sentence names both numbers, because
 * "title too long" is not something a person can act on and "112 characters against 100" is.
 *
 * The order is the table's: the shape first, because a film in another shape is the one rule that
 * cannot be fixed by editing a line of text, then the length, then the two lists.
 */
export function platformCheck({ platform, delivery = {} }) {
  const rules = platformFor(platform);
  const findings = [];

  const ratio = delivery.aspect_ratio ?? null;
  if (ratio !== null && ratio !== rules.ratio) {
    findings.push(
      `the film is ${ratio} and ${rules.label} shows ${rules.ratio} - ` +
        'a film of another shape arrives barred or cropped',
    );
  }

  const seconds = delivery.duration_seconds;
  if (rules.max_seconds !== null && Number.isFinite(seconds) && seconds > rules.max_seconds) {
    findings.push(
      `the film runs ${seconds}s and ${rules.label} stops at ${rules.max_seconds}s - ` +
        'the same file is a different kind of post there',
    );
  }

  for (const title of Array.isArray(delivery.titles) ? delivery.titles : []) {
    const length = String(title).length;
    if (length > rules.title_cap) {
      findings.push(
        `a title is ${length} characters and ${rules.label} shows ${rules.title_cap} - ` +
          `${length - rules.title_cap} would be cut`,
      );
    }
  }

  const tags = Array.isArray(delivery.tags) ? delivery.tags : [];
  if (tags.length > rules.tag_cap) {
    findings.push(
      `${tags.length} tags against the ${rules.tag_cap} ${rules.label} shows - ` +
        `${tags.length - rules.tag_cap} would not appear`,
    );
  }

  return findings;
}


// The copy a person pastes into an upload form, written as one text file beside the film.
//
// Every field an upload page asks for is already somewhere in the project: the title in
// `project.yaml`, the scenes' words in the storyboard, the shape and the length in the record, and the
// verdict in the report. What is nowhere is the block the page asks for beside them - what this film
// is, in the words the person would use, with the label that says a model made it, where each asset
// came from, and the quality lines that came out of the report.
//
// Four decisions hold the module together:
//
//   a file, not a prompt      the pack holds one text file, and a person opens the folder and copies
//                             the block. Nothing here decides where the text goes or what it means -
//                             this build opens no connection and holds no key, and the promise
//                             `README.md` makes about that is the one this file must not quietly
//                             break.
//   the film's words          the headings follow the language the project states, because a text
//                             file in a language the film is not in is a file nobody uses. The
//                             platform's own note stays in the platform's words, because a translated
//                             rule is a rule that no longer matches the page it came from.
//   a named platform cuts     titles are cut to the cap of the platform `--platform` named and tags
//                             to its count, and the file says how many were lost. Naming none cuts
//                             nothing: a pack going somewhere this build has never heard of has no
//                             cap to be held to, and inventing one would be discarding words the
//                             person may have wanted.
//   what the scene states      a scene may state `visual.author` and `visual.license` beside the
//                             file it uses, and the credits print them when they are there. A scene
//                             that states neither keeps the file, its type and the scene and no
//                             invented attribution is added for somebody else's work.
//
// `docs/formats.md` states the file, its sections and which of them are cut, under `## Exports`.

/** The suffix the copy-pasteable file carries, before `.txt`. */
export const PUBLISH_SUFFIX = '-publish.txt';

/**
 * How many tags this build derives from a film's own words.
 *
 * A starting point rather than a rule: the file is what a person edits before pasting, and a tag list
 * cut to a platform's count is the one number `src/platforms.js` owns. This is only how many the
 * derivation may produce, so a film does not arrive with thirty tags nobody wrote.
 */
export const PUBLISH_TAG_LIMIT = 8;

/** The file a delivery's copy is written to, beside the report and the film. */
export function publishName(name) {
  return `${name}${PUBLISH_SUFFIX}`;
}

/**
 * The headings and the two sentences around them, in the languages this build writes.
 *
 * A language it does not hold gets English, and `docs/formats.md` says so: a heading in a language
 * this file does not have is a heading nobody checked, and a wrong word is worse than a borrowed one.
 */
export const PUBLISH_WORDS = Object.freeze({
  en: Object.freeze({
    titles: 'Titles',
    tags: 'Tags',
    label: 'AI-generated content',
    credits: 'Credits',
    platform: 'Platform',
    quality: 'Quality',
    inside: 'the film is inside every rule this build checks',
    broken: 'what this film breaks here',
    noPlatform: 'no platform named, so nothing was cut',
    cutTitle: 'titles cut to',
    cutTags: 'tags kept:',
  }),
  tr: Object.freeze({
    titles: 'Başlıklar',
    tags: 'Etiketler',
    label: 'Yapay zeka içeriği',
    credits: 'Kaynaklar',
    platform: 'Platform',
    quality: 'Kalite',
    inside: 'film bu derlemenin denetlediği her kuralın içinde',
    broken: 'bu filmin burada ihlal ettiği kurallar',
    noPlatform: 'platform adı verilmedi, bu yüzden hiçbir şey kesilmedi',
    cutTitle: 'başlıklar kesildi, sınır',
    cutTags: 'etiket tutuldu:',
  }),
});

/** The words for a language, or English where this build has none for it. */
export function wordsFor(language) {
  return PUBLISH_WORDS[String(language ?? '').toLowerCase()] ?? PUBLISH_WORDS.en;
}

/** Words a tag list does not carry: the ones every film's sentences are made of. */
const STOP_WORDS = new Set([
  'the', 'and', 'that', 'this', 'with', 'from', 'your', 'yours', 'you', 'our', 'ours', 'its',
  'for', 'are', 'was', 'were', 'will', 'would', 'can', 'could', 'all', 'any', 'out', 'not',
  'but', 'how', 'what', 'when', 'where', 'who', 'why', 'into', 'over', 'under', 'about', 'them',
  'they', 'their', 'there', 'here', 'then', 'than', 'just', 'more', 'most', 'some', 'such',
  'only', 'own', 'same', 'too', 'very', 'also', 'each', 'every', 'because', 'while', 'before',
  'after', 'today', 'now', 'one', 'two', 'get', 'got', 'make', 'made', 'has', 'have', 'had',
  'does', 'did', 'doing', 'been', 'being', 'his', 'her', 'him', 'she', 'yes', 'yet',
]);

/** The letters and digits of a text, as the words a tag and a title are made of. */
function wordsOf(text) {
  return String(text ?? '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
}

/**
 * The tags this build derives from a film: the words it says and the title it was planned under.
 *
 * Derived rather than asked for, because the project holds the words a person would tag it with and
 * asks for nothing they have not already written. Stop words and two- and three-letter scraps are
 * left out, each word is taken once in the order it is said, and the list stops at
 * `PUBLISH_TAG_LIMIT` - so the block is a starting point the person edits, not a claim about a film's
 * reach.
 */
export function tagsOf({ loaded }) {
  const scenes = Array.isArray(loaded?.storyboard?.scenes) ? loaded.storyboard.scenes : [];
  const said = [
    loaded?.project?.title ?? '',
    ...scenes.flatMap((scene) => [scene?.on_screen_text ?? '', scene?.narration ?? '']),
  ];

  const tags = [];
  for (const word of said.flatMap(wordsOf)) {
    if (word.length < 4 || STOP_WORDS.has(word) || tags.includes(word)) continue;
    tags.push(word);
    if (tags.length === PUBLISH_TAG_LIMIT) break;
  }

  return tags;
}

/**
 * The titles a person could paste: the project's own, then the line each scene shows on screen.
 *
 * Both are facts the project already holds - the title `init` asked for and the words the planner
 * wrote into the storyboard - so nothing here writes copy. Duplicates and empty lines are dropped,
 * because a list of one title repeated three times is not a choice.
 */
export function titlesOf({ loaded }) {
  const scenes = Array.isArray(loaded?.storyboard?.scenes) ? loaded.storyboard.scenes : [];
  const titles = [loaded?.project?.title ?? '', ...scenes.map((scene) => scene?.on_screen_text ?? '')];

  return titles
    .map((title) => String(title).trim())
    .filter((title, index, all) => title !== '' && all.indexOf(title) === index);
}

/**
 * Whether the film carries anything a model made, and how much of it.
 *
 * Read from the storyboard's own types and paths rather than from the backend the run happened to
 * use: a scene that was imported from a file a model drew is still a scene a model drew, and the label
 * is about what is in the picture rather than about which script put it there.
 */
export function generatedScenes({ loaded }) {
  const scenes = Array.isArray(loaded?.storyboard?.scenes) ? loaded.storyboard.scenes : [];
  return scenes.filter((scene) => {
    const type = scene?.visual?.type;
    const source = scene?.visual?.source;
    return (
      type === 'generated_video' ||
      type === 'generated_image' ||
      (typeof source === 'string' && source.startsWith('assets/generated/'))
    );
  });
}


/**
 * The titles and the tags as the file holds them, and the sentence for what was lost: the one place
 * the pack's caps are applied, so the check beside the file and the block inside it cannot disagree
 * about what a person is about to paste.
 *
 * `platform` is the entry `src/platforms.js` answers with, or `null` when a caller named none. Naming
 * none cuts nothing, and the file says that instead of pretending a cap it does not have.
 */
export function packFor({ loaded, platform = null }) {
  const words = wordsFor(loaded?.project?.language);
  const titles = titlesOf({ loaded });
  const tags = tagsOf({ loaded });

  if (platform === null) return { words, titles, tags, lines: [words.noPlatform] };

  const kept = titles.map((title) =>
    title.length > platform.title_cap ? title.slice(0, platform.title_cap).trimEnd() : title,
  );
  const cutTitles = titles.filter((title) => title.length > platform.title_cap).length;
  const keptTags = tags.slice(0, platform.tag_cap);

  const lines = [];
  if (cutTitles > 0) {
    lines.push(`${words.cutTitle} ${platform.title_cap}: ${cutTitles}`);
  }
  if (tags.length > platform.tag_cap) {
    lines.push(`${words.cutTags} ${keptTags.length} of ${tags.length}`);
  }

  return { words, titles: kept, tags: keptTags, lines };
}

/**
 * The whole file, as one string: a heading and a block per section, and a blank line between them.
 *
 * `delivery` is what `src/export.js` answered with - the record, the report, the platform named and
 * what it breaks - and `loaded` is the project, because the words, the title and each asset's origin
 * are facts about the project rather than about the file it was drawn into.
 */
export function publishText({ loaded, delivery, platform = null }) {
  const { words, titles, tags, lines } = packFor({ loaded, platform });
  const generated = generatedScenes({ loaded });

  const blocks = [titles[0] ?? ''];

  blocks.push([words.titles, ...titles.map((title) => `- ${title}`), ...lines].join('\n'));

  blocks.push(
    [words.tags, tags.length === 0 ? '-' : tags.map((tag) => `#${tag}`).join(' ')].join('\n'),
  );

  blocks.push(
    [
      words.label,
      generated.length === 0
        ? 'nothing in this film was drawn by a model'
        : `${generated.length} of ${countScenes(loaded)} scenes were drawn by a model - ` +
          'label the post where the platform asks',
    ].join('\n'),
  );

  if (platform !== null) {
    blocks.push(
      [
        `${words.platform}: ${platform.name} (${platform.ratio}, ${platform.title_cap}-character ` +
          `titles, ${platform.tag_cap} tags)`,
        platform.note,
        delivery?.platformFindings?.length ? words.broken : words.inside,
        ...(delivery?.platformFindings ?? []).map((finding) => `- ${finding}`),
      ]
        .filter((line) => line !== '')
        .join('\n'),
    );
  } else if (delivery?.platformFindings?.length) {
    blocks.push([words.broken, ...delivery.platformFindings.map((one) => `- ${one}`)].join('\n'));
  }

  blocks.push([words.credits, ...creditLines({ loaded })].join('\n'));

  const quality = (delivery?.report?.items ?? []).map((item) => `${item.status} - ${item.message}`);
  if (quality.length > 0) blocks.push([words.quality, ...quality].join('\n'));

  return `${blocks.filter((block) => block !== '').join('\n\n')}\n`;
}

/** How many scenes the film has, so the label can say "2 of 3" rather than a number by itself. */
function countScenes(loaded) {
  const scenes = Array.isArray(loaded?.storyboard?.scenes) ? loaded.storyboard.scenes : [];
  return scenes.length;
}

/**
 * One line per asset the film uses: what the file is, the scene that names it, and the `author` and
 * `license` the scene's visual states for it.
 *
 * A field the scene does not state prints nothing, because a line claiming an author nobody recorded
 * would be this tool inventing a fact about somebody else's work.
 */
function creditLines({ loaded }) {
  const scenes = Array.isArray(loaded?.storyboard?.scenes) ? loaded.storyboard.scenes : [];
  const lines = [];
  const seen = new Set();

  for (const scene of scenes) {
    const source = scene?.visual?.source;
    if (typeof source !== 'string' || source === '' || seen.has(source)) continue;
    seen.add(source);
    const type = scene?.visual?.type ?? 'asset';
    const attribution = attributionOf(scene?.visual);
    lines.push(
      `- ${source} - ${String(type).replace(/_/g, ' ')}, ${scene?.id ?? 'a scene'}${attribution}`,
    );
  }

  return lines.length === 0 ? ['- every scene is words, and no file is used'] : lines;
}

/** The author and license a scene's visual states, or '' when it states neither. */
function attributionOf(visual) {
  const parts = [];
  if (typeof visual?.author === 'string' && visual.author !== '') {
    parts.push(`author: ${visual.author}`);
  }
  if (typeof visual?.license === 'string' && visual.license !== '') {
    parts.push(`license: ${visual.license}`);
  }
  return parts.length === 0 ? '' : `, ${parts.join(', ')}`;
}


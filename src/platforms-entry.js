// The platform header a step page carries, and the ids it may name.
//
// A step page states `Platform: <id>`, and the id is one of the platforms `docs/platforms.json`
// lists - a badge exists for each, so a page naming a platform the entry has not got is a page whose
// badge cannot be drawn. That refusal used to arrive from `done`, after the step was already green
// (`RET-20261231-14`: a page said `Platform: node`, and the entry's only id is `cli`).
//
// This module is the reader rather than the check: the parse is pure, the id list comes from the
// entry, and the refusal sentence names the ids the entry does have so the next page is written
// right the first time.

import { readFileSync } from 'node:fs';

/** The line a page states its platform on, and the id after it. */
const HEADER = /^Platform:\s*(.*)$/m;

/** Every id `docs/platforms.json` names, in file order. */
export function platformIds(entry) {
  const platforms = entry?.platforms;
  if (!Array.isArray(platforms)) return [];
  return platforms
    .map((platform) => platform?.id)
    .filter((id) => typeof id === 'string' && id !== '');
}

/** The platform a page states, or `null` when the page carries no header. */
export function platformOf(page) {
  const text = typeof page === 'string' ? page : '';
  const found = text.match(HEADER);
  if (found === null) return null;
  return found[1].trim();
}

/**
 * Why this page's platform is not one the entry names, or `null`.
 *
 * A page with no header is not refused here: the header is a page's business to state, and the
 * scaffold writes an empty one. What is refused is an id the entry has not got, because that is a
 * step `done` cannot record and a badge nothing can draw.
 */
export function platformProblem(page, entry) {
  const stated = platformOf(page);
  if (stated === null || stated === '') return null;
  const ids = platformIds(entry);
  if (ids.includes(stated)) return null;
  return `not a platform id: ${JSON.stringify(stated)} (docs\/platforms.json names ${ids.map((id) => JSON.stringify(id)).join(', ') || 'none'})`;
}

/** The entry itself, read from the tree a test or a command is rooted in. */
export function readPlatforms(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

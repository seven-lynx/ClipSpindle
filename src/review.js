// The review record: one text sidecar per film version, holding comments anchored to frames and
// decisions bound to the exact bytes a person reviewed.
//
// Five decisions hold it:
//
//   a version is a cut revision   `reviews/<version>.yaml` is keyed by the revision of
//                                `edit/rough-cut.yaml` (version `1` until a cut carries one). A new
//                                revision opens a clean sidecar rather than carrying old comments
//                                forward; the older files stay on disk and the report lists them as
//                                history, where a person can still read what v2 was about.
//   an anchor is a frame         a comment names a scene and a whole frame within it, optionally an
//                                `end_frame` for a range. A comment does not move when the cut is
//                                revised: it stays in the sidecar of the version it was written on.
//   a decision names its bytes   every decision carries a `sha256:<hex>` digest - and the byte count
//                                when the file it came from is there - so "approved" can never mean
//                                "whatever is newest". There is no approve-latest shortcut, and no
//                                command infers a digest from a scene or a filename.
//   comments never approve        a comment, a resolved comment and a `comment` decision are not an
//                                approval; approving a scene's asset remains `approve` in the project
//                                and records `visual.approval` there. This record says what a person
//                                decided about a version, it does not rewrite the storyboard.
//   views are derived             the proxy (`edit/preview.mp4`), a per-version contact sheet and a
//                                compare page are exposed as paths to disposable views, never as
//                                review state or approvals.
//
// The sidecar is YAML in the subset `src/yaml.js` reads and writes, written through `writeText` so
// a killed process leaves the old sidecar whole rather than half a decision. It reads no flag and no
// working directory of its own, and the command line is a caller of the same functions.
//
// `## Review` in `docs/formats.md` is where the file and the actions are stated for a person.

import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { digestParts } from './digest.js';
import { revisionOf } from './formats.js';
import { approvalFor, readProject, writeText } from './project.js';
import { PREVIEW_FILE } from './render.js';
import { YamlError, parse, stringify, toValue } from './yaml.js';

/** The project directory the sidecars live in, one file per cut revision. */
export const REVIEW_DIRECTORY = 'reviews';

/** The sidecar extension, the same text format the project files use. */
export const REVIEW_EXTENSION = '.yaml';

/** The version stamped into a review sidecar. */
export const REVIEW_SCHEMA_VERSION = 1;

/** The three decisions review offers: Comment, Approve and Request changes. */
export const REVIEW_DECISIONS = Object.freeze(['comment', 'approve', 'request_changes']);

/** Who a comment is by when the caller names nobody. */
export const DEFAULT_AUTHOR = 'owner';

/** A review sidecar fault a person who owns the project can act on. */
export class ReviewError extends Error {
  constructor(message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'ReviewError';
  }
}

/** A value as a message shows it: a string quoted, anything else as itself, nothing as a word. */
function show(value) {
  if (value === undefined) return 'nothing';
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

/** A positive whole version, or the caller's own bug. */
function versionValue(value) {
  if (!Number.isInteger(value) || value < 1) {
    throw new TypeError(`a review version is a whole number from 1, not ${show(value)}`);
  }
  return value;
}

/** A non-negative whole frame or byte count, or the caller's own bug. */
function whole(value, name, { minimum = 0 } = {}) {
  if (!Number.isInteger(value) || value < minimum) {
    throw new TypeError(`${name} is a whole number at least ${minimum}, not ${show(value)}`);
  }
  return value;
}

/** The path of one version's sidecar, `reviews/<version>.yaml`. */
export function sidecarPath(dir, version) {
  return join(dir, REVIEW_DIRECTORY, `${versionValue(version)}${REVIEW_EXTENSION}`);
}

/** The project directory and the version this call is about: the revision, or `1` when none is stated. */
function located(dir, version) {
  const loaded = readProject(dir);
  const revision = revisionOf(loaded.roughCut);
  const chosen = version === null || version === undefined ? revision ?? 1 : versionValue(version);
  return { dir: loaded.dir, version: chosen, cut_revision: revision };
}

/** A sidecar file's relative path for messages and reports. */
function relativeOf(version) {
  return `${REVIEW_DIRECTORY}/${versionValue(version)}${REVIEW_EXTENSION}`;
}

/** One comment as a value, or a refusal naming the field that is not a comment. */
function commentValue(raw, file) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ReviewError(`${file}: a comment is a mapping`);
  }
  if (typeof raw.id !== 'string' || raw.id === '') throw new ReviewError(`${file}: a comment needs an id`);
  if (typeof raw.author !== 'string' || raw.author === '') {
    throw new ReviewError(`${file}: comment ${raw.id} has no author`);
  }
  if (typeof raw.created_at !== 'string' || raw.created_at === '') {
    throw new ReviewError(`${file}: comment ${raw.id} has no created_at`);
  }
  if (typeof raw.scene !== 'string' || raw.scene === '') {
    throw new ReviewError(`${file}: comment ${raw.id} anchors no scene`);
  }
  if (!Number.isInteger(raw.frame) || raw.frame < 0) {
    throw new ReviewError(`${file}: comment ${raw.id} anchors no whole frame`);
  }
  if (raw.end_frame !== undefined && (!Number.isInteger(raw.end_frame) || raw.end_frame < raw.frame)) {
    throw new ReviewError(`${file}: comment ${raw.id} ends its range before it starts`);
  }
  if (typeof raw.body !== 'string' || raw.body.trim() === '') {
    throw new ReviewError(`${file}: comment ${raw.id} says nothing`);
  }
  if (typeof raw.resolved !== 'boolean') {
    throw new ReviewError(`${file}: comment ${raw.id} has no resolved flag`);
  }

  return {
    id: raw.id,
    author: raw.author,
    created_at: raw.created_at,
    scene: raw.scene,
    frame: raw.frame,
    ...(raw.end_frame === undefined ? {} : { end_frame: raw.end_frame }),
    body: raw.body,
    resolved: raw.resolved,
  };
}

/** One decision as a value, or a refusal naming the field that is not a decision. */
function decisionValue(raw, file) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ReviewError(`${file}: a decision is a mapping`);
  }
  if (!REVIEW_DECISIONS.includes(raw.decision)) {
    throw new ReviewError(
      `${file}: decision ${show(raw.decision)} is not one of ${REVIEW_DECISIONS.join(', ')}`,
    );
  }
  if (digestParts(raw.digest) === null) {
    throw new ReviewError(`${file}: decision digest ${show(raw.digest)} is not a sha256 digest`);
  }
  if (raw.bytes !== undefined && (!Number.isInteger(raw.bytes) || raw.bytes < 0)) {
    throw new ReviewError(`${file}: decision bytes ${show(raw.bytes)} is not a whole number`);
  }
  if (typeof raw.at !== 'string' || raw.at === '') {
    throw new ReviewError(`${file}: a decision has no at timestamp`);
  }
  if (raw.note !== undefined && (typeof raw.note !== 'string' || raw.note.trim() === '')) {
    throw new ReviewError(`${file}: a decision note is empty`);
  }

  return {
    decision: raw.decision,
    digest: raw.digest,
    ...(raw.bytes === undefined ? {} : { bytes: raw.bytes }),
    at: raw.at,
    ...(raw.note === undefined ? {} : { note: raw.note }),
  };
}

/** Read one version's sidecar, or an empty record when that version has not been reviewed yet. */
function readSidecar({ dir, version }) {
  const path = sidecarPath(dir, version);
  const relative = relativeOf(version);
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      return { dir, version, path, relative, exists: false, comments: [], decisions: [] };
    }
    throw new ReviewError(`${relative}: ${error.message}`, error);
  }

  let data;
  try {
    data = toValue(parse(text));
  } catch (error) {
    if (error instanceof YamlError) throw new ReviewError(`${relative}: ${error.message}`, error);
    throw error;
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new ReviewError(`${relative}: a review sidecar is a mapping`);
  }
  if (Number.isInteger(data.schema_version) && data.schema_version > REVIEW_SCHEMA_VERSION) {
    throw new ReviewError(
      `${relative}: schema_version ${data.schema_version} is newer than ${REVIEW_SCHEMA_VERSION}, ` +
        'the version this build writes - open it with the ClipSpindle that wrote it',
    );
  }
  if (data.version !== undefined && data.version !== version) {
    throw new ReviewError(`${relative}: version ${show(data.version)} is not the ${version} its name says`);
  }
  if (data.comments !== undefined && !Array.isArray(data.comments)) {
    throw new ReviewError(`${relative}: comments is not a list`);
  }
  if (data.decisions !== undefined && !Array.isArray(data.decisions)) {
    throw new ReviewError(`${relative}: decisions is not a list`);
  }

  return {
    dir,
    version,
    path,
    relative,
    exists: true,
    comments: (data.comments ?? []).map((entry) => commentValue(entry, relative)),
    decisions: (data.decisions ?? []).map((entry) => decisionValue(entry, relative)),
  };
}

/** Write one version's sidecar through the atomic text writer, omitting lists that are empty. */
function writeSidecar({ dir, version, comments, decisions }) {
  const path = sidecarPath(dir, version);
  mkdirSync(dirname(path), { recursive: true });
  const data = { schema_version: REVIEW_SCHEMA_VERSION, version };
  if (comments.length > 0) data.comments = comments;
  if (decisions.length > 0) data.decisions = decisions;
  writeText(path, stringify(data));
  return { path, relative: relativeOf(version) };
}

/** The next comment id for a sidecar: `c1`, `c2`, ... and never a reuse after a resolve. */
function nextCommentId(comments) {
  let highest = 0;
  for (const comment of comments) {
    const match = /^c(\d+)$/.exec(comment.id);
    if (match !== null) highest = Math.max(highest, Number(match[1]));
  }
  return `c${highest + 1}`;
}

/** A comment body that says nothing is not a comment, whatever the caller passed. */
function bodyValue(body, field = 'a comment') {
  if (typeof body !== 'string' || body.trim() === '') {
    throw new ReviewError(`${field} needs words - the body is what a person reads`);
  }
  return body;
}

/** A timestamp a caller may name, or the moment the call is made. */
function timeValue(at) {
  if (at === undefined || at === null) return new Date().toISOString();
  if (typeof at !== 'string' || at.trim() === '') {
    throw new TypeError(`a review timestamp is an ISO time string, not ${show(at)}`);
  }
  return at;
}

/**
 * Record a comment on one version, anchored to a scene and a whole frame, or to a frame range.
 *
 * The anchor stays in the sidecar of the version it was written on: a later revision gets its own
 * sidecar, and this comment is still read through `reviewReport`'s history rather than quietly
 * moving to a frame in a cut it was not written about.
 */
export function addComment({
  dir,
  version = null,
  scene,
  frame,
  end_frame = undefined,
  body,
  author = DEFAULT_AUTHOR,
  at = undefined,
} = {}) {
  const place = located(dir, version);
  const record = readSidecar(place);
  if (typeof scene !== 'string' || scene.trim() === '') {
    throw new ReviewError('a comment anchors a scene - pass the scene id it is about');
  }
  const start = whole(frame, 'a comment frame');
  const end = end_frame === undefined || end_frame === null ? undefined : whole(end_frame, 'a comment end frame');
  if (end !== undefined && end < start) {
    throw new ReviewError(`a comment range ends at ${end} before its start at ${start}`);
  }
  const written = bodyValue(body);
  if (typeof author !== 'string' || author.trim() === '') {
    throw new ReviewError('a comment needs an author');
  }
  const stamp = timeValue(at);

  const comment = {
    id: nextCommentId(record.comments),
    author,
    created_at: stamp,
    scene,
    frame: start,
    ...(end === undefined ? {} : { end_frame: end }),
    body: written,
    resolved: false,
  };
  const comments = [...record.comments, comment];
  const writtenFiles = writeSidecar({ dir: place.dir, version: place.version, comments, decisions: record.decisions });
  return {
    dir: place.dir,
    version: place.version,
    path: writtenFiles.path,
    relative: writtenFiles.relative,
    entry: comment,
  };
}

/** Mark one comment resolved, or open again with `resolved: false`; unknown ids are refused. */
export function resolveComment({ dir, version = null, id, resolved = true } = {}) {
  const place = located(dir, version);
  const record = readSidecar(place);
  if (typeof id !== 'string' || id === '') {
    throw new ReviewError('resolve names a comment id, as c1');
  }
  const at = record.comments.findIndex((comment) => comment.id === id);
  if (at === -1) {
    const ids = record.comments.map((comment) => comment.id);
    throw new ReviewError(
      `${record.relative}: no comment ${show(id)} - the comments it holds are ${ids.length === 0 ? 'none' : ids.join(', ')}`,
    );
  }
  const comment = { ...record.comments[at], resolved: resolved === true };
  const comments = record.comments.map((entry, index) => (index === at ? comment : entry));
  const written = writeSidecar({ dir: place.dir, version: place.version, comments, decisions: record.decisions });
  return {
    dir: place.dir,
    version: place.version,
    path: written.path,
    relative: written.relative,
    entry: comment,
  };
}

/**
 * Record a decision on one version, naming the bytes it is about by digest.
 *
 * `file` is a project-relative file whose bytes are hashed now through the same `approvalFor` an
 * approval uses; `digest` names bytes already known. Exactly one must be given: a decision that
 * named nothing would be a word about a version rather than a fact about the file someone watched,
 * and a caller cannot ask for "the latest" because no function here resolves one.
 */
export function addDecision({
  dir,
  version = null,
  decision,
  digest = null,
  file = null,
  bytes = null,
  note = null,
  at = undefined,
} = {}) {
  const place = located(dir, version);
  const record = readSidecar(place);
  if (!REVIEW_DECISIONS.includes(decision)) {
    throw new ReviewError(
      `decision ${show(decision)} is not one of ${REVIEW_DECISIONS.join(', ')} - review records a comment, an approve or a request for changes`,
    );
  }
  if (file !== null && digest !== null) {
    throw new TypeError('a decision names a file or a digest, not both');
  }

  let target = digest;
  let size = bytes;
  if (file !== null) {
    const held = approvalFor(place.dir, file);
    if (held === null) {
      throw new ReviewError(
        `${show(file)} is not a file inside the project - a decision names bytes that are there`,
      );
    }
    target = held.digest;
    size = held.bytes;
  }
  if (target === null || digestParts(target) === null) {
    throw new ReviewError(
      'a decision names the bytes it is about - pass the project file or its sha256:<hex> digest',
    );
  }
  if (size !== null && (!Number.isInteger(size) || size < 0)) {
    throw new TypeError(`a decision byte count is a whole number, not ${show(size)}`);
  }
  if (note !== null && (typeof note !== 'string' || note.trim() === '')) {
    throw new ReviewError('a decision note is words when it is passed');
  }

  const entry = {
    decision,
    digest: target,
    ...(size === null ? {} : { bytes: size }),
    at: timeValue(at),
    ...(note === null ? {} : { note }),
  };
  const decisions = [...record.decisions, entry];
  const written = writeSidecar({ dir: place.dir, version: place.version, comments: record.comments, decisions });
  return {
    dir: place.dir,
    version: place.version,
    path: written.path,
    relative: written.relative,
    entry,
  };
}

/** The derived views a version offers: proxy, contact sheet and side-by-side compare page. */
export function reviewViews({ dir, version } = {}) {
  const chosen = versionValue(version);
  const describe = (relative) => {
    const path = join(dir, ...relative.split('/'));
    return { relative, path, exists: existsSync(path) };
  };
  return {
    proxy: describe(PREVIEW_FILE),
    contact_sheet: describe(`${REVIEW_DIRECTORY}/${chosen}/contact-sheet.png`),
    compare: describe(`${REVIEW_DIRECTORY}/${chosen}/compare.html`),
  };
}

/** Every other sidecar version a project holds, in ascending version order. */
function otherVersions(dir, current) {
  let files;
  try {
    files = readdirSync(join(dir, REVIEW_DIRECTORY));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw new ReviewError(`${REVIEW_DIRECTORY}: ${error.message}`, error);
  }
  return files
    .map((file) => /^(\d+)(\.yaml)$/.exec(file))
    .filter((match) => match !== null)
    .map((match) => Number(match[1]))
    .filter((version) => Number.isInteger(version) && version >= 1 && version !== current)
    .sort((a, b) => a - b);
}

/**
 * One version's review record, the sidecars of the versions around it, and the derived view paths.
 *
 * `version` defaults to the current cut revision, so reading a project after a bump shows the new,
 * empty sidecar and lists the old comments under `history`; reading an older version still shows
 * that version's comments in full. Nothing here mutates and nothing prints "latest": a decision is
 * always read together with the digest it names.
 */
export function reviewReport({ dir, version = null } = {}) {
  const place = located(dir, version);
  const record = readSidecar(place);
  const history = otherVersions(place.dir, place.version).map((other) => {
    const held = readSidecar({ dir: place.dir, version: other });
    return {
      version: other,
      path: held.path,
      relative: held.relative,
      exists: held.exists,
      comments: held.comments,
      decisions: held.decisions,
    };
  });

  return {
    dir: place.dir,
    version: place.version,
    cut_revision: place.cut_revision,
    path: record.path,
    relative: record.relative,
    exists: record.exists,
    comments: record.comments,
    decisions: record.decisions,
    history,
    views: reviewViews({ dir: place.dir, version: place.version }),
  };
}

// The asset library: a shared cache named by the bytes a file is, and a small text pointer in each
// project that names one of those blobs.
//
// The model is the one DVC proved for local media: exact content is the key, one cache holds the
// bytes once, and a project carries a pointer rather than a second copy. Five decisions hold it:
//
//   the digest is the name    the cache path is `files/sha256/<first2>/<rest>` where the hex is the
//                            same `sha256:<hex>` value an approval records (`src/digest.js`), so one
//                            take approved in a scene and one blob in the shared cache name the same
//                            bytes with no second hash algorithm.
//   a pointer is text         each project's `library/<name>.yaml` names the digest and its byte
//                            count; it holds no absolute path, so the project still survives being
//                            moved and the same pointer can be read on another machine with the cache
//                            at whatever path that machine chooses.
//   reuse before copying      storing a file whose digest is already in the cache verifies the blob
//                            and returns it rather than copying the bytes again; the cache is the
//                            only copy the library owns.
//   a blob is immutable       a cache blob edited in place no longer hashes to its name and is
//                            refused, by `verifyBlob` on every explicit check and by `scanLibrary`
//                            when a blob's size or mtime has moved. An unchanged scan trusts the
//                            cache record's size and mtime and hashes nothing, because a library
//                            with a thousand takes must not re-read them to answer "is it still here".
//   proxies are disposable     a preview proxy is a per-project cache under `.cache/proxies`, named
//                            by the source digest and profile; it is never a library member, never
//                            approved and never hashed, and deleting it costs a regeneration rather
//                            than an asset.
//
// `link` is the caller's choice when a project needs the bytes on disk as a media file: `copy` is
// the default because Windows has no reflink to assume and an in-place edit of a hardlink would
// edit the cache blob; `hardlink` is offered for a project that will not edit the file and is
// refused on a cache that has been altered like any other read.
//
// This module reads no flag and no working directory of its own. The caller names the project
// directory and the cache directory; the CLI and a future GUI are two callers of the same engine.

import {
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { dirname, isAbsolute, join, relative as relativeTo, resolve } from 'node:path';

import { digestOf as hashOfFile, digestParts } from './digest.js';
import { renameIntoPlace, writeText } from './project.js';
import { YamlError, parse, stringify, toValue } from './yaml.js';

/** The project directory pointers live in, at `library/<name>.yaml`. */
export const LIBRARY_DIRECTORY = 'library';

/** The version stamped into each pointer file. */
export const POINTER_VERSION = 1;

/** The pointer file's extension, one text file per named asset. */
export const POINTER_EXTENSION = '.yaml';

/** The cache directories, relative to the shared cache root a caller names. */
export const CACHE_FILES_DIRECTORY = 'files/sha256';
export const CACHE_RECORDS_DIRECTORY = 'records/sha256';

/** Where a project's disposable proxies live: inside the project, outside the library. */
export const PROXY_DIRECTORY = '.cache/proxies';

/** The two ways a project may materialize a cached blob: a safe copy, or a hardlink to an immutable one. */
export const LINK_CHOICES = Object.freeze(['copy', 'hardlink']);

/** A library or cache fault a person who owns the project can act on. */
export class LibraryError extends Error {
  constructor(message, cause) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'LibraryError';
  }
}

/** A value as a message shows it: a string quoted, anything else as itself, nothing as a word. */
function show(value) {
  if (value === undefined) return 'nothing';
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

/** A digest as the cache addresses it, or a caller's TypeError. */
function partsOf(digest) {
  const parts = digestParts(digest);
  if (parts === null) throw new TypeError(`${show(digest)} is not a sha256 digest, as sha256:<64 hex>`);
  return parts;
}

/** The blob path a digest names in the shared cache. */
export function blobPath(cacheDir, digest) {
  const { hex } = partsOf(digest);
  return join(cacheDir, ...CACHE_FILES_DIRECTORY.split('/'), hex.slice(0, 2), hex.slice(2));
}

/** The cache record that remembers a blob's size and mtime for a cheap scan. */
export function recordPath(cacheDir, digest) {
  const { hex } = partsOf(digest);
  return join(cacheDir, ...CACHE_RECORDS_DIRECTORY.split('/'), hex.slice(0, 2), `${hex.slice(2)}.json`);
}

/** The pointer file a project gives a named asset. */
export function pointerPath(dir, name) {
  if (typeof name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) {
    throw new TypeError(`${show(name)} is not a library name - use letters, digits, ., _ and -`);
  }
  return join(dir, LIBRARY_DIRECTORY, `${name}${POINTER_EXTENSION}`);
}

/** A project-relative path resolved inside the project, or a refusal that names the path. */
function insideProject(dir, reference) {
  const root = resolve(dir);
  const absolute = resolve(root, reference);
  const back = relativeTo(root, absolute);
  if (back === '' || back.startsWith('..') || isAbsolute(back)) {
    throw new LibraryError(`${show(reference)} is not a project path - a media target stays inside the project`);
  }
  return absolute;
}

/** The cache record for `digest`, or `null` when there is none or it cannot be read. */
function readRecord(cacheDir, digest) {
  let text;
  try {
    text = readFileSync(recordPath(cacheDir, digest), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new LibraryError(`library record for ${digest}: ${error.message}`, error);
  }

  try {
    const record = JSON.parse(text);
    if (
      record === null ||
      typeof record !== 'object' ||
      record.digest !== digest ||
      !Number.isInteger(record.bytes) ||
      record.bytes < 0 ||
      typeof record.mtime_ms !== 'number' ||
      !Number.isFinite(record.mtime_ms)
    ) {
      return null;
    }
    return record;
  } catch {
    return null;
  }
}

/** Write the cache record for a blob from the stat it has now. */
function writeRecord(cacheDir, digest, stat) {
  const path = recordPath(cacheDir, digest);
  mkdirSync(dirname(path), { recursive: true });
  const record = { digest, bytes: stat.size, mtime_ms: Math.trunc(stat.mtimeMs) };
  writeText(path, `${JSON.stringify(record, null, 2)}\n`);
  return record;
}

/**
 * Hash a blob and hold the answer to the name it is stored under, or refuse it.
 *
 * This is the explicit check and always reads the bytes: a `scanLibrary` may trust a fresh cache
 * record, but a caller asking whether a blob is still the blob it names gets a measurement rather
 * than a stat. The refusal names the blob, the two digests and what an edit in place does to a cache
 * shared by every project that reused it.
 */
export function verifyBlob({ cacheDir, digest, hash = hashOfFile } = {}) {
  const path = blobPath(cacheDir, digest);
  let stat;
  try {
    stat = statSync(path);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new LibraryError(`library blob ${digest} is missing at ${path} - nothing can be reused until it is stored again`);
    }
    throw new LibraryError(`library blob ${digest}: ${error.message}`, error);
  }
  if (!stat.isFile()) throw new LibraryError(`library blob ${digest} at ${path} is not a file`);

  const actual = hash(path);
  if (actual !== digest) {
    throw new LibraryError(
      `library blob ${digest} no longer matches its name (${actual}) - an edit in place corrupts ` +
        'the cache; restore the blob or remove it and store the take again',
    );
  }
  return { digest, bytes: stat.size, path };
}

/**
 * Store `file` in the shared cache under its digest, or reuse the blob already there.
 *
 * Returns `{ digest, bytes, path, reused }`: the blob's digest, its size, where it lives, and
 * whether this call copied bytes or only verified a blob an earlier project already stored. A blob
 * already at the path is verified rather than trusted, so adding a reused take to a second project
 * is also what catches a cache someone edited in place. The copy lands through a temporary file and
 * a rename, so a killed store leaves no half blob under a name that promises whole bytes.
 */
export function storeBlob({ cacheDir, file } = {}) {
  let source;
  try {
    source = statSync(file);
  } catch (error) {
    throw new LibraryError(`${show(file)} is not a file a library can store: ${error.message}`, error);
  }
  if (!source.isFile()) throw new LibraryError(`${show(file)} is not a file a library can store`);

  const digest = hashOfFile(file);
  const path = blobPath(cacheDir, digest);

  if (existsSync(path)) {
    const verified = verifyBlob({ cacheDir, digest });
    const record = readRecord(cacheDir, digest);
    const blob = statSync(path);
    if (
      record === null ||
      record.bytes !== blob.size ||
      record.mtime_ms !== Math.trunc(blob.mtimeMs)
    ) {
      writeRecord(cacheDir, digest, blob);
    }
    return { digest, bytes: verified.bytes, path, reused: true };
  }

  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.tmp`;
  try {
    copyFileSync(file, temporary);
    renameIntoPlace(temporary, path);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw new LibraryError(`library could not store ${digest}: ${error.message}`, error);
  }

  const blob = statSync(path);
  writeRecord(cacheDir, digest, blob);
  return { digest, bytes: blob.size, path, reused: false };
}

/**
 * Add `file` to a project's library as `name`: one blob in the shared cache, one pointer in the
 * project.
 *
 * The pointer is the project's record of which bytes the name means; storing the bytes is the
 * cache's work, and a second project adding the same take gets its own pointer to the one blob
 * rather than a second copy. The pointer is written through the atomic text writer, so a killed
 * run leaves the old pointer or the new one and never half of each.
 */
export function addAsset({ dir, cacheDir, file, name } = {}) {
  const stored = storeBlob({ cacheDir, file });
  const path = pointerPath(dir, name);
  mkdirSync(dirname(path), { recursive: true });
  const pointer = {
    schema_version: POINTER_VERSION,
    name,
    digest: stored.digest,
    bytes: stored.bytes,
  };
  writeText(path, stringify(pointer));
  return {
    name,
    digest: stored.digest,
    bytes: stored.bytes,
    blob: stored.path,
    reused: stored.reused,
    path,
    relative: `${LIBRARY_DIRECTORY}/${name}${POINTER_EXTENSION}`,
  };
}

/** Read one project pointer, refusing a file that is missing or not a pointer this build reads. */
export function readPointer({ dir, name } = {}) {
  const path = pointerPath(dir, name);
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new LibraryError(`${LIBRARY_DIRECTORY}/${name}${POINTER_EXTENSION} is not there - add the asset first`);
    }
    throw new LibraryError(`${LIBRARY_DIRECTORY}/${name}${POINTER_EXTENSION}: ${error.message}`, error);
  }

  let data;
  try {
    data = toValue(parse(text));
  } catch (error) {
    if (error instanceof YamlError) {
      throw new LibraryError(`${LIBRARY_DIRECTORY}/${name}${POINTER_EXTENSION}: ${error.message}`, error);
    }
    throw error;
  }

  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new LibraryError(`${LIBRARY_DIRECTORY}/${name}${POINTER_EXTENSION}: a pointer is a mapping`);
  }
  if (Number.isInteger(data.schema_version) && data.schema_version > POINTER_VERSION) {
    throw new LibraryError(
      `${LIBRARY_DIRECTORY}/${name}${POINTER_EXTENSION}: schema_version ${data.schema_version} is newer ` +
        `than ${POINTER_VERSION}, the version this build writes - open it with the ClipSpindle that wrote it`,
    );
  }
  const parts = digestParts(data.digest);
  if (parts === null) {
    throw new LibraryError(
      `${LIBRARY_DIRECTORY}/${name}${POINTER_EXTENSION}: digest ${show(data.digest)} is not a sha256 digest`,
    );
  }
  if (!Number.isInteger(data.bytes) || data.bytes < 0) {
    throw new LibraryError(
      `${LIBRARY_DIRECTORY}/${name}${POINTER_EXTENSION}: bytes ${show(data.bytes)} is not a whole number of bytes`,
    );
  }
  return { name, digest: data.digest, bytes: data.bytes, path, relative: `${LIBRARY_DIRECTORY}/${name}${POINTER_EXTENSION}` };
}

/**
 * Every pointer a project holds, read in name order - or nothing for a project with no `library/`.
 */
export function listPointers({ dir } = {}) {
  const library = join(dir, LIBRARY_DIRECTORY);
  let files;
  try {
    files = readdirSync(library);
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw new LibraryError(`${LIBRARY_DIRECTORY}: ${error.message}`, error);
  }

  return files
    .filter((file) => file.endsWith(POINTER_EXTENSION))
    .map((file) => file.slice(0, -POINTER_EXTENSION.length))
    .sort()
    .map((name) => readPointer({ dir, name }));
}

/**
 * Put a pointer's bytes on disk inside the project, by copy or hardlink.
 *
 * The cache stays the library's copy; the file at `path` is the media path a renderer or a person
 * opens. `copy` is the default because it cannot corrupt the cache when edited; `hardlink` is for a
 * take the project only reads, and editing it reaches the blob, which `verifyBlob` then refuses.
 */
export function materializeAsset({ dir, cacheDir, name, path, link = 'copy' } = {}) {
  if (!LINK_CHOICES.includes(link)) {
    throw new TypeError(`link is ${show(link)}, not one of ${LINK_CHOICES.join(', ')}`);
  }
  const pointer = readPointer({ dir, name });
  const blob = verifyBlob({ cacheDir, digest: pointer.digest });
  const target = insideProject(dir, path);

  if (existsSync(target)) {
    throw new LibraryError(`${show(path)} is already there - materialize does not overwrite a project file`);
  }

  mkdirSync(dirname(target), { recursive: true });
  try {
    if (link === 'hardlink') linkSync(blob.path, target);
    else copyFileSync(blob.path, target);
  } catch (error) {
    throw new LibraryError(`library could not materialize ${name} at ${show(path)}: ${error.message}`, error);
  }

  return {
    name,
    digest: pointer.digest,
    bytes: blob.bytes,
    path: target,
    relative: path,
    link,
  };
}

/**
 * Check every pointer in a project against the shared cache, hashing only blobs whose size or mtime
 * has moved since the cache record was written.
 *
 * Returns `{ entries }` in pointer order, each saying whether this scan had to hash the blob. An
 * unchanged cache costs one stat per blob, which is what "no re-hash on scan" means; a blob edited
 * in place no longer hashes to its name and is refused with the `LibraryError` `verifyBlob` gives.
 */
export function scanLibrary({ dir, cacheDir, hash = hashOfFile } = {}) {
  const entries = [];
  for (const pointer of listPointers({ dir })) {
    const path = blobPath(cacheDir, pointer.digest);
    let stat;
    try {
      stat = statSync(path);
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new LibraryError(
          `${pointer.name}: library blob ${pointer.digest} is missing at ${path} - store the take again`,
        );
      }
      throw new LibraryError(`${pointer.name}: library blob ${pointer.digest}: ${error.message}`, error);
    }
    if (!stat.isFile()) throw new LibraryError(`${pointer.name}: library blob ${pointer.digest} is not a file`);

    const record = readRecord(cacheDir, pointer.digest);
    const fresh =
      record !== null &&
      record.bytes === stat.size &&
      record.mtime_ms === Math.trunc(stat.mtimeMs);

    if (fresh) {
      entries.push({ name: pointer.name, digest: pointer.digest, bytes: stat.size, path, hashed: false });
      continue;
    }

    const actual = hash(path);
    if (actual !== pointer.digest) {
      throw new LibraryError(
        `${pointer.name}: library blob ${pointer.digest} no longer matches its name (${actual}) - ` +
          'an edit in place corrupts the cache; restore the blob or remove it and store the take again',
      );
    }
    writeRecord(cacheDir, pointer.digest, stat);
    entries.push({ name: pointer.name, digest: pointer.digest, bytes: stat.size, path, hashed: true });
  }
  return { entries };
}

/**
 * Where a project keeps the disposable proxy for a source digest and profile.
 *
 * Inside the project rather than the shared cache, named by digest and profile, and never a library
 * member: a proxy is a view that can be regenerated, not bytes any approval names.
 */
export function proxyPath({ dir, digest, profile = 'preview' } = {}) {
  const { hex } = partsOf(digest);
  if (typeof profile !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(profile)) {
    throw new TypeError(`${show(profile)} is not a proxy profile name - use letters, digits, _ and -`);
  }
  return join(dir, ...PROXY_DIRECTORY.split('/'), hex, `${profile}.mp4`);
}

/** Remove every disposable proxy a project holds; the cache and the assets stay where they are. */
export function clearProxies({ dir } = {}) {
  const root = join(dir, ...PROXY_DIRECTORY.split('/'));
  rmSync(root, { recursive: true, force: true });
  return { dir, removed: root };
}

// The one whole-file digest this tree computes: `sha256:<hex>` of the bytes on disk.
//
// An approval and a library pointer name the same fact - which bytes a file is - so both read it
// through this module rather than carrying a hash each. A second implementation would be a second
// chance to disagree about the algorithm, the spelling, or the chunking, and a file whose two
// digests disagree is a cache that believes a different file than the one a person approved.
//
// The read is chunked because a take can be larger than the memory this tool should hold, and the
// algorithm travels with the value so `sha256:` is never confused with a digest of another kind.

import { createHash } from 'node:crypto';
import { closeSync, openSync, readSync } from 'node:fs';

/** The algorithm a whole-file digest names. */
export const DIGEST_ALGORITHM = 'sha256';

/** The buffer a file is read in: one chunk at a time, so a long take is never held whole. */
export const DIGEST_CHUNK = 64 * 1024;

/**
 * The `sha256` of a file, read in chunks: `sha256:<hex>`.
 *
 * The spelling an approval states and a library pointer repeats - one value, so an approved take
 * and a cached blob can be compared without translating either.
 */
export function digestOf(path) {
  const hash = createHash(DIGEST_ALGORITHM);
  const handle = openSync(path, 'r');

  try {
    const buffer = Buffer.allocUnsafe(DIGEST_CHUNK);
    let read = readSync(handle, buffer, 0, DIGEST_CHUNK, null);
    while (read > 0) {
      hash.update(buffer.subarray(0, read));
      read = readSync(handle, buffer, 0, DIGEST_CHUNK, null);
    }
  } finally {
    closeSync(handle);
  }

  return `${DIGEST_ALGORITHM}:${hash.digest('hex')}`;
}

/**
 * A digest as its algorithm and hex, or `null` for a value that is not one this tree can name.
 *
 * Only `sha256:` with sixty-four lowercase hex characters is accepted: a digest is a name a cache
 * can address a file by, and a loose reading would let two spellings name one blob or one spelling
 * name nothing.
 */
export function digestParts(value) {
  if (typeof value !== 'string') return null;
  const match = /^([a-z0-9]+):([0-9a-f]{64})$/.exec(value);
  if (match === null || match[1] !== DIGEST_ALGORITHM) return null;
  return { algorithm: match[1], hex: match[2] };
}

/** Whether a value is a whole-file digest this tree can use as a library key. */
export function isDigest(value) {
  return digestParts(value) !== null;
}

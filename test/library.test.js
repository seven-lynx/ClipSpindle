// The asset library: one shared cache keyed by the digest an approval already uses, a text pointer
// per project, and proxies that stay disposable views.
//
// Every test writes real files into a temporary tree. The cache is a directory the caller names,
// not a fixed location, so two project directories in the same temp root share it while nothing
// leaves the test. The digest expected here is computed with `node:crypto` rather than read back
// from the module, so a spelling change in `src/digest.js` fails rather than agreeing with itself.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

import { digestOf, digestParts, isDigest } from '../src/digest.js';
import {
  CACHE_FILES_DIRECTORY,
  LIBRARY_DIRECTORY,
  LibraryError,
  PROXY_DIRECTORY,
  addAsset,
  clearProxies,
  materializeAsset,
  pointerPath,
  proxyPath,
  readPointer,
  scanLibrary,
  verifyBlob,
} from '../src/library.js';

/** A temporary directory, removed when the test ends. */
function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), 'clipspindle-library-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

/** The bytes every test in this file stores, and the digest they must name. */
const TAKE = 'a take two projects can share\n';
const TAKE_DIGEST = `sha256:${createHash('sha256').update(TAKE).digest('hex')}`;
const TAKE_BYTES = Buffer.byteLength(TAKE);

/** A source file holding `TAKE`, so a project can store bytes it did not make itself. */
function sourceFile(root, name = 'take.mp4') {
  const path = join(root, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, TAKE);
  return path;
}

/** A project directory, empty apart from what the library writes into it. */
function project(root, name) {
  const dir = join(root, name);
  mkdirSync(dir, { recursive: true });
  return dir;
}

test('the library digest is the approval spelling, and only sha256 is a key', (t) => {
  const root = workspace(t);
  const file = sourceFile(root);
  const digest = digestOf(file);

  assert.equal(digest, TAKE_DIGEST);
  assert.deepEqual(digestParts(digest), {
    algorithm: 'sha256',
    hex: TAKE_DIGEST.slice('sha256:'.length),
  });
  assert.equal(isDigest(digest), true);
  assert.equal(digestParts(`md5:${'0'.repeat(32)}`), null, 'another algorithm is not this cache key');
  assert.equal(isDigest(`sha256:${'g'.repeat(64)}`), false, 'hex is hexadecimal');
});

test('two projects share one cached blob by digest and keep only a pointer each', (t) => {
  const root = workspace(t);
  const cacheDir = join(root, 'shared-cache');
  const one = project(root, 'one');
  const two = project(root, 'two');
  const file = sourceFile(root);

  const first = addAsset({ dir: one, cacheDir, file, name: 'scene-01' });
  const second = addAsset({ dir: two, cacheDir, file, name: 'scene-01' });

  assert.equal(first.digest, TAKE_DIGEST);
  assert.equal(second.digest, TAKE_DIGEST);
  assert.equal(first.bytes, TAKE_BYTES);
  assert.equal(first.reused, false, 'the first project copies the bytes into the cache');
  assert.equal(second.reused, true, 'the second project reuses the blob rather than copying it');
  assert.equal(first.blob, second.blob, 'both projects name one cache path');
  assert.equal(readFileSync(first.blob, 'utf8'), TAKE);

  const hex = TAKE_DIGEST.slice('sha256:'.length);
  assert.deepEqual(
    readdirSync(join(cacheDir, ...CACHE_FILES_DIRECTORY.split('/'), hex.slice(0, 2))),
    [hex.slice(2)],
    'the shared cache holds one blob for the digest',
  );

  assert.ok(existsSync(join(one, ...LIBRARY_DIRECTORY.split('/'), 'scene-01.yaml')));
  assert.ok(existsSync(join(two, ...LIBRARY_DIRECTORY.split('/'), 'scene-01.yaml')));
  const held = readPointer({ dir: two, name: 'scene-01' });
  assert.equal(held.digest, TAKE_DIGEST);
  assert.equal(held.bytes, TAKE_BYTES);
  assert.equal(
    readFileSync(join(two, ...LIBRARY_DIRECTORY.split('/'), 'scene-01.yaml'), 'utf8').includes(cacheDir),
    false,
    'the pointer carries no absolute cache path, so the project survives being moved',
  );

  const scanned = scanLibrary({
    dir: one,
    cacheDir,
    hash: () => {
      throw new Error('an unchanged scan must not re-hash a blob');
    },
  });
  assert.equal(scanned.entries.length, 1);
  assert.equal(scanned.entries[0].digest, TAKE_DIGEST);
  assert.equal(scanned.entries[0].hashed, false);
});

test('a blob edited in place is refused, and a stale record sends the scan to hash', (t) => {
  const root = workspace(t);
  const cacheDir = join(root, 'shared-cache');
  const dir = project(root, 'project');
  const file = sourceFile(root);
  const added = addAsset({ dir, cacheDir, file, name: 'scene-01' });

  const edited = `${TAKE.slice(0, -1)}X`;
  writeFileSync(added.blob, edited);
  const later = new Date(Date.now() + 60_000);
  utimesSync(added.blob, later, later);
  assert.equal(statSync(added.blob).size, TAKE_BYTES, 'the edit keeps the byte count the same');

  assert.throws(
    () => verifyBlob({ cacheDir, digest: added.digest }),
    (error) => error instanceof LibraryError && /no longer matches its name/.test(error.message),
    'the explicit check reads the bytes and refuses the edited blob',
  );

  let hashed = 0;
  assert.throws(
    () =>
      scanLibrary({
        dir,
        cacheDir,
        hash: (path) => {
          hashed += 1;
          return digestOf(path);
        },
      }),
    (error) => error instanceof LibraryError && /no longer matches its name/.test(error.message),
  );
  assert.equal(hashed, 1, 'only the blob whose size or mtime moved was hashed');

  assert.throws(
    () => addAsset({ dir, cacheDir, file, name: 'scene-02' }),
    (error) => error instanceof LibraryError && /no longer matches its name/.test(error.message),
    'a second project reusing the blob refuses the altered cache too',
  );
});

test('a pointer materializes by copy or hardlink, and an edit to a copy leaves the cache whole', (t) => {
  const root = workspace(t);
  const cacheDir = join(root, 'shared-cache');
  const one = project(root, 'one');
  const two = project(root, 'two');
  const file = sourceFile(root);

  const added = addAsset({ dir: one, cacheDir, file, name: 'scene-01' });
  const copied = materializeAsset({
    dir: one,
    cacheDir,
    name: 'scene-01',
    path: 'assets/source/take.mp4',
  });
  assert.equal(copied.link, 'copy');
  assert.equal(copied.digest, TAKE_DIGEST);
  assert.equal(readFileSync(copied.path, 'utf8'), TAKE);

  writeFileSync(copied.path, 'edited after materializing');
  assert.equal(
    verifyBlob({ cacheDir, digest: added.digest }).digest,
    TAKE_DIGEST,
    'the copy is the project file; the shared blob is untouched',
  );

  addAsset({ dir: two, cacheDir, file, name: 'scene-01' });
  const linked = materializeAsset({
    dir: two,
    cacheDir,
    name: 'scene-01',
    path: 'assets/source/take.mp4',
    link: 'hardlink',
  });
  assert.equal(linked.link, 'hardlink');
  assert.equal(readFileSync(linked.path, 'utf8'), TAKE);

  assert.throws(
    () => materializeAsset({ dir: one, cacheDir, name: 'scene-01', path: '../escape.mp4' }),
    (error) => error instanceof LibraryError && /stays inside the project/.test(error.message),
  );
  assert.throws(
    () => materializeAsset({ dir: one, cacheDir, name: 'scene-01', path: 'assets/source/take.mp4' }),
    (error) => error instanceof LibraryError && /already there/.test(error.message),
  );
  assert.throws(
    () => materializeAsset({ dir: one, cacheDir, name: 'scene-01', path: 'assets/source/x.mp4', link: 'symlink' }),
    TypeError,
  );
  assert.equal(pointerPath(one, 'scene-01').endsWith(join('library', 'scene-01.yaml')), true);
});

test('proxies are a disposable per-project cache outside the shared library', (t) => {
  const root = workspace(t);
  const cacheDir = join(root, 'shared-cache');
  const dir = project(root, 'project');
  const file = sourceFile(root);
  const added = addAsset({ dir, cacheDir, file, name: 'scene-01' });

  const proxy = proxyPath({ dir, digest: added.digest, profile: 'preview' });
  assert.ok(proxy.startsWith(join(dir, ...PROXY_DIRECTORY.split('/'))), 'the proxy lives in the project');
  assert.equal(proxy.includes(cacheDir), false, 'and never in the shared cache');
  mkdirSync(dirname(proxy), { recursive: true });
  writeFileSync(proxy, 'proxy bytes');

  const cleared = clearProxies({ dir });
  assert.equal(existsSync(proxy), false);
  assert.equal(existsSync(cleared.removed), false);
  assert.equal(existsSync(added.blob), true, 'clearing proxies leaves the cached asset alone');
  assert.throws(() => proxyPath({ dir, digest: 'not-a-digest' }), TypeError);
});

test('docs/formats.md states the library layout and the scan rule', () => {
  const doc = readFileSync(new URL('../docs/formats.md', import.meta.url), 'utf8');

  assert.match(doc, /^## Library$/m);
  for (const name of [LIBRARY_DIRECTORY, CACHE_FILES_DIRECTORY, PROXY_DIRECTORY, 'verifyBlob', 'scanLibrary']) {
    assert.ok(doc.includes(name), `docs/formats.md names ${name}`);
  }
  assert.match(doc, /hashes nothing/, 'the no-re-hash scan is stated where a reader looks for the format');
});

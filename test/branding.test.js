// The brand baseline under `docs/branding/`: the assets the one-pager lists, their stated shapes,
// and the README's link to it. Sizes are read from the files themselves (PNG IHDR, SVG viewBox)
// rather than trusted to stay after a re-export.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const read = (rel) =>
  readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const doc = read('docs/branding/README.md');
const readme = read('README.md');

const CANONICAL = [
  'mark.svg',
  'mark-mono.svg',
  'logo.svg',
  'favicon.svg',
  'icon-512.png',
  'social-card.png',
];

const SVG = [
  ['docs/branding/mark.svg', 512, 512],
  ['docs/branding/mark-mono.svg', 512, 512],
  ['docs/branding/logo.svg', 680, 160],
  ['docs/branding/favicon.svg', 32, 32],
  ['docs/branding/social-card.svg', 1200, 630],
];

const PNG = [
  ['docs/branding/icon-512.png', 512, 512],
  ['docs/branding/social-card.png', 1200, 630],
];

test('the brand doc links every canonical asset, and every linked file exists', () => {
  const links = [...doc.matchAll(/\]\(([^)#]+)\)/g)]
    .map((match) => match[1])
    .filter((href) => !href.startsWith('http'));
  assert.ok(links.length > 0, 'the brand doc links its assets');

  for (const href of links) {
    assert.ok(existsSync(new URL(`../docs/branding/${href}`, import.meta.url)), `docs/branding/${href} exists`);
  }
  for (const name of CANONICAL) {
    assert.ok(links.includes(name), `the brand doc links ${name}`);
  }
});

test('the brand SVGs carry the viewBox they are drawn at', () => {
  for (const [rel, width, height] of SVG) {
    const text = read(rel);
    assert.match(text, /<svg\b/, `${rel} is an SVG`);
    assert.match(
      text,
      new RegExp(`viewBox="0 0 ${width} ${height}"`),
      `${rel} is drawn at ${width}x${height}`,
    );
  }
});

test('the brand PNGs carry the pixel size the baseline states', () => {
  for (const [rel, width, height] of PNG) {
    const bytes = readFileSync(new URL(`../${rel}`, import.meta.url));
    assert.deepEqual(
      [...bytes.subarray(0, 8)],
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      `${rel} is a PNG`,
    );
    assert.equal(bytes.readUInt32BE(16), width, `${rel} is ${width}px wide`);
    assert.equal(bytes.readUInt32BE(20), height, `${rel} is ${height}px tall`);
  }
});

test('the README names the brand doc', () => {
  assert.match(
    readme,
    /\]\(docs\/branding\/README\.md\)/,
    'the README links docs/branding/README.md',
  );
});

// The repo serves a page from `gui/`, so it has a UI surface and the policy asks for two
// screenshots of it. The checker that enforces the policy read `src/gui` and nothing else, so it
// passed with no screenshots at all - a rule that could not fire. These are the real page, at the
// sizes the policy names, read from the PNG header rather than trusted to stay.
test('the UI screenshots are the sizes the policy names', () => {
  const size = (rel) => {
    const bytes = readFileSync(new URL(`../${rel}`, import.meta.url));
    assert.deepEqual([...bytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], `${rel} is a PNG`);
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  };
  assert.deepEqual(size('docs/screenshots/desktop.png'), [1440, 900], 'desktop.png is 1440x900');
  assert.deepEqual(size('docs/screenshots/mobile.png'), [390, 844], 'mobile.png is 390x844');
  assert.match(read('docs/branding/README.md'), /One surface, and only one/, 'the icon set names its one surface');
  assert.ok(existsSync(new URL('../gui/index.html', import.meta.url)), 'and that surface is the page gui/ serves');
});

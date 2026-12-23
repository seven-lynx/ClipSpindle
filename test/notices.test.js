// The one runtime dependency and its transitive packages ship under the MIT License, whose notice
// has to travel with every copy. `NOTICE` states each package the lock installs; this keeps the
// table in step with the lock rather than trusting someone to remember a version bump.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const lock = JSON.parse(read('package-lock.json'));
const notice = read('NOTICE');

const installed = Object.entries(lock.packages ?? {})
  .filter(([key]) => key.startsWith('node_modules/'))
  .map(([key, info]) => ({
    name: key.slice('node_modules/'.length),
    version: info.version ?? '',
    license: info.license ?? '',
  }));

test('NOTICE names every package the lock installs, with its version, license and copyright', () => {
  assert.ok(installed.length >= 1, 'the lock names the packages a clone installs');
  for (const { name, version, license } of installed) {
    assert.match(
      notice,
      new RegExp(`^\\| ${name} \\| ${version} \\| ${license} \\| .*Copyright.* \\|$`, 'm'),
      `NOTICE is missing ${name} ${version} (${license}) with a copyright line`,
    );
  }
});

test('NOTICE carries the MIT permission text and the project license', () => {
  assert.match(notice, /Permission is hereby granted, free of charge/i);
  assert.match(notice, /THE SOFTWARE IS PROVIDED "AS IS"/);
  assert.match(notice, /AGPL-3\.0-only/);
});

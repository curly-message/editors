// What the publish workflow refuses to release, and to finish, given the
// versions tagged before it.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { refusal, unfinished } from '../release.mjs';

const script = fileURLToPath(new URL('../release.mjs', import.meta.url));

// The script as the workflow runs it, with the tagged versions on its input.
const run = (ask, version, tagged) => spawnSync(process.execPath, [script, ask, version], { input: tagged.map((line) => `${line}\n`).join(''), encoding: 'utf8' });

test('releases a version of the form X.Y.Z above the newest of its kind', () => {
  assert.equal(refusal('0.1.0', []), undefined);
  assert.equal(refusal('0.1.1', ['0.1.0']), undefined);
  assert.equal(refusal('0.1.10', ['0.1.0', '0.1.9']), undefined);
  assert.equal(refusal('1.0.0', ['0.1.0', '0.1.1']), undefined);
  assert.equal(refusal('1.1.0', ['0.1.1', '1.0.0']), undefined);
  assert.equal(refusal('1.0.1', ['1.0.0', '1.1.0']), undefined);
  assert.equal(refusal('1.3.0', ['1.2.0', '1.1.4']), undefined);
  assert.equal(refusal('2.1.0', ['1.2.0']), undefined);
  // A tag that names no version is no version of either kind.
  assert.equal(refusal('0.1.1', ['0.1.0', 'next', '0.1.2-rc']), undefined);
});

test('refuses what is no version, or no version before 1.0.0 that is 0.1.z', () => {
  for (const version of ['1.0', '01.0.0', '1.0.0-next.0', 'v1.0.0', ' 1.0.0', ''])
    assert.match(refusal(version, []) ?? '', /is not a version of the form X\.Y\.Z/, version);
  for (const version of ['0.0.1', '0.2.0', '0.3.0'])
    assert.match(refusal(version, []) ?? '', /is not 0\.1\.z/, version);
});

test('refuses a version not above the newest of its kind, whatever the other kind holds', () => {
  assert.match(refusal('0.1.1', ['0.1.0', '0.1.1']), /not above vscode-v0\.1\.1,/);
  assert.match(refusal('0.1.9', ['0.1.10']), /not above vscode-v0\.1\.10,/);
  assert.match(refusal('1.2.0', ['1.2.1', '1.3.0']), /not above vscode-v1\.2\.1,/);
  assert.match(refusal('1.0.5', ['1.2.0', '1.1.0']), /not above vscode-v1\.2\.0,/);
});

test('refuses a pre-release below the newest release, and no pre-release above it', () => {
  assert.match(refusal('1.1.0', ['1.0.0', '1.2.0']), /below vscode-v1\.2\.0, the newest release/);
  assert.match(refusal('1.1.9', ['1.1.8', '2.0.0']), /below vscode-v2\.0\.0, the newest release/);
  assert.equal(refusal('1.3.0', ['1.2.0']), undefined);
  assert.equal(refusal('1.1.9', ['1.1.8', '1.0.3']), undefined);
});

test('finishes a tagged version that is the newest of its kind, and refuses one a later one of its kind follows', () => {
  assert.equal(unfinished('0.1.0', ['0.1.0']), undefined);
  assert.equal(unfinished('0.1.1', ['0.1.0', '0.1.1']), undefined);
  assert.equal(unfinished('1.2.10', ['1.2.9', '1.2.10', '1.3.0']), undefined);
  assert.equal(unfinished('1.0.0', ['0.1.5', '1.0.0', '1.1.0']), undefined);
  assert.match(unfinished('0.1.0', ['0.1.0', '0.1.1']), /vscode-v0\.1\.1 is tagged after vscode-v0\.1\.0/);
  assert.match(unfinished('1.2.1', ['1.2.1', '1.4.0']), /vscode-v1\.4\.0 is tagged after vscode-v1\.2\.1/);
});

test('answers the workflow as an error and an exit status', () => {
  assert.deepEqual([run('next', '0.1.1', ['0.1.0']).status, run('next', '0.1.1', ['0.1.0']).stdout], [0, '']);
  assert.equal(run('next', '0.2.0', []).status, 1);
  assert.match(run('next', '0.2.0', []).stdout, /^::error::0\.2\.0 is not 0\.1\.z/);
  assert.deepEqual([run('finish', '0.1.1', ['0.1.0', '0.1.1']).status, run('finish', '0.1.1', ['0.1.0', '0.1.1']).stdout], [0, '']);
  assert.match(run('finish', '0.1.0', ['0.1.0', '0.1.1']).stdout, /^::error::vscode-v0\.1\.1 is tagged after/);
  assert.equal(run('prerelease', '1.1.0', []).stdout, 'true\n');
  assert.equal(run('prerelease', '1.2.0', []).stdout, 'false\n');
  assert.notEqual(run('later', '0.1.0', []).status, 0);
});

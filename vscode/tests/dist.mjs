// Runs the suite once more, against the `.vsix` the build packed: unpacked
// as an editor unpacks it, with nothing of the source beside it.

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { vsix } from '../build.mjs';
import { unpack } from './unpack.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const packed = join(root, vsix());
const dir = mkdtempSync(join(tmpdir(), 'curly-message-format-'));

try {
  for (const { path, data } of await unpack(packed)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), data);
  }

  const { status } = spawnSync(process.execPath, ['--test', 'tests/*.test.mjs'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, CURLY_MESSAGE_DIST: join(dir, 'extension'), CURLY_MESSAGE_VSIX: packed },
  });

  process.exitCode = status ?? 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}

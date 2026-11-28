// Builds what the extension ships and no one writes: the grammars the
// manifest registers, into `syntaxes/`, and the `.vsix` that holds them, into
// `dist/`. The same tree builds the same `.vsix` byte for byte on one version
// of Node and one lockfile, whenever and wherever it is built, so the one
// file a release publishes can be built again and compared.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carriers, grammar, injection } from './grammar/grammar.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

/** Where the manifest's files stand in the repository at the tag of its version. */
export const TREE = `${manifest.repository.url.replace(/\.git$/, '')}/blob/vscode-v${manifest.version}/${manifest.repository.directory}`;

/** Whether a version is a pre-release: its minor is odd, and a release's even. */
export const prerelease = (version) => Number(version.split('.')[1]) % 2 === 1;

/** The `.vsix` of a version, in the package's directory. */
export const vsix = (version = manifest.version) => `dist/${manifest.name}-${version}.vsix`;

// The grammar of the language a YAML catalogue is opened in: the host's own,
// under a name the carriers of a YAML scalar are injected into and no other
// YAML document has.
const catalogue = { name: 'Curly Message Format (YAML)', scopeName: 'source.yaml.curly-message', patterns: [{ include: 'source.yaml' }] };

const BUILT = Object.fromEntries(
  [catalogue, ...Object.values(carriers).map((table) => (table.host ? injection(table) : grammar(table)))].map((built) => [built.scopeName, built]),
);

/** The grammars the manifest registers, each with the path it is registered at. */
export const syntaxes = () =>
  manifest.contributes.grammars.map(({ scopeName, path }) => {
    if (!Object.hasOwn(BUILT, scopeName)) throw new Error(`the manifest registers \`${scopeName}\`, which nothing builds`);

    return { path, built: BUILT[scopeName] };
  });

// The time every file of the `.vsix` is written at: none of its own, so that
// the archive says nothing of when it was built.
export const EPOCH = 946684800;

// The permissions every file of the `.vsix` is written with. The packer takes
// a file's from the file system, which are the checkout's and differ with the
// machine, so each entry of the archive's central directory is rewritten.
export const MODE = 0o100644;
const ENTRY = 0x02014B50;
const END = 0x06054B50;

const permit = (file) => {
  const archive = readFileSync(file);
  const end = archive.lastIndexOf(Buffer.from([0x50, 0x4B, 0x05, 0x06]));

  if (end < 0 || archive.readUInt32LE(end) !== END) throw new Error(`${file} has no central directory`);

  let at = archive.readUInt32LE(end + 16);

  for (let entry = archive.readUInt16LE(end + 10); entry > 0; entry--) {
    if (archive.readUInt32LE(at) !== ENTRY) throw new Error(`${file} has no entry at ${at}`);
    archive.writeUInt32LE((MODE << 16) >>> 0, at + 38);
    at += 46 + archive.readUInt16LE(at + 28) + archive.readUInt16LE(at + 30) + archive.readUInt16LE(at + 32);
  }

  writeFileSync(file, archive);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  rmSync(join(root, 'syntaxes'), { recursive: true, force: true });
  rmSync(join(root, 'dist'), { recursive: true, force: true });
  mkdirSync(join(root, 'syntaxes'));
  mkdirSync(join(root, 'dist'));

  for (const { path, built } of syntaxes()) writeFileSync(join(root, path), `${JSON.stringify(built, null, 2)}\n`);

  // A link of the README is one into the repository, which the registries do
  // not hold: it is written to the tree at the version's tag.
  execFileSync(
    process.execPath,
    [
      createRequire(import.meta.url).resolve('@vscode/vsce/vsce'),
      'package',
      ...(prerelease(manifest.version) ? ['--pre-release'] : []),
      '--no-dependencies',
      '--baseContentUrl', TREE,
      '--baseImagesUrl', TREE.replace('/blob/', '/raw/'),
      '--out', vsix(),
    ],
    { cwd: root, stdio: 'inherit', env: { ...process.env, SOURCE_DATE_EPOCH: String(EPOCH), TZ: 'UTC' } },
  );
  permit(join(root, vsix()));
}

// The extension registers what the builder builds, where its README says,
// and ships what it says it ships.
//
// The manifest is read from the package, or, where `CURLY_MESSAGE_DIST` names
// the unpacked extension, from there, beside the files it ships; and the
// `.vsix` itself is read where `CURLY_MESSAGE_VSIX` names it.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import textmate from 'vscode-textmate';
import { EPOCH, MODE, prerelease, syntaxes, TREE } from '../build.mjs';
import { carriers, grammar, injection } from '../grammar/grammar.mjs';
import { DIST, HELD, manifest, registered, shipped } from './registered.mjs';
import { tokenizerOf } from './tokenizer.mjs';
import { unpack } from './unpack.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const VSIX = process.env.CURLY_MESSAGE_VSIX;
const CATALOGUE = 'source.yaml.curly-message';
const { languages, grammars, configurationDefaults } = manifest.contributes;

// The scopes of the format a tokenizer gives a document, in the order it
// gives them.
const scoped = (tokenizer, document) => {
  const found = [];
  let stack = textmate.INITIAL;

  for (const line of document.split('\n')) {
    const read = tokenizer.tokenizeLine(line, stack, 0);

    stack = read.ruleStack;
    for (const { scopes } of read.tokens) found.push(...scopes.filter((name) => name.endsWith('.curly-message') && name !== CATALOGUE));
  }

  return found;
};

test('ships the manifest of the source', { skip: !DIST }, () => {
  assert.deepEqual(manifest, source);
});

test('registers every grammar the builder builds, and nothing else', () => {
  const built = [grammar(), ...Object.values(carriers).filter((table) => table.host).map((table) => injection(table))];

  assert.deepEqual(grammars.map(({ scopeName }) => scopeName).sort(), [CATALOGUE, ...built.map(({ scopeName }) => scopeName)].sort());

  for (const { scopeName, path } of grammars) {
    const held = registered().find((entry) => entry.built.scopeName === scopeName)?.built;

    assert.deepEqual(held, syntaxes().find((written) => written.path === path).built, scopeName);
    if (scopeName !== CATALOGUE) assert.deepEqual(held, built.find((one) => one.scopeName === scopeName), scopeName);
  }
});

test('injects each carrier into its host, and a YAML one into the catalogues\' language alone', () => {
  for (const table of Object.values(carriers).filter(({ host }) => host)) {
    const { injectTo } = grammars.find(({ scopeName }) => scopeName === injection(table).scopeName);

    assert.deepEqual(injectTo, [table.host === 'source.yaml' ? CATALOGUE : table.host], table.id);
  }

  assert.deepEqual(grammars.filter(({ injectTo }) => !injectTo).map(({ scopeName, language }) => [scopeName, language]), [
    ['text.curly-message', 'curly-message'],
    [CATALOGUE, 'curly-message-yaml'],
  ]);
  assert.deepEqual(languages.map(({ id }) => id), ['curly-message', 'curly-message-yaml']);
});

test('draws a message in a catalogue, in a JSON document and in a file of its own, and none in another YAML document', async () => {
  const document = 'k: "Hi {{name}}"\nl: Say {{count; one:x}} \\:';
  const read = async (name, text) => scoped(await tokenizerOf(name, registered()), text);
  const key = 'variable.other.key.curly-message';

  assert.deepEqual((await read(CATALOGUE, document)).filter((name) => name === key).length, 2);
  assert.deepEqual(await read('source.yaml', document), []);
  assert.deepEqual((await read('source.json', '{"{{a}}": "{{b}}"}')).filter((name) => name === key).length, 1);
  assert.deepEqual((await read('text.curly-message', '{{a}}')).filter((name) => name === key).length, 1);
});

test('gives a catalogue what VS Code gives a YAML document', () => {
  const theirs = shipped('yaml/package.json').contributes;
  const yaml = (held) => held.find(({ language }) => language === 'yaml');
  const { configuration } = languages.find(({ id }) => id === 'curly-message-yaml');
  const { scopeName, language, path, ...rest } = grammars.find((one) => one.language === 'curly-message-yaml');
  const { scopeName: host, language: id, path: file, ...kept } = yaml(theirs.grammars);

  assert.deepEqual([scopeName, language, typeof path, host, id, typeof file], [CATALOGUE, 'curly-message-yaml', 'string', 'source.yaml', 'yaml', 'string']);
  assert.deepEqual(rest, kept);
  assert.deepEqual(configurationDefaults, { '[curly-message-yaml]': theirs.configurationDefaults['[yaml]'] });
  assert.deepEqual(
    readFileSync(join(HELD, configuration)),
    readFileSync(new URL(`./grammars/yaml/${theirs.languages.find(({ id: named }) => named === 'yaml').configuration}`, import.meta.url)),
  );
});

// Every scope a grammar names, as its rules name them.
const names = (value) => {
  if (Array.isArray(value)) return value.flatMap(names);
  if (!value || typeof value !== 'object') return [];

  return Object.entries(value).flatMap(([key, held]) => (['name', 'contentName', 'scopeName'].includes(key) && typeof held === 'string' ? held.split(' ') : names(held)));
};

// The scopes a README's table lists, each with the `.curly-message` it leaves
// out.
const listed = (readme) =>
  readme.split(/^## Scopes$/m)[1].split(/^## /m)[0].split('\n').filter((line) => line.startsWith('| `'))
    .flatMap((line) => line.split('|')[1].match(/`[^`]+`/g).map((name) => `${name.slice(1, -1)}.curly-message`));

test('names the scopes its READMEs list, and no other', { skip: Boolean(DIST) }, () => {
  const given = new Set(registered().flatMap(({ built }) => names({ ...built, name: undefined })).filter((name) => name.endsWith('.curly-message') && name !== CATALOGUE));

  for (const readme of ['README.md', 'grammar/README.md']) assert.deepEqual(listed(readFileSync(join(root, readme), 'utf8')).sort(), [...given].sort(), readme);
});

// Every link a document makes, but one to another place on the web that is
// not the repository's own.
const links = (document) => [...document.matchAll(/\]\(([^)\s]+)\)/g)].map(([, to]) => to);

test('links its README to files the package holds', () => {
  const readme = readFileSync(join(HELD, DIST ? 'readme.md' : 'README.md'), 'utf8');
  const local = links(readme).filter((to) => (DIST ? to.startsWith(`${TREE}/`) : !/^[a-z]+:/.test(to)));

  assert.ok(local.length > 0, 'the README links to no file of the package');
  // A link the packer did not rewrite is one no registry can follow.
  if (DIST) assert.deepEqual(links(readme).filter((to) => !/^https:/.test(to)), []);
  for (const to of local) assert.ok(existsSync(join(root, DIST ? to.slice(TREE.length + 1) : to)), to);
});

// The registries and VS Code show only a PNG as an extension's icon, and the
// VS Marketplace none under 128 pixels a side.
test('shows a square PNG of 128 pixels or more as its icon', () => {
  const icon = readFileSync(join(HELD, manifest.icon));

  assert.deepEqual([...icon.subarray(0, 8)], [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  assert.equal(icon.toString('latin1', 12, 16), 'IHDR');
  assert.equal(icon.readUInt32BE(16), icon.readUInt32BE(20));
  assert.ok(icon.readUInt32BE(16) >= 128, `${icon.readUInt32BE(16)} pixels a side`);
});

test('packs what it ships, and nothing else', { skip: !VSIX }, async () => {
  const files = await unpack(VSIX);

  assert.deepEqual(files.map(({ path }) => path).sort(), [
    '[Content_Types].xml',
    'extension.vsixmanifest',
    'extension/LICENSE.txt',
    'extension/THIRD-PARTY-NOTICES.md',
    'extension/changelog.md',
    `extension/${manifest.icon}`,
    'extension/package.json',
    'extension/readme.md',
    ...languages.map(({ configuration }) => `extension/${configuration.slice(2)}`),
    ...grammars.map(({ path }) => `extension/${path.slice(2)}`),
  ].sort());

  // Nothing of the machine or the moment that packed it.
  assert.deepEqual([...new Set(files.map(({ mode }) => mode))], [MODE]);
  assert.deepEqual([...new Set(files.map(({ written }) => written))], [EPOCH]);
});

test('packs a version with an odd minor as a pre-release, and no other', { skip: !VSIX }, async () => {
  const files = await unpack(VSIX);
  const packed = files.find(({ path }) => path === 'extension.vsixmanifest').data.toString();
  const property = (id) => packed.match(new RegExp(`<Property Id="${id.replaceAll('.', '\\.')}" Value="([^"]*)"`))?.[1];

  assert.deepEqual([prerelease('0.1.0'), prerelease('1.0.0'), prerelease('1.1.9'), prerelease('1.2.1'), prerelease('10.11.0')], [true, false, true, false, true]);
  assert.equal(property('Microsoft.VisualStudio.Code.PreRelease') === 'true', prerelease(manifest.version));
  assert.match(packed, new RegExp(`<Identity [^>]*Id="${manifest.name}" Version="${manifest.version.replaceAll('.', '\\.')}" Publisher="${manifest.publisher}"`));
  assert.equal(property('Microsoft.VisualStudio.Code.Engine'), manifest.engines.vscode);
});

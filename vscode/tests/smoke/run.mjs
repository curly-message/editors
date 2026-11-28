// The extension where it is used: the `.vsix` the build wrote, installed into
// a VS Code this downloads, which opens a document of each kind and says what
// scopes it gave it. The suite holds the grammars to the parser through the
// tokenizer VS Code runs; this holds what only VS Code decides: that it takes
// the manifest, opens a file in the language an association names, and
// injects each grammar where the manifest says and nowhere else.
//
// `node tests/smoke/run.mjs [version...]`, each a version of VS Code or
// `stable`; with none, the oldest the manifest allows and `stable`.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { downloadAndUnzipVSCode, resolveCliArgsFromVSCodeExecutablePath, runTests } from '@vscode/test-electron';
import { vsix } from '../../build.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const driver = fileURLToPath(new URL('./driver', import.meta.url));
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const id = `${manifest.publisher}.${manifest.name}`;

const KEY = 'variable.other.key.curly-message';

// Each document, the language VS Code is to open it in, and whether the
// `name` of its `{{name}}` is to be a key. `id` is a property name of the
// JSON documents, which is no message. The command that reads the tokens
// back chooses the grammar by the file's name alone, so the catalogue it
// reads is associated by name, and the one a pattern over its path
// associates, as a project writes it, is held to its language only.
const DOCUMENTS = [
  { path: 'message.curly', text: 'Hello {{name}}\n', languageId: 'curly-message', key: true },
  { path: 'catalogue.json', text: '{ "{{id}}": "Hello {{name}}" }\n', languageId: 'json', key: true },
  { path: 'comments.jsonc', text: '{\n  // a comment\n  "{{id}}": "Hello {{name}}"\n}\n', languageId: 'jsonc', key: true },
  { path: 'lines.jsonl', text: '{ "{{id}}": "Hello {{name}}" }\n', languageId: 'jsonl', key: true },
  { path: 'en.catalogue.yaml', text: 'quoted: "Hello {{name}}"\nplain: Hello {{name}}\nblock: |\n  Hello {{name}}\n', languageId: 'curly-message-yaml', key: true },
  { path: 'locales/en.yaml', text: 'quoted: "Hello {{name}}"\n', languageId: 'curly-message-yaml' },
  { path: 'workflow.yaml', text: 'quoted: "Hello {{name}}"\nplain: Hello {{name}}\n', languageId: 'yaml', key: false },
];
const SETTINGS = { 'files.associations': { '*.curly': 'curly-message', '*.catalogue.yaml': 'curly-message-yaml', '**/locales/**/*.yaml': 'curly-message-yaml' } };

const smoke = async (version) => {
  const executable = await downloadAndUnzipVSCode(version);
  const scratch = mkdtempSync(join(tmpdir(), 'curly-message-smoke-'));
  const profile = [`--extensions-dir=${join(scratch, 'extensions')}`, `--user-data-dir=${join(scratch, 'data')}`];
  const out = join(scratch, 'read.json');

  try {
    for (const { path, text } of DOCUMENTS) {
      mkdirSync(dirname(join(scratch, 'workspace', path)), { recursive: true });
      writeFileSync(join(scratch, 'workspace', path), text);
    }

    mkdirSync(join(scratch, 'data', 'User'), { recursive: true });
    writeFileSync(join(scratch, 'data', 'User', 'settings.json'), JSON.stringify(SETTINGS));

    const [cli, ...args] = resolveCliArgsFromVSCodeExecutablePath(executable);
    const installed = spawnSync(cli, [...args.filter((arg) => !/^--(extensions|user-data)-dir=/.test(arg)), ...profile, '--install-extension', join(root, vsix())], {
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });

    assert.equal(installed.status, 0, `VS Code ${version} did not install the .vsix:\n${installed.stdout}${installed.stderr}`);

    const listed = spawnSync(cli, [...args.filter((arg) => !/^--(extensions|user-data)-dir=/.test(arg)), ...profile, '--list-extensions', '--show-versions'], {
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });

    assert.ok(listed.stdout.split(/\r?\n/).includes(`${id}@${manifest.version}`), `VS Code ${version} lists no ${id}@${manifest.version}:\n${listed.stdout}${listed.stderr}`);

    await runTests({
      vscodeExecutablePath: executable,
      extensionDevelopmentPath: driver,
      extensionTestsPath: join(driver, 'index.cjs'),
      launchArgs: [join(scratch, 'workspace'), ...profile, '--disable-gpu'],
      extensionTestsEnv: {
        CURLY_MESSAGE_SMOKE_FILES: JSON.stringify(DOCUMENTS.map(({ path }) => join(scratch, 'workspace', path))),
        CURLY_MESSAGE_SMOKE_OUT: out,
      },
    });

    const read = JSON.parse(readFileSync(out, 'utf8'));

    assert.equal(read.length, DOCUMENTS.length);

    for (const [at, { path, text, languageId, key }] of DOCUMENTS.entries()) {
      const { tokens } = read[at];
      const root = tokens.map(({ t }) => t.split(' ')[0]);
      const scoped = (content) => tokens.filter(({ c }) => c === content).map(({ t }) => t.split(' ').includes(KEY));

      assert.equal(read[at].languageId, languageId, `VS Code ${version} opens ${path} in another language`);
      if (key === undefined) continue;

      assert.ok(tokens.some(({ c }) => c.includes('name')), `VS Code ${version} read no \`name\` in ${path}`);
      assert.equal(scoped('name').length, key ? text.split('{{name}}').length - 1 : 0, `VS Code ${version}, ${path}: the placeholders it reads`);
      assert.ok(scoped('name').every(Boolean), `VS Code ${version}, ${path}: a \`name\` that is no key`);
      assert.ok(scoped('id').every((is) => !is), `VS Code ${version}, ${path}: a property name is drawn as a message`);

      if (languageId.endsWith('yaml')) assert.deepEqual(root, root.map(() => (key ? 'source.yaml.curly-message' : 'source.yaml')), `VS Code ${version}, ${path}: the grammar it is read by`);
      if (!key) assert.ok(tokens.every(({ t }) => !t.includes('curly-message')), `VS Code ${version}, ${path}: a scope of the format in a document that is no catalogue`);
    }

    console.log(`VS Code ${version}: ${DOCUMENTS.length} documents coloured as the manifest says`);
  }
  finally {
    rmSync(scratch, { recursive: true, force: true });
  }
};

const versions = process.argv.slice(2);

for (const version of versions.length ? versions : [manifest.engines.vscode.replace(/^\^/, ''), 'stable']) await smoke(version);

// The tokenizer an editor runs a grammar on, over the grammars it ships for
// the documents that hold messages.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import oniguruma from 'vscode-oniguruma';
import textmate from 'vscode-textmate';
import { shipped } from './registered.mjs';

await oniguruma.loadWASM(readFileSync(createRequire(import.meta.url).resolve('vscode-oniguruma/release/onig.wasm')));

/** How many searches the scanners have made, for a test to reset and read. */
export const scanned = { searches: 0 };

const scanner = (patterns) => {
  const inner = new oniguruma.OnigScanner(patterns);

  return {
    findNextMatchSync: (...args) => {
      scanned.searches++;

      return inner.findNextMatchSync(...args);
    },
    dispose: () => inner.dispose(),
  };
};
const onigLib = Promise.resolve({ createOnigScanner: scanner, createOnigString: (text) => new oniguruma.OnigString(text) });

const YAML = ['yaml', 'yaml-1.0', 'yaml-1.1', 'yaml-1.2', 'yaml-1.3', 'yaml-embedded'].map((name) => shipped(`yaml/${name}.tmLanguage.json`));
const HOSTS = Object.fromEntries([shipped('json/JSON.tmLanguage.json'), ...YAML].map((built) => [built.scopeName, built]));

/**
 * The tokenizer of the grammar named `root`, among the hosts' grammars and
 * those `registered`, each injected where it is registered for: into a
 * grammar it names and into every grammar whose name continues that one's,
 * which is how VS Code reads `injectTo`.
 */
export const tokenizerOf = (root, registered = []) =>
  new textmate.Registry({
    onigLib,
    loadGrammar: async (name) => registered.find(({ built }) => built.scopeName === name)?.built ?? HOSTS[name] ?? null,
    getInjections: (name) =>
      registered.filter(({ injectTo = [] }) => injectTo.some((host) => name === host || name.startsWith(`${host}.`))).map(({ built }) => built.scopeName),
  }).loadGrammar(root);

// The rows `bench/harness.mjs` measures, each on what the build wrote: the
// `.vsix` in `dist/`, and the grammars in `syntaxes/` as the manifest
// registers them.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import textmate from 'vscode-textmate';
import { contributed } from '../tests/registered.mjs';
import { tokenizerOf } from '../tests/tokenizer.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const PLACEHOLDERS = 2000;
const MESSAGE = '{{a; x:y}}'.repeat(PLACEHOLDERS);

// The one `.vsix` a build leaves, whatever its version names it.
const packed = () => {
  const [file, ...others] = readdirSync(new URL('../dist/', import.meta.url)).filter((name) => name.endsWith('.vsix'));

  if (!file || others.length) throw new Error('the build left no `.vsix`, or more than one');

  return readFileSync(new URL(`../dist/${file}`, import.meta.url)).length;
};

// A message of PLACEHOLDERS placeholders, tokenised a line at a time by the
// tokenizer an editor runs: the grammar named `root` among those the
// extension registers, over the document that writes the message as `write`
// does.
const tokenise = (name, write) => async () => {
  const tokenizer = await tokenizerOf(name, contributed(root));
  const lines = write(MESSAGE).split('\n');

  return () => {
    let stack = textmate.INITIAL;
    let keys = 0;

    for (const line of lines) {
      const read = tokenizer.tokenizeLine(line, stack, 0);

      stack = read.ruleStack;
      keys += read.tokens.filter(({ scopes }) => scopes.includes('variable.other.key.curly-message')).length;
    }

    if (keys !== PLACEHOLDERS) throw new Error(`the grammar read ${keys} placeholders`);
  };
};

const CATALOGUE = 'source.yaml.curly-message';
const tokenised = `grammar: ${PLACEHOLDERS.toLocaleString('en-US')} placeholders tokenised`;

export default [
  { name: 'the .vsix', kind: 'size', run: packed },
  { name: tokenised, kind: 'time', run: tokenise('text.curly-message', (message) => message) },
  { name: `${tokenised} in a JSON string`, kind: 'time', run: tokenise('source.json', (message) => JSON.stringify({ k: message })) },
  { name: `${tokenised} in a double-quoted YAML scalar`, kind: 'time', run: tokenise(CATALOGUE, (message) => `k: "${message}"`) },
  { name: `${tokenised} in a single-quoted YAML scalar`, kind: 'time', run: tokenise(CATALOGUE, (message) => `k: '${message}'`) },
  { name: `${tokenised} in a plain YAML scalar`, kind: 'time', run: tokenise(CATALOGUE, (message) => `k: Say ${message}`) },
  { name: `${tokenised} in a YAML block scalar`, kind: 'time', run: tokenise(CATALOGUE, (message) => `k: |-\n  ${message}`) },
];

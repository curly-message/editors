// What `publish-vscode.yml` asks of a version before it releases it, and
// before a re-run finishes a release it finds tagged. The versions tagged so
// far are read from standard input, one to a line; a refusal is written as
// the workflow's error and exits 1.
//
//   node release.mjs next <version>     a version that may be released now
//   node release.mjs finish <version>   a tagged version a re-run may finish
//   node release.mjs prerelease <version>

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { prerelease } from './build.mjs';

const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

const parts = (version) => version.split('.').map(Number);
const compare = (a, b) => parts(a).reduce((order, part, at) => order || part - parts(b)[at], 0);
const newest = (versions) => versions.toSorted(compare).at(-1);
const ofKind = (version, versions) => versions.filter((other) => prerelease(other) === prerelease(version));

/** Why `version` may not be released after the versions `tagged`, or nothing where it may. */
export const refusal = (version, tagged) => {
  if (!VERSION.test(version)) return `'${version}' is not a version of the form X.Y.Z.`;

  const [major, minor] = parts(version);

  if (major === 0 && minor !== 1) return `${version} is not 0.1.z, as every version before 1.0.0 is.`;

  const versions = tagged.filter((other) => VERSION.test(other));
  const own = newest(ofKind(version, versions));

  if (own !== undefined && compare(version, own) <= 0) return `${version} is not above vscode-v${own}, the newest version of its kind. A release that stopped after its tag is finished by re-running its failed jobs.`;

  // VS Code offers whoever takes pre-releases the highest version of either
  // kind, so a pre-release below the newest release would never be offered.
  const release = newest(versions.filter((other) => !prerelease(other)));

  if (prerelease(version) && release !== undefined && compare(`${major}.${minor}.0`, release) < 0) return `${version} is a pre-release below vscode-v${release}, the newest release, which VS Code offers in its place.`;
};

/** Why the tagged `version` may not be finished, or nothing where it may: a version tagged after it of its own kind. */
export const unfinished = (version, tagged) => {
  const own = newest(ofKind(version, tagged.filter((other) => VERSION.test(other))));

  if (own !== version) return `vscode-v${own} is tagged after vscode-v${version}, and a release is finished before the next one is released.`;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [ask, version] = process.argv.slice(2);
  const tagged = () => readFileSync(0, 'utf8').split('\n').filter(Boolean);
  const asks = {
    next: () => refusal(version, tagged()),
    finish: () => unfinished(version, tagged()),
    prerelease: () => void console.log(String(prerelease(version))),
  };

  if (!Object.hasOwn(asks, ask) || !version) throw new Error(`usage: node release.mjs ${Object.keys(asks).join('|')} <version>`);

  const refused = asks[ask]();

  if (refused) {
    console.log(`::error::${refused}`);
    process.exitCode = 1;
  }
}

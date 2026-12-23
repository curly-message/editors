# AGENTS.md

Behavioral guidelines for LLM coding assistants working on the
**curly-message editors** repository.

**Precedence:** These repo rules override individual LLM memory or personal
preference. If your own memory conflicts with this file, follow this file.

This repository follows the rules of the Curly Message Format family in
[`spec`'s AGENTS.md](https://github.com/curly-message/spec/blob/main/AGENTS.md)
(sections 1-14). What follows is only what differs here.

Those rules are not in this file, and nothing loads them for you: before any
change, read `spec`'s AGENTS.md in full — `../spec/AGENTS.md` when it is
checked out beside this repository on an up-to-date `main`, otherwise
[the raw file](https://raw.githubusercontent.com/curly-message/spec/main/AGENTS.md)
— and follow it as fully as the rules below.

---

## The repository

Editor support for the
[Curly Message Format](https://github.com/curly-message/spec): what colours a
message where it is written.

- **One directory per editor package** — `vscode/` today. Each is a
  standalone package with its own build, tests, configs, README, CHANGELOG
  and version line. There is no root package manifest and no workspace: run
  every command from inside the package's directory.
- **Release tags are namespaced by directory** — `vscode-v0.1.0` — and the
  publish workflow cuts them (`.github/workflows/publish-vscode.yml`; the
  README's Releasing section says what it does).
- **A pre-release is an odd minor.** The VS Marketplace takes
  `major.minor.patch` and nothing after it, so `0.1.0` and `1.1.2` are
  pre-releases and `1.0.0` and `1.2.1` releases, on both registries; every
  version before `1.0.0` is `0.1.z`. The build marks the `.vsix` by the
  minor's parity and nothing else decides it.
- The root holds only `README.md`, this file, `CLAUDE.md`, `LICENSE`,
  `.gitignore`, `.gitattributes` and `.github/workflows/`.
- **The pre-commit hook** is the package's: `npm ci` in `vscode/` installs it
  (`simple-git-hooks`, from `vscode/.simple-git-hooks.json`), and it runs
  `npm run lint` there.
- **The release position** is after the parsers: the suite holds the grammar
  to the tree of `@curly-message/parser` over the messages of
  `@curly-message/conformance`, both exact `devDependencies`, moved to the
  latest released versions before a publish.
- **The release job runs two dependencies**, `@vscode/vsce` and `ovsx`,
  where the family's CI lets only `build` run one: each registry is
  published to through its own tool, and the job installs them from the
  lockfile with no install script.
- Issues live in the family's
  [shared tracker](https://github.com/curly-message/spec/issues).

## vscode/

Tech stack of `vscode/` — **ground truth, do not assume otherwise**:

| | |
|---|---|
| Package | `curly-message.curly-message-format` for VS Code (publisher `curly-message`, name `curly-message-format`), on the VS Marketplace and Open VSX; `0.1.0` its first pre-release, `1.0.0` to be its first release. `private` to npm, which never holds it |
| What ships | a `.vsix` of declarations alone: the manifest, the grammars as JSON, two language configurations, the icon, the README, the changelog and the licences. No JavaScript, no `main`, no activation |
| Language | JavaScript, ESM only, for the grammar's builder, the build, the tests and the benchmark |
| Package manager | npm, one lockfile |
| Build | `node build.mjs`: the grammars into `syntaxes/`, then `@vscode/vsce` packs the `.vsix` into `dist/`, reproducibly; neither is committed |
| Tests | `node --test`, over the source and over the unpacked `.vsix`; a smoke run in a VS Code it downloads (`@vscode/test-electron`) |
| Lint | ESLint flat config with `@stylistic`, run by a pre-commit hook |
| Runtime dependencies | none: the extension depends on no extension and ships no module |
| Supported runtimes | VS Code 1.97 or later (`engines.vscode`), the first whose own YAML grammar is the one a catalogue is read through; Node 22+ to build and test. No Bun or Deno leg: the package runs no code of its own in any runtime, and its build runs `@vscode/vsce`, a Node tool |
| CI | `tests.yml` (Node 22 and 24 on Linux, Windows and, before a release and by hand alone, macOS on Intel, and the smoke run on Linux), `bench.yml` and `bench-label.yml`, `rerun.yml`, `publish-vscode.yml` |

Commands, run from `vscode/`:

| Command | What it does |
|---------|--------------|
| `npm ci` | install from the lockfile |
| `npm run build` | write the grammars the manifest registers into `syntaxes/` and pack the `.vsix` into `dist/` |
| `npm test` | build, lint, then the suite against the source and against the unpacked `.vsix` — what CI runs |
| `npm run smoke` | build, then install the `.vsix` into the oldest VS Code the manifest allows and into the current one, open a document of each kind and read back its scopes; needs a display (`xvfb-run -a npm run smoke` without one). `node tests/smoke/run.mjs <version>...` runs it on other versions |
| `npm run bench` | build, then the benchmark (`bench/rows.mjs`) |
| `npm run bench -- --compare <dir>` | the same, beside the package checked out and built at `<dir>` — what `bench.yml` runs on a PR |
| `npm run lint`, `npm run lint:fix` | report, or fix, what the formatting contract reports |

Map of `vscode/`:

| Path | Role |
|------|------|
| `package.json` | the extension's manifest, and the npm package's: the languages, the grammars and where each is injected, the editor defaults of a catalogue |
| `grammar/grammar.mjs` | the grammar's builder: the rules written once, over a table per carrier of a message |
| `grammar/divergences.json`, `grammar/README.md` | the classes of message the grammar draws otherwise than a parser reads them, and the grammar's documentation |
| `build.mjs` | the build: `syntaxes()`, the grammars the manifest registers, and the `.vsix`, with its fixed times and permissions |
| `release.mjs` | what the publish workflow holds a version to: the tags before it when it is released, and when a re-run finishes it |
| `images/icon.png` | the icon: `spec`'s `brand/curly-icon.svg` in its dark treatment, 256 pixels a side, under the terms of the marks |
| `languages/` | the language configurations: `curly-message.json`, and `curly-message-yaml.json`, a copy of VS Code's own for YAML |
| `tests/grammar.test.mjs` | the grammar held to the parser's tree (see *Tests*) |
| `tests/extension.test.mjs` | the manifest, the `.vsix` and the READMEs |
| `tests/tokenizer.mjs`, `tests/registered.mjs`, `tests/unpack.mjs`, `tests/dist.mjs` | the tokenizer VS Code runs, with injections registered as VS Code reads them; the grammars a run is held to; the `.vsix` read as a zip; the suite run over it |
| `tests/grammars/` | the grammars and the YAML extension's files VS Code ships, vendored unchanged from one commit, under their own licences |
| `tests/smoke/` | the smoke run and the extension that drives it inside VS Code |
| `bench/rows.mjs` | the rows of the benchmark: the size of the `.vsix`, and the time to tokenise a line through each carrier; `bench/harness.mjs` and `bench/check/` are the family's copies |
| `README.md`, `CHANGELOG.md`, `THIRD-PARTY-NOTICES.md` | the registries' page, the versions, and the terms of what the `.vsix` holds of VS Code |

## Architecture you must respect

- **The grammar is an approximation, and says where.** It states the
  format's syntax a second time, in regular expressions, and is nothing
  normative: where it and the specification disagree, the grammar is wrong.
  Every class of message it draws otherwise than the parser reads it is named
  in `grammar/divergences.json`, with a predicate in the test, and a message
  in no class is drawn exactly as the tree says. A new divergence is a class
  there, never a quiet exception in the test.
- **The grammar is built, not written.** `syntaxes/` is build output: change
  `grammar/grammar.mjs`, never a built file. The rules are written once and
  each carrier is a table of how it spells a character; a new carrier is a
  table, not a second set of rules.
- **The extension ships no code.** It has no `main`, no activation event and
  no dependency: what it does is what its manifest declares. Adding code that
  runs in the editor is a blocking change.
- **The scope names are the public surface**, with the language ids
  (`curly-message`, `curly-message-yaml`) and the extension's id. The scope
  names are not yet frozen and freeze with `1.0.0`; after that a rename is a
  breaking change, which a theme that selects one meets.
- **YAML is opt-in, by a language of its own.** `{{` is not the format's
  alone in YAML, so the four YAML carriers are injected into
  `source.yaml.curly-message` and nothing else, the grammar of the language
  `curly-message-yaml`, which a project opens its catalogues in through
  `files.associations`. Never inject into `source.yaml`. JSON is injected
  into `source.json`, which VS Code reads as every grammar whose name
  continues it.
- **A catalogue is given what VS Code gives a YAML document.** The language
  configuration of `curly-message-yaml`, its editor defaults and its
  grammar's bracket scopes are VS Code's own for YAML, and a test holds each
  to the files vendored in `tests/grammars/yaml/`.
- **The vendored files are VS Code's, unchanged**, from the one commit
  `tests/grammars/README.md` names, which also records what `engines.vscode`
  rests on. Never edit one: update all of them to a newer commit together.
- **Consumer-controlled text meets these patterns in an editor**, on every
  keystroke. Every repetition in the grammar is possessive; the test holds
  each expression to that and the searches a line takes to twice its
  characters. Do not add a pattern that could backtrack.
- **The `.vsix` is reproducible** on one version of Node and one lockfile:
  the build fixes every entry's time and permissions, so the file a release
  published can be built again from its tag and compared by its sha256.
  Nothing that differs by machine or by day may enter it.
- **The README is the registries' page.** Its links into the repository are
  written relative and the build points them at the tree of the version's
  tag, which a test holds.

## Tests

- `tests/grammar.test.mjs` holds the grammar to the parser: every message of
  the conformance set and a set written to break a scanner, tokenised by
  `vscode-textmate` over `vscode-oniguruma` a line at a time and compared, one
  UTF-16 unit at a time, with the scope each leaf of `cst` is owed; then the
  same through each carrier, written by an encoder the carrier's own parser
  reads back, into a document the vendored host grammar tokenises with the
  injection registered. It holds the divergences both ways, the shares of the
  conformance set each YAML encoder writes, and the cost by count of
  searches, never by time.
- `tests/extension.test.mjs` holds what the extension declares: that the
  manifest registers every grammar the builder builds, each injected where it
  belongs; that a catalogue is coloured, a JSON string is, and a plain YAML
  document is not; the YAML language against VS Code's files; the READMEs'
  scope tables against the grammar; the README's links; and the `.vsix`'s
  file list, times, permissions and pre-release mark.
- Both run twice: against the source, with the grammars as the builder
  returns them, and through `tests/dist.mjs` against the `.vsix` unpacked
  (`CURLY_MESSAGE_DIST`), with the files it ships registered as the manifest
  in it registers them. This is the family's `--mode dist`.
- `tests/release.test.mjs` holds `release.mjs`, which the `.vsix` does not
  ship: the versions it refuses to release and to finish, given those tagged
  before.
- `tests/smoke/run.mjs` is the run where it is used, for what only VS Code
  decides: that it installs the `.vsix`, opens a file in the language an
  association names, and injects each grammar where the manifest says and
  nowhere else. It reads tokens through `_workbench.captureSyntaxTokens`, a
  command VS Code keeps for its own tests, which chooses the grammar by the
  file's name alone.
- What a message's tree is belongs to the parser and the conformance set; a
  test here never states a tree of its own.

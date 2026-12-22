# Editors

Editor support for the
[Curly Message Format](https://github.com/curly-message/spec): what colours a
message where it is written.

## Packages

| Path | Package | What it is |
| --- | --- | --- |
| [`vscode/`](./vscode) | `curly-message.curly-message-format` for VS Code | a TextMate grammar and the extension that registers it: messages coloured in a file of their own, in the strings of a JSON document and in the scalars of a YAML catalogue |

Each package is standalone, with its own build, tests, README, CHANGELOG and
version line: run every command from inside the package's directory. Its
README says what it does and how it is built.

Issues are filed in the family's shared tracker,
[`curly-message/spec`](https://github.com/curly-message/spec/issues); this
repository takes pull requests only.

## Benchmarks

A package's benchmark is `npm run bench`, from its directory, and
`npm run bench -- --compare <dir>` sets it beside the same package checked
out and built at `<dir>`. Its rows are listed in `bench/rows.mjs`;
`bench/harness.mjs` measures them and `bench/check/` holds the rows the
harness is checked on, both the same files in every repository of the family.
The **Benchmark** workflow runs it on every pull request that touches what it
measures, against the pull request's base, and posts the table; a release
writes its own into the package's `BENCH.md`.

A time is marked `slower` or `faster` where two measurements in a row find it
so, by a difference significant at 99% and over 3%, and `noise` otherwise. A
count is the lowest of four readings, and `noise` where the lowest is the same
on both sides and another reading is not. A count that grew, a time `slower`
by over 10%, a row gone missing or changing kind, or a row that fails on the
base fails the check unless the pull request carries the `bench-accepted`
label, and such a pull request says which rows are slower or grew, and why;
adding or removing the label runs it again.

## Releasing

The extension is released from `main` by the **VS Code publish** workflow
(`.github/workflows/publish-vscode.yml`, started by hand with the version to
release).

**Versions.** The VS Marketplace takes `major.minor.patch` and nothing after
it, so a pre-release is told from a release by its minor: an odd minor
(`0.1.0`, `1.1.2`) is a pre-release and an even one (`1.0.0`, `1.2.1`) a
release, and VS Code offers someone who installs pre-releases the highest
version of either. Every version before `1.0.0` is `0.1.z`. Which of the two
a version is is read off the version and nowhere asked: the build marks the
`.vsix` a pre-release by it, the suite holds the mark in the `.vsix` to it,
and the GitHub release is marked by it. `vscode/CHANGELOG.md`'s pending
section names the version it will be released as, `### 0.1.1 (Unreleased)`,
and the workflow is refused for any other; for a version before `1.0.0` that
is not `0.1.z`; for a version that is not above the newest tag of its own
kind; and for a pre-release below the newest release (`1.1.0` after
`1.2.0`), which VS Code would never offer. `vscode/release.mjs` holds a
version to the tags, and a re-run that finds its version tagged to the
newest of its kind.

**What a run does.** It runs the test matrix, then three jobs. `version`
writes the version into the manifest and its lockfile and cuts the
changelog's section. `build` builds the one `.vsix`, runs the suite over the
source and over that file, opens documents in the oldest VS Code the manifest
allows and in the current one with the file installed, benchmarks, and logs
the file's sha256; it holds no credential that can push or publish. `release`
takes that file, held to its digest, writes the benchmark into
`vscode/BENCH.md`, commits, tags (`vscode-v0.1.1`), pushes, publishes the
file to the VS Marketplace and to Open VSX, and publishes a GitHub release
that carries the changelog's section, the file and its sha256. The tag is
pushed before either registry is published to, since the README in the
`.vsix` links to the repository's tree at that tag.

The same tree builds the same `.vsix` byte for byte on one version of Node
and one lockfile, so the file a release published can be built again from its
tag and compared with the digest in its notes.

Of the three jobs only `release` holds credentials, in the `release`
environment, which only `main` can deploy to: the key of the GitHub App that
makes the commit, the tag and the release (the `APP_CLIENT_ID` variable and
the `APP_PRIVATE_KEY` secret), and the workflow's OIDC identity, which is all
either registry is given. It runs the two registries' own tools,
`@vscode/vsce` and `ovsx`, installed from the lockfile with no install
script.

A release that GitHub finds no runner for before its `release` job is reached,
macOS above all, is re-run once by itself (`rerun.yml`): nothing is published
yet, and the jobs that passed are kept. A second time, **Re-run failed jobs** by
hand. So a release is dispatched again only after its run's latest attempt has
ended: one dispatched as `next` beside it would cut a second prerelease.

**A release that stops** after its tag exists is finished by **Re-run failed
jobs** on its run, before any further release: the re-run reuses the run's
version and build, makes the same commit, finds it tagged, pushes nothing,
and publishes what is not there yet. A version the VS Marketplace holds
already is passed over; one Open VSX holds passes only where the file it
serves has the build's sha256. The Marketplace's copy is held to no digest,
since no documentation says it serves the uploaded file unchanged, so a
version it holds is passed over whatever file that is. One that stops before
its tag exists is dispatched again.

### The registries

- **VS Marketplace**, publisher `curly-message`. No token is stored: the
  workflow publishes with `vsce publish --oidc`, under a trusted-publishing
  policy on the publisher that names this repository, the workflow's file and
  the `release` environment. Should the Marketplace refuse the first version
  over OIDC, the `.vsix` of the run's build artifact is uploaded by hand on
  the publisher's page, checked first against the sha256 the build logged,
  and the failed job is re-run.
- **Open VSX**, namespace `curly-message`. A trusted publisher can be
  registered there only for an extension that exists, so on the first version
  the workflow's Open VSX step fails. The owner then publishes the `.vsix` of
  the run's build artifact by hand, checked first against the sha256 the
  build logged (`ovsx publish <file> -p <token>`), registers the workflow as
  the extension's trusted publisher, revokes the token, and re-runs the
  failed job, which finds the version held as its build and goes on. Later
  versions are published by the workflow (`ovsx publish --trusted-publishing`).

### After a publish

Confirm the version on both registries, and that the file is the build's:

```sh
curl -sS -X POST https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery \
  -H 'Content-Type: application/json' -H 'Accept: application/json;api-version=3.0-preview.1' \
  --data '{"filters":[{"criteria":[{"filterType":7,"value":"curly-message.curly-message-format"}]}],"flags":19}'
curl -sS https://open-vsx.org/api/curly-message/curly-message-format/<version>
```

The first lists the versions the Marketplace holds, each with its
`Microsoft.VisualStudio.Code.PreRelease` property where it is a pre-release;
the second answers 404 for a version Open VSX does not hold, and otherwise
names the file it serves (`files.download`), whose sha256 is to be the one in
the release's notes.

## License

[MIT](./LICENSE)

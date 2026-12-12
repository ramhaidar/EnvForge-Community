# Workflow dry run

The release automation cannot be executed here, so this document records what is
checked mechanically, what a dry run does, and what has **not** run.

## Pinned actions

Resolved from the GitHub API (`/repos/<owner>/<repo>/git/ref/tags/<tag>`, following an
annotated tag object to its commit) on 2026-12-07. `scripts/community-workflows-test.ts`
fails if any `uses:` entry is not a 40-character commit SHA.

| Action | Tag resolved | Commit |
| --- | --- | --- |
| `actions/checkout` | `v4` | `11d5960a326750d5838078e36cf38b85af677262` |
| `actions/setup-node` | `v4` | `49933ea5288caeca8642d1e84afbd3f7d6820020` |
| `actions/setup-go` | `v5` | `40f1582b2485089dde7abd97c1529aa768e1baff` |
| `actions/upload-artifact` | `v4.4.3` | `b4b15b8c7c6ac21ea08fcf65892d2ee8f75cf882` |
| `actions/download-artifact` | `v4` | `d3f86a106a0bac45b974a628896c90dbdf5c8093` |

`actionlint` is installed in CI at `v1.7.7` through `go install`, so the lint version is
pinned too.

## What the workflows assert

`community-ci.yml` (pull_request, dispatch; `contents: read`, no secrets):

1. `actionlint` over `.github/workflows`.
2. Required notice files exist; `LICENSE` still contains the BSD 3-Clause title.
3. Corepack is provisioned before Yarn, then `yarn deps:install` (the repository wrapper
   enforces `--frozen-lockfile` and supplies the WindowsApp.lib linker input for native
   addons; `--immutable` is a Yarn Berry flag and does nothing here), then
   `git diff --exit-code -- yarn.lock` and an Electron `45.7.0` assertion.
4. `test:community`, `test:plugin-policy`, `test:community-host-store`,
   `test:community-branding-assets`, `test:community-workflows`, plus the Windows
   regression sweep.

`community-release.yml` (dispatch only) is a guard, an approval job, four per-platform build jobs and one writer:

- `guard` (`contents: read`): reads the version from `package.json` with `node scripts/release-version-preflight.mjs --version "${declared}"` and emits `version`/`tag` from it; validates `mode` (`validate`, `publish`, and the one-time scoped `replace` for the published v4.21.2 release); requires `legal_clearance=true` for `publish`/`replace` and refuses the claim for `validate`; requires `refs/heads/master` for `publish`/`replace`; for `replace` it additionally verifies the exact release id, tag object/commit and published `SHA256SUMS.txt` digest against the `replace_*` inputs and refuses an immutable release; and refuses a release tag that points at another commit, comparing the local ref peeled to a commit (`refs/tags/<tag>^{commit}`) with `GITHUB_SHA`. A tag that already points at the dispatched commit is allowed and published, which is how a run that created the tag and then failed resumes. There is **no** `APPROVED` input and no `version` input: the version is never typed by a dispatcher.
- `approve` (protected `release` environment, publish mode only): a human approval gates every build, so no binary is built in publish mode before the environment grants it.
- `build-windows` / `build-macos-arm64` / `build-macos-x64` / `build-linux-x64` (`contents: read`): each job re-runs the version preflight, installs from the locked tree, builds its platform artifact(s) and records `sha256sum` digests for exactly its policy assets (`release-format-policy.mjs --platform-assets <platform>`). The Windows job additionally runs every required suite, generates the SBOM and builds with `yarn build:win:community:release`. macOS runs on `macos-15` (arm64) and `macos-15-intel` (x64), each asserting `uname -m` before building; both macOS builds are unsigned and unnotarized.
- `publish` (the only `contents: write` job): downloads only this run's artifacts, cross-checks each platform digest manifest against the assembled stage, and re-reads `gh api repos/<repo>/environments/release` to fail unless `required_reviewers` is present. It assembles the stage from the four same-run artifacts and verifies it twice with `release-format-policy.mjs --check-stage`.

In `publish` mode it then creates `refs/tags/v<version>` through `gh api .../git/refs` with `sha=<built commit>` when the ref is absent, leaves an existing ref untouched, reads the ref back, peels an annotated tag, and fails unless it resolves to that commit. It then re-verifies the stage, derives the asset list from `release-format-policy.mjs --list-assets`, and creates the release with `--verify-tag --target <built commit>`, `--prerelease` when the `prerelease` input is true, and no `--clobber`. An existing release is refused rather than merged. In publish mode each platform job uploads its same-run artifact (`retention-days: 1`) and only the writer downloads, only from this run; validate mode uploads nothing. No cross-run promotion step exists.

## How to run a build

`validate` builds, tests and verifies, and creates nothing: no tag, no release, no upload.

1. Dispatch **Community Release** with `mode: validate`, `legal_clearance: false`, `prerelease: true`.
2. Dispatch **Community CI** separately if its suites are wanted; it is read-only.
3. Result: a build validated in place. No artifact bundle, no tag, no release, no push.

`publish` requires `legal_clearance: true`, a dispatch from `master`, the protected `release` environment approval, and a tag that does not exist yet. It records the clearance declaration; it never grants one. The first published release is dispatched with `prerelease: true`, which is the default.

Dispatch itself is a remote operation requiring explicit owner authorization. The
read-only discovery performed for this candidate, and the exact commands prepared, are
recorded in `docs/release/qualification/ci-qualification.md`.

## Not run

- No GitHub Actions runner has executed either workflow. Everything above is a
  structural assertion over the YAML plus local execution of the same commands the
  workflow runs.
- `actionlint` is not installed as a binary on this machine. Two different lint facts
  must not be conflated: CI pins `v1.7.7` (`ACTIONLINT_VERSION: '1.7.7'`, installed with
  `go install …@v${ACTIONLINT_VERSION}` in the `workflow-lint` job), while the local lint
  evidence quoted in the acceptance matrix came from `go run …@latest`, which resolved to
  `v1.7.12` at the time it ran. The local run proves the YAML is lint-clean under 1.7.12;
  it does not prove the runner's 1.7.7 run, which has never executed.
- The protected `release` environment does not exist yet; the publish job will refuse to
  run until the owner creates it with required reviewers (Settings > Environments >
  New environment `release` > Required reviewers). Verify it afterwards with
  `gh api repos/<owner>/<repo>/environments/release`.

## v4.21.2 release plan (prepared, not executed)

The pipeline is the conventional one: one build, then a tag at that build, then a release of those bytes. The inputs are `mode`, `legal_clearance`, `prerelease` and, for `replace` only, the `replace_*` identity inputs; the version is read from `package.json` (`4.21.2`).

| Choice | Meaning | State for 4.21.2 |
| --- | --- | --- |
| `mode=validate` | builds and validates, never tags or publishes | the only mode anyone may run without clearance |
| `mode=publish` | builds, tags `v4.21.2` at the built commit and publishes the retained set; needs `legal_clearance=true` and the `release` environment approval | blocked: no clearance recorded |
| `mode=replace` | one-time same-tag replacement of the published v4.21.2 release: after all builds and approvals pass, the writer re-verifies the live release, retires it to a draft, moves only the `v4.21.2` tag to the built commit, swaps the assets, verifies every remote digest (the checksum file from its own bytes, via `scripts/release-remote-verify.mjs`) and publishes; needs `legal_clearance=true`, `replace_approval=true`, the exact release id/tag object/commit/`SHA256SUMS.txt` digest, and the `release` environment approval | prepared, not executed; needs the owner's cutover approval and a verified backup of the published release first |
| `prerelease` | adds `--prerelease` to the release | `true` for the first release |

The distributed set is the policy's retained set: the Windows installer and qualified extractable ZIP, the macOS arm64 and x64 DMG+ZIP pairs, the Linux x64 `.deb` and `.rpm`, the two pinned source archives (`EnvHarbor-Community-libvips-8.18.7-source.tar.gz`, `EnvHarbor-Community-native-source-8.18.7.tar.gz`) and one `SHA256SUMS.txt`. Evidence records (`LICENSE`, notices, inventory, SBOM, evidence text, known issues) are internal-stage only and travel inside each package under `resources/legal/`; the release body is generated from the tag's `CHANGELOG.md` plus the download list. The held Portable EXE and the held AppImage are built but never staged or published. The asset list is never written into YAML: it comes from `release-format-policy.mjs --list-assets`, and every entry must exist in the verified stage.

The provenance and layout admission still runs before anything is installed: `node scripts/check-repository-layout.mjs` and `node scripts/check-upstream-sync.mjs --verify-git --require-tag v<version>` against a full-history checkout, so a tree whose `docs/development/upstream-sync.json` does not describe the requested upstream tag cannot build.

What is still missing before a 4.21.2 publication: the protected `release` environment must exist with required reviewers, the Windows signing decision is unmade (the build is unsigned and says so), no rights or redistribution clearance is recorded, and the runner has never executed this workflow for any version. A `validate` dispatch on `master` is the cheapest next evidence and requires none of them.

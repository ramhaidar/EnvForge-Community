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
| `actions/upload-artifact` | `v4` | `ea165f8d65b6e75b540449e92b4886f43607fa02` |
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
   `git diff --exit-code -- yarn.lock` and an Electron `39.8.10` assertion.
4. `test:community`, `test:plugin-policy`, `test:community-host-store`,
   `test:community-branding-assets`, `test:community-workflows`, plus the Windows
   regression sweep.

`community-release.yml` (dispatch only) adds, in the `build` job:

- input validation in a separate `guard` job (`version` regex and `package.json`
  equality, `mode`, `legal_clearance`). There is **no** `APPROVED` input; that string was
  removed and must not be reintroduced as an approval mechanism. The `mode` input defaults
  to `validate`, and `validate` never uploads;
- exact source identity: `git rev-parse HEAD` must equal `GITHUB_SHA`; `v<version>`
  must resolve to that same commit or the job fails (publish mode) or records the tag
  as absent (dry-run);
- all required suites, then `yarn sbom`, then the build;
- `yarn validate:release-artifacts`, which enforces the two expected executable names,
  publisher metadata, the packaged notice directory, absence of any `app-update.yml` /
  `latest*.yml`, and writes `SHA256SUMS.txt`;
- release evidence (commit, toolchain, lockfile hash, artifact hashes);
- artifact upload including `LICENSE`, `THIRD_PARTY_NOTICES.md`,
  `license-inventory.md`, `sbom.spdx.json`, `release-evidence.txt`, `known-issues.md`
  and `RELEASE-NOTES.md`.

The `publish` job only runs in `publish` mode, uses the protected `release`
environment, and before writing anything it calls
`gh api repos/<repo>/environments/release` and fails unless `required_reviewers` is
present. It then re-verifies `SHA256SUMS.txt`, checks every required asset is non-empty,
sets `GH_REPO` explicitly, and creates the release with `--verify-tag`.

## How to run the first authorized qualification run

`validate` is the correct first run, not `dry-run`. `validate` builds, validates and
uploads nothing, so it cannot create a distribution event.

1. Dispatch **Community Release** from the default branch with `mode: validate`,
   `version: <package.json version>`, `legal_clearance: false`.
2. Dispatch **Community CI** separately if its suites are wanted; it is read-only.
3. Result: a build that is validated in place. No artifact bundle, no tag, no release, no
   push.

`dry-run` may upload binaries. Under the current admission rules that is only permitted
for approved private/internal repository storage, and private storage does not waive a
redistribution right. Do not dispatch `dry-run` before the legal rows in
`redistribution-report.md` are cleared, and never before the owner authorizes upload.
`publish` requires legal clearance plus the protected `release` environment and is a
separate, later decision.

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

The pipeline shape is unchanged; the 4.21.2 integration adds provenance admission and
removes the wildcard upload. The inputs are `version` (must equal `package.json`, so
`4.21.2`), `mode` and `legal_clearance`.

| Choice | Meaning | State for 4.21.2 |
| --- | --- | --- |
| `mode=validate` | builds and validates, never uploads | the only mode anyone may run without clearance |
| `mode=dry-run` | may upload the unsigned artifacts, refuses `legal_clearance=true` | not run |
| `mode=publish` | creates the release; needs `legal_clearance=true` and the `release` environment approval | blocked: no clearance |

The artifact set is fixed at build time and is the same in every mode:
`EnvHarbor-Community-Setup-4.21.2.exe` and `EnvHarbor-Community-Portable-4.21.2.exe`,
the two pinned source archives (`EnvHarbor-Community-libvips-8.18.7-source.tar.gz`,
`EnvHarbor-Community-native-source-8.18.7.tar.gz`), `SHA256SUMS.txt`, `LICENSE`,
`THIRD_PARTY_NOTICES.md`, `license-inventory.md`, `sbom.spdx.json` and
`release-evidence.txt`, plus `RELEASE-NOTES.md` and `known-issues.md` on the release job.
The extractable ZIP is not a release asset: it is assembled and validated locally and the
publish job refuses to reuse an assembler output that was not produced from the
hash-verified Portable. The upload step names the two executables explicitly and sets
`if-no-files-found: error`, so a build that produces a different name fails instead of
uploading nothing.

Two admission checks must pass before any artifact leaves the runner. The preflight job
now runs the repository-layout check and
`node scripts/check-upstream-sync.mjs --verify-git --require-tag v<version>` against a
full-history checkout, so a tree whose `docs/development/upstream-sync.json` does not
describe the requested upstream tag cannot build. `scripts/release-upload-admission.mjs`
keeps deciding whether binaries may leave at all.

What is still missing before a 4.21.2 build is meaningful: the runner has never executed
`community-release.yml` for any version, the protected `release` environment does not
exist, the Windows signing decision is unmade, and no rights clearance exists. A `validate`
run on a fork branch is the cheapest next evidence and does not require any of them.

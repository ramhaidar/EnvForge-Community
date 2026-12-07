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
3. Corepack is provisioned before Yarn, then `yarn install --frozen-lockfile` (Yarn
   Classic semantics; `--immutable` is a Yarn Berry flag and does nothing here), then
   `git diff --exit-code -- yarn.lock` and an Electron `39.8.10` assertion.
4. `test:community`, `test:plugin-policy`, `test:community-host-store`,
   `test:community-branding-assets`, `test:community-workflows`, plus the Windows
   regression sweep.

`community-release.yml` (dispatch only) adds, in the `build` job:

- input validation in a separate `guard` job (version regex, mode, `APPROVED`,
  `legal_clearance`);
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

## How to run a dry run

1. Dispatch **Community Release** from the default branch with `mode: dry-run`,
   `version: <package.json version>`, `legal_clearance: false`.
2. The guard rejects `legal_clearance: true` in dry-run mode on purpose: exercising the
   pipeline must never record a clearance nobody gave.
3. Result: a validated build plus an artifact bundle. No tag, no release, no push.

Uploading a dry-run artifact bundle outside the repository is still a distribution
action. Until the legal rows in `redistribution-report.md` are cleared, keep dry-run
artifacts inside the repository's restricted Actions storage and do not attach them to
any public page.

## Not run

- No GitHub Actions runner has executed either workflow. Everything above is a
  structural assertion over the YAML plus local execution of the same commands the
  workflow runs.
- `actionlint` is not installed on this machine, so the lint step is verified by
  inspection and by the guard test, not by running the binary here.
- The protected `release` environment does not exist yet; the publish job will refuse to
  run until the owner creates it with required reviewers (Settings > Environments >
  New environment `release` > Required reviewers). Verify it afterwards with
  `gh api repos/<owner>/<repo>/environments/release`.

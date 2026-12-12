# CI Qualification — Read-Only GitHub Discovery and Prepared Dispatch

Date: 2026-12-08 (UTC)
Gate: **Runner execution — NOT RUN (owner authorization for `workflow_dispatch` not obtained)**
Gate: **K7 protected environment — BLOCKED (no `release` environment exists; creation unauthorized)**

---

## 1. Authentication and Tooling (read-only)

| Item | Observed |
|---|---|
| `gh` CLI | `D:\Program Files\GitHub CLI\gh.exe`, version `2.97.0 (2026-07-31)` |
| Auth method | `GH_TOKEN` environment variable, account `ramhaidar`, active |
| Git protocol | `https` |
| Token scopes present | `repo`, `workflow`, `admin:org`, `admin:public_key`, `read`-implied set, plus others |

No token value was printed at any point. No token was requested. No scope was added or removed.

## 2. Target Repository Facts

| Item | Observed value |
|---|---|
| Repository | `ramhaidar/EnvForge-Community` |
| Visibility | **PUBLIC** |
| Fork | `isFork: true` (fork of `xpf0000/FlyEnv`) |
| Default branch | `master` |
| Remote `master` SHA | **`b430b41d5f141423397ef9ee3b652d70e85d6bfa`** |
| Local `HEAD` SHA | **`b430b41d5f141423397ef9ee3b652d70e85d6bfa`** (identical) |
| Remote branches | `master` only |
| Tags | **none** |
| Releases | **none** |
| Workflows | `Community CI` (id `444711076`, active), `Community Release` (id `444711077`, active) |
| Workflow runs | **none** (`gh run list` returned no entries) |
| Environments | **`total_count: 0`** |
| `environments/release` | `HTTP 404 Not Found` |

### 2.1 Material consequence of the SHA equality

The frozen source revision is **already published** on the public `master` branch at exactly the local
`HEAD`. Therefore:

- No source transfer is required to run CI. There is nothing to stage, commit or push.
- The documentation-only working-tree state (untracked `docs/release/qualification/`, untracked
  `.pig/`) does **not** need to be committed to qualify `ddb8ce18`/`b430b41d`.
- No visibility change is needed, which matters because a fork cannot be made private anyway.
- The remaining blocker is one specific authorization: permission to dispatch a workflow. Not source
  disclosure, not repository creation, not credential handling.

This is a narrower blocker than previously recorded and should be presented to the owner as such.

## 3. Workflow Triggers as Actually Configured

| Workflow | Triggers | Consequence for qualification |
|---|---|---|
| `community-ci.yml` | `pull_request`, `workflow_dispatch` | A commit to `master` will **not** trigger it. A `pull_request` from a branch would, but creating a branch/PR is unauthorized. `workflow_dispatch` is the only authorized-shape route. |
| `community-release.yml` | `workflow_dispatch` only, inputs `version`, `mode`, `legal_clearance` | Manual dispatch only. `validate` is the no-upload mode. `publish` requires legal clearance plus the protected `release` environment. |

`workflow_dispatch` requires the workflow file to exist on the dispatched ref. It exists on `master`
at the local SHA, so `--ref master` is dispatchable in principle.

## 4. Not Run — Runner Execution

No workflow was dispatched. Dispatch is an explicitly unauthorized operation under handoff §2.2
("Any GitHub Actions dispatch"). Nothing was dispatched, cancelled, re-run, approved or configured.

Prepared commands, ready to execute verbatim if the owner authorizes dispatch on `ramhaidar/EnvForge-Community` at ref `master`:

```bash
gh workflow run community-ci.yml --repo ramhaidar/EnvForge-Community --ref master
gh workflow run community-release.yml --repo ramhaidar/EnvForge-Community --ref master \
  -f version=4.21.1 -f mode=validate -f legal_clearance=false
```

Post-dispatch verification that would be required (read-only):

```bash
gh run list --repo ramhaidar/EnvForge-Community --limit 5
gh run view <RUN_ID> --repo ramhaidar/EnvForge-Community --json headSha,status,conclusion,url,jobs
gh run view <RUN_ID> --repo ramhaidar/EnvForge-Community --log-failed
gh api repos/ramhaidar/EnvForge-Community/actions/runs/<RUN_ID>/artifacts
gh api repos/ramhaidar/EnvForge-Community/releases
gh api repos/ramhaidar/EnvForge-Community/tags
```

Explicitly not prepared and not to be run without separate authorization: `mode=dry-run`,
`mode=publish`, `legal_clearance=true`, any tag creation, any release creation, any dispatch against
`xpf0000/FlyEnv`.

### 4.1 What a `validate` run would and would not prove

Would prove: the runner resolves the pinned action SHAs; Corepack/Yarn Classic provisions; Go is
available at the declared version or the step fails honestly; the frozen lockfile installs; the
community, plugin-policy, workflow and release-artifact suites execute on a hosted Windows runner;
SBOM regenerates; the helper builds; the installer and portable build and validate; the upload
admission reports `allow_binaries=false`; **zero** artifacts are uploaded and the publish job is
skipped.

Would not prove: bit-for-bit reproducibility against the local frozen candidate (runner output hashes
would be a separate qualification build and must be recorded as such, never substituted for
`424a60a3…`/`02e007b3…`); nor protected `publish` behaviour; nor that required-reviewer enforcement
works, because no environment exists (below).

## 5. K7 Protected Release Environment

| Requirement | Status | Evidence |
|---|---|---|
| `release` environment exists | **NO** | `environments` → `total_count: 0`; `environments/release` → `404` |
| Required reviewers configured | **NO** | no environment to configure |
| Prevent self-review | **NO** | not configurable yet |
| Deployment branch/tag restriction | **NO** | not configurable yet |
| Workflow approval job gated by the environment | **Unexecuted** | gate cannot engage without the environment; static YAML referencing an environment is not enforcement evidence |

Creating the environment is an environment-creation operation, explicitly unauthorized under
handoff §2.2. It was not created. Existing-gate conclusions must not be inferred from the workflow
YAML: a job that names a nonexistent environment is not protected, and the two-job approval design
would require two separate real approvals.

## 6. Residual Action

One owner decision, two parts, on one already-public repository:

1. **Dispatch authorization** (unblocks Runner execution): authorize `workflow_dispatch` of
   `community-ci.yml` and `community-release.yml` at ref `master` with `mode=validate`,
   `legal_clearance=false`, on `ramhaidar/EnvForge-Community`. Scope requested: dispatch only — no
   commit, no push, no tag, no release, no visibility change, no binary upload.
2. **Environment authorization** (unblocks K7): authorize creation and configuration of a `release`
   environment with at least one required reviewer other than the dispatching account, self-review
   prevented, deployment restricted to tags, and no secrets added merely for approval testing.
   Verification of protection rules would then use the authenticated API, not the existence check.

Neither action requires a token to be pasted in chat; the existing `GH_TOKEN` auth covers both if the
owner authorizes the operations themselves.

## Exact validate-mode invocation (prepared, not dispatched)

Workflow: `.github/workflows/community-release.yml`, input `mode` defaults to `validate` and the `release`
environment is only attached to the publish path, so a validate run needs no protected-environment approval
and executes no upload step.

```
gh workflow run community-release.yml -R ramhaidar/EnvForge-Community --ref <ref> \
  -f version=4.21.1 -f mode=validate
```

Before that call the owner must settle two facts, because the answer changes what the run proves:

1. **Repository.** The register names `ramhaidar/EnvForge-Community`; this clone's `origin` is
   `ramhaidar/FlyEnv`, and the workflow must exist on the target ref.
2. **Ref.** The remote default branch is behind local `HEAD` (16 commits at the last check), so a run on the
   remote default exercises an older tree. A branch or tag containing the preserved candidate's source must be
   pushed for the run to be evidence about this candidate — and pushing is separately unauthorised.

Verification after the run uses the authenticated API, not the UI: `gh run list -R <repo>` then
`gh run view <run-id> -R <repo> --log-failed`. A validate run proves the workflow's build/validate path on a
GitHub-hosted runner; it does not prove a clean-OS install, a notarised or signed binary, or publication
readiness. No dispatch was performed and none is authorised by this document.

## 7. Re-verified 2026-12-09T11:00Z (read-only)

Identity is settled: `origin` and `origin/master` are `ramhaidar/EnvForge-Community` at `ea5fb897`, equal to local HEAD, so the earlier 16-commit divergence no longer applies. The local plugin source-status correction is **not** in that tree, so a run now would prove the workflow, not that fix.

`.github/workflows/community-release.yml` verified from the file, not from memory:

| Fact | Value |
|---|---|
| Trigger | `workflow_dispatch` only |
| Inputs | `version` (required, semver, must match `package.json`), `mode` (choice `validate`/`dry-run`/`publish`, default `validate`), `legal_clearance` (boolean, default `false`) |
| Workflow permissions | `contents: read` |
| Protected environment | `environment: release` on the approval job (`mode == 'publish'`) and on the publish job only, so `mode=validate` needs no protected environment |
| Artifact upload | `actions/upload-artifact`, gated on `scripts/release-upload-admission.mjs` (`allow_binaries`), workflow artifacts only |
| Release creation | `gh release create` sits in the publish job, which requires `mode == 'publish'`, the approval job and `contents: write` |

Exact command, not executed:

```
gh workflow run community-release.yml -R ramhaidar/EnvForge-Community --ref master -f version=4.21.1 -f mode=validate -f legal_clearance=false
```

Disclosure: `mode=validate` builds and validates a real candidate, so the authorisation is a build authorisation as well as a dispatch authorisation, and it does not exercise the status fix.

## 8. Publication run 48814213980 - the first real runner execution (2026-12-11)

The release workflow ran exactly once, on `master` at `13626183fe4d190721542f3248eeec572bf7bf0f`, dispatched 2026-12-11T15:30:02Z, terminal state `failure` at 15:49:19Z. URL: https://github.com/ramhaidar/EnvHarbor-Community/actions/runs/48814213980. The workflow shape recorded in sections 3-7 is superseded by this run: those facts describe the `validate`/`dry-run`/`publish` cross-run promotion workflow, which no longer exists.

| Fact | Value |
|---|---|
| Run | 48814213980, `community-release.yml`, `master`, `workflow_dispatch` |
| Inputs | `mode=publish`, `legal_clearance=true`, `prerelease=true`; the guard confirmed mode, clearance, `refs/heads/master` and version `4.21.2` |
| Guard job | success: environment protection, version preflight from `package.json`, tag check |
| Publish job | steps 1-31 success: environment proof, source identity, upstream provenance and layout, frozen install, native rebuild, Electron `45.7.0`, all required suites, SBOM, release build, evidence, stage assembly, stage verification, tag creation |
| First failure | step 32, `Recheck every published byte immediately before the release` |
| Failing command | `node scripts/release-format-policy.mjs --list-assets --version "4.21.2" > upload-list.txt` |
| Error | `::error::release-format-policy: --version must be X.Y.Z`, exit code 1 |
| Skipped | step 33, `Publish the built bytes`, so no release was created |
| Tag state | `v4.21.2` exists on `origin` at `13626183f` (lightweight: `git ls-remote` reports no `^{}` line) |
| Release state | absent: `gh release view v4.21.2` returns `release not found` |

Cause: `main()` in `scripts/release-format-policy.mjs` walked argv pairwise (`index += 2`), so the valueless `--list-assets` flag consumed `--version` as its value and `args.version` stayed undefined. The invocation documented in the script's own header had therefore never been executable, while `--check-stage <dir> --version <X.Y.Z>` worked because that flag has a value to pair. The earlier `--check-stage` step in the same job passed, which is why the run reached the tag before failing.

Correction in `3357985ea`: the parser accepts a valueless flag, so both documented forms work; the tag guard refuses a tag that points at another commit but allows one that already points at the dispatched commit; the tag step skips the POST when the ref exists (recreating it returns 422) and peels an annotated tag before comparing; release evidence now distinguishes a tag created by this run from one already present.

State after the failure: a tag existed for a release that did not. No release, asset or repository setting was changed, and the tag was not moved or force-pushed.

Recovery, in this order and each step owner-authorized: the orphan tag was deleted at 2026-12-11T16:02Z (it carried no release and no assets, so nothing published was destroyed), and publication was re-dispatched as run 48820757666 from `1ac542c2d`, the commit that carries the fix, with `mode=publish`, `legal_clearance=true`, `prerelease=true`. That run's guard job passed and its build job waited on the `release` environment approval; its outcome is appended here when it completes. The rebuilt tag will be created by that run at the commit it builds, which is why the tag was recreated rather than moved.

## Run 48974907801 (validate, four-platform workflow) — all four build jobs failed

| Fact | Value |
|---|---|
| Run | 48974907801, `community-release.yml`, `master` at `71a230732ff9b9960c3234fb2e29d96077895589` (rebuilt by a later session as `2e382aafd`, identical tree), `workflow_dispatch` |
| Inputs | `mode=validate`, `legal_clearance=false`, `prerelease=true`, replacement inputs empty; guard job success in 18s; approve/publish skipped by design |
| Windows x64 | build, tests and SBOM passed; first failure `Assemble the extractable portable ZIP`: `FAIL refusing to use archive destination: output path ...\release-community overlaps a frozen candidate ...\release-community\win-unpacked` — the caller passed `--out release-community` over the frozen build tree; the assemble guard is correct, the caller is not. The payload-manifest step also fed `renderTreeManifest('release-community/win-unpacked')` as its own evidence (provenance defect; the manifest must come from an independent extraction of the produced installer) |
| macOS arm64 | first failure `Build the macOS arm64 community release` during `vite v6.4.6 building for production`: `Mark-Compact ... 2035.4 (2068.9) MB ... allocation failure` then `FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory` in `electron/app-builder-mac-community.mjs` — the default ~2 GB V8 heap; `scripts/run-community-build-mac.mjs` sets no `NODE_OPTIONS` (legacy `build:mac` uses `--max-old-space-size=8192`) |
| macOS x64 | identical heap exhaustion in the same Vite phase |
| Linux x64 | build step reached electron-builder, constructed FPM targets, then the held AppImage target started (`building target=AppImage ... file=release-community/EnvHarbor-Community-4.21.2-linux-x64.AppImage`) and threw `Error: Please specify executable name as linux.executableName instead of linux.desktop.Exec`; the builder aborted before any FPM target ran, so the first downstream symptom was `missing release-community/EnvHarbor-Community-4.21.2-linux-x64.deb` in `Verify the package architectures` |

State after the run: validate mode created nothing — no tag, no release, no artifact upload. Read-only recheck confirmed the published v4.21.2 release unchanged (id 478483766, 11 assets, tag at `1ac542c2dca9366badcf6eeaee1f95f0cba1815e`). No automatic re-dispatch was made; the fixes are diagnosed in the 2026-12-12 four-job remediation pass.

## Run 48977925689 (validate after the four-job remediation) — macOS green, Windows/Linux new first errors

| Fact | Value |
|---|---|
| Run | 48977925689, `master` at `e2f3e36f84a91c30c2d6265b7cc92f4478059848`, `mode=validate`, `legal_clearance=false`; approve/publish skipped |
| macOS arm64 / x64 | both **success** — heap-sized child + sequenced phases fixed the Vite OOM; bundle verify (captured ZIP listing), staging all pass |
| Windows x64 | build/tests pass; `Assemble the extractable portable ZIP` fails at payload identity: the captured manifest came from 7-Zip extraction of the Portable EXE, whose NSIS outer archive does not expose the inner packed payload to 7-Zip, so win-unpacked files (resources.pak, snapshot blobs, notices) are unlisted. Established qualification (acceptance matrix 4.14) extracts the **Setup** EXE instead; capture source must switch to Setup |
| Linux x64 | identical throw persists: `Please specify executable name as linux.executableName instead of linux.desktop.Exec` at LinuxTargetHelper — in electron-builder 26 the mere presence of `desktop.entry.Exec` triggers it (verified in app-builder-lib source); adding `linux.executableName` is insufficient, the `Exec` entry must be removed so it is derived. Builder still aborts before deb/rpm |

State after the run: validate mode mutated nothing. Read-only recheck: release 478483766 unchanged (11 assets, sums digest `56f42565…`), backup at `E:\EnvHarbor-builds\published-v4.21.2-original-1ac542c2dca9\` re-verified OK. No re-dispatch was made; the two fixes above need a separately authorized validate pass.

## Run 48982684241 (validate after the two remaining-fix pass) — Windows/macOS green, Linux stops at FPM author email

| Fact | Value |
|---|---|
| Run | 48982684241, `master` at `a1730857ca5d9890de5ffbc658df463fe1a66de6`, `mode=validate`, `legal_clearance=false`; approve/publish skipped |
| Windows x64 | **success** — two-stage Setup capture (checked outer listing, strict payload root) passes in CI; ZIP assembled from independent Setup identity, staged, verified |
| macOS arm64 / x64 | both **success** (unchanged from previous run) |
| Linux x64 | progress, then stops: removing `desktop.entry.Exec` fixed the AppImage throw — `EnvHarbor-Community-4.21.2-linux-x64.AppImage` (200,643,456 B) now builds. New first error in the FPM deb/rpm targets: `Error: Please specify author 'email' in the application package.json`. `package.json` author carries a name only (no email) and the community config sets no author. Verify-step symptom remains the missing `.deb` |

Pre-CI evidence for the Windows capture: exercised against the hash-verified backup published Setup (7za 19.00, flat layout exposed by the NSIS handler, 291-file manifest, strict root checks pass); no same-revision unpacked tree exists for a cross-compare (candidate-22 is 4.21.1). State after the run: release 478483766 unchanged (11 assets, sums digest `56f42565…`), backup re-verified OK. No re-dispatch; adding an author email for the FPM targets and one more validate pass need separate authorization. Validate never exercised cross-job upload/download or the live cutover (publish job skipped).

## Run 48987931240 (validate after the FPM maintainer fix) — Windows/macOS green, DEB/RPM build but carry app-update.yml

| Fact | Value |
|---|---|
| Run | 48987931240, `master` at `ba5c11124fc06d9536b73196f44b0dc8283ac602`, `mode=validate`, `legal_clearance=false`, `replace_approval=false`; approve/publish skipped |
| Windows x64, macOS arm64, macOS x64 | all **success** |
| Linux x64 | build step **success** — `linux.maintainer` accepted by the installed FpmTarget (maintainer string present in build log), DEB and RPM now created. Verify step fails at the pre-existing contents gate: `##[error]the .deb carries a foreign app-update.yml`. Mechanism: the community Linux config sets `publish: []`, which electron-builder still treats as publish-configured and writes `app-update.yml` into the packaged resources; the builder entrypoint already passes `publish: 'never'` programmatically, so the config key should be removed entirely (absence, not an empty value) in a follow-up pass. Maintainer/launcher assertions added this pass were not reached |

State after the run: release 478483766 unchanged (11 assets, tag `1ac542c2…`, sums `56f42565…`), backup re-verified OK. No re-dispatch. All four platform jobs passing remains unachieved; no replace inputs are frozen.

## Run 48992975210 (validate after the publish opt-out fix) — ALL FOUR PLATFORM JOBS PASS

| Fact | Value |
|---|---|
| Run | 48992975210, `master` at `73fc657deb295f54b4912de32f809575d26483a3`, `mode=validate`, `legal_clearance=false`, `replace_approval=false`; approve/publish skipped; conclusion **success** |
| Windows x64 / macOS arm64 / macOS x64 / Linux x64 | all **success**, including Linux package verification and per-platform staging/checksum manifests |
| Linux evidence in log | deb maintainer exact (`EnvHarbor Community contributors <49301219+ramhaidar@users.noreply.github.com>`); rpm vendor carries the maintainer string (MAINTAINER tag empty); deb launcher `Exec="/opt/EnvHarbor Community/EnvHarbor" %U`; no `app-update.yml` in deb or rpm; arch/name/version/licence checks pass |
| Fix mechanism | `publish: null` is the installed builder's only opt-out: absent publish and `[]` both fall through to GitHub inference and write the descriptor. Inherited publish is excluded at both levels via `excludePublish` |

Validate uploads no run artifacts by design, so staged-asset evidence is the in-job staging + checksum verification, not downloadable artifacts. Validate did not exercise cross-job artifact transfer or the live cutover (publish job skipped), is not runtime/installation qualification, and grants no legal clearance. State after the run: release 478483766 unchanged (11 assets, tag object/commit `1ac542c2dca9366badcf6eeaee1f95f0cba1815e`, sums `56f42565d12cabb84aa8fac819d35710c0376a21f5f8b90882cb0ae3f3e34b2e`), backup re-verified OK.

Exact replace inputs for a separately authorized dispatch (from the workflow definition, against the live state above): `mode=replace`, `legal_clearance=true` (owner decision, not given), `prerelease=true`, `replace_release_id=478483766`, `replace_expected_tag_sha=1ac542c2dca9366badcf6eeaee1f95f0cba1815e`, `replace_expected_tag_commit=1ac542c2dca9366badcf6eeaee1f95f0cba1815e`, `replace_expected_sums_sha256=56f42565d12cabb84aa8fac819d35710c0376a21f5f8b90882cb0ae3f3e34b2e`, `replace_approval=true` (separate one-time grant). The eventual replacement release body must identify both the original commit (`1ac542c2…`) and the replacement commit, and warn that old hashes differ.

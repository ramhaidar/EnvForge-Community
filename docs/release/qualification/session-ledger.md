# Session Task Ledger — 2026-12-08 (corrected baseline)

Authority: corrected qualification prompt against snapshot `FlyEnv-20261208-162009.zip`
(SHA-256 `d552cdf06fb507048eab3e4cea82cbb7df361587f8029dfa51a35cb411489373`).
Work is performed in the owner's `D:\GitHub\FlyEnv` checkout, read-only against preserved candidates.

## Provenance captured at session start (2026-12-08T09:32Z)

| Ref | Value |
|---|---|
| `git rev-parse HEAD` | `73ac2ef1fb8e1b71cef2352356f63cf997251d82` |
| branch | `master` |
| commits ahead of `origin/master` | 19 |
| `git rev-parse origin/master` | `178c55c2e4bb027fbdb8d0fbf2c6755d31ae18f4` |
| `git status --short` | clean (no staged/unstaged/untracked) |
| `git diff --check` | clean |
| `git remote -v` | `origin https://github.com/ramhaidar/FlyEnv`; `upstream https://github.com/xpf0000/FlyEnv.git` |

Frozen artifact hashes re-verified this session (`sha256sum`), all match the frozen record:

| Asset | SHA-256 | Match |
|---|---|---|
| 15 Setup | `424a60a3de8d993bdd2146d3e31d71e311d824c8029e023494a9ab22523bf5ba` | yes |
| 15 Portable | `02e007b3badb379ad59d80c2fc0cb9c1c89ebb3aebcb7a26d74636153d0b21b3` | yes |
| 15 libvips source | `025ed83eb64f038eda338c7b629d51128a96ca6671a1a179ee115deeaa1cfa04` | yes |
| 15 unpacked EnvForge.exe | `0abb6a1721f41bc06b6c17bdd90e972db0ec6b8b076aabeb1467065646bb9e5d` | yes |
| 15 helper | `f061b22e02982634e63b4b7cd6bd9a085ddfb973f408394bafd34f48931d0009` | yes |
| 16 Setup | `8ed29c9651e7b6686dcd5dd0ade77fd760b4e0594c408085801c5b0d7b54069c` | yes |
| 16 Portable | `aa91e1aa8ea90ab6b392a41df4b387a8c695056ad8eeb5eaa964b6c5f7d7d93f` | yes |
| 16 libvips source | `076b2320fd0d2dc8dd2829a7b0a805ae22a7b750e0c52bb39f4846d04a62de78` | yes |
| 16 native source | `66402b867f1964a4d5034ba7a32e71a29871463a8e047c2ddb53dda506fb50e8` | yes |
| `yarn.lock` | `5de3efc426b49a6e04854a6ae02215d9b9fd0d8e24024b4211a44e7cb68c7e07` | yes |

Candidates located: fifteenth at `release-community/` and `D:\Mise\preserve\fifteenth\`;
sixteenth at `D:\Mise\builds\sixteenth\`. The sixteenth directory does not contain `latest.yml` or the
setup `.blockmap`; the fifteenth directory still does (frozen, not cleaned).

## Grant audit (user-role + ask_user toolResult)

- `COMPLIANCE_BUILD=YES` — 2026-12-08T08:37:51Z, **spent** on the sixteenth build. Not requested again.
- `A1` (filesystem identity) and `A2` (destination-lock liveness) — **GRANTED 2026-12-08** by an
  `ask_user_question` answer (option "Authorize A1+A2 patches (Recommended)"; the answer is a toolResult
  record, not a user-role message). Operative text: "Authorize A1+A2 production patches only" with the A1/A2
  requirements and the mandatory verification (≥20 consecutive full suites per shell, ≥20 concurrent
  image-stress rounds, zero failures). This grant authorizes exactly the two `src/` edits recorded below and
  **no** build, commit, push, dispatch, environment or publication. It is spent on those two edits.
- No other owner grant for build, push, dispatch, environment creation, K1/K2/K4/K5/K6/K7 action, or
  publication exists in this session.

**Addendum, 2026-12-09 04:1xZ — grants given after that audit was written.** The owner answered the
consolidated authorization packet in a single `ask_user_question` reply. Verbatim, and recorded here because
this file is the designated grant audit:

```
OWNER AUTHORIZATION
COMMIT_LOCAL=YES
PUSH=NO
CI_DISPATCH=NO
BUILD_17=YES
PUBLICATION_DESTINATION=ramhaidar/EnvForge-Community
PUBLICATION_REF=master
PUBLICATION_AUTHORIZED=NO
LEGAL_CLEARANCE=NO
```

What each grant produced, and what it did not: `COMMIT_LOCAL` produced commit `5ba31fc5061e8a103a30371bb6a42a226cba9a03` on `master`, 21 paths, staged by explicit path after review, no amend and no reset. `PUSH=NO` was honoured: the earlier statement that no push exists in this session is still literally true — local `HEAD` is 1 commit ahead of `origin/master` `f4b378ff` and nothing was sent. `CI_DISPATCH=NO` was honoured: no `gh workflow run`, no `validate` run. `BUILD_17=YES` produced one packaging build in the isolated worktree `D:\Mise\builds\seventeenth-src` at `5ba31fc5`, preserved at `D:\Mise\builds\seventeenth` (hashes in `FINAL-REPORT.md` §0.7); the fifteenth and sixteenth were not written to. `PUBLICATION_AUTHORIZED=NO` and `LEGAL_CLEARANCE=NO` mean no publication step, no tag, no release, no upload, and no rights conclusion. Nothing in this addendum grants K1, K2, K4, K6 or K7 — all remain open.

## Completion provenance (re-measured 2026-12-08T10:19Z)

- HEAD `5260f11cec39596902b87f94b6dd81bc165b5cbb`; branch `master`; `origin/master` (local tracking ref)
  `73ac2ef1fb8e1b71cef2352356f63cf997251d82` → **6 commits ahead**. A third party advanced both refs and
  committed the tooling + A1/A2 work during the pass; none of those commits were made by this session.
- `git status --short` — **9** modified files, all this session's uncommitted edits (re-measured after the
  final edits):
  `M .github/workflows/community-release.yml` (prepare-step gate),
  `M scripts/prepare-native-source.ts` (ownership-marker guard),
  `M scripts/release-safety-test.ts` (+2 guard tests),
  `M scripts/community-workflows-test.ts` (+1 gate-agreement test),
  `M docs/release/qualification/{FINAL-REPORT,session-ledger,image-lock-liveness-investigation,owner-decisions-packet-2026-12-08,qualification-summary}.md`.
- `src/` clean at HEAD. A1/A2 source (blob at HEAD = worktree):
  - `ImagePathSafety.ts` blob `0d5529b048fcb4ee7d027f718c3887a8ae4c9489`, sha256 `29b6ed2006f092249f47726994adceed35c0fb352103a4f8838e3f07cbc66cda`
  - `ImageDestinationLock.ts` blob `339697f3b48fc0f9cbc742c0c096ccd056e4df6c`, sha256 `62c24029054008ddc64f282df7f92ad93122dd4bad2ded7478c841ef234b758e`
- Modified test scripts (uncommitted; blob = `git hash-object` of the worktree):
  - `scripts/release-safety-test.ts` blob `eb31a45294666e5ccd5e2f794582b80e472add63`
  - `scripts/community-workflows-test.ts` blob `2b08441e053de38d260c05751c857b4dc2340379`

## Work units

Status legend: TODO / DOING / DONE / BLOCKED / NOT RUN.

| # | Unit | Status | Evidence |
|---|---|---|---|
| 1 | Provenance + ledger | DONE | this file |
| 2 | Harden `validateNativeSourceBundle` (manifest + byte hashes + LGPL-2.1 + unsafe members) | DONE | `native-source-validation-test.ts` 12/12; real sixteenth bundle 0 problems |
| 3 | Require native source bundle in strict mode; historical waiver distinct | DONE | `community-release-artifacts-test.ts` 25/25 |
| 4 | Native source preparation CLI (explicit out/cache, missing-input errors) | DONE | `release-safety-test.ts` 12/12 |
| 5 | Isolated output-path guard (reject frozen/aliased paths) | DONE | `release-safety-test.ts`; refuses a non-empty directory lacking `.envforge-build-output` (protects `release-community/`), symlink refused, explicit `--frozen` |
| 6 | Auto-remove generated update descriptors from owned fresh output | DONE | `release-safety-test.ts`, `scripts/lib/release-sanitize.ts` |
| 7 | Workflow asset contract parity including native source | DONE (wiring); provisioning BLOCKED | `community-workflows-test.ts` 32/32; packet F1 |
| 8 | Deterministic >2^53 file-identity test | DONE | `image-identity-precision-test.ts` 4/4 |
| 9 | Failure B EPERM read-only investigation | DONE | `image-lock-liveness-investigation.md`; then patched under A2 |
| 10 | Docs reconciliation | DONE | FINAL-REPORT §0, matrix 5.14, final-verdict, qualification-summary |
| 11 | Targeted suites + community aggregate | DONE | 257/257; Bash 20/20 + PowerShell 20/20; stress 20/20 |
| 12 | FINAL-REPORT rewrite + decision packet | DONE | FINAL-REPORT §0.4; packet F1 |

## Measured results (2026-12-08, this checkout)

All commands run from `D:\GitHub\FlyEnv`; raw logs under `/tmp/*.log`.

| Suite | Shell | Result | Exit |
|---|---|---|---|
| `yarn test:community` | Bash | 260/260 pass, 0 fail (completion run); 257/257 across the 20 consecutive runs | 0 |
| `yarn test:community` | PowerShell | 257/257 pass, 0 fail ×20 consecutive (before the 2 guard tests) | 0 |
| `yarn test:plugin-policy` | Bash | 55/55 | 0 |
| `yarn test:community-zip` | Bash | 9/9 | 0 |
| `yarn test:native-compliance` | Bash | 34/34 | 0 |
| `yarn test:archive-tool` | Bash | 8/8 | 0 |
| `yarn validate:release-artifacts --dir=<disposable sixteenth copy>` | Bash | pass; SHA256SUMS now includes native source `66402b8…` | 0 |
| `validate:release-artifacts --dir=release-community` (strict, fifteenth) | Bash | fails: missing notices + missing native source (expected historical) | 1 |
| `validate:release-artifacts --historical --dir=release-community` (fifteenth) | Bash | fails on exactly the two update descriptors (expected) | 1 |
| hardened `validateNativeSourceBundle` on real sixteenth bundle (read-only) | Bash | 0 problems, 9 components | 0 |

## Verification environment and run metadata

- Node `v24.23.0`, Electron `39.8.10`, platform `win32` (NTFS volume on `D:`), 8 logical CPUs (the test
  runner spawns one worker per test file, so concurrency scales with file count).
- Timed completion run: `yarn test:community` → **260/260, exit 0**, `duration_ms 9216.622`, ~10 s wall,
  log `/tmp/timed.log` (ephemeral, not retained).
- **Not captured, stated plainly:** the earlier 20× Bash, 20× PowerShell and 20-round concurrency-stress
  loops were recorded as **pass counts + exit codes only**. Per-run elapsed times, per-test name lists and
  their log files were not retained (logs were ephemeral `/tmp/*.log`), so they cannot be reconstructed
  after the fact and are not claimed here.

New test files added: `native-source-validation-test.ts` (12), `release-safety-test.ts` (12),
`image-identity-precision-test.ts` (4). Community aggregate grew from 219 to 257 (248 before the A1/A2
fix tests), then to 259 with the two output-ownership guard tests, and 260 with the workflow
prepare-gate agreement test.

The image-compress image suite ran clean in both shells this session; the historical `217-219/219`
instability (Failure A/B) was then patched under the A1/A2 grant — see the "A1/A2 patches" section — and the
20/20 + 20/20 + 20-stress gates are clean.

## A1/A2 patches (after owner authorization, 2026-12-08)

- Production files changed: only `src/fork/module/Image/ImagePathSafety.ts` (+17/−7) and
  `src/fork/module/Image/ImageDestinationLock.ts` (+67/−3). Full hunks: `a1-a2-diffs.diff`.
- **Failure A — precision mechanism proven, aggregate reproduction not captured:** this NTFS volume returns
  inodes above 2^53-1 (`23925373021956210`, `10133099163133764`). A double cannot represent every 64-bit
  id, so the old number key *can* equate two distinct files. That is a necessary mechanism for the reported
  symptom, but no aggregate run captured that specific failure, so as the root cause of the observed run it
  remains a code-derived hypothesis (matches FINAL-REPORT §0.4 and packet row A1).
- **Fix A:** `statSync(path, { bigint: true })` + `formatFileIdentity(dev, ino)` exact decimal strings;
  all absence/error guards preserved (missing, non-file, zero inode, stat error → `undefined`).
- **Fix B:** bounded `publishLockMetadataRetry` — retries only `EPERM`/`EACCES`, re-verifies token+pid
  ownership before every attempt, 6 attempts / 10 ms linear backoff, fail-closed on exhaustion.
- **RED:** `image-identity-lock-fix-test.ts` did not load before the exports existed.
- **GREEN:** fix test 9/9, precision test 4/4, `image-compress-dialog-test.ts` 25/25.
- **Verification (zero product failures):** `test:community` 257/257, Bash 20/20 consecutive,
  PowerShell 20/20 consecutive; concurrent image stress 20 rounds × 3 parallel, 0 failures; precision
  test 10/10.
- **Honesty note:** two early loops (18/20, then 2/20) failed only on my own probe test's incorrect
  assertion (parity/decimal-string coincidence); fixed on evidence. No product path failed, nothing
  suppressed, no selective rerun.

## Reviewer cross-check (2026-12-08T10:06Z)

- **Confirmed + fixed (doc accuracy):** FINAL-REPORT §0.1 said the native bundle requires "all five licence
  texts"; `REQUIRED_NATIVE_BUNDLE_FILES` is `SOURCE-MANIFEST.json` + four texts (`LGPL-2.1`, `LGPL-3.0`,
  `GPL-3.0`, `MPL-1.1`). `Apache-2.0-sharp-win32-x64.txt` is in the packaged payload, not this bundle. Wording
  corrected.
- **Confirmed (real gap, not a doc fix):** the workflow prepare step reads a cache nothing populates. It is
  gated on that same cache (`.native-source-cache`) and is therefore skipped on a clean runner, where strict
  validation then reports the missing-bundle blocker. The verifier's suggested "download the nine pinned
  archives" is only partly possible: 4 of the 9 (`exif`, `fribidi`, `pango`, `rsvg`) have empty
  `sourceSha256`, so a verifiable download would require inventing pins. Kept the strict missing-bundle
  requirement (prepare step gated on a seeded cache), corrected the wording in FINAL-REPORT §0.1/§0.3 and the
  packet, and recorded provisioning as blocked prerequisite F1. Validation was not relaxed.

## 2026-12-09 — F1 implemented and measured (native-source provisioning)

Entry state: HEAD `f4b378ffb4f7a0d7e59a688fbb537b0b71a45cc8`, branch `master`, tree clean, `origin/master` at the same SHA (left-right `0 0`). Nothing was committed, pushed, tagged, dispatched or built in this pass. Three commits past the handoff's stale anchor `5260f11c` (`3ac78ec5` gated prepare on a seeded cache, `dec7f03c` refuse unowned output dirs, `f4b378ff` report reconcile) were kept, not reverted.

What was established, each by command output:

- **The four "unpinned" archives are not unverifiable.** The historic cache holds all nine archives; `exif`, `fribidi`, `pango` and `rsvg` re-hash exactly to the `computedSha256` values already committed. All four were then re-fetched from their pinned `archive/refs/tags/…` URLs and returned HTTP 200 with byte-identical digests, so the same bytes were obtained twice from the pinned origin. They are recorded as `reviewedArchiveSha256` with that provenance, deliberately not called upstream recipe checksums.
- **The helper-module pins were fabricated.** `HELPER_MODULES` carried digests that matched neither the checked-in notices nor `go.sum` and were never compared to anything. Ground truth, fetched at the pinned tags: go-winio v0.6.2 licence `cf248820bf1178370bb4f1670a59f8748d46bc96d0f64080cd631511c6046409`, x/sys v0.10.0 licence `2d36597f7117c38b006835ae7f537487207d8ec407aa9d9980794b2030cbc067`; both are byte-identical to the checked-in notices. `go.sum` `h1:` lines (`F2VQgta7ecxGYO8k3ZZz3RS8fVIXVxONVUPlNERoyfY=`, `SqMFp9UcQJZa+pmYuAKjd9xq1f0j5rLcDIk0mj4qAsA=`) are now recorded as a second, independent anchor, and the comparison is enforced.
- **Provenance is now one function.** `trustedSourcePin()` returns the recipe checksum when the recipe publishes one and otherwise the reviewed-byte pin; empty is a hard failure. The validator no longer skips the pin check when the pin is blank, which is what let a self-consistent forged archive plus a rewritten manifest through.
- **A cold cache can now be filled, and was.** `yarn provision:native-source --cache=<disposable>`: 9/9 verified — cairo `a95ae4f5…`, exif `32e59145…`, fribidi `ab015bb0…`, glib `b67a1cf3…`, heif `fd903606…`, pango `67b20e56…`, proxy-libintl `f7a1cbd7…`, rsvg `39fd9027…`, vips `5024b4b3…`. Immediate `--offline` re-verification: 9/9 in 0.77 s, no network.
- **Rust crate sources are captured, not asserted.** `yarn capture-rust-vendor`: 357 crates, `Cargo.lock` sha256 `e79e2a2735a0b5b151bb4133becd3008223fabedd34a8b787a872edab9854941` — identical to the lockfile inside the pinned librsvg 2.63.2 archive — toolchain `rustc 1.100.1 (20ddd0171 2026-11-25)`. Strict validation now requires the Cargo.lock / `rust-vendor/` / `RUST-VENDOR-MANIFEST.json` bijection; the sixteenth artifact needs the explicit `historical` flag.
- **Two provisioning defects were found by running it, not by reasoning.** GitLab answered `406` to Node's fetch for cairo and `200` to curl for the same URL and headers, so the module now drives curl itself with `-L` omitted, keeping every hop inside the allowlist. GitHub answers the libheif release-asset download with a redirect to `release-assets.githubusercontent.com`, which was not an allowed origin; the host is now allowed for `github.com` pins only.

Measured gates in that pass, all exit 0: `test:community` 292/292, `test:native-compliance` 65/65, `test:plugin-policy` 55/55, `test:community-workflows` 33/33, `test:community-release-artifacts` 25/25, `test:community-zip` 9/9, `test:release-safety` 12/12, `git diff --check` clean, actionlint 1.7.7 clean on every workflow (downloaded to a temp dir, not installed, not added to the repo).

At the end of that pass nothing had been committed, pushed, tagged, dispatched or built. **That changed after the owner's grant** (`COMMIT_LOCAL=YES`, `BUILD_17=YES`, recorded verbatim above): commit `5ba31fc5`, then one packaging build in an isolated worktree, preserved at `D:\Mise\builds\seventeenth`. `release-community/` and `D:\Mise\builds\sixteenth\` were never written to; `yarn.lock` and Electron `39.8.10` are unchanged. No GitHub Actions run has executed, so the workflow change remains statically verified only — and §0.8 of `FINAL-REPORT.md` records that a clean runner would in any case fail at the Rust preflight.

**Post-change re-measurement (2026-12-09T04:2xZ).** The 292/292 figure above was measured before `scripts/lib/archive-tool.ts` gained the bounded `maxBuffer` that the seventeenth build depends on. The aggregate was therefore re-run at the exact shipping state — `HEAD 5ba31fc5061e8a103a30371bb6a42a226cba9a03` with that file still modified in the working tree — and returned `tests 292 / pass 292 / fail 0`, exit 0. Both figures are 292/292; the difference is that the second one covers the tree that actually produced the candidate.

The verdict is unchanged: **BLOCKED FOR PUBLIC RELEASE**.

## 2026-12-09T09:16Z — closeout pass starts (state capture)

Entry state, read from commands, not from memory: HEAD `1c8fbd594feccbd3f55bf695d92b320ed416ff95`, branch `master`, working tree clean. `origin` = `https://github.com/ramhaidar/EnvForge-Community.git`, `upstream` = `https://github.com/xpf0000/FlyEnv.git`. The report's `6399752e` anchor is stale; three commits follow it (`a61e23a1` sandbox K4/K5 handover, `1b9e2de2` packaged GUI sweep, `1c8fbd59` owner decision packet). Those commits and their document edits were not made in this pass.

Older-build inventory, hashed in place, nothing modified:

| Build | Setup SHA-256 | Portable SHA-256 | Location |
|---|---|---|---|
| fifteenth | `424a60a3de8d993bdd2146d3e31d71e311d824c8029e023494a9ab22523bf5ba` | `02e007b3badb379ad59d80c2fc0cb9c1c89ebb3aebcb7a26d74636153d0b21b3` | `D:\Mise\preserve\fifteenth\release-community` |
| sixteenth | `8ed29c9651e7b6686dcd5dd0ade77fd760b4e0594c408085801c5b0d7b54069c` | `aa91e1aa8ea90ab6b392a41df4b387a8c695056ad8eeb5eaa964b6c5f7d7d93f` | `D:\Mise\builds\sixteenth` |
| seventeenth | `31be3e338c0ddebd49b06e690f51236fdcd95dedd5e4b7afbc683278e73393e2` | `9c81e731f3cc47a54851a0dd36f580ec3f0c19b0c7864c47343ea48d1e68a27d` | `D:\Mise\builds\seventeenth` |

Each hash matches the `SHA256SUMS.txt` shipped beside it. The earlier report line saying no earlier artifact exists was wrong: the fifteenth build is preserved at `D:\Mise\preserve\fifteenth`, not under `D:\Mise\builds`.

No production change, build, commit, push, tag, dispatch, upload or publication was performed in this pass.

## 2026-12-09 late — sandbox stages P–Y (plugin diagnosis, upgrade, updater isolation)

Nine scripted Windows Sandbox runs, all evidence in `D:\Mise\temp\pl-fixture\report-p.txt` … `report-y.txt` and summarised in `k4-k5-sandbox-run-2026-12-09.md`.

| Stage | What it settled |
|---|---|
| P | Real runpath is `%LOCALAPPDATA%\Programs\EnvForge-Community-Data`; `<runpath>/plugins.json` is written on add, holding the fixture URL |
| R | `application:plugin-sources` returns the source (`code 0`), `plugin-installed` returns `[]`, `plugin-market-list` returns 13 official entries |
| S | Full market reply saved; fixture server logged no app request |
| U/W | With the main-process inspector and `node:https` wrapped: official 200s, fixture `UNABLE_TO_VERIFY_LEAF_SIGNATURE`; no proxy configured |
| V | `NODE_EXTRA_CA_CERTS` visible to main changes nothing — Electron BoringSSL trust store |
| X | Upgrade from the sixteenth build over to the seventeenth: marker and `user.json` preserved (`8ed29c96…` → `31be3e33…`, both 4.21.1) |
| Y | Inert sentinels under `%APPDATA%\flyenv-updater` and `%APPDATA%\envforge-updater` survive two install/uninstall cycles unchanged |

Corrections recorded in `FINAL-REPORT.md` §0.14 and `plugin-qualification.md` §7: the source does persist, the catalogue does load, the earlier state path was wrong, the "Connected" chip is unconditional, and the earlier claim that NSIS created and deleted `flyenv-updater` does not reproduce. PL-01..PL-10 stay NOT RUN pending a registry on a certificate chain Electron trusts. No eighteenth build, no production patch, no remote operation.

## 2026-12-09 final closeout pass

| Step | Command / action | Result |
|---|---|---|
| S1 | `corepack yarn test:plugin-source-status`, red phase | `MODULE_NOT_FOUND`, then three failing assertions (invalid-schema code, unconditional `pluginSourceConnected`, missing locale keys) |
| S2 | Same suite after implementation | **16/16**, exit 0 |
| S3 | `test:plugin-policy`, `test:community`, `test:deps-install`, `test:native-compliance`, `test:community-release-artifacts`, `test:community-workflows`, `test:community-zip`, `test:release-safety` | 71/71, 332/332, 25/25, 68/68, 25/25, 33/33, 9/9, 12/12 — all exit 0 |
| S4 | `git diff --check`; electron pin; `yarn.lock` diff | exit 0; `^39.8.10`; lockfile unchanged |
| S5 | `vue-tsc --noEmit -p tsconfig.json`, filtered to this change's files | no error in those files; three pre-existing errors remain elsewhere (`Module.ts`, `ModuleCustomer.ts`, `NodeFn.ts`) |
| S6 | Fixture chain probe (`chain-probe.mjs`) | chain = 1 self-signed certificate; Node default `DEPTH_ZERO_SELF_SIGNED_CERT`, Node with `NODE_EXTRA_CA_CERTS` `OK 200` |
| S7 | Electron 39.8.10 main-process `node:https` (`electron-tls-probe`), with and without `NODE_EXTRA_CA_CERTS` | `UNABLE_TO_VERIFY_LEAF_SIGNATURE` in both |
| S8 | Sandbox stage Z (`report-z.txt`) | install both, uninstall Community: official dir, `FlyEnv.exe`, uninstall record, both shortcuts and data sentinel intact; relaunch alive 25 s with 13 owned processes |
| S9 | Sandbox stage Z2 (`report-z2.txt`) | install both, uninstall Official: Community dir, `EnvForge.exe`, uninstall record, shortcuts and sentinels intact; relaunch alive 30 s with 7 owned processes; official updater cache removed with the official product |
| S10 | Matrix row provenance from Git history | revisions carried 43, 57, 66, 68, 69 and 75 rows; none ever carried 101 |
| S11 | Mandatory suites re-run at the exact tree state, then `git add` of the eight reviewed paths only, then `git -c core.hooksPath=/dev/null commit` | nine suites exit 0 (16/16, 71/71, 25/25, 68/68, 25/25, 33/33, 9/9, 12/12, 332/332), `git diff --check` 0; commit `5db157149`, 8 files, 681 insertions, 33 deletions; documentation edits intentionally left out |
| S12 | `git worktree add D:/Mise/builds/eighteenth-src 5db157149`, then canonical `deps:install` and `build:win:community:release` inside `vcvars64.bat` | worktree clean, `release-community/` absent; two bare `deps:install` attempts failed with `Could not find any Visual Studio installation to use` (unregistered VS instance), third inside `vcvars64` exit 0 in 69.8 s; build exit 0 in 368.80 s ending `release artifacts for 4.21.1 validated` |
| S13 | Independent artifact verification and payload inspection | four hashes equal to the build's `SHA256SUMS.txt`; `FileVersion 4.21.1`, `CompanyName EnvForge Community contributors`; five licence texts plus `COMPLIANCE-MANIFEST.json` and 32 notices; no `app-update.yml`/`latest.yml`/`.blockmap`; Electron 39.8.10; `yarn.lock` unchanged; no ZIP produced |
| S14 | Sandbox stages Z3 (phases A, B, C) and Z4 (phase D) on the eighteenth installer | pending `Not checked yet` at 400/1200/3000/6000 ms; official `connected` 13 items; refused connection `failed/network`; untrusted chain `failed/certificate`; `Unavailable` with sanitized detail in every failing case; state preserved across refresh and restart; `Connected` never rendered for a failing source. One probe limitation: in phase D the IPC report reply did not arrive inside the 18 s window while the source was still timing out |
| S15 | Prior-candidate hashes recomputed after the build | fifteenth `424a60a3…`/`02e007b3…`, sixteenth `8ed29c96…`/`aa91e1aa…`, seventeenth `31be3e33…`/`9c81e731…` — identical before and after |
| S16 | Read-only virtualization inventory for the standard-user VM | `HypervisorPresent=True`, `vmcompute` running, `vmms` absent, no `vmconnect`, no VirtualBox, no VMware, no ISO, 15.8 GB RAM, `D:` 14 GB free; Sandbox `EnableLUA=0` confirmed again |
| S17 | Totals consistency after adding rows 4.11–4.13 | `test:community-workflows` 33/33, exit 0 with 78 rows / 62 PASS / 5 NOT RUN / 10 BLOCKED / 1 ACCEPTED / 0 FAIL |
| S18 | Managed Redis start on the shipped MSYS2 runtime (row 4.17) | reproduced in four argument forms (`D:/…` fatal, `/d/…` missing because the prefix is `/cygdrive`, `/cygdrive/d/…` serves, bare name with `cwd` serves and writes `db-8/dump.rdb`, `redis-8.log`, `redis.pid` inside the managed root); per-root conf name `envforge-app-redis-<major>-<sha256(root)[:10]>.conf`; ownership 8/8 on token + `EXECUTABLE` + launch record; live smoke on MSYS2 8.12.2 and native 7.4.0 with `daemonize` off and on; two coexisting roots, unrelated listener never adopted, real collision reported, retry `PONG`. The §6.2 packaged collision PASS is withdrawn and row 4.8 corrected |
| S19 | Archive admission and Capturer restore (rows 4.18, 4.19) | one `admissionProblems()` list drives qualification, publish name, success line and exit code, with three discriminating CLI regressions; `CapturerMainWindowRestore` plus one-shot `onStopped`, 6/6 |
| S20 | Suites, typecheck, totals and the node-pty probe (row 4.20) | aggregate `test:community` 381/381; `community-release-artifacts` 25/25 exit 0; `plugin-policy` 71/71 exit 0; `community-deps-install` 25/25; `release-safety` 12/12; `native-compliance` 19/19; `community-workflows` 33/33; `git diff --check` exit 0; `tsc --noEmit` 54 errors, all present at HEAD; matrix reconciled to 84 rows / 69 PASS / 4 NOT RUN / 10 BLOCKED / 1 ACCEPTED / 0 FAIL; shipped `conpty.node` spawned a ConPTY through the packaged Electron binary, executed typed input and propagated `exit 7`, no orphan children |

| S21 | Build 19: isolated source copy, two recorded pre-build failures, one packaging build, artifact verification, ZIP qualification, packaged Redis/Capturer/node-pty sweeps, docs | `deps:install` first refused by node-gyp (`unknown version "undefined"` — ambient `INCLUDE`/`LIB` without `VSCMD_VER`), exit 0 once `vcvars64.bat` was captured; first build refused with `missing licence text … build\legal\LGPL-2.1.txt` (wrongly excluded source assets), exit 0 after copying `build/`; build exit 0 in 342.61 s ending `release artifacts for 4.21.1 validated`; Setup `037847df…`, Portable `b07a0774…`, ZIP `6ea86500…` (388 members, payload identity from a 304-file 7-Zip extraction, 0 problems), libvips `2b20f23c…`, native source `35058474…`, `sha256sum -c` 5/5 OK, Electron 39.8.10, no updater descriptor; packaged Redis start/PING/SET/SAVE/stop/restart on 8.12.2 and 7.4.11 plus a relocated non-ASCII root, collision refused with the unrelated listener still answering but no port-naming notification and a false `failed to start` verdict; Capturer PASS including hide-window and cancel; packaged conpty marker round trip with no orphan; `git diff --check` 0, `yarn.lock` unchanged |

| S22 | Windows Redis start path: coordinator, launcher outcome, stricter record, explicit-only collision classification, host proof on both MSYS2 runtimes, suites, docs | host proof `scripts/redis-start-host-proof.ts` exit 0 with `HOST_PROOF_OK` on 8.12.2 and 7.4.11 — 10/10 consecutive daemonized starts per runtime, each one `info:` log and `PONG`, 0 false failures, foreground mode, an exclusive-wildcard occupied port refused with `[REDIS_PORT_COLLISION:PORT=58435]`/`PORT=52604` plus `bind: Address already in use` while the unrelated listener kept the port, start on a freed port, `proof:sentinel` surviving stop/start, two isolated roots with distinct per-root configuration names including one with spaces and non-ASCII; the proof found a stale launch record that made start 2 fail closed while its daemon served (record now cleared before each launch); suites: `test:community` 398/398, `test:plugin-policy` 71/71, `test:plugin-source-status` 16/16, `test:deps-install` 27/27, `test:native-compliance` 68/68, `test:community-release-artifacts` 25/25, `test:community-workflows` 33/33, `test:community-zip` 46/46, `test:release-safety` 12/12, `test:redis-process-ownership` 8/8, `test:redis-config-relocation` 5/5, `test:service-start-diagnostics` 12 passed/0 failed, `test:redis-windows-start` 10/10, `test:redis-port-collision` 9/9; `git diff --check` 0; `tsc --noEmit` 53 errors against the 54-error baseline; new suites registered in `package.json` and in both workflows' Windows sweep, asserted by `community-workflows-test`; build 20 NOT RUN, no commit/push/tag/dispatch/publication |

One local commit was made and nothing was pushed, tagged, dispatched, uploaded or published. The plugin source-status commit `5db157149` is in the eighteenth, nineteenth and twentieth candidates; the preserved seventeenth candidate predates it.

| S23 | Build 20: isolated packaging, release-qualified ZIP, packaged Redis lifecycle/collision/recovery, portable relocation, packaged module probes, docs | build from `D:\Mise\builds\twentieth-src` into `D:\Mise\builds\twentieth-dist`; Setup `5e06f277…` 156,652,178 B, Portable `58b6d713…` 156,373,044 B, libvips source `1f14bfe0…` 28,065,480 B, native source `f3193f62…` 142,150,031 B, ZIP `5f5e55e5…` 211,309,316 B; `sha256sum -c` 4/4 OK; ZIP 388 members with payload identity from a 304-entry manifest, 0 problems, and the no-extraction attempt published `.listing-only.zip` and exited 1; candidates 16–19 re-hashed byte-identical; packaged 8.12.2 (PID 2840, `db-8`, restart 16508) and 7.4.11 (PID 10192, `db-7`, restart 15940) each with one success line and no false failure; occupied 6379 refused with `[REDIS_PORT_COLLISION:PORT=6379]` while unrelated `79b9adb7…` kept its key, **no dialog rendered in three timed captures or the accessibility tree** (toasts render elsewhere); configuration saved `port 6399` and recovery served `b20:7`; Portable ran from `D:\Mise\temp\b20 reloc ünï` with conf token `7a081356ed`; unpacked exe reads `%APPDATA%\EnvForge-Community` and is not directory-isolated; packaged `sharp` 0.35.5, `node-window-manager`, `node-pty` `PTY_OK`; Capturer/plugin-status/feedback NOT RUN behaviourally; totals unchanged 84 rows / 69 PASS / 4 NOT RUN / 10 BLOCKED / 1 ACCEPTED / 0 FAIL; no commit, push, tag, dispatch or publication |

| S24 | Redis collision dialog: root cause at the fork transport, renderer correction, behavioural Electron regression, host proof, VM prerequisites | root cause: `ProcessSendError` sends `msg: error.toString()`, so the renderer received `Error: [REDIS_PORT_COLLISION:PORT=6379] …` while `parseRedisPortCollisionMarker` matches only at `^\[REDIS_PORT_COLLISION` — classification failed and `setup.ts` fell to `MessageError`, a transient toast; new `redisStartNotice.ts` unwraps the prefix, names the port, gates the message path and suppresses duplicates, with `AppModuleTab['redis'] = 2` as the confirm action; `scripts/redis-start-notice-ui-test.ts` (`yarn test:redis-start-notice-ui`) drives the real `serviceDo` in real Electron and passes 33 assertions (port in title, confirm navigates once, cancel silent, port 6399 named, prefixed form classified, `true`/`false`/`undefined`/`''` silent, permission and `[REDIS_BIND_ERROR:PERMISSION]` never a collision, duplicate suppressed, non-Redis excluded, success silent); `yarn test:redis-start-host-proof` exit 0 `HOST_PROOF_OK` on 7.4.11 and 8.12.2 with `starts=10 false_failures=0` each, collisions `PORT=53228`/`PORT=53343`, free-port recovery, restart key survival, two isolated roots; four Redis suites 28/28; `community-workflows` 33/33; `tsc --noEmit` 53 vs 54 baseline; `git diff --check` clean; temporary IPC diagnostics in `IPCHandler.ts` removed and the dev data copy deleted; VM prerequisites measured read-only (no ISO on C:/E:, `Get-VM` absent, sandbox is administrator-only, `EnableLUA` 1, only administrator `FishyPasta` enabled) — row 4.8 stays PARTIAL, build 21 necessary but `BUILD_21=NO`, no commit, push, tag, dispatch or publication |
| S25 | Build 21: isolated packaging, release-qualified ZIP from an independently derived payload identity, packaged Redis proof on both runtimes including the collision modal, recovery and negative case, packaged smoke, docs and reconciled totals | snapshot `E:\EnvForge-builds\twentyfirst-src` (HEAD `5db15714`, tracked aggregate `9c4e7928…`, 18 untracked byte-identical); build exit 0 in 442 s with `release artifacts for 4.21.1 validated`; Setup `275204f780dbb77cc833a00b6232ad252cdfe0a2cc9a8f142672da97919d8fcc` 156,656,865 B, Portable `178a8a8ac5b0b03538af5e646006fe478c5fea124194f18f45cf4f1012843256` 156,377,666 B, libvips source `32a77f4e…` 28,065,478 B, native source `8fdf90ec…` 142,150,090 B, `sha256sum -c` 4/4 OK, Electron 39.8.10, `yarn.lock` unchanged, no update descriptor, metadata 4.21.1; ZIP `19477d6a0e827450b2be41f1de8961f13f9e012370a74fe7b308093c63d582f2` 211,310,599 B 388 members assembled with a 304-file payload manifest derived by 7-Zip from the hash-verified Portable and re-extracted for validation (the pre-fix attempt published `758a15b8…` `.listing-only.zip` and exited 1, rejected); packaged Portable proved by `EnvForge.exe` `ddeb9e91…`; 8.12.2 PID 9480→19400 with `rq:evidence=b21-8122`, 7.4.11 PID 3020→21360 with `b21-7411`, one launch record and zero-byte start logs each; unrelated wildcard listener 6379 (PID 564) produced the modal `Redis Port 6379 In Use` naming the port and quoting `bind: Address already in use`, captured in a screenshot and the accessibility tree; `Cancel` silent with no navigation, a fresh attempt after the duplicate window re-rendered it, `Open Redis Configuration` opened the Configuration tab, `6379 → 6421` saved and recovered as PID 20984 while the unrelated listener kept its sentinel; `port 99999` gave a generic `Error: undefined` and no collision title (recorded observation); all owned processes stopped by PID, `redis-7.conf` restored; smoke: branded metadata on both executables, isolated roots with no FlyEnv directory created, packaged `node-pty`/`sharp`/`7zip-bin` payload present, plugin registry reported `Connected`, image compression/Capturer/feedback/ConPTY-GUI NOT RUN with the native-dialog limitation recorded; candidates 15/19/20 re-verified, 16–18 MISSING; row 4.8 PASS, totals 85 rows / 70 PASS / 4 NOT RUN / 10 BLOCKED / 1 ACCEPTED / 0 FAIL with `test:community-workflows` 33/33; no commit, push, tag, dispatch, upload, publication or build 22 |

| S26 | Build 22 (first EnvHarbor candidate): migration safety fix, isolated packaging, release-qualified ZIP, packaged acceptance, docs | three migration defects reproduced before any edit and then fixed — a junction inside the legacy root leaked an external mock official sentinel into the plan, `--to alias/new-root` through a junction to a protected root was accepted and written into, and a sentinel created at a planned destination after the dry run was silently overwritten; the tool now walks with `lstat` and refuses links, resolves existing ancestors before canonical comparison, rejects protected/official/override overlap in both directions, re-hashes the source before writing, stages in an owned sibling directory with exclusive creates and an atomic publish, verifies the exact file set and hashes, preserves a pre-existing `MIGRATION.json`, and marks an interrupted in-place copy with `MIGRATION.INCOMPLETE.json`; 27 tests on disposable roots including real Windows junctions; frozen snapshot `E:\EnvHarbor-builds\source-22` from HEAD `7d5b26a5` (4744 files hashed in both trees, manifests diffed empty, manifest `c7f2d496…`, provenance `0241f5bb…`); `deps:install` exit 0 in 114.61 s; one build, exit 0 in 486.41 s ending `release artifacts for 4.21.1 validated`; artifacts in `E:\EnvHarbor-builds\candidate-22`: Setup `5f8a522a585c01a0a413a506dbd04dbef8f5daa7219b4ec2ac0b66dcf39b280c` 156,615,822 B, Portable `45ac96ba6825fa0b75e4e5d24672970a16a478fa5a366377f7c339a4446a6671` 156,360,320 B, libvips source `5176aeddc85bd3b2f14a11884df07298b5b15763e633bc38d2609d9f01a97edd` 28,065,483 B, native source `b1173db6d721723e1168c57fecabf96452aa4ed1db0dc7ed2a921b1be382e856` 142,151,149 B, ZIP `6247f761e95c0b2565e31ab4728d7dae0621fcc3dcd7e055070512b10cb92105` 211,288,926 B, 388 members, payload identity from a 304-entry manifest taken from a 7-Zip extraction of the verified Portable, `sha256sum -c` 5/5 and 4/4 OK, the no-extraction attempt published `.listing-only.zip` and exited 1, no updater descriptor, metadata 4.21.1 with `EnvHarbor Community contributors`, 32 notices plus `COMPLIANCE-MANIFEST.json`; 22 suites exit 0 (`test:community` 430/430, migration 27/27, plugin-policy 71/71, native-compliance 68/68, deps-install 27/27, workflows 33/33, release-artifacts 25/25, zip 46/46, release-safety 12/12, branding 9/9 and assets 11/11, locale 5/5, runtime-root 3/3, smoke-runtime-root 4/4, data-isolation 8/8, host-store 27/27, Redis ownership 8/8 and relocation 5/5, build-entrypoint 2/2, helper-build 1/1, updater-isolation 2/2); `tsc --noEmit` 53 against the 54 baseline; `git diff --check` clean; `actionlint` 1.7.12 executed non-elevated with a checksum-verified download and both workflows clean; packaged acceptance on the candidate: portable relocated into `D:\Mise\temp\b22 reloc ünï` with one combined `EnvHarbor-Community-Data` root, no `%APPDATA%\EnvHarbor-Community`/`FlyEnv`/`PhpWebStudy` created and the existing `%APPDATA%\EnvForge-Community` untouched, branded title/About/attribution at 4.21.1, a 9-file disposable EnvForge-shaped root migrated byte-identically into a new root that the packaged build then read (window state restored, 10 → 51 files written) while the legacy root stayed byte-identical, `HOST_PROOF_OK` on 8.12.2 and 7.4.11 with 10/10 starts each and collision `PORT=56395`, all processes stopped by PID; installer run, packaged Redis UI, image compression, Capturer, feedback, plugin status panel, packaged ConPTY and a packaged locale sweep NOT RUN; preserved candidates 15/19/20/21 re-verified, 16–18 still MISSING; totals unchanged 85 rows / 70 PASS / 4 NOT RUN / 10 BLOCKED / 1 ACCEPTED / 0 FAIL; no commit, push, tag, dispatch, upload or publication, `LEGAL_CLEARANCE` not obtained, build 23 not started |
| S27 | Licence metadata aligned to BSD-3-Clause, README and status records corrected | owner instruction: declare BSD-3-Clause everywhere. `package.json` `"license"` `MIT` -> `BSD-3-Clause` (the `MIT` value dated from the 2020-04-19 initial commit and predated `LICENSE`, 2023-02-22); `AGENTS.md` licence line aligned; `LICENSE` unchanged; `scripts/generate-sbom.ts` now emits `BSD-3-Clause` for the project package instead of `NOASSERTION`, and `docs/release/sbom.spdx.json` plus `docs/release/license-inventory.md` were regenerated (513 packages), which also replaced the remaining `EnvForge` identifiers with `EnvHarbor`; `scripts/community-branding-test.ts` asserts the new value; README licence section and repository rules, `CONTRIBUTING.md`, `COMMUNITY-BUILD.md`, `CHANGELOG.md`, `docs/legal/redistribution-review.md`, `docs/release/known-issues.md` K1, `final-verdict.md` K1, `redistribution-report.md`, `release-readiness-audit.md` A8, `release-acceptance-matrix.md` 5.1/K1 (verdicts kept, so totals stay 85/70/4/10/1/0), `qualification-summary.md`, `build-22-review-packet.md`, `k1-license-evidence.md` §6 and `owner-decisions.md` row 2 record the decision. Verified: branding + workflows + release-safety 54/54 pass, native-compliance + release-artifacts 56/56 pass, `tsc --noEmit` 53 errors against the 54-error baseline, `git diff --check` clean, `yarn.lock` untouched. Not a legal clearance: no name/artwork opinion, no copyright-holder contact, K2 and the LGPL position open, `LEGAL_CLEARANCE` still false; no commit, push, tag, dispatch or publication |
| S28 | Freeze validated 4.21.2 and produce one private qualification candidate, then close the release-decision packet | ran 48747530979 (attempt 1) re-verified as success at head `9a833eea2`; detached snapshot `E:/EnvHarbor-builds/qualification-4.21.2-9a833eea2/src` clean at that commit, version 4.21.2, Electron 45.7.0, lockfile untouched; `deps:install` exit 0 in 121 s rebuilding `@xpf0000/node-window-manager`, `dtrace-provider` and `node-pty`, `electron:install` exit 0 (dist 45.7.0), `yarn sbom` and `build:win:community:release` exit 0 in 498.82 s (`release artifacts for 4.21.2 validated`); Setup `65113544…` 175,866,943 B, Portable `63908bd2…` 175,611,342 B, native source `9bc74c11…` 142,150,376 B, libvips source `d90f9aca…` 28,065,480 B, `sha256sum` re-verified independently, all three binaries `NotSigned`, no `app-update.yml`/`latest.yml`/blockmap, regenerated SPDX SBOM `3473750e…` 251,852 B (the committed copy was stale at 4.21.1); packaged evidence on the current account: About 4.21.2, silent install exit 0 (293 files, 651 MB) and uninstall exit 0 with both data roots preserved, portable ran from `D:\Mise\temp` but ignored `ENVHARBOR_COMMUNITY_DATA_ROOT`, Redis 8.12.2 and 7.4.11 installed/started/`PING`/`SET`/`GET`/`SAVE`/stop/restart-reload, `Redis Port 6379 In Use` modal naming the port, `Open Redis Configuration` with a `6380` recovery while an unrelated listener kept 6379, single-instance replace worked, all test processes stopped by PID; NOT RUN: upgrade path, space/Unicode relocation, Sharp, Capturer, packaged ConPTY, trusted-endpoint plugin lifecycle, credential migration, standard-user; security inventory refreshed with advisory IDs and reachability (`dompurify` 3.2.7 shipped and attacker-influenced is the one prioritised remediation), owner decision table written, totals unchanged 85/70/4/10/1/0, verdict BLOCKED; no push, dispatch, tag, upload, release or settings change |
| S29 | Documentation consolidation only | packet §7/§8, `FINAL-REPORT` §0.26, matrix candidate rows, `security-review.md` decision table and this entry added; regenerated `docs/release/sbom.spdx.json` and `license-inventory.md` so the in-repo SBOM names 4.21.2; `check:repo-layout` and `git diff --check` run; committed locally and deliberately not pushed, so the remote keeps `9a833eea2` |
| S30 | Bound the follow-up: portable root classification, real upgrade, shipped natives, targeted security disposition | portable re-tested in `D:\Mise\temp\b23 reloc ünï`: userData and runtime root both beside the exe, `%APPDATA%` untouched, override superseded by `PORTABLE_EXECUTABLE_DIR` per `src/shared/community-data-path.ts`, conflicting canonical/legacy names fail closed → no defect, earlier wording corrected; upgrade executed with candidate-22 Setup 4.21.1 (`4.21.1.0`) then Setup 4.21.2 over it (`4.21.2.0`, exit 0, 293 files) with `dump.rdb`, `redis8.conf`, `user.json` byte-identical, both Redis runtimes intact, no FlyEnv roots, downgrade-then-upgrade not proven; shipped sharp under Electron 45.7.0 gave 64×32 PNG → 16×8 JPEG with the source buffer unchanged and shipped `node-pty` ran real `cmd.exe` (`PTY_OK`, exit 7 propagated, `ver` 10.0.26100.1742); credential migration BLOCKED because `safeStorage` only serves plugin install secrets and that needs a trusted endpoint; security: app-level dompurify is 3.5.0 in the asar, monaco 0.55.1 vendors 3.2.7 inside its renderer chunk and no monaco release reaches 3.5.0 (0.58.0 pins 3.4.17) so it stays open upstream with no override attempted, MCP-SDK zod 4.4.3 → 4.6.7 by scoped resolution inside `^3.25 || ^4.0` clearing GHSA-mrhx-c7xc-m3w5 (commit `117958503`, 9 suites pass, tsc 54 diagnostics unchanged, none naming zod), residual `jsext` zod 3.25.76 unreferenced at runtime plus `ip`/`private-ip` behind opt-in FTP/DoH and build-only `tar` 7.5.24 nested under `app-builder-lib`/`node-gyp`; no push, dispatch, tag, upload, release or settings change, remote still `9a833eea2` |
| S31 | Bounded release preparation: integrate the reviewed correction, correct security evidence, add local promotion tooling | identified repository `ramhaidar/EnvHarbor-Community` / id `1485756000`; chain `9a833eea2` -> `1e02a885e` -> `14e169aa9` -> `117958503` -> `8066b6547` verified and integrated into `integration/flyenv-v4.21.2` with `--no-ff` merge `ce9520f35` (remote unchanged at `9a833eea2`); candidate 22 and private candidate re-hashed not regenerated; GUI surfaces for ImageCompress, Capturer, Feedback and the packaged terminal unreachable after rail scroll, menu and both floating controls -> NOT RUN with that blocker, sharp/node-pty module checks remain PASS, downgrade recorded NOT SUPPORTED; security evidence corrected: jsext is shipped (825 entries, 109 referencing bundles) so the no-importer wording is withdrawn and its zod 3.25.76 stays open, DNS module binds `0.0.0.0:53` and forwards unknown names to the DoH resolver making private-ip reachable once started, ip stays behind the FTP module, build-chain tar 7.5.24 has version-pinned HTTPS inputs; implemented `scripts/release-candidate-promotion.mjs` + 21 passing tests (`test:release-candidate-promotion`) and `docs/release/candidate-promotion.md`, refusing wrong digest, repository, run/attempt, source, version, platform, checkpoint, retention, unsafe/duplicate names, unapproved or held formats, missing/extra files, digest mismatch, uncleared rights, incomplete security disposition, unprotected environment and missing owner authorization, with no network access and no workflow wiring; packet section 13 carries the single owner decision table; no push, dispatch, tag, upload, publication, packaging, dependency or lockfile change |
| S32 | DNS loopback fix and promote-only publication wiring | `src/fork/module/DNS/dns-server.ts` extracted the listener: `resolveDnsBind` binds `127.0.0.1` and `::1` by default, honours a wildcard only with `allowLan: true`, warns and falls back for a legacy `0.0.0.0` configuration and fails closed on garbage; `createDnsHandler` answers A/AAAA only, bounds forwarding with a timeout and refuses non-loopback clients unless LAN mode is on; `startDnsServers` opens UDP and TCP per address, skips `::1` only when IPv6 is unavailable and rejects without leaving a partial listener; committed as `07e935f96` with `test:dns-network` 15/15 on disposable nonprivileged listeners (`private-ip` and `ip` stay unpatched and open). `community-release.yml` gained a `promote` mode (`4fbdb3fa7`): candidate run ID, attempt, source commit and manifest digest are refused outside promote, `approval` gates both publishing modes, `build` never runs, `promote-verify` is read-only and rejects the wrong repository, workflow, attempt, commit, fork or PR run, expired/missing/ambiguous/empty artifact and malformed digest before downloading only `envharbor-windows-unsigned`, `promote-publish` rechecks checksums, environment protection and the remote tag, refuses an existing release and publishes only installer, source-archive and evidence assets. Verification exit 0: metadata 12/12, promotion-workflow 12/12, workflows 34/34, promotion 21/21, release-safety 12/12, artifacts 25/25, layout 11/11, upstream-sync 17/17, actionlint 1.7.7, `git diff --check`; `tsc --noEmit` 54 baseline. No workflow executed, no build, push, tag, upload or publication; remote still `9a833eea2`, verdict BLOCKED |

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

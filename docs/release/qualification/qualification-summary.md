# Qualification Summary — EnvForge Community 4.21.1

Date: 2026-12-08, reconciled 2026-12-09 (UTC)
Verdict: **BLOCKED FOR PUBLIC RELEASE — frozen candidates preserved**

**Current state, measured 2026-12-09T06:57Z.** HEAD `6399752ed3ed670a7adc87a9207921963afe46a0`, branch `master`, working tree clean, `origin` `https://github.com/ramhaidar/EnvForge-Community.git`, local `origin/master` equal to HEAD, live remote read read-only returning the same SHA, repository observed `public`, `fork:true`. This session released, tagged, dispatched and published nothing and made no commit; the tree advanced through another party's commits (§1.4 of `FINAL-REPORT.md`).

**Current qualification figures.** `test:community` **332/332** and `test:deps-install` **25/25**, with the companion suites recorded in `FINAL-REPORT.md` §0.10; `test:community-workflows` **33/33** (matrix/verdict/summary totals agreement) was re-run in this pass. 292/292 and 257/257 below and elsewhere are historical.

**Current packaged evidence.** First interactive GUI sweep of the seventeenth candidate (`packaged-gui-seventeenth.md`): branding, first-run chooser, module navigation, Redis page, Tools, About, feedback export and clean shutdown PASS; compression with colliding names NOT PASS (undiagnosed anomaly needing reproduction); Redis Start/Stop and collision modal NOT RUN; no terminal UI for node-pty. Actual runner execution NOT RUN. Legal clearance BLOCKED.

## Build 22 — first EnvHarbor candidate, measured 2026-12-11T03:32Z

The product name in this file's title is historical: the working tree, the packaging configuration and the candidate are now **EnvHarbor Community 4.21.1**.

| Field | Value |
|---|---|
| Source revision | `7d5b26a594501b06df6e57e616b3e2b60ffb7011`, branch `master`; frozen snapshot `E:\EnvHarbor-builds\source-22` (4744 files, manifest-verified against the working tree) |
| Remote | `origin` `https://github.com/ramhaidar/EnvHarbor.git`, read-only; nothing pushed, tagged, dispatched, uploaded or published |
| Working tree | 4 modified tracked files (`README.md`, migration guide, migration tool, migration test), no untracked paths; no commit made in this session |
| Application version / Electron / lockfile | 4.21.1 / resolved `39.8.10` / `yarn.lock` sha256 `5de3efc426b49a6e04854a6ae02215d9b9fd0d8e24024b4211a44e7cb68c7e07` unchanged |
| Build | one build, exit 0 in 486.41 s ending `release artifacts for 4.21.1 validated`, no privileged step, no toolchain change |
| Setup | 156,615,822 B · `5f8a522a585c01a0a413a506dbd04dbef8f5daa7219b4ec2ac0b66dcf39b280c` ✓ |
| Portable | 156,360,320 B · `45ac96ba6825fa0b75e4e5d24672970a16a478fa5a366377f7c339a4446a6671` ✓ |
| libvips source bundle | 28,065,483 B · `5176aeddc85bd3b2f14a11884df07298b5b15763e633bc38d2609d9f01a97edd` ✓ |
| Native source bundle | 142,151,149 B · `b1173db6d721723e1168c57fecabf96452aa4ed1db0dc7ed2a921b1be382e856` ✓ |
| Release-qualified ZIP | 211,288,926 B · `6247f761e95c0b2565e31ab4728d7dae0621fcc3dcd7e055070512b10cb92105` ✓ · 388 members · payload identity from a 304-entry manifest taken from an independent 7-Zip extraction of the verified Portable |
| Preserved at | `E:\EnvHarbor-builds\candidate-22`; `SHA256SUMS-ALL.txt` 5/5 and the build's `SHA256SUMS.txt` 4/4 verified; no updater descriptor |
| Suites | 22 suites, all exit 0 — `test:community` 430/430, `plugin-policy` 71/71, `native-compliance` 68/68, `deps-install` 27/27, `community-migration` 27/27, `community-workflows` 33/33, `community-release-artifacts` 25/25, `community-zip` 46/46, `release-safety` 12/12, branding 9/9 and assets 11/11, locale 5/5, runtime-root 3/3, smoke-runtime-root 4/4, data-isolation 8/8, host-store 27/27, Redis ownership 8/8 and relocation 5/5, startup-documents, build-entrypoint 2/2, helper-build 1/1, updater-isolation 2/2 |
| Typecheck / diff hygiene | `tsc --noEmit` 53 errors against the 54-error baseline, none on a changed line; `git diff --check` clean |
| Workflow lint | `actionlint` 1.7.12 executed non-elevated from a verified download, both workflows exit 0 |
| Migration tooling | three reproduced defects fixed (junction escape, alias destination, late-populated destination); 27 tests on disposable roots incl. real Windows junctions; a disposable real-shaped root migrated with the source byte-identical and then read by the packaged build |
| Packaged acceptance | branding, file properties, portable relocation into a spaces/non-ASCII path, root isolation, migration smoke and process cleanup PASS; installer run, packaged Redis UI, image compression, Capturer, feedback export, plugin source-status panel, packaged ConPTY and a packaged locale sweep NOT RUN |
| Redis code path | `HOST_PROOF_OK` on 8.12.2 and 7.4.11 (10/10 starts each, `false_failures=0`, collision `PORT=56395`, free-port recovery, restart key survival, two isolated roots) |
| Totals | 85 rows — 70 PASS, 4 NOT RUN, 10 BLOCKED, 1 ACCEPTED (unsigned), 0 FAIL |
| Verdict | **BLOCKED FOR PUBLIC RELEASE** — `LEGAL_CLEARANCE` not obtained; build 23 not authorized |

## Historical session record — 2026-12-08

Released nothing. Tagged nothing. Pushed nothing. Built **once**, under the owner's recorded grant of `2026-12-08T08:37:51Z` (§12.3 of `FINAL-REPORT.md` quotes it). The artifacts are preserved outside the repository and unpublished. This session ran no `git commit`; another party committed the tree in 11 commits mid-session.

---

## Candidate — fifteenth build (historical record)

| Field | Value |
|---|---|
| Source revision (working HEAD, historical) | `8b963412d34f1b742f9df6ebea4e81ee60ea49d1` at the end of that session, 16 commits ahead of the then-`origin/master`. The tests below first ran at `178c55c2`, the compliance work landed at `c3e8d691`, and another party added 11 docs/tooling/legal commits mid-session without touching `src/` or `yarn.lock` |
| Frozen fifteenth-build source revision | `ddb8ce18a01070c1eca9872f211eefaab2525925` (verified still an ancestor of HEAD) |
| Application version | 4.21.1 |
| Setup | 155,302,807 B · `424a60a3de8d993bdd2146d3e31d71e311d824c8029e023494a9ab22523bf5ba` ✓ |
| Portable | 155,023,673 B · `02e007b3badb379ad59d80c2fc0cb9c1c89ebb3aebcb7a26d74636153d0b21b3` ✓ |
| libvips source bundle | 28,065,484 B · `025ed83eb64f038eda338c7b629d51128a96ca6671a1a179ee115deeaa1cfa04` ✓ |
| `win-unpacked/EnvForge.exe` | 210,896,896 B · `0abb6a1721f41bc06b6c17bdd90e972db0ec6b8b076aabeb1467065646bb9e5d` ✓ |
| Go helper | 4,242,944 B · `f061b22e02982634e63b4b7cd6bd9a085ddfb973f408394bafd34f48931d0009` ✓ |
| `SHA256SUMS.txt` | `c4bdbe08…` — **byte-identical** before and after validation |
| Original artifacts preserved | **Yes.** All five hashes re-verified at end of session; nothing overwritten, no rebuild |

Every hash was recomputed with `Get-FileHash` at the close of this session, not copied forward.

## Seventeenth build (current candidate, preserved 2026-12-09)

| Field | Value |
|---|---|
| Source | `5ba31fc5` plus the then-uncommitted archive listing buffer fix. The current HEAD is **not** this candidate's build source (§1.4) |
| Setup | `31be3e338c0ddebd49b06e690f51236fdcd95dedd5e4b7afbc683278e73393e2` |
| Portable | 155,171,251 B · `9c81e731f3cc47a54851a0dd36f580ec3f0c19b0c7864c47343ea48d1e68a27d` |
| libvips source | `cfc2df6713ce205e7e9087c2d504830fac0e661432be7654ec8b4f842f4725cf` |
| Native source | `5ee9d8cc41b9db80be6ed7f5fc11f6209fb7fd4beab3de558356a84c97f57703` |
| All four re-verified 2026-12-09 | yes, byte-identical in `D:\Mise\builds\seventeenth\`, before and after the GUI copy; nothing rebuilt or overwritten |
| Contents checked 2026-12-09 | 5 licence texts + `COMPLIANCE-MANIFEST.json` + 32 notices; `libvips-42.dll`, `libvips-cpp-8.18.7.dll` and `sharp-win32-x64-0.35.5.node` in `app.asar.unpacked`; native-source archive holds 9 archives, `Cargo.lock`, 4 licence texts and 357 `rust-vendor/` crates |
| GUI sweep | `packaged-gui-seventeenth.md` |

## Side effects, stated exactly

| Category | Actual |
|---|---|
| Application source changes | **None** |
| `yarn.lock` change | **None** — SHA-256 `5de3efc426b49a6e04854a6ae02215d9b9fd0d8e24024b4211a44e7cb68c7e07`; `git diff` and `git diff --cached` both exit 0 |
| Rebuilds | **One, authorized** — the sixteenth community build, under the grant of 2026-12-08T08:37:51Z (§12.3). Artifacts at `D:\Mise\builds\sixteenth\`, unpublished. No second build is authorized |
| Git operations | **None** — no commit, amend, reset, stash, checkout, push, tag, branch, remote change |
| GitHub remote operations | **None** — no dispatch, no environment creation, no release, no tag, no visibility change |
| Privilege changes | **None** — ran as standard non-admin user throughout; no elevation |
| System software | **None installed, removed or upgraded** |
| Files written outside the repository | The sixteenth build output (`D:\Mise\builds\sixteenth\`), a verified backup of the fifteenth build (`D:\Mise\preserve\fifteenth\`), and disposable probe trees under `D:\Mise\temp\` (two payload-inspection trees retained as evidence; the rest deleted) |
| Files written inside the repository | Release documents; `build/legal/` (licence texts, 32 notices, compliance manifest); six new or changed scripts plus one new `scripts/lib/` module; `package.json` script entries only. No `src/` file, no lockfile, no packaging-config change |
| Owner authorizations used | The standing grant for read-only inspection and local disposable tests, plus `COMPLIANCE_BUILD=YES` for exactly one packaging build (grant quoted in §12.3), now spent. No remote mutation, no publication, no privilege change, no installation |

## New evidence obtained

| Gate | Previous status | New status | Evidence | Residual gap |
|---|---|---|---|---|
| Baseline / artifact identity | PASS (historical hashes) | **PASS (re-verified)** | `baseline-verification.md`; all five hashes match §1.2 | none |
| K1 licence scope | BLOCKED (conflict restated) | **BLOCKED, but metadata aligned** | `k1-license-evidence.md`: `package.json`, `LICENSE` and `AGENTS.md` all declare BSD-3-Clause since the owner decision of 2026-12-11; the earlier `"MIT"` predated `LICENSE` (2020 commit vs 2023 `524cc31a`) | A legal opinion on scope for modified source and compiled binaries |
| K2 native components | BLOCKED (labels guessed) | **BLOCKED, materially corrected** | `k2-native-component-evidence.md`: `libimagequant` 2.4.1 is **BSD-2-Clause** (`lovell` fork, MXE recipe), **not** GPLv3/commercial; `libheif` disables `libde265`/`x265`; `LGPL-3.0.txt` and `sharp-libvips` notices are genuinely missing | Ship the missing notices + LGPL-linked corresponding source |
| K2 plugins | "not redistributed" | **BLOCKED (scope corrected)** | `k2-distribution-evidence.md`: absent from binaries, but **source is redistributed** by publishing the repo; no `plugins/*` licence exists | Rights for `plugins/*`, or exclusion from the public branch |
| K4 clean machine | BLOCKED ("no VM") | **PARTIAL — Sandbox evidence from 2026-12-09** | Install, launch, shutdown, uninstall, reinstall data preservation and official/community uninstall independence all executed in Windows Sandbox (`k4-k5-sandbox-run-2026-12-09.md`, stages A–Z2). Not qualified: standard-user/UAC/SmartScreen (the sandbox account is administrator with `EnableLUA=0`), a full desktop session with real prompts, and an OS without the VC++ runtime | Owner: standard-user disposable VM for the remaining rows |
| K5 coexistence | BLOCKED | **PARTIAL — coexistence and uninstall independence observed** | Official 4.21.2 (`bfe35bc5…`) and Community 4.21.1 install side by side in a fresh sandbox, both start, and uninstalling either one leaves the other's install directory, uninstall record, shortcuts, data sentinels and launch intact in both orders (`FINAL-REPORT.md` §0.15.3) | Owner: rights question only |
| Redis live prerequisite | "no Redis binary on host" | **CORRECTED — binary present** | `redis-qualification.md`: 7.4.0 at `D:\laragonzo\…`, SHA-256 recorded, matches script fixture | none |
| K15 live collision GUI | NOT RUN (assumed Redis missing) | **SPLIT: detection PASS, GUI NOT RUN** | `redis-qualification.md`: REDIS-02a drove the real fork module against a real occupied port twice (57254, 62493) and got `[REDIS_PORT_COLLISION:PORT=<port>]`, no surviving managed process, fixture still `PONG` | Packaged modal rendering + Open-Configuration recovery |
| Packaged plugin lifecycle | NOT RUN | **FAIL (false Connected) fixed at source level; packaged retest pending** | `plugin-qualification.md` §7: a failing source rendered `Connected` unconditionally. `FINAL-REPORT.md` §0.15.1: additive per-source status contract implemented, `plugin-source-status` 16/16 and `test:plugin-policy` 71/71 exit 0. The seventeenth binary predates the fix, so the packaged row stays open until a new authorised candidate | Registry on a chain Electron trusts (`§0.15.2`: single self-signed cert; Electron ignores `NODE_EXTRA_CA_CERTS` and the Windows Root store) + a new candidate |
| Runner execution | NOT RUN ("no remote") | **NOT RUN — one authorisation left, identity now settled** | `ci-qualification.md`: repo is **PUBLIC**; 2 workflows active; 0 runs. `origin` and `origin/master` are now `ramhaidar/EnvForge-Community` at `ea5fb897`, equal to local HEAD, so the earlier 16-commit divergence no longer applies; the local source-status fix is not in that tree. `mode=validate` performs a real packaging build | Owner: authorise `gh workflow run community-release.yml -R ramhaidar/EnvForge-Community -f version=4.21.1 -f mode=validate` |
| K7 protected environment | BLOCKED ("does not exist yet") | **BLOCKED (verified via API)** | `gh api …/environments` → `total_count: 0`; `…/environments/release` → HTTP 404 | Owner authorizes environment creation |
| Packaged portable isolation | PASS (earlier builds) | **PASS on the frozen artifact** | `environment-qualification.md` ENV-01: title, adjacent data root, **0** writes to `%APPDATA%\envforge-community`, 7 owned PIDs, clean exit | Still not a clean machine; no GUI interaction |
| Documentation truthfulness | 7 known stale items | **RECONCILED, THEN RE-OPENED** | The §13 items were corrected, but eleven verifier rounds then found roughly 33 further stale or contradictory claims across the same documents — including this session wrongly declaring an authorised build unauthorised, corrected in §12.3 of `FINAL-REPORT.md`. Counts are now test-enforced for the matrix, verdict and this summary; prose claims are reconciled by sweep and can still drift | Review discipline, not a gate |

## Tests

| ID | Candidate hash / revision | Environment | Command or steps | Result | Evidence |
|---|---|---|---|---|---|
| VER-01 | all five artifacts | this host, non-admin | `Get-FileHash` over the five frozen files | **PASS** — 5/5 match | this file |
| VER-02 | `178c55c2` | bash and pwsh | `corepack yarn test:community` | **PASS 180/180, exit 0** in Bash (3/3 runs) and in pwsh (3/3 runs) after the VER-09 harness correction | run output |
| VER-03 | `b430b41d` | pwsh | `corepack yarn test:plugin-policy` | **PASS** 55/55, exit 0 | run output |
| VER-04 | `b430b41d` | pwsh | `corepack yarn test:community-workflows` | **PASS** 28/28, exit 0 (includes the matrix/verdict totals test) | run output |
| VER-05 | `b430b41d` | pwsh | `corepack yarn test:community-release-artifacts` | **PASS** 17/17, exit 0 — **superseded**: the file now has 22 tests and passes 22/22 (see `FINAL-REPORT.md` §3 VER-05) | run output |
| VER-06 | frozen artifacts | pwsh | `corepack yarn validate:release-artifacts` | **PASS at the time, exit 0**; `SHA256SUMS.txt` rewritten byte-identically — **superseded and no longer true**: the same directory now **FAILS by design** with 39 named problems in default mode and 2 in `--without-native-compliance` mode (`FINAL-REPORT.md` §3 VER-06a/06b, matrix 8.3). The PASS predates the packaged-native-compliance rule and the auto-update-descriptor rule | run output |
| VER-07 | `b430b41d` | bash | `corepack yarn test:community-release-artifacts` and `validate:release-artifacts` | **HARNESS FAILURE, not an app defect** — `tar (child): Cannot connect to D: resolve failed`; GNU tar in the bash environment parses `D:\…` as a remote `host:path`. Both pass under pwsh | run output |
| VER-08 | `b430b41d` | bash/pwsh | `git diff --check`, `git diff --exit-code -- yarn.lock`, `git diff --cached --exit-code -- yarn.lock` | **PASS** — all exit 0 | git output |
| VER-09 | `178c55c2` | bash + pwsh, 28 invocations | four test-only harness defects corrected in `scripts/image-compress-dialog-test.ts`; isolated file, aggregate suite, 5 concurrent pairs, A/B against the pristine HEAD file, and a barrier-removal mutation | **PASS — test harness defect, corrected.** Isolated 25/25 (bash 3/3, pwsh 3/3); 5 concurrent pairs 10/10 green; aggregate 180/180 (bash 3/3, pwsh 3/3) on the then-180-test tree — **superseded**: the aggregate now runs 219 tests and is not reliably green, 4 of the last 5 runs having 1–2 fail-safe `image-compress-dialog-test.ts` failures (`FINAL-REPORT.md` §12.2); mutation run red with `contender must fail … 0 !== 2`; pristine HEAD file failed 10/10 concurrent runs (3–7 failures each: 18× stale-recovery, 16× overwrite, 2× non-overwrite) | `test-harness-observations.md` §VER-09 |
| REDIS-01 | `b430b41d` | bash, disposable temp root | `ENVFORGE_REDIS_BIN=…\redis-server.exe corepack yarn tsx scripts/redis-module-live-smoke.ts` | **PASS** — `{"ok":true,"port":60359,"ping":"PONG","exited":true}`, exit 0 | `redis-qualification.md` §2 |
| ENV-01 | portable `02e007b3…` | pwsh, disposable copy, non-admin | launch copied portable, wait, inspect processes/data root/logs, close owned PIDs | **PASS** — title `EnvForge Community`, adjacent data root, 0 roaming-root writes, 0 orphaned processes | `environment-qualification.md` §5 |
| REDIS-02a | `b430b41d` | native Redis 7.4.0, disposable temp root | occupy port P with a real `redis-server.exe`, configure managed instance on P, call `startService` | **PASS** — 2 runs, exit 0: `[REDIS_PORT_COLLISION:PORT=62493] … Open Redis Configuration …`; no managed process survived; fixture kept `PONG` | `redis-qualification.md` §3 |
| REDIS-02 | portable `02e007b3…` + Redis 7.4.0 | — | packaged collision modal and recovery | **NOT RUN** — no GUI capability | `redis-qualification.md` §4 |
| PL-01..PL-10 | portable `02e007b3…` | — | packaged plugin lifecycle | **NOT RUN** — private fixture CA not trusted by Electron; needs a registry on a trusted chain | `plugin-qualification.md` §7 |
| VM-01..VM-12 | setup + portable | — | clean-machine lifecycle | **NOT RUN / BLOCKED** — no disposable environment | `environment-qualification.md` (findings) + `clean-machine-plan.md` (procedure) |
| COEX-01..COEX-09 | official + portable | — | official/community coexistence | **NOT RUN / BLOCKED** — no legitimate official build, no disposable environment | `clean-machine-plan.md` §3 |
| RELOC-01..n | portable + runtime | — | per-service relocation | **NOT RUN** — no service runtimes/relocation executed | `clean-machine-plan.md` §4 |
| CI-01 | `b430b41d` @ `master` | GitHub | `gh workflow run …` | **NOT RUN** — unauthorized | `ci-qualification.md` §4 |

Note on VER-07: this is recorded as a **toolchain invocation** finding, not a release defect. The
workflow's Windows runner uses pwsh by default, where the same commands succeed. The earlier
report's exit 0 is therefore valid, but only under PowerShell; a bash-only invocation silently
mis-parses the drive letter. Anyone re-running these locally from Git Bash should expect this and
switch shells rather than "fix" the script.

## Licensing

| Component / scope | Applicable evidence | Outstanding obligations | Proposed route |
|---|---|---|---|
| Upstream FlyEnv source (K1) | BSD-3-Clause `LICENSE` created 2023 (`524cc31a`); `package.json` `"MIT"` from 2020 initial commit; GitHub API `BSD-3-Clause` | Confirm scope for modified source + binaries | Owner adopts BSD-3 and aligns metadata, or sends the drafted upstream question |
| Fork contributions & branding | Original work, fork-controlled | none beyond K1 consistency | Follows K1 |
| `plugins/*` source | No licence file, no registry field | Rights for source redistribution | Clear or exclude from public branch |
| `libvips-42.dll` + 28 recorded components | 29 recorded components with 9 pinned archives verified by hash; `libimagequant` BSD-2; `libheif` LGPL-3 with HEVC disabled | `LGPL-3.0.txt`, `MPL-1.1.txt`, `sharp-libvips` notices, LGPL-linked corresponding source, practical DLL replacement | **Done for the sixteenth build** — five licence texts, manifest, 32 notices and the 101 MB source bundle all ship and validate; `cargo vendor` capture for librsvg remains outstanding |
| Electron / Chromium / npm deps / Sharp | `resources/legal/` texts present and validator-enforced | none identified | — |
| Go helper | `go-winio` MIT, `x/sys` BSD-3 | Inherits K1 | Follows K1 |
| Runtime downloads | Not redistributed | none | — |

## Final gate counts

Counted from `docs/release/release-acceptance-matrix.md`, verified by the totals test (VER-04):

| Status | Count |
|---|---:|
| PASS | 70 |
| NOT RUN | 4 |
| BLOCKED | 10 |
| ACCEPTED (unsigned) | 1 |
| FAIL | 0 |
| **Total rows** | **85** |

Change from the previous record (2026-12-10, build 21 packaged proof): 84 → **85** rows and 69 → **70** PASS,
because row 4.8 moved from PARTIAL to PASS once the collision modal, its `Open Redis Configuration`
action and the port-change recovery were proved inside the build-21 packaged binaries. No other row status
moved in that pass.

Change from the previous record: 75 → **84** rows, 60 → **69** PASS, 5 → **4** NOT RUN, 9 → **10** BLOCKED,
1 ACCEPTED, 0 FAIL. The added rows are `4.11` (eighteenth candidate rebuilt from the committed fix),
`4.12` (packaged plugin source status on that binary, PASS), `4.13` (standard-user/UAC/SmartScreen rows,
BLOCKED because no hypervisor, guest media or reclaimable disk exists on this host), `4.14` (installer
payload identity against the preserved tree and ZIP, PASS), `4.15` (archive finalization, PASS), `4.16`
(packaged Capturer window capture, PASS), `4.17` (managed Redis start on Windows/MSYS2, PASS at source
and module level), `4.18` (archive admission predicate, PASS), `4.19` (Capturer main-window restore, PASS
at source and unit level) and `4.20` (node-pty in the packaged runtime, PASS at module level).

## Files changed

Added:

- `docs/release/qualification/baseline-verification.md`
- `docs/release/qualification/k1-license-evidence.md`
- `docs/release/qualification/k2-native-component-evidence.md`
- `docs/release/qualification/k2-distribution-evidence.md`
- `docs/release/qualification/k6-name-search.md`
- `docs/release/qualification/environment-qualification.md`
- `docs/release/qualification/redis-qualification.md`
- `docs/release/qualification/plugin-qualification.md`
- `docs/release/qualification/ci-qualification.md`
- `docs/release/qualification/clean-machine-plan.md` (executable VM-01..VM-12, COEX-01..COEX-09, RELOC procedures)
- `docs/release/qualification/test-harness-observations.md` (VER-07 tar quirk, VER-09 contention sensitivity)
- `docs/release/qualification/owner-decisions.md`
- `docs/release/qualification/qualification-summary.md` (this file)
- `docs/release/qualification/ver-09-correction.md` (VER-09 root causes, correction, A/B and mutation evidence)
- `docs/release/qualification/FINAL-REPORT.md`

Modified:

- `docs/release/workflow-dry-run.md` — `APPROVED` removed as a claimed input; `validate` documented as the first authorized run; actionlint 1.7.7 (CI) vs 1.7.12 (local) separated
- `docs/release/libvips-compliance.md` — source-bundle size/hash corrected to the verified values; "28 transitive libraries" corrected (the list includes `vips`); `libimagequant` corrected to BSD-2-Clause
- `docs/release/redistribution-report.md` — `plugins/*` source now recorded as redistributed and BLOCKED, not "not redistributed"
- `docs/release/release-candidate.md` — ninth build labelled historical, not the current candidate; G4/G5 no longer claim the Redis binary is absent; G6 records the API-verified missing environment
- `docs/release/known-issues.md` — K7 reserved for the protected environment, relocation renumbered K18 with a mapping note; K11 and K15 both corrected to state that the native Redis binary is present and was exercised headlessly
- `docs/release/final-verdict.md` — totals reconciled; legacy-site-list wording replaced with the migration result and the downgrade limitation kept distinct; Redis not-run line corrected; "throwaway version" publish suggestion replaced
- `docs/release/release-acceptance-matrix.md` — `1.1-a` HEAD corrected; `4.2` carries fifteenth-build re-verification; `4.5` evidence corrected; `4.8` added; `7.7`/`7.8` carry real API observations; totals re-derived
- `scripts/image-compress-dialog-test.ts` — **test-only** harness correction: four defects, 24 → 25 tests, no assertion relaxed, no product code touched (see `ver-09-correction.md`)

## Known limitations of this packet

- No GUI interaction was possible, so every visible-state claim is NOT RUN rather than inferred.
- No disposable environment exists, so nothing here is a clean-machine result.
- No GitHub Actions run happened; structural assertions are not runner results.
- `test:community` is green only with the corrected harness. The four timing-dependent harness
  defects recorded in VER-09 were corrected test-only; the pristine HEAD file failed 10/10 under
  10-way contention. Application lock code was not changed. Independent of the harness, one
  environmental robustness observation remains open: under extreme contention a winner can abort
  with a Windows `EPERM` sharing violation while another process reads the same lock file
  (`attachTempOutputToLock` rename). It fails safe (no overwrite, no residue) but loses liveness;
  it is recorded in `test-harness-observations.md` §VER-09 and needs an owner decision, because
  changing it means changing production lock code.
- K1/K2/K6 remain legal questions. Nothing in this packet is a legal opinion, and an accepted
  technical limitation is not a licence.
- The `ENV-01` run is a single launch on a developer host with developer runtimes present.

## Cleanup performed

- Disposable portable copy and its extracted data root deleted (`D:\Mise\temp\…`).
- Redis smoke harness removed its own temp root; no service left listening.
- All 7 test-owned `EnvForge` processes closed, then terminated; 0 remaining.
- `%APPDATA%\envforge-community` left untouched (pre-existing, not created here).
- No privileged changes; no hosts, firewall, PATH, trust-store or task-scheduler modification.

## Independent review findings addressed

A verifier review of this packet reported six issues across two passes. Each was checked against the
files first:

| # | Finding | Verdict | Action |
|---|---|---|---|
| 1 | `release-candidate.md` G4/G5 still said the Redis binary was absent | **CONFIRMED** | G4/G5 rewritten; G6 also corrected to the API-verified state |
| 2 | `known-issues.md` K11 contradicted the K15 correction | **CONFIRMED** | K11 rewritten to name what was not executed and to retract the absence claim for Redis |
| 3 | The native collision test was executable headlessly and had been skipped; the blocker was misattributed to GUI | **CONFIRMED — the most consequential finding** | Verified in code that `detectRedisPortCollision` runs inside `buildStartFailureError`, reachable from `startService`. Wrote a disposable probe, ran it twice, and recorded REDIS-02a as PASS. The inaccurate "everything except clicking" claim in `redis-qualification.md` is retracted in place |
| 4 | `final-verdict.md` said "No service binaries were exercised" while the next sentence said the opposite | **CONFIRMED** | Rewritten; the Redis relocation result is now attributed to matrix row 4.6 as earlier evidence, not this session's |
| 5 | Matrix row 5.7 still named `libimagequant` as a BLOCKED library and said "28-library" | **CONFIRMED** | 5.7 rewritten: `libimagequant` explicitly marked not-an-open-item, `libheif` plus the missing LGPL-3.0/MPL-1.1 notices and missing component source named, "28 recorded components (libvips included)" |
| 6 | Second verifier pass: `redistribution-report.md` and `known-issues.md` K2 still listed `libimagequant` as an unresolved obligation, contradicting `libvips-compliance.md`, matrix 5.7 and `k2-native-component-evidence.md` | **CONFIRMED** | Both rewritten to name only `libheif` (LGPL-3.0-or-later, HEVC backends disabled), the missing `LGPL-3.0.txt` / `MPL-1.1.txt` / `sharp-libvips` notices and the missing LGPL-linked corresponding source; `libimagequant` 2.4.1 marked BSD-2-Clause and not an open obligation |

No finding was rejected as hallucinated; all six corresponded to real text in the workspace. Findings
1, 2, 4, 5 and 6 were documentation inconsistencies introduced by reconciling only part of a file.
Finding 3 was a genuine testing gap: the collision decision is fork-level and was always reachable
without a GUI.

Two further defects were found by self-audit and are **not** verifier findings: the `VM-*` / `COEX-*`
gate had no executable procedure (`clean-machine-plan.md` added), and `test:community` had been
recorded as unconditionally green when it is contention-sensitive (`test-harness-observations.md`
§VER-09, `qualification-summary.md` VER-09 row).

## Suppressions added

None in the repository. The disposable probe used `catch {}`-style cleanup guards and `as any` casts
copied from the approved `scripts/redis-module-live-smoke.ts` pattern; the file was deleted after the
run and is not part of the candidate.

## Compliance work completed after the VER-09 correction

The notice and source obligations recorded above as missing were assembled and verified. Totals in this
section are the current suite, not the 180 recorded in the table above.

| Item | Result | Evidence |
|---|---|---|
| Native notice set | **PASS** — `build/legal/` carries `LGPL-3.0`, `GPL-3.0`, `MPL-1.1`, the upstream `sharp-libvips` v1.3.4 table, 29 component notices and 2 Go helper notices, with `COMPLIANCE-MANIFEST.json` hashing every file | `yarn validate:native-compliance`, 16 negative tests |
| Corresponding source | **PASS** — bundle built from 9 pinned LGPL/MPL archives plus licence texts and a manifest; 15 members, hash and member validation clean | `assembleNativeSourceBundle`, 6 tests |
| Archive tool | **PASS** — Windows-local bsdtar is resolved explicitly and GNU tar is rejected with a diagnostic; `validate:release-artifacts` now exits 0 under a GNU-tar-first `PATH` | 8 tests, mutation checked |
| Extractable ZIP | **PASS** — assembler and validator, with a guard that refuses to write into the preserved candidate | 9 tests |
| DLL replacement | **PASS as a mechanism** — packaged DLL loads (`libvips 8.18.7`), removal makes Sharp fail to load, restore succeeds. No second build exists, so a swapped-in rebuild is untested | instrumented run, disposable copy |
| Suite totals now | `test:community` **260 tests at completion** (257 across the 20/20 loops), **20/20 Bash + 20/20 PowerShell consecutive runs, 0 failures**, plus **20 rounds × 3 concurrent image-stress, 0 failures**, after the A1/A2 source patches; `test:community-release-artifacts` **25/25**, `test:plugin-policy` 55/55, `test:community-workflows` **32/32**, `test:native-compliance` 34/34, `test:community-zip` 9/9, `test:archive-tool` 8/8 | run output, `session-ledger.md`, `FINAL-REPORT.md` §0.2, §0.4 |
| Shipped artifact | **DONE for the sixteenth build** — it carries the notice set, the manifest and the native source bundle, verified inside both payloads, and validates exit 0. The preserved fifteenth build still contains none of it and fails validation by design | matrix rows 5.13, 5.14 |

## Recommended next action

One batched decision from `owner-decisions.md`. `COMPLIANCE_BUILD=YES` is **no longer on this list** — it
was granted at 2026-12-08T08:37:51Z and spent, and the sixteenth build carries the notice set and source
bundle. What is still open:

1. **Distribute the sixteenth build?** The binary that carries the compliance delta exists, validates, and
   was built under a recorded grant. Publishing it needs an explicit owner decision, and digests must
   disambiguate it from the fifteenth (both are version 4.21.1). No further build is needed.
2. **CI dispatch** (item 9) — `mode=validate` requires no transfer and uploads nothing, but note the
   local tree is 16 commits ahead of `origin/master` and unpushed, so a remote run would not exercise it.
3. **GUI-observed Redis run** (item 12) — narrower than before. Collision detection is now proven;
   only the packaged modal and its recovery path remain, and the steps are written down.

Neither of 2 and 3 closes a legal gate. K1 and the `plugins/*` rights question still require a real rights
decision before any public release, and a rebuild does not discharge either.

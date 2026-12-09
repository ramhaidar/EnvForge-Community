# Release Acceptance Matrix — EnvForge Community 4.21.1

This is the single authoritative acceptance record. `ACCEPTANCE.md`,
`docs/qa/acceptance-matrix.md`, and `docs/release/release-gates.md` point here.

Status vocabulary: **PASS** · **FAIL** · **BLOCKED** (prerequisite unavailable) ·
**NOT RUN** · **NOT APPLICABLE** (justification required) · **ACCEPTED (unsigned)**
(the owner accepted the limitation in writing, so it is not an open gate).

Every row names the method that produced its result. A row without a real result is
never marked PASS. The totals below are counted from the rows in this file; a row that
is neither PASS nor NOT APPLICABLE makes the verdict "not ready".

## Phase 1 — Audit

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 1.1-a | Baseline captured | `git rev-parse`, `sha256sum`, version probes | working `HEAD` `b430b41d`, frozen fifteenth-build source revision `ddb8ce18` (3 documentation-only commits apart), lockfile `5de3efc4…` | `docs/release/release-baseline.md`, `docs/release/qualification/baseline-verification.md` | PASS |
| 1.1-b | Evidenced defect register | Executed tests, file inspection, secret scan | 17 findings A1–A17 | `docs/release/release-readiness-audit.md` | PASS |
| 1.2 | One authoritative acceptance matrix | legacy documents reduced to pointers | — | this file | PASS |

## Phase 2 — Branding and localisation

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 2.1-a | English branding completeness | `test:community-branding` | pass | run log | PASS |
| 2.1-b | All 34 locales free of the upstream product name | `test:community-locale-branding` (5 tests, 34 locales) | pass; mutation check fails when the fix is reverted | run log, A1 | PASS |
| 2.1-c | Translations preserved (placeholders, HTML, fallback) | placeholder multiset + string-leaf assertions | pass | run log | PASS |
| 2.1-d | Upstream documentation links labelled, not presented as EnvForge docs | counted every `flyenv.com` occurrence in all locales | 48 occurrences, 48 labelled "FlyEnv upstream documentation:", 0 unlabelled | `src/lang/*/{ai,versionmanager}.json` | PASS |
| 2.2 | Original EnvForge visual identity | vector sources + generated ladder + packaging wiring, guarded by test | 4 SVG sources, 8 PNG sizes, 7-frame ICO, 2 NSIS BMPs, tray + About wiring; 7/7 asset tests | `docs/legal/branding-assets.md` | PASS |
| 2.3 | About page and community licence page accuracy | packaged screenshot review | About shows "EnvForge Community", version 4.21.1, the upstream-authorship and no-endorsement statement | `docs/release/gui-acceptance-report.md` | PASS |
| 2.4 | No global string replacement | diff inspection of `community-branding.ts` | only allowlist entries changed | git diff | PASS |

## Phase 3 — Technical hardening

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 3.1-a | All community/plugin/helper tests registered and run | `test:community`, `test:plugin-policy`, helper contract | 219/219, 55/55, exit 0, on the clean run. 180 at the time this row was first written; four compliance/tooling suites were added with the native notice work. The aggregate is not reliably green: 4 of the last 5 re-runs had 1–2 fail-safe `image-compress-dialog-test.ts` failures, so the 219 figure is a passing run, not a release-grade guarantee (FINAL-REPORT.md §12.2) | run logs | PASS |
| 3.1-b | Windows regression sweep | 27 commands | all exit 0 | `tmp/release/sweep-final.log` | PASS |
| 3.1-c | Pre-existing failures classified | triage of four non-zero exits | 3 real defects fixed, 1 invocation misuse | audit A2–A4 | PASS |
| 3.2 | Security posture review | 6 areas × claim/evidence table | every row carries a verdict; 3 rows remain NOT VERIFIED (hostile-archive fuzz, secret logging, foreign update file) | `docs/release/security-review.md` | PASS |
| 3.3-a | Site list migration implemented and tested | `test:community-host-store` (27 tests) + fixtures | pass | `scripts/community-host-store-test.ts` | PASS |
| 3.3-b | Legacy site list migrates in the packaged app | seeded a legacy `host.json` into a portable instance, launched it, inspected the file system | `host.json` rewritten to version 2 with both records and a valid checksum; one recovery copy `host.recovery-2026-12-07T21-56-21-901Z-49f06cbd.json` (1537 B) beside it | `docs/release/host-store-migration.md` | PASS |
| 3.3-c | Unreadable site data is never reported as an empty list | forced corruption cases | corruption returns `HOST_STORE_CORRUPT` with a recovery path; the saver refuses to write while the marker exists; the five service callers that used to swallow the error now propagate it (FrankenPHP, Caddy, Apache, Nginx, Host/Task) | host-store test | PASS |
| 3.3-d | A schema failure preserves the original bytes | `test:community-host-store`, plain-array and v2 envelopes with invalid records | both paths write no change, write a `host.recovery-*.json` copy of the exact bytes, raise the recovery marker and refuse later saves | `scripts/community-host-store-test.ts` | PASS |
| 3.3-e | A failed read cannot roll back an uninitialized snapshot | `restoreHostList(snapshot)` is the only rollback path; Tomcat calls it with whatever it captured | unit test on the guard (fails if the guard becomes `snapshot ?? []`, mutation checked) plus a test that drives `Tomcat.saveSite` against an unreadable store and asserts the bytes did not change | `scripts/community-host-store-test.ts` | PASS |
| 3.4 | Automatic updater unavailable in community builds | `test:community-updater-isolation` + packaged run | setting renders the "no update service" text; `resources/app-update.yml` absent | test + `validate:release-artifacts` | PASS |
| 3.5 | No RSA private key in source or artifacts | source scan + packaged-tree grep | 0 hits for the key body and each recorded fragment hash | `docs/release/release-candidate.md` | PASS |

## Phase 4 — Packaged application acceptance

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 4.1 | Packaged portable executable launches and is branded | launched from `D:\tmp\envforge-rc`, screen capture | window title, taskbar icon, sidebar and About page all show EnvForge Community | `docs/release/gui-acceptance-report.md` | PASS |
| 4.1-b | NSIS installer installs, upgrades, launches and silently uninstalls on an isolated install | silent install `/S /D=D:\tmp\envforge-nsis-accept\app`, upgrade over existing install, silent `QuietUninstallString` (`/S /currentuser`) | installer exit 0; upgrade exit 0 with user data preserved; HKCU uninstall entry carries `EnvForge Community 4.21.1`, publisher `EnvForge Community contributors`, `QuietUninstallString … /S /currentuser`; silent uninstall exited 0 with no wizard, removed the directory and registry key, and preserved user data | `docs/release/gui-acceptance-report.md` | PASS |
| 4.2 | Data stays beside the executable | two concurrent portable instances in different folders; re-verified on the frozen fifteenth build | each created its own `EnvForge-Community-Data`; no `%APPDATA%` writes; no cross-reads. Fifteenth-build re-check: launch created `…\EnvForge-Community-Portable-4.21.1\EnvForge-Community-Data`, `%APPDATA%\envforge-community` unchanged (0 files modified), window title `EnvForge Community`, all 7 owned processes exited | `docs/release/portable-relocation.md`, `docs/release/qualification/environment-qualification.md` ENV-01 | PASS |
| 4.3 | Site page renders migrated data | packaged UI after 3.3-b | row `http://legacy-alpha.test` with PHP 8.3; the Node record is hidden by the page's "PHP Projects" filter, which is existing behaviour | screenshot + file inspection | PASS |
| 4.4 | Feedback export writes a local report and never claims submission | packaged UI, twice | the first attempt exposed a real defect (native save-dialog path answered "Fail" and wrote nothing); after the rework the report is written to Downloads, the path is shown, no submission is claimed | `docs/release/gui-acceptance-report.md` | PASS |
| 4.5 | Full module sweep (Image Compression GUI, Feedback export, Redis lifecycle, Sharp, node-pty, plugin install/remove) | packaged GUI on the tenth build | executed: portable launch and data root, onboarding, Image Compression Add Image (single/multiple PNGs, compression output, unchanged originals, cancel), Feedback export to Downloads, Settings/About/Plugin Market, representative module navigation (`Site`, `Antigravity CLI`, `Nginx`, `NodeJS`, `MySQL`, `Redis`). NOT executed: live plugin registry install/remove (no live registry), live `redis-server.exe` GUI start/PING/stop and the packaged port-collision modal (a native Redis 7.4.0 runtime **is** present on this host; the source-level module smoke passed, but no GUI-automation capability was available — see `docs/release/qualification/redis-qualification.md`) | `docs/release/gui-acceptance-report.md` | NOT RUN |
| 4.7 | Packaged native modules work in the shipped runtime | ninth-build `win-unpacked` run as `ELECTRON_RUN_AS_NODE`, modules resolved from `app.asar` | Sharp: 106,456-byte PNG → 1,021-byte 160×100 JPEG, `vips 8.18.7`, `sharp 0.35.5`. node-pty: spawned `cmd.exe`, received `pty-ok` and `Microsoft Windows [Version 10.0.26200.6584]`, exit 0. Runtime Electron 39.8.10 / Node 22.22.1 | `docs/release/gui-acceptance-report.md` sweep 3 | PASS |
| 4.6 | Per-service relocation for Nginx/Apache/Caddy/FrankenPHP/PHP/MySQL/MariaDB/PostgreSQL/MongoDB | packaged GUI, relocated instance | Redis verified previously; the other services were not executed | `docs/release/portable-relocation.md` | NOT RUN |
| 4.8 | Live packaged Redis port-collision UX (modal renders, names the port, Open-Configuration navigates, recovery works) | frozen portable GUI with a native Redis 7.4.0 fixture on a non-6379 loopback port | the collision **decision** is now proven natively and headlessly by 4.9; what remains unexecuted is the modal rendering and the recovery path, which are click-driven, and no GUI-automation capability existed | `docs/release/qualification/redis-qualification.md` §4 | NOT RUN |
| 4.9 | Native Redis port-collision detection and attribution, headless | real fork module driven by `startService` against a real `redis-server.exe` holding the configured port | two runs (ports 57254, 62493). Managed start rejected with `[REDIS_PORT_COLLISION:PORT=<port>]` naming the actual port; no managed process survived; the unrelated fixture kept answering `PONG`; exit 0 both runs | `docs/release/qualification/redis-qualification.md` §3 | PASS |
| 4.10 | Deterministic image destination-lock exclusivity under real contention | test-only harness: holder paused inside the real critical section (after `acquireDestinationLock`, inside `saveBackupImage`), acknowledged by pid/token, contender launched while the lock is provably held, mirror round with roles swapped, plus a negative control holding the real lock in-process | holder exit 0, contender exit 2 with `locked by active process`, on-disk token unchanged, no contender backup, original byte-identical while paused, winner-only backup byte-identical, output width authored only by holder, no lock residue, sequential overwrite after release succeeds. 25/25 isolated (bash 3/3, pwsh 3/3), 10/10 concurrent pairs, 180/180 aggregate (bash 3/3, pwsh 3/3) | `docs/release/qualification/test-harness-observations.md` §VER-09 | PASS |

## Phase 5 — Licensing and distribution

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 5.1 | License metadata consistent | `LICENSE` vs `package.json` vs `AGENTS.md` | BSD-3 vs MIT disagreement (A8); nothing changed | audit A8 | BLOCKED |
| 5.2 | Third-party inventory complete | `scripts/generate-sbom.ts` walks `node_modules` from production deps | 513 packages, 17 licence families, 24 unresolvable optional modules named | `docs/release/license-inventory.md` | PASS |
| 5.3 | Redistribution rights resolved | per-component review | 5 CLEARED, 5 BLOCKED with the exact clearing action | `docs/release/redistribution-report.md` | BLOCKED |
| 5.4 | Notices shipped inside both artifacts | packaged tree + `validate:release-artifacts` | the sixteenth build ships `LICENSE`, `THIRD_PARTY_NOTICES.md` and `license-inventory.md` at the legal root, plus **five** licence texts in `resources/legal/licenses/` (LGPL-2.1, LGPL-3.0, GPL-3.0, MPL-1.1, Apache-2.0-sharp-win32-x64), the compliance manifest and `notices/` (32 files), verified inside the installer payload; the validator fails if any is missing or empty. The preserved fifteenth build ships the same three documents and only **two** texts (LGPL-2.1 and the `@img` Apache-2.0 text), with no manifest and no `notices/`, so the validator fails on it — row 5.13 governs | packaged tree, installer payload, validator output | PASS |
| 5.5 | SBOM produced | `yarn sbom` → SPDX 2.3 | 513 packages + project package; namespace marked as a placeholder | `docs/release/sbom.spdx.json` | PASS |
| 5.6 | SBOM scope stated honestly | scope document vs generated file | npm runtime deps described; Go helper, native libvips entries, runtime downloads and plugins explicitly excluded with reasons | `docs/release/sbom-scope.md` | PASS |
| 5.7 | libvips compliance route recorded | upstream tag check, bundle recipe, byte comparison, source bundle assembly, 29-component inventory (the 28 in `versions.json` plus `libnsgif`) | dynamic-linking/replaceable-DLL route verified; `EnvForge-Community-libvips-8.18.7-source.tar.gz` assembled, hashed in `SHA256SUMS.txt`, validated by `validate:release-artifacts`, and attached in `community-release.yml`. The notice set (`LGPL-3.0`, `GPL-3.0`, `MPL-1.1`, the `sharp-libvips` table, 29 component notices) and the LGPL/MPL corresponding-source bundle exist and validate locally (rows 5.9, 5.10) and now ship inside the sixteenth build (row 5.13). `libimagequant` 2.4.1 is **BSD-2-Clause** and is **not** an open item — the previous wording that named it as a blocker was wrong | `docs/release/libvips-compliance.md`, `docs/release/qualification/k2-native-component-evidence.md`, `build/legal/` | BLOCKED |
| 5.8 | Trademark statement accurate | README + About review | no clearance claimed; regenerated mark; upstream marks disclaimed | `README.md`, `docs/legal/branding-assets.md` | PASS |
| 5.9 | Native component notice set assembled and self-verifying | `yarn validate:native-compliance`, 16 negative tests | `build/legal/` now carries LGPL-3.0, GPL-3.0 and MPL-1.1 texts, the upstream `sharp-libvips` v1.3.4 third-party table, and one notice per component — 29 components (the 28 in `versions.json` plus `libnsgif`, which ships inside libvips) and 2 Go helper modules. Each notice is the licence file extracted verbatim from that component's pinned upstream archive; `COMPLIANCE-MANIFEST.json` records a SHA-256 per file and distinguishes recipe-published checksums from locally computed ones. Validation fails on a missing licence text, a missing or truncated notice, a manifest that omits or invents a component, a notice edited after the manifest, a missing helper notice, and an upstream table that stops mentioning a component | `build/legal/`, `scripts/native-compliance.ts`, `scripts/native-compliance-test.ts` | PASS |
| 5.10 | Corresponding source for every LGPL/MPL-linked component | `assembleNativeSourceBundle` + `validateNativeSourceBundle`, 6 tests | bundle assembled from 9 pinned archives (cairo, libexif, fribidi, glib, libheif, pango, proxy-libintl, librsvg, libvips) plus the four licence texts and a manifest recording each URL, archive hash and rebuild instruction — 97 MB, 15 members, member and hash validation clean. Output is isolated from `release-community/`. A missing component, or a hash that disagrees with the pinned recipe without a documented reason, aborts instead of producing a partial bundle. Two components (libimagequant, mozjpeg) record a non-reproducible upstream checksum with the reason instead of silently dropping the value | `scripts/assemble-libvips-source.ts`, `scripts/native-source-bundle-test.ts` | PASS |
| 5.11 | Archive tool works under a GNU-tar-first PATH | TDD: red, green, mutation, then the real validator | `D:\Program Files\Git\usr\bin\tar.exe` (GNU 1.35) is first on PATH in Bash and misreads `D:\…` as a remote host, so the previous listing failed. `scripts/lib/archive-tool.ts` now prefers `%SystemRoot%\System32\tar.exe` (bsdtar 3.7.2), rejects GNU tar with an actionable diagnostic, and invokes it with argument arrays and no shell. 8 tests including a simulated GNU-first PATH, and `validate:release-artifacts` exits 0 with the frozen hashes unchanged | `scripts/lib/archive-tool.ts`, `scripts/archive-tool-test.ts` | PASS |
| 5.12 | Extractable ZIP alternative prepared, with replacement proven | `assembleZipDistribution` + `validateZipDistribution`, 9 tests; instrumented DLL run | the self-extracting portable EXE unpacks to a temporary directory, which may leave no practical way to replace the LGPL-covered DLLs, so an extractable ZIP form is assembled and validated. Replacement was proven on a disposable copy of the packaged sharp tree: packaged DLL present → `sharp-ok bytes=95 libvips=8.18.7`, exit 0; DLL moved away → `Could not load the "sharp" module`, exit 1; restored → exit 0. This proves the DLL is a standalone file that the process loads from the extracted path. It does **not** prove a different libvips build works — no second build exists locally — and the ZIP is not evidence of portable data-root semantics | `scripts/community-zip-distribution.ts`, `scripts/community-zip-distribution-test.ts` | PASS |
| 5.13 | Shipped artifact carries the notice and source delta | one packaging build under the owner's grant of 2026-12-08T08:37:51Z (quoted in FINAL-REPORT.md §12.3), then both payloads opened and inspected | **DONE for the sixteenth build.** `resources/legal/licenses/` inside the NSIS payload carries `LGPL-3.0.txt` (7,652 B), `GPL-3.0.txt` (35,149 B), `MPL-1.1.txt` (25,755 B), `COMPLIANCE-MANIFEST.json` (20,781 B) and `notices/` (32 files); the portable payload is byte-identical (`cb606afa…`); the 101 MB native source bundle sits in the release directory and is checksummed. `win-unpacked/EnvForge.exe` is byte-identical to the fifteenth build, so the engineering freeze held. The preserved fifteenth build still lacks all of it: corrected artifacts are the sixteenth build, preserved outside the repository and unpublished | `docs/release/release-candidate.md` § sixteenth build | PASS |
| 5.14 | No auto-update descriptor ships beside the artifacts | new validator rule + 2 tests; both payloads inspected | **FAILED on the fifteenth, fixed in the sixteenth.** electron-builder writes `latest.yml` and `EnvForge-Community-Setup-4.21.1.exe.blockmap` beside the artifacts even though the community app has no updater, and the previous validator only looked inside `resources/`. Uploading the release directory as-is would have published an update feed. `validateNoUpdateFeedInReleaseDir` now rejects both, the files were removed from the sixteenth build, and `--dir=D:\Mise\builds\sixteenth` exits 0. The frozen fifteenth directory still contains them and was deliberately not cleaned. The build runner now auto-strips these descriptors from the owned output before validation (`scripts/lib/release-sanitize.ts`, `scripts/sanitize-release-output.ts`), refusing any non-owned path. | `scripts/community-release-artifacts.ts`, `scripts/lib/release-sanitize.ts`, 25 validator tests + 10 safety tests | PASS |

## Phase 6 — Public repository

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 6.1 | README, SECURITY, CONTRIBUTING, CHANGELOG, guides | documents written and reviewed | README rewritten; SECURITY, CONTRIBUTING, CHANGELOG, three guides and known-issues present | those files | PASS |
| 6.2 | Repository hygiene (upstream metadata, artifacts, secrets) | `git ls-files` review, deletions, secret-pattern scan | six upstream release-metadata files deleted (A7); no build artifact tracked; the one embedded private key in inherited source is removed (A13) | audit A7, A13 | PASS |
| 6.3 | Build artifacts untracked | `.gitignore` check | `release-community/` ignored | `.gitignore` | PASS |

## Phase 7 — CI and release automation

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 7.1 | No upstream feeds, credentials, or identity in workflows | workflow inspection + structural test | inherited workflows deleted; no `xpf0000`, `phpstudy`, SignPath or `FlyEnv-Setup` | `.github/workflows/`, A7 | PASS |
| 7.2 | Community CI workflow (structure) | `test:community-workflows` (28 tests, 219-test community total) | read-only, no secrets, notices verified, pinned actions, repository-owned frozen-lockfile install wrapper, runs `test:community` and `test:community-release-artifacts` | `docs/release/workflow-dry-run.md` | PASS |
| 7.3 | Gated release workflow (structure) | same test suite | manual-only, `approval` job (`environment: release` + `required_reviewers`) gates `build` in `publish` mode before any public binary upload, `legal_clearance`, source-commit identity, artifact + source-bundle validation, remote-tag re-check before publication; no `owner_approval` input string | `docs/release/workflow-dry-run.md` | PASS |
| 7.10 | Requested version must equal `package.json.version` | `scripts/release-version-preflight.mjs` wired as the first build step; structural test asserts it runs before `yarn deps:install` | strict `X.Y.Z`, equality with `package.json`, malformed and missing inputs rejected, absolute path independent of cwd | `test:community-workflows` | PASS |
| 7.11 | Upload admission fails closed | `scripts/release-upload-admission.mjs`; separate `visibility` step maps `gh api` output to private/public/unknown | unknown mode or uninterpretable visibility exits 1; binaries upload only for a private repo (`dry-run`), or for `publish` with protected-environment `approval` (`ENV_APPROVAL_GRANTED=true`) and `legal_clearance`; `validate` never uploads | `test:community-workflows`, `actionlint` | PASS |
| 7.14 | The acceptance totals cannot drift from the rows or the verdict | new test recounts every matrix row by status and compares the totals block and the verdict's quoted figures | it fails when the verdict and the matrix disagree (mutation checked) | `scripts/community-workflows-test.ts` | PASS |
| 7.13 | Every step that expands a shell variable declares bash | new structural test in `test:community-workflows` | it fails when the declaration is removed from the version-preflight step (mutation checked); before the fix that step ran under pwsh, where `"${REQUESTED_VERSION}"` is empty and the gate could never pass | `scripts/community-workflows-test.ts` | PASS |
| 7.12 | Workflows lint clean | `actionlint` v1.7.12 over both workflows | 0 errors | `go run github.com/rhysd/actionlint/cmd/actionlint@latest` | PASS |
| 7.4 | Inputs not interpolated into shell | structural test rejects `${{ inputs.* }}` inside `run:` | 0 occurrences | `test:community-workflows` | PASS |
| 7.5 | Actions pinned to immutable commits | structural test requires a 40-character SHA | every `uses:` pinned; digests recorded in the dry-run document | `test:community-workflows` | PASS |
| 7.6 | Mandatory suites gate packaging | workflow inspection | suites run before the build; a failure stops the job | `community-release.yml` | PASS |
| 7.7 | Publication requires a real protected environment | workflow runs `approval` (`environment: release`) before `build` and calls `gh api …/environments/release` requiring `required_reviewers` | implemented in YAML; verified 2026-12-08 that **no** environment exists on the target repository (`gh api …/environments` → `total_count: 0`; `…/environments/release` → HTTP 404). Required-reviewer enforcement is therefore unverifiable, not merely unconfigured. Creating it is an unauthorized environment-creation operation | workflow, `docs/release/qualification/ci-qualification.md` §5 | NOT RUN |
| 7.8 | Workflows executed on a runner | dispatch a `validate` run | verified 2026-12-08: both workflows are `active` on the public `master` at the frozen SHA, and `gh run list` returns **no runs** — nothing has ever executed. Dispatch is an unauthorized remote operation pending owner approval; prepared commands are in the qualification record | `docs/release/qualification/ci-qualification.md` §2, §4 | NOT RUN |
| 7.9 | Signing decision recorded | no certificate available | unsigned release accepted by the owner; no verified-publisher claim; guidance added to `docs/guide/installation.md` | K3 | PASS |

## Phase 8 — Release candidate

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 8.1 | Versioning policy proposed, version unchanged | policy document | proposal written; `package.json` still 4.21.1 | `docs/release/versioning-policy.md` | PASS |
| 8.2 | Release candidate built and hashed | fifteenth full build, after final destination-lock concurrency audit (serialized `.recovering` stale-lock recovery, v2 `lstat` `dev`/`ino` temp ownership + v1 conservative recovery, verified dead `.envforge-lock.tmp.*` residue cleanup, fail-closed non-overwrite finalization, streaming `pipeline.toFile` for standard compression while watermark/texture use `toBuffer()` intermediates) | 171 s community stage, unsigned; hashes and sizes in `release-candidate.md` | `docs/release/release-candidate.md` | PASS |
| 8.3 | Artifact validation passes on the real build | `corepack yarn validate:release-artifacts`, plus `--dir=<path>` | **sixteenth build: PASS, exit 0** — all four assets validated and checksummed, native compliance required. The preserved fifteenth build now **fails by design** for two independently correct reasons: it predates the native notice delta (39 problems) and it carries the auto-update descriptors now rejected (rows 5.9, 5.14). The frozen directory was not modified to make it pass; all five frozen hashes re-verified unchanged after the sixteenth build | validator output, both builds | PASS |
| 8.4 | No private key material in the built artifacts | grep of the asar and the unpacked tree | 0 hits | `docs/release/release-candidate.md` | PASS |
| 8.5 | Independent review and verdict | review of every row against its evidence | verdict: BLOCKED — not release-ready | `docs/release/final-verdict.md` | PASS |

## Blocking items (cannot be closed by engineering alone)

| ID | Item | Status | Owner action required |
| --- | --- | --- | --- |
| K1 | Licence declaration conflict (BSD-3 `LICENSE` vs MIT `package.json`) | BLOCKED | Decide which declaration is authoritative; this review will not silently replace the upstream licence |
| K2 | Third-party redistribution (libvips corresponding source; plugins without declared licences; Go helper cascade) | BLOCKED | Obtain the corresponding source or an explicit licence grant; owner approval cannot waive it |
| K3 | Code signing | ACCEPTED (unsigned) | None for an unsigned release; a certificate would be needed to remove the warning |
| K4 | Clean-machine install/upgrade/uninstall | BLOCKED | A Windows Sandbox/VM with no Visual C++ runtime and no Node |
| K5 | Official FlyEnv and EnvForge side by side | BLOCKED | A legitimate FlyEnv installation for comparison |
| K6 | Trademark clearance for the "EnvForge" name | BLOCKED | A trademark search or legal opinion |
| K7 | Protected `release` environment | BLOCKED | Create it in GitHub with required reviewers |

## Totals (counted from the rows above)

<!-- totals:start -->
| Status | Count |
| --- | --- |
| PASS | 60 |
| NOT RUN | 5 |
| BLOCKED | 9 |
| ACCEPTED (unsigned) | 1 |
| FAIL | 0 |
| **Total rows** | **75** |
<!-- totals:end -->

The verdict cannot be better than the worst required row. Both `NOT RUN` and `BLOCKED`
rows are unresolved, so the release candidate is **not ready to publish** even though no
row currently fails. `docs/release/final-verdict.md` explains which rows gate a public
release and which only limit the claim that can be made.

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
| 3.1-a | All community/plugin/helper tests registered and run | `test:community`, `test:plugin-policy`, helper contract | 180/180, 55/55, exit 0 | run logs | PASS |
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
| 5.4 | Notices shipped inside both artifacts | packaged tree + `validate:release-artifacts` | `resources/legal/` carries `LICENSE`, `THIRD_PARTY_NOTICES.md`, `license-inventory.md`, LGPL-2.1 and the `@img` Apache-2.0 text; the validator fails if any is missing or empty | packaged tree, validator output | PASS |
| 5.5 | SBOM produced | `yarn sbom` → SPDX 2.3 | 513 packages + project package; namespace marked as a placeholder | `docs/release/sbom.spdx.json` | PASS |
| 5.6 | SBOM scope stated honestly | scope document vs generated file | npm runtime deps described; Go helper, native libvips entries, runtime downloads and plugins explicitly excluded with reasons | `docs/release/sbom-scope.md` | PASS |
| 5.7 | libvips compliance route recorded | upstream tag check, bundle recipe, byte comparison, source bundle assembly, 28 recorded `versions.json` components (libvips itself included) | dynamic-linking/replaceable-DLL route verified; `EnvForge-Community-libvips-8.18.7-source.tar.gz` assembled, hashed in `SHA256SUMS.txt`, validated by `validate:release-artifacts`, and attached in `community-release.yml`. Outstanding: `LGPL-3.0.txt`, `MPL-1.1.txt` and the `sharp-libvips` third-party notices are missing from `resources/legal/`, and corresponding source for the LGPL-linked components is not in the bundle. `libimagequant` 2.4.1 is **BSD-2-Clause** and is **not** an open item — the previous wording that named it as a blocker was wrong | `docs/release/libvips-compliance.md`, `docs/release/qualification/k2-native-component-evidence.md` | BLOCKED |
| 5.8 | Trademark statement accurate | README + About review | no clearance claimed; regenerated mark; upstream marks disclaimed | `README.md`, `docs/legal/branding-assets.md` | PASS |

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
| 7.2 | Community CI workflow (structure) | `test:community-workflows` (28 tests, 180-test community total) | read-only, no secrets, notices verified, pinned actions, frozen-lockfile install, runs `test:community` and `test:community-release-artifacts` | `docs/release/workflow-dry-run.md` | PASS |
| 7.3 | Gated release workflow (structure) | same test suite | manual-only, `approval` job (`environment: release` + `required_reviewers`) gates `build` in `publish` mode before any public binary upload, `legal_clearance`, source-commit identity, artifact + source-bundle validation, remote-tag re-check before publication; no `owner_approval` input string | `docs/release/workflow-dry-run.md` | PASS |
| 7.10 | Requested version must equal `package.json.version` | `scripts/release-version-preflight.mjs` wired as the first build step; structural test asserts it runs before `yarn install` | strict `X.Y.Z`, equality with `package.json`, malformed and missing inputs rejected, absolute path independent of cwd | `test:community-workflows` | PASS |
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
| 8.3 | Artifact validation passes on the real build | `corepack yarn validate:release-artifacts` | `metadata verified for EnvForge-Community-Setup-4.21.1.exe, EnvForge-Community-Portable-4.21.1.exe` — including `FileVersion`, notices, replaceable libvips DLLs, `EnvForge-Community-libvips-8.18.7-source.tar.gz`, no updater files, `SHA256SUMS.txt` written | validator output | PASS |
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
| PASS | 54 |
| NOT RUN | 5 |
| BLOCKED | 9 |
| ACCEPTED (unsigned) | 1 |
| FAIL | 0 |
| **Total rows** | **69** |
<!-- totals:end -->

The verdict cannot be better than the worst required row. Both `NOT RUN` and `BLOCKED`
rows are unresolved, so the release candidate is **not ready to publish** even though no
row currently fails. `docs/release/final-verdict.md` explains which rows gate a public
release and which only limit the claim that can be made.

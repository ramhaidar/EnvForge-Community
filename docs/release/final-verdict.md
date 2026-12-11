# Final Verdict — EnvForge Community Public Release Readiness

Current update: 2026-12-10 (build 21 packaged proof). **BLOCKED FOR PUBLIC RELEASE.** HEAD is `5db15714922d5c8230f376bbf3cc899f0c9317ab`; the remote `master` was not re-queried in this pass, so `ea5fb897dd6a1b24122ec3ff6146ee3675287cc4` stands as last measured; no commit, push, tag, dispatch, upload or publication happened. Build 21 was the single authorized packaging build, produced from the isolated snapshot `E:\EnvForge-builds\twentyfirst-src`, and it exited 0 in 442 s with `release artifacts for 4.21.1 validated`: Setup `275204f780dbb77cc833a00b6232ad252cdfe0a2cc9a8f142672da97919d8fcc` 156,656,865 B, Portable `178a8a8ac5b0b03538af5e646006fe478c5fea124194f18f45cf4f1012843256` 156,377,666 B, libvips source `32a77f4e95c38674b32917b711d4a3375ef1e42b21cde267ea3b40821c0213b3` 28,065,478 B, native source `8fdf90eca5dfe69d0c66bccf9140018776a0dc9fd805d6357d9f970fc68ae8ac` 142,150,090 B, `sha256sum -c` 4/4 OK, Electron 39.8.10, `yarn.lock` byte-identical to the checkout, no `app-update.yml`/`latest.yml`/`.blockmap`, legal notices present, `FileVersion`/`ProductVersion` 4.21.1. The extractable ZIP `19477d6a0e827450b2be41f1de8961f13f9e012370a74fe7b308093c63d582f2` (211,310,599 B, 388 members) was assembled from `win-unpacked` with payload identity taken from an independent 7-Zip extraction of the hash-verified Portable (304 files, 0 problems), then extracted and validated; `7z t` reports `Everything is Ok`. **The packaged Redis gap is closed.** In the packaged application — proven to be this candidate because the extracted `EnvForge.exe` hashes to `ddeb9e9122fab3bd4de6b868a184c071d5180716aea7cf5dd5d33fea6b600d6d` — both shipped runtimes started with one launch record and a zero-byte error log, served `PING`/`SET`/`SAVE`, wrote their RDB and returned the stored key after restart (8.12.2 `rq:evidence=b21-8122`, PIDs 9480→19400; 7.4.11 `b21-7411`, PIDs 3020→21360). With an unrelated wildcard listener on 6379 (PID 564, separate binary and data root, sentinel key) the collision rendered as the real modal **`Redis Port 6379 In Use`** naming the port and quoting `bind: Address already in use`; `Cancel` closed it with no navigation; after the duplicate window a fresh attempt rendered it again; `Open Redis Configuration` switched to the visible Configuration tab; `6379 → 6421` was saved there and the start recovered on 6421 (PID 20984) while the unrelated listener kept 6379 and its sentinel. An invalid port produced a generic `Error: undefined` annotation and no collision title, which is recorded as an unhelpful-message observation rather than a collision defect. Row 4.8 is therefore **PASS**, and the matrix totals move with it: **85 rows — 70 PASS, 4 NOT RUN, 10 BLOCKED, 1 ACCEPTED (unsigned), 0 FAIL**. Packaged smoke on this candidate confirms branded metadata on both executables, isolated userData and runtime roots with no FlyEnv directory created, the packaged native payload (`node-pty` ConPTY, `sharp`, `7zip-bin` under `app.asar.unpacked`), and a plugin source panel reporting the configured official registry as `Connected`; image compression, the Capturer flow, feedback export and Win32 ConPTY through a GUI terminal were **NOT RUN** behaviourally in this pass, and no Sandbox install was available. Candidate preservation: builds 15, 19 and 20 re-verified byte-identical from their recorded manifests; builds 16, 17 and 18 remain **MISSING / NOT REVERIFIABLE** as historical missing evidence, which does not qualify or disqualify candidate 21. Owner gates `PUSH`, `PL_ENDPOINT`, `HOST_VIRTUALIZATION`, `CI_DISPATCH`, `TAG`, `LEGAL_CLEARANCE`, `K7`, `PUBLICATION_AUTHORIZED` are unchanged and open; `LEGAL_CLEARANCE` and `PUBLICATION_AUTHORIZED` are false, and K7 stays a protected release environment with an independent reviewer separate from CI authorization.

Previous update: 2026-12-10 (build 20 packaged re-test). **BLOCKED FOR PUBLIC RELEASE.** HEAD is `5db15714922d5c8230f376bbf3cc899f0c9317ab`; the remote `master` was not re-queried in this pass, so `ea5fb897dd6a1b24122ec3ff6146ee3675287cc4` stands as last measured; no push, tag, dispatch, upload or publication happened. Build 20 exists in its own directory `D:\Mise\builds\twentieth-dist` and is fully verified: Setup `5e06f277…` 156,652,178 B, Portable `58b6d713…` 156,373,044 B, libvips source `1f14bfe0…` 28,065,480 B, native source `f3193f62…` 142,150,031 B, release-qualified ZIP `5f5e55e5…` 211,309,316 B with 388 members and payload identity from a 304-entry manifest with 0 problems, `sha256sum -c` 4/4 OK, `FileVersion`/`ProductVersion` 4.21.1, no updater descriptor, and the four preserved candidates re-hashed byte-identical. The packaged Redis rows were re-run against the fixes proved in the host-proof pass: 8.12.2 and 7.4.11 both start with a single success verdict and no false failure, serve `PING`/`SET`/`SAVE`, write their RDB, stop clean and restart with the stored key; a real occupied port is refused with `[REDIS_PORT_COLLISION:PORT=6379]` plus `bind: Address already in use` while the unrelated listener keeps its key; the Configuration page saves a new port and recovery succeeds on it. **One packaged gap remains and it is now specific**: the collision dialog never renders — three timed captures and the accessibility tree show no modal and no toast, while toasts work elsewhere in the same build, so the port-naming notification and the dialog-gated `Open Redis Configuration` action stay unproven. Row 4.8 is therefore **PARTIAL**, not PASS and not BLOCKED on the lifecycle. The Portable artifact was also re-confirmed relocating into a root with spaces and non-ASCII characters (per-root conf token `7a081356ed`), while the unpacked `EnvForge.exe` was measured to read state from `%APPDATA%\EnvForge-Community` and is not isolated between directories. Packaged Sharp 0.35.5, `node-window-manager` and `node-pty` (ConPTY `PTY_OK`) all load and run; the Capturer flow, plugin source-status panel and feedback export were **NOT RUN** behaviourally for build 20. Matrix totals are unchanged: **84 rows — 69 PASS, 4 NOT RUN, 10 BLOCKED, 1 ACCEPTED (unsigned), 0 FAIL**, with row 4.8 outside that vocabulary. Owner gates `PUSH`, `PL_ENDPOINT`, `HOST_VIRTUALIZATION`, `CI_DISPATCH`, `TAG`, `LEGAL_CLEARANCE`, `K7`, `PUBLICATION_AUTHORIZED` are unchanged and open; `LEGAL_CLEARANCE` and `PUBLICATION_AUTHORIZED` are false.

Previous update: 2026-12-10 (later pass — Windows Redis start path). **BLOCKED FOR PUBLIC RELEASE.** HEAD is `5db15714922d5c8230f376bbf3cc899f0c9317ab`; the remote `master` is still `ea5fb897dd6a1b24122ec3ff6146ee3675287cc4` (re-verified read-only). The two Windows Redis defects recorded against build 19 — a start that worked reported as failed, and a collision message that never named the port — are closed at source and proved on real MSYS2 runtimes below the GUI: `scripts/redis-start-host-proof.ts` exited 0 with `HOST_PROOF_OK` on 8.12.2 and 7.4.11, 10/10 consecutive starts each with one `info:` log and `PONG` and zero false failures, foreground mode, an exclusive-wildcard occupied port refused with `[REDIS_PORT_COLLISION:PORT=58435]`/`PORT=52604` plus `bind: Address already in use` while the unrelated listener kept the port, free-port recovery, `proof:sentinel` surviving a stop/start, and two isolated roots with distinct per-root configuration names including one with spaces and non-ASCII. The host proof also found and closed a stale launch record that made the second start fail closed while its own daemon was serving. Suites at this tree: `test:community` **398/398**, `test:redis-windows-start` 10/10, `test:redis-port-collision` 9/9, `test:redis-process-ownership` 8/8, `test:service-start-diagnostics` 12 passed/0 failed, `test:plugin-policy` 71/71, `test:community-zip` 46/46, `test:community-workflows` 33/33, `test:native-compliance` 68/68, `test:release-safety` 12/12, `test:community-release-artifacts` 25/25, `test:plugin-source-status` 16/16, `test:deps-install` 27/27, `test:redis-config-relocation` 5/5; `git diff --check` exit 0, `tsc --noEmit` 53 errors against the 54-error baseline. Row 4.8 stays **BLOCKED** on the packaged re-test only (port-naming notification, Open Configuration, recovery). Build 20 is **NOT RUN** and unauthorized; no commit, push, tag, dispatch, upload or publication happened, and `yarn.lock` and Electron 39.8.10 are untouched. The matrix now counts **84 rows: 69 PASS, 4 NOT RUN, 10 BLOCKED, 1 ACCEPTED (unsigned), 0 FAIL** — 78 numbered acceptance rows (one of which, 4.8, carries a PARTIAL cell and is therefore not counted by the totals test) plus 7 K-gate rows. Row 4.8 stands at PARTIAL for one reason only: the packaged re-test.

Previous, 2026-12-10 (payload identity). **BLOCKED FOR PUBLIC RELEASE.** HEAD is `5db15714922d5c8230f376bbf3cc899f0c9317ab`; the remote `master` is still `ea5fb897dd6a1b24122ec3ff6146ee3675287cc4` (re-verified read-only), so the plugin source-status fix remains local only. New in this pass, all local and all measured: the eighteenth **payload identity is established** — the preserved Setup installer extracted independently with 7-Zip 19.00 yields 304 files whose manifest matches `win-unpacked` with zero problems, and the preserved ZIP equals that payload plus `DISTRIBUTION-README.txt` only; the ZIP assembler no longer publishes under the release name before validation (rejected, extraction-failed, listing-only and unverified runs publish under `.NOT-RELEASE`/`.listing-only` names and exit 1, six new regressions, `test:community-zip` **43/43**, aggregate **366/366**); packaged row 4.1 stays PASS; row 4.3's window-manager half is now **driven through the shipped Capturer** against a disposable marker window, with node-pty still unexercised; row 4.2 gained a **PASS on the occupied-port collision** and a reproduced runtime defect that blocks the managed start. No push, tag, dispatch, upload or publication.

**Previous, 2026-12-09T14:00Z.** HEAD `5db15714`; since the eighteenth build the candidate gained a verified extractable ZIP (`cbdd9927…`) and three packaged GUI rows were attempted: 4.1 image compression PARTIAL, 4.2 Redis NOT RUN (no runtime in the candidate), 4.3 native modules PARTIAL (Sharp proven through the packaged UI, node-pty and window-manager not exercised, relocation measured).
**Historical, 2026-12-09T10:57Z.** HEAD was `ea5fb897dd6a1b24122ec3ff6146ee3675287cc4` and equalled `origin/master` on `ramhaidar/EnvForge-Community` then (pushed `2026-12-09T10:41:28Z`), repository `public` (`fork:true`). The working tree carried the owner-authorised plugin source-status correction as uncommitted changes (`FINAL-REPORT.md` §0.15), so A1/A2 were no longer the only `src/` edits; the seventeenth candidate is unchanged and was built from `5ba31fc5` plus the archive listing buffer fix, which predates this correction.
Since that build, 26 non-source paths changed (workflows, scripts, docs, `package.json` script entries only). The canonical full-release command provisions, captures and assembles before packaging, so the clean-runner sequence defect is closed at source level; the dependency-installation wrapper is committed and measured on this host (`test:community` **332/332**, `test:deps-install` **25/25**). **Actual runner execution remains NOT RUN.** A first packaged GUI sweep of the seventeenth candidate was completed (`qualification/packaged-gui-seventeenth.md`): branding, navigation, feedback export and shutdown PASS, image add anomaly NOT PASS, Redis start and node-pty GUI NOT RUN. No new packaging build, commit, push, tag, dispatch or publication was performed by this pass. K1, K2, K4, K5, K6 and K7 remain open, and `LEGAL_CLEARANCE`/`PUBLICATION_AUTHORIZED` are false. The open decisions are in `qualification/owner-decisions-packet-2026-12-09.md`; the older evidence below is historical, not the status of the edited tree.

> **Update 2026-12-08 (corrective tooling pass) — historical.** `test:community` now runs **257 tests** and passed
> **257/257 across 20 consecutive Bash and 20 consecutive PowerShell runs**, plus 20 rounds × 3 concurrent
> image-stress runs with zero failures, after the owner-authorized A1/A2 source patches (exact BigInt file
> identity; bounded ownership-aware lock retry). The 219/28/22 figures in the verification table below are
> the earlier pass and are kept as historical. The top-level verdict is unchanged: **BLOCKED for public
> release**. New tooling closes the native-source validator gap, the missing native-source preparation
> path, the build-output clobber risk, the update-descriptor debris and the workflow asset parity;
> corresponding source is still incomplete for librsvg 2.63.2 and all legal/environment gates remain open.
> See `docs/release/qualification/session-ledger.md` and `owner-decisions-packet-2026-12-08.md`.

## What was done

| Area | Outcome |
| --- | --- |
| Baseline and audit | `docs/release/release-baseline.md`, `docs/release/release-readiness-audit.md` (A1–A17) |
| Acceptance matrix | `docs/release/release-acceptance-matrix.md` is the single authoritative status record: 85 rows — 70 PASS, 4 NOT RUN, 10 BLOCKED, 1 ACCEPTED, 0 FAIL. The legacy gate documents are pointers to it |
| Security review | `docs/release/security-review.md` — six areas, a verdict per claim, three rows deliberately left NOT VERIFIED |
| Branding | original vector identity, 16–512 raster ladder, 7-frame ICO, NSIS graphics, tray and About wiring; `docs/legal/branding-assets.md` |
| Locale branding | all 34 shipped locales audited; `setup.windowsPrivilege.elevated` leak fixed across 30 locales; the 48 remaining `flyenv.com` links are labelled upstream documentation |
| Legal evidence | `THIRD_PARTY_NOTICES.md`, `docs/release/license-inventory.md` (513 packages), `docs/release/sbom.spdx.json` + `sbom-scope.md`, `docs/release/redistribution-report.md`, `docs/release/libvips-compliance.md` |
| Public docs | `README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, three guides, `docs/release/known-issues.md` |
| Automation | upstream release workflows deleted; `community-ci.yml` (read-only) and `community-release.yml` (gated) added and structurally tested; `docs/release/workflow-dry-run.md` |
| Portable behaviour | two concurrent portable instances isolated; scrubbed-environment launch passed; `docs/release/portable-relocation.md`, `docs/release/isolation-proxy-report.md` |
| Persistence | `docs/release/upgrade-persistence-report.md` — path matrix, store separation, and NSIS upgrade + silent `QuietUninstallString` (`/S /currentuser`) verified |
| Packaged GUI | `docs/release/gui-acceptance-report.md` — launch, branding, onboarding, Image Compression Add Image (single/multiple PNGs, compression, cancel), site migration, About, Auto Update, feedback export |
| Release candidate | rebuilt fifteen times; `docs/release/release-candidate.md` carries the hashes of the final artifacts including `EnvForge-Community-libvips-8.18.7-source.tar.gz` |
| Security remediation | embedded RSA key pair removed from the site-list store; unused `node-rsa` excluded from the package; upstream feedback submission disabled and replaced by a local export |

## Historical verification actually run at the end of the earlier review

| Command | Result |
| --- | --- |
| `yarn test:community` | 219 tests. 219 pass on the last clean run, but 4 of the last 5 aggregate runs had 1–2 fail-safe failures in `image-compress-dialog-test.ts` (see `docs/release/qualification/FINAL-REPORT.md` §12.2), so the suite is not claimed as unconditionally green |
| `yarn test:plugin-policy` | 55 tests, 55 pass, 0 fail |
| `yarn test:community-workflows` | 28 tests, 28 pass, 0 fail |
| `yarn test:community-release-artifacts` | 22 tests, 22 pass, 0 fail (17 originally; three packaged native-compliance cases and two auto-update-descriptor cases added) |
| `tsx --test scripts/community-host-store-test.ts` | 27 tests, 27 pass, 0 fail |
| `yarn test:community-feedback` | 7 tests, 7 pass, 0 fail |
| `test:redis-process-ownership`, `test:redis-config-relocation`, `redis-port-collision-test` | 2, 5, and 4 tests, all pass |
| `image-compress-dialog-test` | 25 tests, 25 pass, 0 fail (dialog ownership, batch collision protection, serialized `.recovering` stale-lock recovery, `lstat` `dev`/`ino` temp-output ownership verification + v1 conservative recovery, verified dead-owner `.envforge-lock.tmp.*` residue cleanup, fail-closed non-overwrite `link()` finalization, streaming `pipeline.toFile` for standard compression while watermark/texture paths use `toBuffer()` intermediates, bounded concurrency `max(1, min(4, cpus().length))`, 0-byte user sentinel preservation, NTFS hard-link & junction detection) |
| `actionlint` v1.7.12 over both workflows | 0 errors |
| `corepack yarn build:win:community` | exit 0, 179.09 s (171 s community stage), unsigned; no `app-update.yml`; notices in `resources/legal/`; libvips source bundle assembled |
| `corepack yarn validate:release-artifacts` | pass — names, notices, metadata including `FileVersion`, replaceable libvips DLLs, libvips source bundle, no updater config, no key material, `SHA256SUMS.txt` written |
| Packaged UI (portable and installed) | portable Image Compression Add Image (single/multiple PNGs, colliding basenames + existing destination sentinel protection, unchanged originals, cancel), Feedback export to Downloads, Settings/About/Plugin Market, representative module navigation, NSIS silent install/upgrade/silent `QuietUninstallString` (`/S /currentuser`) |

No assertion was weakened to reach these results. Where a test could not be satisfied the
code was fixed (`plugins/ntp-server/render/aside.vue`, the tray icon path, the missing
`afterPack` hook, the feedback export, the artifact-validator PowerShell join), or the
test was updated because its subject no longer exists (the deleted upstream workflows).

## Remediated during this review

| ID | Finding | Remediation |
| --- | --- | --- |
| A13 | RSA private key embedded in the site-list code, and the library used to obfuscate with it | key pair and `node-rsa` use removed from `HostFile.ts`; `host.json` is versioned plain JSON with a SHA-256 check; unreadable files are preserved with a recovery copy; 27 regression tests; `node-rsa` excluded from the package; validator rejects the key header |
| A11 | Feedback posted to the upstream API | community builds write a report to the Downloads folder, show the path and reveal the file; the message never claims a submission; the main-process handler rejects submission; 7 tests pin it |
| A12/A6 | Foreign update feed and missing project notices in packaged resources | `afterPack` deletes `resources/app-update.yml`; `extraResources` maps the notices into `resources/legal/`; the validator enforces both |
| A14 | Executable publisher attributed to the upstream author | community metadata set; upstream copyright retained in the metadata, `LICENSE` and `THIRD_PARTY_NOTICES.md` |
| A10 | Upstream documentation links presented as project docs | all 48 occurrences relabelled as FlyEnv upstream documentation in every locale |

## Blocking items — each needs the owner

| ID | Blocking question | Why engineering cannot close it |
| --- | --- | --- |
| K1 | Which licence applies? `LICENSE`, `package.json` and `AGENTS.md` all declare BSD-3-Clause as of the owner decision on 2026-12-11; the `MIT` field dated from the 2020-04-19 initial commit and predated `LICENSE` (2023-02-22). | Closed as metadata alignment on the owner's instruction. It is **not** a legal opinion: name and artwork rights, plus third-party redistribution (K2), stay open and still block publication. |
| K2 | Clear the remaining redistribution gaps. Libvips corresponding source (`libvips` 8.18.7 + `sharp-libvips` v1.3.4 + `build-win64-mxe` v8.18.7) is now assembled into `EnvForge-Community-libvips-8.18.7-source.tar.gz`, hashed, and validated; transitive statically linked libraries in `libvips-42.dll` (`versions.json`: 28 components, `vips` included) remain unresolved. Plugins are not redistributed in binary form, but their **source is redistributed** by publishing the repository, and no `plugins/*` subtree carries a licence. The Go helper still inherits K1. | Requires a licence decision (K1) or a grant this fork cannot give itself; owner approval cannot waive a third-party right. |
| K4 | Clean-machine install/upgrade/uninstall | **PARTIAL** — Sandbox stages A–Z2 executed (install, launch, shutdown, uninstall, reinstall preservation, coexistence, uninstall independence); standard-user/UAC/SmartScreen and a really clean OS are still missing. Measured 2026-12-10: no Windows ISO on C: or E:, the Hyper-V management surface is not installed, and the Windows Sandbox on this host runs sessions as an administrator, so a standard-user VM needs three separate approvals (role/elevation, legitimate media, standard local account). |
| K5 | Official FlyEnv and EnvForge side by side | **PARTIAL** — official 4.21.2 and Community 4.21.1 install side by side, both start, and uninstall independence holds in both orders; only the rights question remains. |
| K6 | Trademark clearance for the "EnvForge" name | Needs a trademark search or legal opinion. |
| K7 | Protected `release` environment | Must be created in GitHub with required reviewers. |

K3 (code signing) is **ACCEPTED**: the owner accepted an unsigned first release. No
verified-publisher status is claimed anywhere, and `docs/guide/installation.md` warns that
Windows may show a SmartScreen prompt without overstating it.

## Not run — must not be read as passed

- Per-service portable relocation and packaged-GUI service start/stop for Nginx, Apache, Caddy,
  FrankenPHP, PHP, MySQL, MariaDB, PostgreSQL, MongoDB. Do **not** read this as "no service binary
  was exercised": the native Windows Redis 7.4.0 binary was exercised headlessly twice
  (REDIS-01 `PING`/`PONG`/clean stop, and REDIS-02a a genuine port collision on ports 57254 and
  62493 that produced `[REDIS_PORT_COLLISION:PORT=<port>]`, left no managed process, and left the
  unrelated instance answering `PONG`). What was not exercised is any packaged-GUI service
  lifecycle, and no Redis relocation was re-tested on this candidate — the Redis relocation result
  in matrix row 4.6 is earlier evidence, not this session's. See
  `docs/release/qualification/redis-qualification.md`.
- The packaged Redis **collision modal**: the occupied-port refusal was exercised in the packaged GUI on 2026-12-10 (unrelated listener on 6379, managed Start refused, `exit code: 1`, nothing left behind, unrelated listener still `PONG`), but no modal was captured, so the port-naming and Open-Configuration recovery sub-steps remain unproven; the managed start/stop lifecycle itself is blocked by a reproduced runtime defect (the msys2 `redis-server.exe` cannot open the absolute conf path the application passes). See `qualification/redis-qualification.md` §6.
- Live plugin registry install/remove (no live third-party registry configured/published).
- Hostile-archive traversal, secret logging, a foreign update file.
- Any GitHub Actions execution; the workflows were validated structurally (`actionlint`
  v1.7.12 + 28 workflow tests), and the protected `release` environment does not exist yet
  (note: GitHub Free on private repositories does not support protected environment
  required reviewers; public repositories support it).
- All-locale UI switching (only `en` observed).
- Reading a site list written by a build that shipped the removed key. Correction: this is
  no longer "preserved but not loaded". Matrix row 3.3-b records a launched portable instance
  that migrated a seeded legacy `host.json` to version 2 with both records and a valid
  checksum, keeping one `host.recovery-*.json` copy; 3.3-c..3.3-e record the corruption,
  schema-failure and rollback paths. What remains unsupported is **downgrade** to a build
  that predates the v2 store (`docs/release/known-issues.md` K13), which is a different
  limitation from migration.

## What would move the verdict to ready

1. Owner answers the six blocking items in the table above.
2. K1 resolved in the repository, and the verified libvips corresponding source shipped
   or offered with the release.
3. Upgrade over an existing install executed on a machine that can be reset.
4. Clean-machine installation executed in Windows Sandbox or a VM.
5. The workflow `validate` path executed on the public remote (no artifact upload), and the
   protected-environment gate proven separately with required reviewers actually configured.
   Do **not** create a throwaway version or tag to exercise `publish`; that writes a public
   release artifact. See `docs/release/qualification/ci-qualification.md`.
6. A first CHANGELOG-dated version tag, per `docs/release/versioning-policy.md`.

Until then the artifacts remain a candidate: buildable, testable, and honest about what
has not been proven.

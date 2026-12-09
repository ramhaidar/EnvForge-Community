# Final Verdict — EnvForge Community Public Release Readiness

Current update: 2026-12-09T06:57Z. **BLOCKED FOR PUBLIC RELEASE.** HEAD is `6399752ed3ed670a7adc87a9207921963afe46a0`, working tree clean, `origin/master` equal to HEAD, live remote read read-only returning the same SHA, repository observed `public` (`fork:true`). A1/A2 remain the only
`src/` edits; the seventeenth candidate is unchanged and was built from `5ba31fc5` plus the archive listing buffer fix.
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
| Acceptance matrix | `docs/release/release-acceptance-matrix.md` is the single authoritative status record: 75 rows — 60 PASS, 5 NOT RUN, 9 BLOCKED, 1 ACCEPTED, 0 FAIL. The legacy gate documents are pointers to it |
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
| K1 | Is the project MIT or BSD-3-Clause? `LICENSE` and `package.json` disagree. | Only the copyright holder can settle a licence. The owner chose to leave this BLOCKED, and this review will not silently replace the upstream licence. |
| K2 | Clear the remaining redistribution gaps. Libvips corresponding source (`libvips` 8.18.7 + `sharp-libvips` v1.3.4 + `build-win64-mxe` v8.18.7) is now assembled into `EnvForge-Community-libvips-8.18.7-source.tar.gz`, hashed, and validated; transitive statically linked libraries in `libvips-42.dll` (`versions.json`: 28 components, `vips` included) remain unresolved. Plugins are not redistributed in binary form, but their **source is redistributed** by publishing the repository, and no `plugins/*` subtree carries a licence. The Go helper still inherits K1. | Requires a licence decision (K1) or a grant this fork cannot give itself; owner approval cannot waive a third-party right. |
| K4 | Clean-machine install/upgrade/uninstall | No Windows Sandbox or VM available on this host. |
| K5 | Official FlyEnv and EnvForge side by side | No legitimate FlyEnv installation available; a cracked binary is not an option. |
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
- The packaged Redis **collision modal**: presentation and the Open-Configuration recovery path are
  unexecuted because no GUI-automation capability existed. The collision decision itself is no
  longer unproven.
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

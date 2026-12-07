# Final Verdict — EnvForge Community Public Release Readiness

Date: 2026-12-07. Verdict: **BLOCKED — not release-ready.**

Publication, tagging, committing, and pushing were not performed. This document
authorises none of them.

## What was done

| Area | Outcome |
| --- | --- |
| Baseline and audit | `docs/release/release-baseline.md`, `docs/release/release-readiness-audit.md` (A1–A17) |
| Acceptance matrix | `docs/release/release-acceptance-matrix.md` is the single authoritative status record: 57 rows — 43 PASS, 4 NOT RUN, 9 BLOCKED, 1 ACCEPTED, 0 FAIL. The legacy gate documents are pointers to it |
| Security review | `docs/release/security-review.md` — six areas, a verdict per claim, three rows deliberately left NOT VERIFIED |
| Branding | original vector identity, 16–512 raster ladder, 7-frame ICO, NSIS graphics, tray and About wiring; `docs/legal/branding-assets.md` |
| Locale branding | all 34 shipped locales audited; `setup.windowsPrivilege.elevated` leak fixed across 30 locales; the 48 remaining `flyenv.com` links are labelled upstream documentation |
| Legal evidence | `THIRD_PARTY_NOTICES.md`, `docs/release/license-inventory.md` (513 packages), `docs/release/sbom.spdx.json` + `sbom-scope.md`, `docs/release/redistribution-report.md`, `docs/release/libvips-compliance.md` |
| Public docs | `README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, three guides, `docs/release/known-issues.md` |
| Automation | upstream release workflows deleted; `community-ci.yml` (read-only) and `community-release.yml` (gated) added and structurally tested; `docs/release/workflow-dry-run.md` |
| Portable behaviour | two concurrent portable instances isolated; scrubbed-environment launch passed; `docs/release/portable-relocation.md`, `docs/release/isolation-proxy-report.md` |
| Persistence | `docs/release/upgrade-persistence-report.md` — path matrix and store separation verified; upgrade/uninstall NOT RUN |
| Packaged GUI | `docs/release/gui-acceptance-report.md` — launch, branding, onboarding, site migration, About, Auto Update, feedback export |
| Release candidate | rebuilt six times; `docs/release/release-candidate.md` carries the hashes of the final pair |
| Security remediation | embedded RSA key pair removed from the site-list store; unused `node-rsa` excluded from the package; upstream feedback submission disabled and replaced by a local export |

## Verification actually run at the end of this review

| Command | Result |
| --- | --- |
| `yarn test:community` | 131 tests, 131 pass, 0 fail |
| `yarn test:plugin-policy` | 55 tests, 55 pass, 0 fail |
| `yarn test:community-workflows` | 17 tests, 17 pass, 0 fail |
| `yarn test:community-release-artifacts` | 14 tests, 14 pass, 0 fail |
| `tsx --test scripts/community-host-store-test.ts` | 19 tests, 19 pass, 0 fail |
| `yarn test:community-feedback` | 7 tests, 7 pass, 0 fail |
| `yarn build:win:community` | exit 0, 161 s, unsigned; no `app-update.yml`; notices in `resources/legal/`; no PEM header in `app.asar`; 0 `node-rsa` entries |
| `yarn validate:release-artifacts` | pass — metadata, notices, no updater config, no key material, `SHA256SUMS.txt` written |
| Packaged UI (portable) | launched, migrated a legacy site list, exported a feedback report to Downloads with an honest message |

No assertion was weakened to reach these results. Where a test could not be satisfied the
code was fixed (`plugins/ntp-server/render/aside.vue`, the tray icon path, the missing
`afterPack` hook, the feedback export, the artifact-validator PowerShell join), or the
test was updated because its subject no longer exists (the deleted upstream workflows).

## Remediated during this review

| ID | Finding | Remediation |
| --- | --- | --- |
| A13 | RSA private key embedded in the site-list code, and the library used to obfuscate with it | key pair and `node-rsa` use removed from `HostFile.ts`; `host.json` is versioned plain JSON with a SHA-256 check; unreadable files are preserved with a recovery copy; 19 regression tests; `node-rsa` excluded from the package; validator rejects the key header |
| A11 | Feedback posted to the upstream API | community builds write a report to the Downloads folder, show the path and reveal the file; the message never claims a submission; the main-process handler rejects submission; 7 tests pin it |
| A12/A6 | Foreign update feed and missing project notices in packaged resources | `afterPack` deletes `resources/app-update.yml`; `extraResources` maps the notices into `resources/legal/`; the validator enforces both |
| A14 | Executable publisher attributed to the upstream author | community metadata set; upstream copyright retained in the metadata, `LICENSE` and `THIRD_PARTY_NOTICES.md` |
| A10 | Upstream documentation links presented as project docs | all 48 occurrences relabelled as FlyEnv upstream documentation in every locale |

## Blocking items — each needs the owner

| ID | Blocking question | Why engineering cannot close it |
| --- | --- | --- |
| K1 | Is the project MIT or BSD-3-Clause? `LICENSE` and `package.json` disagree. | Only the copyright holder can settle a licence. The owner chose to leave this BLOCKED, and this review will not silently replace the upstream licence. |
| K2 | Accept or clear the redistribution gaps: LGPL libvips corresponding source, plugins without declared licences, the Go helper cascade? | Requires a legal decision or additional licences. Owner approval cannot waive a third-party right. |
| K4 | Clean-machine install/upgrade/uninstall | No Windows Sandbox or VM available on this host. |
| K5 | Official FlyEnv and EnvForge side by side | No legitimate FlyEnv installation available; a cracked binary is not an option. |
| K6 | Trademark clearance for the "EnvForge" name | Needs a trademark search or legal opinion. |
| K7 | Protected `release` environment | Must be created in GitHub with required reviewers. |

K3 (code signing) is **ACCEPTED**: the owner accepted an unsigned first release. No
verified-publisher status is claimed anywhere, and `docs/guide/installation.md` warns that
Windows may show a SmartScreen prompt without overstating it.

## Not run — must not be read as passed

- Installer install, upgrade over an existing install, and uninstall.
- Per-service portable relocation for every service except Redis.
- Packaged Redis lifecycle, Sharp compression and `node-pty` interaction on the final
  build (covered by earlier evidence only).
- Plugin install from a live registry, hostile-archive traversal, secret logging, foreign
  update file.
- Any GitHub Actions execution; the workflows were validated structurally only, and the
  protected environment does not exist yet.
- All-locale UI switching (only `en` observed).
- Reading a site list written by a build that shipped the removed key: it is preserved
  but not loaded (`docs/release/known-issues.md` K13).

## What would move the verdict to ready

1. Owner answers the six blocking items in the table above.
2. K1 and K2 resolved in the repository (licence text, notices, plugin licences).
3. Installer install/upgrade/uninstall executed on a machine that can be reset.
4. Clean-machine installation executed in Windows Sandbox or a VM.
5. The workflow dry run executed on a private remote, with the gated publish path proven
   using a throwaway version.
6. A first CHANGELOG-dated version tag, per `docs/release/versioning-policy.md`.

Until then the artifacts remain a candidate: buildable, testable, and honest about what
has not been proven.

# Final Verdict — EnvForge Community Public Release Readiness

Date: 2026-12-07. Verdict: **BLOCKED — not release-ready.**

Publication, tagging, committing, and pushing were not performed. This document
authorises none of them.

## What was done

| Area | Outcome |
| --- | --- |
| Baseline and audit | `docs/release/release-baseline.md`, `docs/release/release-readiness-audit.md` (A1–A14) |
| Acceptance matrix | `docs/release/release-acceptance-matrix.md` is the single authoritative status record; the legacy gate documents are pointers to it |
| Security review | `docs/release/security-review.md` — six areas, verdicts per claim, four rows deliberately left NOT VERIFIED |
| Branding | original vector identity, 16–512 raster ladder, 7-frame ICO, NSIS graphics, tray and About wiring; `docs/legal/branding-assets.md` |
| Locale branding | all 34 shipped locales audited; `setup.windowsPrivilege.elevated` leak found and fixed across 30 locales |
| Legal evidence | `THIRD_PARTY_NOTICES.md`, `docs/release/license-inventory.md` (513 packages), `docs/release/sbom.spdx.json`, `docs/release/redistribution-report.md` |
| Public docs | `README.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, three guides, `docs/release/known-issues.md` |
| Automation | upstream release workflows deleted; `community-ci.yml` (read-only) and `community-release.yml` (gated) added and structurally tested |
| Portable behaviour | two concurrent portable instances isolated; scrubbed-environment launch passed; `docs/release/portable-relocation.md`, `docs/release/isolation-proxy-report.md` |
| Persistence | `docs/release/upgrade-persistence-report.md` — path matrix and store separation verified; upgrade/uninstall NOT RUN |
| GUI sweep | six executed checks with four screenshots; `docs/release/gui-acceptance-report.md` |
| Release candidate | rebuilt three times; `docs/release/release-candidate.md` with hashes; foreign update feed removed and proven absent |
| Security remediation | embedded RSA key pair removed from the site-list store; upstream feedback submission disabled with a local export |

## Verification actually run at the end of this review

| Command | Result |
| --- | --- |
| `yarn test:community` | 104 tests, 104 pass, 0 fail |
| `yarn test:plugin-policy` | 55 tests, 55 pass, 0 fail |
| `yarn build:win:community` | exit 0, 278 s, unsigned; `resources/app-update.yml` absent; no key material in the package |
| Portable launch under `env -i` | started, wrote only inside its own data root |

No assertion was weakened to reach these results. Where a test could not be satisfied,
the code was fixed (`plugins/ntp-server/render/aside.vue`, test harness stubs, the tray
icon path, the missing `afterPack` packaging hook) or the test was updated because its
subject no longer exists (the deleted upstream release workflow).

## Remediated during this review

| ID | Finding | Remediation |
| --- | --- | --- |
| A13 | RSA private key embedded in the site-list code | Both key literals and `node-rsa` removed; `host.json` is versioned plain JSON with a SHA-256 check; unreadable files are preserved as `host.back.json`; 8 regression tests; no key material in the artifact |
| A12/A6 | Foreign update feed in packaged resources | `afterPack` removes `resources/app-update.yml` before the installer is built; verified absent |
| A11 | Feedback posted to the upstream API | Community builds write a local report and say so; the main-process handler rejects submission |
| A14 | Executable publisher attributed to the upstream author | Fork publisher metadata set; upstream copyright retained in the metadata, `LICENSE` and `THIRD_PARTY_NOTICES.md` |

## Blocking items - each needs the owner

| ID | Blocking question | Why engineering cannot close it |
| --- | --- | --- |
| K1 | Is the project MIT or BSD-3-Clause? `LICENSE` and `package.json` disagree. | Only the copyright holder can settle a licence. The owner chose to leave this BLOCKED. |
| K2 | Accept or clear the redistribution gaps: LGPL libvips, plugins without declared licences, the Go helper? | Requires a legal decision or additional licences. |
| K3 | Ship unsigned, or obtain a code-signing certificate? | Certificate procurement is outside this environment. |
| A10 | Keep the two upstream documentation links in 34 locales, or remove them? | Needs an EnvForge docs URL that does not exist yet. |
| K4/K5 | Clean-machine install and official/community side-by-side remain unverified. | No Sandbox/VM and no legitimate FlyEnv install available. |

## Not run — must not be read as passed

- Installer install, upgrade over an existing install, and uninstall.
- Per-service portable relocation for every service except Redis.
- Installing and starting any managed service or runtime from the packaged build.
- Packaged Sharp image compression and `node-pty` terminal interaction.
- Plugin install from a live registry, hostile-archive traversal, secret logging,
  telemetry reachability.
- Any GitHub Actions execution; the workflows were validated structurally only.
- Visual confirmation of the EnvForge icon and About tile inside the packaged exe.
- All-locale UI switching (only `en` observed).
- Reading a site list written by a build that shipped the removed key: it is preserved
  but not loaded (`docs/release/known-issues.md` K13).

## What would move the verdict to ready

1. Owner answers the eight items in the blocking table.
2. K1 and K2 resolved in the repository (licence text, notices, plugin licences).
3. Installer install/upgrade/uninstall executed on a machine that can be reset.
4. Clean-machine installation executed in Windows Sandbox or a VM.
5. The workflow dry run executed on a private remote, with the gated publish path
   proven using a throwaway version.
6. A code-signing decision: either a certificate and a signing step, or an explicit,
   documented acceptance of unsigned distribution.

Until then the artifacts remain a candidate: buildable, testable, and honest about what
has not been proven.

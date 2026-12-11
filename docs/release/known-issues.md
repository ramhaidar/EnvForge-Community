# Known Issues — EnvForge Community 4.21.1 candidate

Everything here is a real, reproduced limitation of this candidate. Items marked
BLOCKED cannot be resolved by engineering work alone; they need an owner decision, a
certificate, or hardware that this review did not have.

## Release blockers

| ID | Issue | Effect | Status |
| --- | --- | --- | --- |
| K1 | Repository licence metadata: `LICENSE`, `package.json` and `AGENTS.md` now all declare BSD-3-Clause by an owner decision on 2026-12-11; the earlier `MIT` field dated from the 2020-04-19 initial commit and predated `LICENSE` | the metadata ambiguity is closed at source; name and artwork rights, plugin/native redistribution (K2, K3) and a legal opinion stay open | CLOSED (metadata) — no legal clearance obtained |
| K2 | Third-party redistribution unresolved for `libheif` (**LGPL-3.0-or-later**; `LGPL-3.0.txt`, `MPL-1.1.txt`, `sharp-libvips` notices and LGPL-linked corresponding source still outstanding) inside `libvips-42.dll`, and for the Go helper (inherits K1). `libimagequant` 2.4.1 is **BSD-2-Clause** and is **not** an open obligation — see `docs/release/qualification/k2-native-component-evidence.md`. Note: `libvips` 8.18.7 + `sharp-libvips` v1.3.4 + `build-win64-mxe` v8.18.7 corresponding-source bundle (`EnvForge-Community-libvips-8.18.7-source.tar.gz`) is assembled, hashed, and validated; `plugins/` are not redistributed in binaries. | a public release cannot be called legally cleared until the outstanding transitive notices and K1 are settled | BLOCKED — see `docs/release/redistribution-report.md`, `docs/release/libvips-compliance.md` and `docs/release/qualification/k2-native-component-evidence.md` |
| K3 | Artifacts are unsigned | SmartScreen may warn "Unknown publisher"; checksums verify the file, not the publisher | ACCEPTED - the owner accepts an unsigned initial release; no signing certificate exists, and no verified-publisher status is claimed. See `docs/guide/installation.md` |
| K4 | Clean-machine installation is unverified | installation was only exercised on this review host | BLOCKED — no Sandbox/VM available |
| K5 | Official/community side-by-side is unverified | no legitimate FlyEnv build available for the concurrency test | BLOCKED — a licensed install would unblock it |
| K6 | Trademark clearance for "EnvForge" | none claimed; the name is used as an unregistered project name | BLOCKED — requires a legal opinion |

## Functional limitations

Identifier mapping: **K7 is reserved for the protected `release` environment** (used that way in
`release-acceptance-matrix.md` and `final-verdict.md`). What this file previously called "K7
per-service relocation" is now **K18**, so the same letter never means two things. Older
references to a relocation K7 in other documents mean K18.

| ID | Issue | Effect | Status |
| --- | --- | --- | --- |
| K18 | Per-service relocation was not executed for Nginx, Apache, Caddy, FrankenPHP, PHP, MySQL, PostgreSQL, MongoDB (was `K7 relocation`; see the mapping note above) | regeneration from the current root is asserted by code review, not by a relocation test | NOT RUN |
| K8 | Two Homebrew hints and 46 other links embed upstream `flyenv.com` documentation URLs in all 34 locales | all 48 occurrences are explicitly labelled as FlyEnv upstream documentation; a user clicking the link lands on upstream FlyEnv docs | MITIGATED — labelled as upstream documentation; needs an EnvForge docs site or link removal if community-only links are desired |
| K9 | Upstream feedback submission (`one-env.com` API) | community builds write a local report to Downloads, show the path, and never claim submission (`test:community-feedback` 7/7 + GUI verified) | RESOLVED |
| K10 | Plugin archives have no adversarial path-traversal fixture | extraction hardening is untested against a hostile archive | NOT VERIFIED |
| K11 | Per-service relocation and live-plugin-registry sweeps for Nginx/Apache/Caddy/FrankenPHP/PHP/MySQL/MariaDB/PostgreSQL/MongoDB/Redis | representative module navigation, Image Compression GUI, Feedback export, and installer/uninstaller/upgrade ran on the packaged build. Not executed: packaged-GUI service start/stop, live plugin registry install/remove, per-service relocation. The native Redis **binary is present** and was exercised headlessly (see K15 and `docs/release/qualification/redis-qualification.md`); the earlier "live service binaries were not present on this host" wording is retracted for Redis | NOT RUN |
| K12 | Foreign `resources/app-update.yml` in packaged output | `afterPack` removes `resources/app-update.yml` and `validate:release-artifacts` fails if `app-update.y*ml` or `latest*.yml` exists | RESOLVED |
| K13 | Downgrading to a build that predates the v2 store | the older build cannot read the migrated `host.json`; the pre-migration bytes are kept in `host.recovery-*.json` | MITIGATED - documented in `host-store-migration.md`; keep the recovery file before downgrading |
## Notes that look like bugs but are not

- `flyenv-helper.exe`, `FlyEnv-Root-CA`, `flyenv.sh`, and `.flyenv.dir` keep upstream
  names on purpose; existing scripts, certificates, and trust-store entries depend on
  them. `scripts/fixtures/branding-classification.ts` records each case.
- The About page and the licence page still contain upstream FlyEnv wording where the
  text describes the *official* product's terms. That text must stay accurate; the
  community-specific notice is `licenses.communityNoLicenseNotice`.

## How to report a new issue

Include the artifact name, version, whether you installed or used the portable exe,
the module, the exact steps, and the log excerpt. See
[docs/guide/troubleshooting.md](../guide/troubleshooting.md).

## Added 2026-12-08

| ID | Issue | Status |
| --- | --- | --- |
| K14 | `QuietUninstallString` (`"…\Uninstall EnvForge.exe" /S /currentuser`) now places `/S` before the mode flag via `build/installer.community.nsh` and enforces `SetSilent silent` in `customUnInit`; verified silent uninstall (exit 0, no wizard, files & HKCU key removed, user data preserved) and upgrade persistence | RESOLVED |
| K15 | Starting a managed Redis while another process owns the configured port detects genuine TCP bind collisions, keeps the service stopped, displays a modal naming the conflicting port with an "Open Redis Configuration" action, and never terminates the unrelated process or silently alters the port. | RESOLVED at the collision-decision layer, which is now verified against the real native binary, not just units. **Correction 2026-12-08:** the earlier wording "no Redis binary installed on host" was wrong — native Windows Redis 7.4.0 is present at `D:\laragonzo\bin\redis\redis-x64-7.4.0\`. Two headless runs (ports 57254 and 62493) drove the real fork module against an occupied port and produced `[REDIS_PORT_COLLISION:PORT=<port>]`, named the right port, left no managed process, and the unrelated instance kept answering `PONG`. The packaged **GUI modal** is still NOT RUN for lack of GUI automation. See `docs/release/qualification/redis-qualification.md` |
| K16 | The site-store recovery message used to name `host.back.json`, a file the store no longer writes. | FIXED — all 34 locales now name `host.recovery-*.json`, and a test pins the message to the real file name |
| K17 | Packaged Image Compression Add Image picker and dialog IPC error/owner handling (`DialogHelper`, `ImagePathSafety`, `BatchImage.vue` labels) — verified in packaged portable GUI (single/multiple PNGs, compression output, unchanged originals, clean cancel) | RESOLVED |

## Accepted engineering-freeze limitations

- Image destination filesystems must support the required replace-safe hard-link operations (`link()`).
- Interrupted stale-lock recovery may leave a `.envforge-lock.recovering` file requiring conservative manual recovery after confirming that no associated task is active.
- Unverified crash residue is intentionally preserved.
- Watermark and texture processing use `toBuffer()` intermediate buffers.
- Cross-machine DPAPI plugin-token portability is not guaranteed.

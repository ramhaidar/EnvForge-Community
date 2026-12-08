# Known Issues — EnvForge Community 4.21.1 candidate

Everything here is a real, reproduced limitation of this candidate. Items marked
BLOCKED cannot be resolved by engineering work alone; they need an owner decision, a
certificate, or hardware that this review did not have.

## Release blockers

| ID | Issue | Effect | Status |
| --- | --- | --- | --- |
| K1 | Repository licence is self-contradictory: `LICENSE` is BSD-3-Clause, `package.json` says MIT | every artifact ships with an ambiguous licence | BLOCKED — owner decision |
| K2 | Third-party redistribution unresolved for bundled native transitive dependencies (e.g. `libimagequant` / `libheif` inside `libvips-42.dll`) and the Go helper (inherits K1). Note: `libvips` 8.18.7 + `sharp-libvips` v1.3.4 + `build-win64-mxe` v8.18.7 corresponding-source bundle (`EnvForge-Community-libvips-8.18.7-source.tar.gz`) is now assembled, hashed, and validated; `plugins/` are not redistributed in binaries. | a public release cannot be called legally cleared until transitive dependency licences and K1 are settled | BLOCKED — see `docs/release/redistribution-report.md` and `docs/release/libvips-compliance.md` |
| K3 | Artifacts are unsigned | SmartScreen may warn "Unknown publisher"; checksums verify the file, not the publisher | ACCEPTED - the owner accepts an unsigned initial release; no signing certificate exists, and no verified-publisher status is claimed. See `docs/guide/installation.md` |
| K4 | Clean-machine installation is unverified | installation was only exercised on this review host | BLOCKED — no Sandbox/VM available |
| K5 | Official/community side-by-side is unverified | no legitimate FlyEnv build available for the concurrency test | BLOCKED — a licensed install would unblock it |
| K6 | Trademark clearance for "EnvForge" | none claimed; the name is used as an unregistered project name | BLOCKED — requires a legal opinion |

## Functional limitations

| ID | Issue | Effect | Status |
| --- | --- | --- | --- |
| K7 | Per-service relocation was not executed for Nginx, Apache, Caddy, FrankenPHP, PHP, MySQL, PostgreSQL, MongoDB | regeneration from the current root is asserted by code review, not by a relocation test | NOT RUN |
| K8 | Two Homebrew hints and 46 other links embed upstream `flyenv.com` documentation URLs in all 34 locales | all 48 occurrences are explicitly labelled as FlyEnv upstream documentation; a user clicking the link lands on upstream FlyEnv docs | MITIGATED — labelled as upstream documentation; needs an EnvForge docs site or link removal if community-only links are desired |
| K9 | Upstream feedback submission (`one-env.com` API) | community builds write a local report to Downloads, show the path, and never claim submission (`test:community-feedback` 7/7 + GUI verified) | RESOLVED |
| K10 | Plugin archives have no adversarial path-traversal fixture | extraction hardening is untested against a hostile archive | NOT VERIFIED |
| K11 | Per-service relocation and live-binary sweeps for Nginx/Apache/Caddy/FrankenPHP/PHP/MySQL/MariaDB/PostgreSQL/MongoDB/Redis and live plugin registry install/remove | representative module navigation, Image Compression GUI, Feedback export, and installer/uninstaller/upgrade were executed on the packaged build; live service binaries and live plugin registry were not present on this host | NOT RUN |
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
| K15 | Starting a managed Redis while another process owns the configured port now detects genuine TCP bind collisions, keeps the service stopped, displays a modal naming the conflicting port with an "Open Redis Configuration" action, and never terminates the unrelated process or silently alters the port (unit-tested; live `redis-server.exe` GUI test NOT RUN — no Redis binary installed on host) | RESOLVED (code & unit tests; live GUI NOT RUN) |
| K16 | The site-store recovery message used to name `host.back.json`, a file the store no longer writes. | FIXED — all 34 locales now name `host.recovery-*.json`, and a test pins the message to the real file name |
| K17 | Packaged Image Compression Add Image picker and dialog IPC error/owner handling (`DialogHelper`, `ImagePathSafety`, `BatchImage.vue` labels) — verified in packaged portable GUI (single/multiple PNGs, compression output, unchanged originals, clean cancel) | RESOLVED |

## Accepted engineering-freeze limitations

- Image destination filesystems must support the required replace-safe hard-link operations (`link()`).
- Interrupted stale-lock recovery may leave a `.envforge-lock.recovering` file requiring conservative manual recovery after confirming that no associated task is active.
- Unverified crash residue is intentionally preserved.
- Watermark and texture processing use `toBuffer()` intermediate buffers.
- Cross-machine DPAPI plugin-token portability is not guaranteed.

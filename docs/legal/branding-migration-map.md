# EnvForge → EnvHarbor branding migration map

Scope: the community distribution only. The official FlyEnv build, its assets, its data directories and its upstream identity are unchanged.

EnvHarbor is a provisional chosen name. This document records what was renamed, what was deliberately kept, and why. It is not trademark clearance.

## Classification

| Class | Meaning | Action |
| --- | --- | --- |
| A | User-facing product branding (labels, About, tray, MCP label, feedback, onboarding, locale strings) | Replaced with EnvHarbor |
| B | Packaging and release naming (artifacts, executable, product name, appId, publisher, SBOM name) | Replaced with EnvHarbor |
| C | Compatibility protocol, persisted key, marker or ownership identity | Deliberately retained, listed below |
| D | Upstream / third-party attribution, endpoints, helper binary names, official service URLs | Preserved unchanged |
| E | Historical qualification evidence (build reports, candidate hashes, past release notes) | Preserved unchanged |

No blind search and replace was used. Every remaining `envforge` string below is either C or E.

## Identity contract (new)

| Field | Value |
| --- | --- |
| Short name | `EnvHarbor` |
| Full name | `EnvHarbor Community` |
| Wordmark | `EnvHarbor / COMMUNITY EDITION` |
| Tagline | `Your stack. Your harbor.` |
| Description | `Local development environment manager` |
| Executable | `EnvHarbor.exe` |
| appId | `org.envharbor.community` |
| Publisher | `EnvHarbor Community contributors` |
| Installed user data | `%APPDATA%\EnvHarbor-Community` |
| Portable data | `<portable dir>\EnvHarbor-Community-Data` |
| Primary data-root override | `ENVHARBOR_COMMUNITY_DATA_ROOT` |
| Deprecated alias | `ENVFORGE_COMMUNITY_DATA_ROOT` |
| Version | `4.21.1`, Electron `39.8.10` (unchanged) |

Canonical source of these strings: `src/shared/community-branding.ts` and `src/shared/community-data-path.ts`. Tests assert the constants rather than repeating literals, so a future rename touches one place.

## Retained legacy strings (allowlist, class C)

| String | Where | Why it stays |
| --- | --- | --- |
| `envforge-app-redis-<major>.conf` | `src/fork/module/Redis/RedisProcessOwnership.ts` | Canonical per-edition Redis config identity. Build-21 runtime acceptance depends on it; renaming would orphan running Redis instances and change the ownership record a shutdown/recovery path matches. |
| `.envforge-lock` | `src/fork/module/Image/ImageDestinationLock.ts` | Per-destination sidecar name shared across processes. Old and new instances must contend on the same file or they can both write one output. |
| `envforge-image-lock`, `envforge-image-recovery-lock` | same file | Lock payload `kind` values, and the tmp-residue recognition pattern. Changing either makes an existing crashed-lock residue unrecognisable. |
| `.envforge-build-output` | `scripts/lib/safe-output.ts` | Ownership marker for a build output root. Retained so a new build cannot treat a legacy-marked directory as unowned; it is never used as permission to delete a protected candidate. |
| `#ENVFORGE-COMMUNITY-HOSTS-BEGIN#` / `-END#` | `src/fork/module/Host/SystemHostsBlock.ts` | Persisted ownership marker written into the hosts file. A rename would leave the old block unmanaged and could let one edition delete the other's block. |
| `envforge-native-compliance/v1`, `envforge-libvips-corresponding-source/v1`, `envforge-native-corresponding-source/v1`, `envforge-rust-vendor/v1` | `scripts/assemble-libvips-source.ts`, `build/legal/COMPLIANCE-MANIFEST.json` | Manifest schema identifiers read and written by validators, including for preserved candidates. Renaming would invalidate historical source bundles without adding any user-visible value. |
| `envforge-captured-vendor` | `scripts/capture-rust-vendor.ts` | Directory name inside the pinned Rust vendor capture. Changing it changes the recorded native-source inputs, which must not move for a cosmetic rename. |
| `FLYENV_COMMUNITY_BUILD`, `FLYENV_PLUGIN_SMOKE`, `FLYENV_SMOKE_ROOT`, `FLYENV_PLUGIN_SMOKE_RESULT`, `FLYENV_DATA_ROOT`, `FLYENV_OFFICIAL_DATA_ROOT`, `PHPWEBSTUDY_DATA_ROOT` | main process, smoke admission, dev runner | Not our brand: `FLYENV_*` names the upstream product and the smoke protocol. Renaming them would break the admission contract that protects official data roots. |
| `test:envforge-icons` | `package.json` | Compatibility alias for the renamed `test:envharbor-icons`. Both run `scripts/generate-envharbor-icons.ts`. |
| `envforge-*` temp directory prefixes in tests | test suites | Disposable scratch names. They carry no persisted identity and no user-visible label; renaming them would only add diff noise. |

## Renamed (class A/B), by area

| Area | Change |
| --- | --- |
| Branding constants | `COMMUNITY_BRAND_NAME` → `EnvHarbor Community`, `COMMUNITY_SHORT_NAME` → `EnvHarbor`, default test host prefix → `envharbor` |
| Data paths | `EnvHarbor-Community`, `EnvHarbor-Community-Data`; `ENVHARBOR_COMMUNITY_DATA_ROOT` primary, `ENVFORGE_COMMUNITY_DATA_ROOT` deprecated alias; conflicting normalized values rejected |
| Main process | `app.setName(COMMUNITY_PRODUCT_NAME)` instead of a second literal |
| Builder config | productName, executableName, appId, icon paths, NSIS installer/header/sidebar, portable artifact and unpack names |
| Tray | reads `static/envharbor` (idle teal-blue glyph, active teal dot + white glyph); DPI and state logic untouched |
| About | `app-icon--envharbor`, About tile `src/render/assets/envharbor-256.png`, attribution line `EnvHarbor Community — based on FlyEnv; not endorsed by upstream.` |
| Assets | `build/icons/envharbor/*`, `static/envharbor/*`; legacy `build/icons/envforge`, `static/envforge`, `src/render/assets/envforge-256.png` removed after the last reference moved |
| Generator | `scripts/generate-envharbor-icons.ts` renders the ladder, ICO, NSIS bitmaps, tray rasters and the About tile from one 256 px buffer |
| Release artifacts | `EnvHarbor-Community-Setup-4.21.1.exe`, `EnvHarbor-Community-Portable-4.21.1.exe`, `EnvHarbor-Community-4.21.1-win64-portable.zip`, `EnvHarbor-Community-libvips-8.18.7-source.tar.gz`, `EnvHarbor-Community-native-source-8.18.7.tar.gz` |
| SBOM | package `envharbor-community`, namespace `…/envharbor-community-4.21.1` |
| package.json | author `EnvHarbor Community contributors`, copyright line, description `Local development environment manager`. `name` stays `FlyEnv` so the lockfile and internal contracts are untouched |
| Smoke protection | deny lists cover both `envharbor-*` and legacy `envforge-*` root names, and both override variables |

## Class D preserved on purpose

- `FlyEnv Helper` binary names, helper IPC names and helper privilege contracts.
- `flyenv.com` guide URLs and the upstream plugin registry endpoint.
- Upstream copyright and licence texts; `LICENSE` and the `package.json` `license` field are unchanged pending K1.
- `FlyEnv-Root-CA` certificate name.
- Third-party notices, `THIRD_PARTY_NOTICES.md`, and per-component licence inventory.

## Class E preserved on purpose

`docs/release/qualification/*`, `docs/release/release-*.md`, `docs/release/gui-acceptance-report.md` and the acceptance matrix keep every EnvForge artifact name, hash, build number, source commit and date exactly as recorded. Those are evidence about past builds; relabelling them EnvHarbor would be falsification. New evidence for the EnvHarbor source snapshot is appended, dated, and explicitly separated from the packed-binary results.

## Not claimed

- No legal clearance or trademark availability for `EnvHarbor`.
- No code signing, publisher verification or upstream endorsement.
- No packaged EnvHarbor build has been produced. Everything above is source-level; every packaged-binary claim stays BLOCKED until a build is authorised and measured.

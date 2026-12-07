# Release Candidate — EnvForge Community 4.21.1

Built 2026-12-07 from working tree at `master` (`14a46df6aa294c9537d01d6499fa9f682485490e`)
plus the uncommitted changes listed in `CHANGELOG.md`. Not published, not tagged, not
committed.

## Artifacts

| File | Size (bytes) | SHA-256 |
| --- | --- | --- |
| `release-community/EnvForge-Community-Setup-4.21.1.exe` | 155,295,078 | `78932ee1145b4c5e03804283dd99310bf21f44941e5a5a6ae26750dc3057da1a` |
| `release-community/EnvForge-Community-Portable-4.21.1.exe` | 155,015,990 | `b1f6f7cfbc8c502ccd925c566ae86bc74edfb415e252ad156762d9d8a5043e5e` |
| `release-community/win-unpacked/EnvForge.exe` | 210,898,432 | `63b3b649895f48184711f0d09fa0bdab022808b099aa8973560a0b0b3d8b9866` |
| `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe` | 4,242,944 | `a1b0b821374668f19ed2419007e29720de2685480d324ebf515c9a6b01a88a76` |

Build command: `yarn build:win:community` (helper `go` build + version sync check +
electron-builder 26.16.1, Electron 39.8.10). Two full builds were made; the hashes
above are from the second, which includes the `afterPack` fix. Build duration 169 s.

**These artifacts are unsigned.** A checksum proves the file is the build listed here;
it does not authenticate a publisher the way a code signature would. Do not describe
the checksums as a substitute for signing.

## Verified in the candidate

| Check | Result |
| --- | --- |
| Executable metadata | `CompanyName: EnvForge Community contributors`, `ProductName: EnvForge Community`, `FileDescription: EnvForge Community`, `FileVersion: 4.21.1`, `LegalCopyright: Copyright (c) 2026 EnvForge Community contributors` |
| Installer metadata | `CompanyName: EnvForge Community contributors`, `ProductName: EnvForge Community`, `FileDescription: EnvForge Community - free, Docker-optional development environment for Windows 11 x64` |
| Foreign update feed (A6) | **absent**: `resources/app-update.yml` is no longer in `win-unpacked`; the build log shows `community build: removed foreign resources/app-update.yml`, and the `afterPack` hook deletes it before the installer and portable targets are built |
| Chromium/Electron notices | `LICENSE.electron.txt` and `LICENSES.chromium.html` present |
| Project notices in the artifact | **not yet packaged** — `LICENSE`, `THIRD_PARTY_NOTICES.md`, the inventory and the SBOM are attached by the release workflow, not baked into the installer (A12 partially open) |
| EnvForge icon wiring | builder points at `build/icons/envforge/envforge.ico` plus the two NSIS bitmaps; `scripts/community-branding-assets-test.ts` asserts the wiring and the byte-level integrity of the ICO frames. Visual confirmation inside the packaged exe was **not** captured |
| Private key material absent | both RSA literals and the `node-rsa` call were removed from `HostFile.ts`; the three distinctive key fragments return -1 inside `resources/app.asar` and no file under `win-unpacked` contains them. The only `BEGIN RSA PRIVATE KEY` bytes in the package are documentation examples inside third-party packages (`node-rsa` README and `pkcs1.js`, `dotenv` README), not a usable key of this project |
| Portable isolation | launched from a fresh directory under `env -i`: started, wrote only inside its own `EnvForge-Community-Data` (`docs/release/isolation-proxy-report.md`) |
| Tray icon path | fixed from a non-existent `static/32x32.png` to the shipped `32x32@1x.png` pair, with a community-specific directory |
| All-locale branding | 34 locales audited, no residual upstream product name outside the classification map |
| Test aggregates | `test:community` and `test:plugin-policy` pass; branding asset and workflow guards pass |

## Defects fixed between the two builds

The first build still carried `resources/app-update.yml` (`owner: ramhaidar`,
`repo: FlyEnv`). Cause: electron-builder writes that file for the inherited publish
provider even though the community config sets `publish: []`, and `win-unpacked` was
reused between builds so the stale file was repacked. Fix: the community config now
defines an `afterPack` hook that removes the file after the app directory is packed and
before the installer/portable targets are produced; the second build was made from a
deleted `win-unpacked` to prove it. A6 is FIXED.

## Third build: what changed

- `src/fork/module/Host/HostFile.ts` no longer contains a key pair; `host.json` uses a
  versioned checksum envelope (see `SECURITY.md` and `docs/release/known-issues.md`).
- Community feedback writes a local report instead of posting to `api.one-env.com`;
  the main-process handler rejects submission.
- Executable metadata names EnvForge Community contributors while the upstream copyright
  stays in the copyright string, `LICENSE` and `THIRD_PARTY_NOTICES.md`.

## Open at candidate time

| ID | Item | Consequence |
| --- | --- | --- |
| K1 | `LICENSE` (BSD-3) vs `package.json` (MIT) | the candidate cannot be described as having a settled licence |
| K2 | libvips LGPL, plugin licences, helper licence | redistribution is not fully cleared |
| K3 | no code signing | SmartScreen "Unknown publisher" on every download |
| G1 | Settings offers an Auto Update row in a build that never updates | misleading control |
| G2 | About tile not visually confirmed in the rebuilt exe | one screenshot away from closed |
| A10 | two upstream documentation links remain in 34 locales | needs an EnvForge docs URL or removal |

## Release decision

The candidate is buildable, starts, keeps its data beside itself, ships no foreign
update feed, and passes its test aggregates. It is **not** release-ready: K1–K3 need owner decisions
and A10 still needs a decision, and the installer upgrade path, per-service
relocation, and clean-machine gate were not executed. Nothing in this document
authorises publication.

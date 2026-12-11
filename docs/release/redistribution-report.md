# Redistribution Report — EnvForge Community 4.21.1

Per-component redistribution status. `CLEARED` means the right to redistribute is
established by the component's own licence **and** the required notice is shipped.
`PARTIAL` means the mechanical obligations are met but a licence question remains.
`BLOCKED` means the right is not established, so the release cannot be described as
cleared. Nothing here was inferred from a web search.

## Correction to earlier drafts of this report

An earlier version ended by saying a release could go ahead if the owner "explicitly
accepts shipping with unresolved license questions". That was wrong and is withdrawn.
The owner can accept a risk on the fork's own code; the owner cannot waive, accept or
grant third-party redistribution rights. Rows marked `BLOCKED` below stay blocked no
matter who approves the release. Nothing about owner approval changes a third party's
licence.

## Status

| Component | Ships in | Redistribution basis | Notice shipped | Status |
| --- | --- | --- | --- | --- |
| EnvForge Community source | repository | `LICENSE`, `package.json` and `AGENTS.md` all declare BSD-3-Clause (owner decision 2026-12-11) | `LICENSE`, `THIRD_PARTY_NOTICES.md` | **BLOCKED** — metadata is now consistent; what remains is a legal opinion on scope, which this review cannot supply |
| Upstream FlyEnv source basis | repository | upstream `LICENSE` retained unchanged; BSD-3 permits derivative works with the notice kept | retained in `LICENSE` | **BLOCKED** — the `MIT` declaration is gone from the tree; the open point is a legal opinion, not a conflicting label |
| Electron 39.8.10 runtime | installer | MIT | `LICENSE.electron.txt` beside the executable | CLEARED |
| Chromium third-party code | installer | BSD-style and others | `LICENSES.chromium.html` beside the executable | CLEARED |
| npm dependencies (513) | installer | per-package licences; 437 MIT, 28 ISC, 16 Apache-2.0, 13 BSD-2, 4 BSD-3, 15 others | `resources/legal/license-inventory.md`, `docs/release/sbom.spdx.json` | CLEARED for the permissive packages |
| Sharp `@img/sharp-win32-x64` 0.35.5 | installer (asar-unpacked) | Apache-2.0 | `resources/legal/licenses/Apache-2.0-sharp-win32-x64.txt` | CLEARED |
| libvips 8.18.7 (inside the `@img` bundle) | installer (asar-unpacked) | LGPL-2.1 (upstream `LICENSE` at tag `v8.18.7`) plus 28 statically incorporated libraries (`versions.json`) | `resources/legal/licenses/LGPL-2.1.txt`, `THIRD_PARTY_NOTICES.md`, `EnvForge-Community-libvips-8.18.7-source.tar.gz` | **BLOCKED** — licence text, notices, replaceable DLL layout, and the verified corresponding-source bundle (`libvips` 8.18.7 + `sharp-libvips` v1.3.4 + `build-win64-mxe` v8.18.7) are assembled and validated; the open transitive obligation is `libheif` (**LGPL-3.0-or-later**, HEVC backends `libde265`/`x265` disabled in the pinned recipe) — `LGPL-3.0.txt`, `MPL-1.1.txt`, `sharp-libvips` notices and LGPL-linked corresponding source are not yet assembled. `libimagequant` 2.4.1 is **BSD-2-Clause** (`lovell` fork, `build/libimagequant.mk` in `build-win64-mxe` v8.18.7) and is **not** an open obligation. See `docs/release/libvips-compliance.md` and `docs/release/qualification/k2-native-component-evidence.md` |
| Go helper `flyenv-helper.exe` | installer | built here | `resources/legal/THIRD_PARTY_NOTICES.md` | **BLOCKED** — inherits the repository licence question |
| Plugins under `plugins/` (source form) | **public source repository** — never inside the installer, portable executable or `app.asar` | no `LICENSE` file exists in any `plugins/*` subtree and `plugins/registry.json` carries no per-plugin licence field, so no grant is established for this fork's plugin sources | n/a | **BLOCKED** — being absent from the binaries does **not** remove source redistribution: publishing the repository publishes `plugins/*`. Verified binary exclusion is by the electron-builder `files` allowlist (`dist/*` plus the production dependency tree) in `configs/electron-builder.win.community.ts`. Clearing action: establish the rights for each plugin subtree, add explicit licence headers/files, or exclude un-cleared subtrees from the public source branch |
| Plugins under `plugins/` (binary form) | **not shipped in the binaries** | not applicable to the artifacts; source stays in the repository under the repository licence | n/a | NOT A BINARY OBLIGATION — verified: `app.asar` holds `dist/*` and `node_modules` only, and `scripts/community-release-artifacts.ts` fails the build if that changes |
| Upstream FlyEnv official binaries or paid artifacts | not shipped | — | — | NOT SHIPPED, and must stay that way |
| EnvForge visual assets | installer | original work, repository licence (`docs/legal/branding-assets.md`) | branding document | CLEARED as original work; no trademark clearance claimed |

## What would clear the blocked rows

1. **Repository licence** — the copyright holder states whether the project is MIT or
   BSD-3-Clause and aligns `LICENSE`, `package.json` and `AGENTS.md`. Only the rights
   holder can answer this.
2. **libvips transitive dependencies** — `EnvForge-Community-libvips-8.18.7-source.tar.gz`
   is now assembled, hashed, and validated with `libvips` `v8.18.7`, `sharp-libvips`
   `v1.3.4`, and `build-win64-mxe` `v8.18.7`. Legal review is still required for the 28
   statically incorporated libraries in `libvips-42.dll` (see `libvips-compliance.md`).
3. **Go helper** — follows from (1): it is built from this repository's own source.

## Release consequence

A public release of these binaries carries unresolved licence questions in the rows
marked `BLOCKED`. That is a fact about the artifacts, not a decision this review can
make. Approval by the owner authorises a release; it does not clear a third party's
rights, and no document in this repository may say otherwise.

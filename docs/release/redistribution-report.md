# Redistribution Report — EnvForge Community 4.21.1

Per-component redistribution status. `CLEARED` means the right to redistribute is
established by the component's own license and the notice is shipped. `BLOCKED`
means it is not established, and the release therefore cannot be described as fully
cleared. Nothing here was inferred from a web search.

| Component | Ships in | Redistribution basis | Notice shipped | Status |
| --- | --- | --- | --- | --- |
| EnvForge Community source | repository | `LICENSE` (BSD-3-Clause) — but `package.json` says MIT | `LICENSE`, `THIRD_PARTY_NOTICES.md` | **BLOCKED** — the repository's own license is inconsistent; this review did not change it |
| Upstream FlyEnv source basis | repository | upstream `LICENSE` retained unchanged | retained in `LICENSE` | **BLOCKED** — same inconsistency, plus no written upstream permission for a rebranded distribution was found |
| Electron 39.8.10 runtime | installer | MIT, permits redistribution | `LICENSE.electron.txt` | CLEARED |
| Chromium third-party code | installer | BSD-style and others, permits redistribution | `LICENSES.chromium.html` | CLEARED |
| npm dependencies (513) | installer | per-package licenses; 437 MIT, 28 ISC, 16 Apache-2.0, 13 BSD-2, 4 BSD-3, and 15 others | `docs/release/license-inventory.md`, `docs/release/sbom.spdx.json` | CLEARED for permissive packages; see the two rows below |
| Sharp with bundled libvips | installer (asar-unpacked) | Sharp Apache-2.0; libvips binaries are LGPL-3.0-or-later | inventory only | **BLOCKED** — LGPL requires the notice and a relinking/replacement route; neither is shipped today |
| Go helper `flyenv-helper.exe` | installer | built here, repository license | `THIRD_PARTY_NOTICES.md` | **BLOCKED** — inherits the repository license question |
| `elevate.exe` | installer | MIT (electron-builder) | this report | CLEARED |
| Bundled plugins under `plugins/` | installer | per-plugin manifests; several declare no license | none | **BLOCKED** — licenses are not uniformly declared, so the bundle cannot be called cleared |
| Upstream FlyEnv official binaries or paid artifacts | not shipped | — | — | NOT SHIPPED (and must stay that way) |
| EnvForge visual assets | installer | original work, repository license (`docs/legal/branding-assets.md`) | branding document | CLEARED (as original work; no trademark clearance claimed) |

## What would clear the blocked rows

1. **Repository license** — the copyright holder states whether the project is MIT
   or BSD-3-Clause and aligns `LICENSE`, `package.json`, and `AGENTS.md`. Until
   then, every artifact carries an ambiguous license.
2. **Rebranded distribution of upstream code** — written confirmation from the
   upstream copyright holder, or a license analysis concluding that the BSD-3
   grant covers a rebranded derivative. The BSD-3 text does permit derivative
   works and requires the copyright notice and disclaimer to be retained, which
   this review does preserve; the open question is the conflicting MIT declaration,
   not the BSD grant itself.
3. **libvips / LGPL** — ship the LGPL notice plus a workable relinking route (or
   switch to a build that does not bundle libvips).
4. **Plugin licenses** — require an explicit license field in every bundled plugin
   manifest, or stop bundling the ones that declare none.

## Release consequence

A public release can be made with these rows recorded as blocked only if the owner
explicitly accepts shipping with unresolved license questions. This review does not
make that decision and does not present the artifacts as fully cleared.

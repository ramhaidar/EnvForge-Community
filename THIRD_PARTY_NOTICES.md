# Third-Party Notices — EnvForge Community

EnvForge Community is an independent fork of FlyEnv. Upstream authorship and
copyright are retained: see `LICENSE` (`Copyright (c) 2023, 徐鹏飞 (Pengfei Xu)`).
This file lists the third-party components that ship with the Windows build and
where their notices live. It does not re-license any of them.

## Upstream project

| Component | Attributed to | Notice |
| --- | --- | --- |
| FlyEnv (upstream, source basis of this fork) | 徐鹏飞 (Pengfei Xu) and FlyEnv contributors | `LICENSE` at the repository root |

EnvForge Community is not affiliated with, endorsed by, or sponsored by the FlyEnv
project. Product names, the `flyenv-helper.exe` helper name, and the
`FlyEnv-Root-CA` certificate name are retained for technical compatibility; they
are identifiers, not claims of authorship.

## Runtime components bundled into the installer

| Component | Version | License | Notice location in the installed app |
| --- | --- | --- | --- |
| Electron | 39.8.10 | MIT | `LICENSE.electron.txt` next to the executable |
| Chromium and its third-party dependencies | as bundled with Electron 39.8.10 | BSD-3-Clause and others | `LICENSES.chromium.html` next to the executable |
| Node.js runtime (inside Electron) | as bundled | MIT and others | covered by the Electron/Chromium notice files |
| Go helper binary (`flyenv-helper.exe`) | built from `src/helper-go` in this repository | repository license | `THIRD_PARTY_NOTICES.md` (this file) and `LICENSE` |
| `elevate.exe` | electron-builder 26.16.1 | MIT | this file |
| Sharp (`sharp` + `@img/*` native binaries) | see inventory | Apache-2.0; bundled libvips is LGPL-3.0-or-later | `docs/release/license-inventory.md` |
| npm dependencies | 513 packages, 17 license families | see inventory | `docs/release/license-inventory.md` and `docs/release/sbom.spdx.json` |

Full machine-readable inventory: `docs/release/sbom.spdx.json` (SPDX 2.3).
Human-readable grouping: `docs/release/license-inventory.md`.

## Bundled plugins

The application ships plugin sources under `plugins/`. Each plugin declares its own
license in its manifest; EnvForge Community does not re-license them, does not
warrant them, and does not review them. Third-party plugins installed by a user are
the user's own third-party relationship.

## Notices that must accompany a binary distribution

The Windows artifacts are built by electron-builder, which already places
`LICENSE.electron.txt` and `LICENSES.chromium.html` beside `EnvForge.exe`. A release
must additionally ship, next to the installer and portable executable:

1. `LICENSE` (unchanged, upstream notice intact)
2. this `THIRD_PARTY_NOTICES.md`
3. `docs/release/license-inventory.md`
4. `docs/release/sbom.spdx.json`

`docs/release/redistribution-report.md` records which of these obligations are
currently satisfied and which are still blocked.

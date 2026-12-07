# Third-Party Notices — EnvForge Community

EnvForge Community is an independent fork of FlyEnv. Upstream authorship and copyright
are retained: see `LICENSE` (`Copyright (c) 2023, 徐鹏飞 (Pengfei Xu)`). This file lists
the third-party components that ship with the Windows build and where their notices
live. It does not re-license any of them.

These notices are shipped **inside** the application, not only attached to a release:
`resources/legal/` in the installed and portable builds contains this file, the project
`LICENSE`, the dependency inventory and the licence texts listed below.

## Upstream project

| Component | Attributed to | Notice |
| --- | --- | --- |
| FlyEnv (upstream, source basis of this fork) | 徐鹏飞 (Pengfei Xu) and FlyEnv contributors | `LICENSE` at the repository root |

EnvForge Community is not affiliated with, endorsed by, or sponsored by the FlyEnv
project. Product names, the `flyenv-helper.exe` helper name, and the
`FlyEnv-Root-CA` certificate name are retained for technical compatibility; they are
identifiers, not claims of authorship.

## Runtime components bundled into the installer

| Component | Version | License | Notice location in the installed app |
| --- | --- | --- | --- |
| Electron | 39.8.10 | MIT | `LICENSE.electron.txt` next to the executable |
| Chromium and its third-party dependencies | as bundled with Electron 39.8.10 | BSD-3-Clause and others | `LICENSES.chromium.html` next to the executable |
| Node.js runtime (inside Electron) | as bundled | MIT and others | covered by the Electron/Chromium notice files |
| Go helper binary (`flyenv-helper.exe`) | built from `src/helper-go` in this repository | repository license | `resources/legal/THIRD_PARTY_NOTICES.md` and `resources/legal/LICENSE` |
| `elevate.exe` | electron-builder 26.16.1 | MIT | this file |
| Sharp (`sharp` + `@img/sharp-win32-x64`) | 0.35.5 / 0.35.5 | Apache-2.0 | `resources/legal/licenses/Apache-2.0-sharp-win32-x64.txt` |
| libvips (inside `@img/sharp-win32-x64`) | 8.18.7 | LGPL-2.1-or-later | `resources/legal/licenses/LGPL-2.1.txt` and this file |
| npm dependencies | 513 packages, 17 license families | see inventory | `resources/legal/license-inventory.md` and `docs/release/sbom.spdx.json` |

Full machine-readable inventory: `docs/release/sbom.spdx.json` (SPDX 2.3).
Human-readable grouping: `docs/release/license-inventory.md`.

### Native libraries inside `@img/sharp-win32-x64`

The prebuilt bundle records its own dependency versions in `versions.json`, which ships
with it. The set this build carries is:

`aom 3.15.1`, `archive 3.8.9`, `cairo 1.18.6`, `cgif 0.5.4`, `exif 0.6.26`,
`expat 2.8.5`, `ffi 3.8.0`, `fontconfig 2.18.3`, `freetype 2.14.3`, `fribidi 1.0.17`,
`glib 2.90.0`, `harfbuzz 14.5.0`, `heif 1.23.5`, `highway 1.4.0`, `imagequant 2.4.1`,
`lcms 2.19.1`, `mozjpeg 0826579`, `pango 1.58.2`, `pixman 0.46.4`, `png 1.6.58`,
`proxy-libintl 0.5`, `rsvg 2.63.2`, `tiff 4.7.2`, `uhdr 2.0.2`, `vips 8.18.7`,
`webp 1.6.0`, `xml2 2.15.4`, `zlib-ng 2.3.3`.

Those libraries are the responsibility of the prebuilt bundle (`@img`, Apache-2.0
licence text shipped). Licences of the individual libraries are not restated here
because they are not established by source in this repository; see
`docs/release/libvips-compliance.md`.

## Plugins are not bundled

The application does **not** ship the `plugins/` sources. The packaged `app.asar`
contains `dist/electron`, `dist/render` and `node_modules` only, and
`scripts/community-release-artifacts.ts` checks the package rather than trusting that
claim. Plugin code is installed separately by the user from a registry, so plugin
licensing is not a redistribution obligation of these binaries.

## Notices that must accompany a binary distribution

electron-builder places `LICENSE.electron.txt` and `LICENSES.chromium.html` beside
`EnvForge.exe`. In addition, every release must ship:

Inside the application (`resources/legal/`):

1. `LICENSE` (unchanged, upstream notice intact)
2. this `THIRD_PARTY_NOTICES.md`
3. `license-inventory.md`
4. `licenses/LGPL-2.1.txt` and `licenses/Apache-2.0-sharp-win32-x64.txt`

Next to the installer and portable executable on the release page:

1. `LICENSE`
2. `THIRD_PARTY_NOTICES.md`
3. `license-inventory.md`
4. `sbom.spdx.json`
5. `SHA256SUMS.txt` and `release-evidence.txt`

`docs/release/redistribution-report.md` records which obligations are satisfied and
which remain blocked.

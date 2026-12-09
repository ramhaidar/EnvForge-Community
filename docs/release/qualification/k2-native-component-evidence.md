# K2 Native Component Evidence — `libvips-42.dll` & `versions.json` (28 Entries)

Date: 2026-12-08  
Status: **PREPARED AND SHIPPED IN THE SIXTEENTH; STILL BLOCKED ON REMAINING SOURCE.** Counts below are per build, and the build each statement refers to is named explicitly.

- **Fifteenth build** (`release-community/`): the notice set and the LGPL/MPL corresponding-source bundle existed as *prepared material* but were **not inside the packaged artifact** — `win-unpacked/resources/legal/licenses/` carried only `LGPL-2.1.txt` and `Apache-2.0-sharp-win32-x64.txt`. Sections below that describe that state are labelled "fifteenth".
- **Sixteenth build** (`D:\Mise\builds\sixteenth\`): the packaged payload now carries all **five licence texts** and **32 component notices** under `win-unpacked/resources/legal/licenses/`, and the release directory carries the native corresponding-source bundle `EnvForge-Community-native-source-8.18.7.tar.gz` (SHA-256 `66402b867f1964a4d5034ba7a32e71a29871463a8e047c2ddb53dda506fb50e8`). Both were re-verified read-only this session (`docs/release/qualification/session-ledger.md`).

What remains blocked: `plugins/*` still declares no licence (K2 plugins), and the project-level licence declaration conflict (K1) is unresolved. The librsvg 2.63.2 Rust crate sources are **no longer** the gap: `cargo vendor --locked` was captured on 2026-12-09 against the archive's own `Cargo.lock` (357 crates, lockfile sha256 `e79e2a2735a0b5b151bb4133becd3008223fabedd34a8b787a872edab9854941`), strict validation now requires that payload, and the provisioning path to a clean cache was measured 9/9 (`FINAL-REPORT.md` §0.5). This is a corresponding-source and rights gap, not a packaged-notice gap. `libimagequant` is verified BSD-2-Clause and is not part of this.

## 1. Core Provenance Verified (Fifteenth Build)

- **Frozen source bundle**: `release-community/EnvForge-Community-libvips-8.18.7-source.tar.gz` (`28,065,484` bytes, SHA-256 `025ed83eb64f038eda338c7b629d51128a96ca6671a1a179ee115deeaa1cfa04`) was extracted to an external evidence directory and verified:
  - `libvips-8.18.7.tar.gz`: `27,965,360` bytes, SHA-256 `5024b4b36f20e722c267f4a9bfbdbbafb3b37d48d7125cf425c55bbf76cc9286` (refs/tags/v8.18.7, `24ad4d042940e6bf99a68871ba886ca8847c9c82`)
  - `sharp-libvips-1.3.4.tar.gz`: `24,490` bytes, SHA-256 `a8e96acb479c9bc1a5b7950f8f25aa6c8e1ef3a19755b45cf2f00d506aeaccc0` (refs/tags/v1.3.4)
  - `build-win64-mxe-8.18.7.tar.gz`: `65,711` bytes, SHA-256 `6e3c03a6af46f06f15495d72d116ceeb0c91faa2bdd7a8f31ffb811a74458fbd` (refs/tags/v8.18.7)
- **Key findings from `build-win64-mxe` v8.18.7 (`build/libimagequant.mk`, `build/libheif.mk`, `build.sh`, `build/plugins/web-deps/vips-web.mk`) and `sharp-libvips` v1.3.4 (`THIRD-PARTY-NOTICES.md`)**:
  1. **`libimagequant` 2.4.1 is BSD 2-Clause (NOT GPLv3/commercial)**: `build/libimagequant.mk` explicitly pins `lovell/libimagequant` v2.4.1 (`libimagequant v2.4.1 fork (BSD 2-Clause)`, SHA-256 `47d2a84b7b1052975c9d50a3d4e3cacbf57b43d84a4c3131210848ead9964dfb`). `build.sh` confirms `contains_gpl_libs=false` for `vips-web` without `--with-hevc`.
  2. **`libheif` 1.23.5**: `build/libheif.mk` explicitly disables GPL/HEVC codecs (`-DWITH_LIBDE265=0 -DWITH_X265=0 -DENABLE_PLUGIN_LOADING=0`) and links only `aom` (AV1, BSD-2-Clause + AOM Patent License 1.0). `libheif` itself is `LGPL-3.0-or-later`.
  3. **LGPLv3 upgrade**: `sharp-libvips/THIRD-PARTY-NOTICES.md` specifies that `fribidi`, `glib`, `libexif`, `libheif`, `librsvg`, `libvips`, `pango`, and `proxy-libintl` are used under **LGPLv3** (via the "any later version" clause of LGPLv2/v2.1). However, `resources/legal/licenses/` currently only ships `LGPL-2.1.txt` and `Apache-2.0-sharp-win32-x64.txt` — **`LGPL-3.0.txt` and `sharp-libvips/THIRD-PARTY-NOTICES.md` are missing**.

## 2. 28-Entry Component Evidence Table

All 28 entries are statically linked into `libvips-42.dll` (`19,018,240` bytes, `vips-dev-x64-web-8.18.7-static.zip`) via `build-win64-mxe` v8.18.7 (`vips-web` target), as recorded in `@img/sharp-win32-x64/versions.json`.

| Component / Version | Actual Linkage Evidence | Source Ref / URL / SHA-256 | License Expression + Primary Text | Conditions | Current Packaged Evidence | Missing Materials | Status | Remediation Options |
|---|---|---|---|---|---|---|---|---|
| `aom` 3.15.1 | Static in `libvips-42.dll` via `libheif.mk` (`$(PKG)_DEPS := cc aom`) | `build/aom.mk` in `build-win64-mxe` v8.18.7 | `BSD-2-Clause` + AOM Patent License 1.0 | Retain copyright/notice + patent terms | Listed in `versions.json` | AOM BSD/patent notice text in `resources/legal/` | PARTIAL | Include `sharp-libvips/THIRD-PARTY-NOTICES.md` + AOM notice |
| `archive` 3.8.9 | Static in `libvips-42.dll` via `vips.mk` | MXE `libarchive` 3.8.9 | `BSD-2-Clause` | Retain copyright/notice | Listed in `versions.json` | Notice text in `resources/legal/` | PARTIAL | Include notice text |
| `cairo` 1.18.6 | Static in `libvips-42.dll` via `librsvg`/`pango` | MXE `cairo` 1.18.6 (`patches/cairo-1-*.patch`) | `LGPL-2.1-only OR MPL-1.1` (`sharp-libvips` cites MPL-1.1) | Retain notice; MPL-1.1 / LGPL-2.1 source offer | `LGPL-2.1.txt` shipped | `MPL-1.1.txt` + `cairo` source tarball | BLOCKED | Ship `MPL-1.1.txt` + corresponding source |
| `cgif` 0.5.4 | Static in `libvips-42.dll` via `vips.mk` | `build/cgif.mk` in `build-win64-mxe` v8.18.7 | `MIT` | Retain copyright/notice | Listed in `versions.json` | Notice text in `resources/legal/` | PARTIAL | Include notice text |
| `exif` 0.6.26 | Static in `libvips-42.dll` via `vips.mk` | MXE `libexif` 0.6.26 | `LGPL-2.1-or-later` (used under `LGPL-3.0`) | Notice + LGPL-3.0 text + corresponding source | `LGPL-2.1.txt` shipped | `LGPL-3.0.txt` + `libexif` source tarball | BLOCKED | Ship `LGPL-3.0.txt` + source |
| `expat` 2.8.5 | Static in `libvips-42.dll` via `fontconfig` | MXE `expat` 2.8.5 | `MIT` | Retain copyright/notice | Listed in `versions.json` | Notice text in `resources/legal/` | PARTIAL | Include notice text |
| `ffi` 3.8.0 | Static in `libvips-42.dll` via `glib` | MXE `libffi` 3.8.0 | `MIT` | Retain copyright/notice | Listed in `versions.json` | Notice text in `resources/legal/` | PARTIAL | Include notice text |
| `fontconfig` 2.18.3 | Static in `libvips-42.dll` via `pango` | MXE `fontconfig` 2.18.3 | `HPND-sell-variant` (Fontconfig License, BSD-like) | Retain copyright/notice | Listed in `versions.json` | Fontconfig notice text | PARTIAL | Include notice text |
| `freetype` 2.14.3 | Static in `libvips-42.dll` via `fontconfig`/`harfbuzz` | MXE `freetype` 2.14.3 | `FTL OR GPL-2.0-or-later` (`sharp-libvips` uses FTL) | Retain FTL credit/notice | Listed in `versions.json` | `FTL.TXT` notice text | PARTIAL | Include `FTL.TXT` |
| `fribidi` 1.0.17 | Static in `libvips-42.dll` via `pango` | MXE `fribidi` 1.0.17 | `LGPL-2.1-or-later` (used under `LGPL-3.0`) | Notice + LGPL-3.0 text + corresponding source | `LGPL-2.1.txt` shipped | `LGPL-3.0.txt` + `fribidi` source tarball | BLOCKED | Ship `LGPL-3.0.txt` + source |
| `glib` 2.90.0 | Static in `libvips-42.dll` via `vips.mk` | MXE `glib` 2.90.0 (`patches/glib-2-*.patch`) | `LGPL-2.1-or-later` (used under `LGPL-3.0`) | Notice + LGPL-3.0 text + corresponding source | `LGPL-2.1.txt` shipped | `LGPL-3.0.txt` + `glib` source tarball | BLOCKED | Ship `LGPL-3.0.txt` + source |
| `harfbuzz` 14.5.0 | Static in `libvips-42.dll` via `pango` | MXE `harfbuzz` 14.5.0 | `MIT` | Retain copyright/notice | Listed in `versions.json` | Notice text in `resources/legal/` | PARTIAL | Include notice text |
| `heif` 1.23.5 | Static in `libvips-42.dll` via `vips.mk`; `IS_HEVC` unset so `libde265`/`x265` disabled | `build/libheif.mk` (`fd9036064c4432f0550d15072ddf34956a248279ee9aeaff0fba3fa0f77d8f1a`) | `LGPL-3.0-or-later` | Notice + `LGPL-3.0.txt` + corresponding source | Listed in `versions.json` | `LGPL-3.0.txt` + `libheif` source tarball | BLOCKED | Ship `LGPL-3.0.txt` + source |
| `highway` 1.4.0 | Static in `libvips-42.dll` via `vips.mk` | `build/highway.mk` | `Apache-2.0 OR BSD-3-Clause` (`sharp-libvips` cites BSD-3-Clause) | Retain copyright/notice | Listed in `versions.json` | Notice text in `resources/legal/` | PARTIAL | Include notice text |
| `imagequant` 2.4.1 | Static in `libvips-42.dll` via `vips.mk` | `build/libimagequant.mk` (`lovell/libimagequant` v2.4.1, `47d2a84b7b1052975c9d50a3d4e3cacbf57b43d84a4c3131210848ead9964dfb`) | `BSD-2-Clause` (NOT GPLv3/commercial) | Retain copyright/notice | Listed in `versions.json` | BSD-2-Clause notice text | PARTIAL | Include `lovell/libimagequant` COPYRIGHT |
| `lcms` 2.19.1 | Static in `libvips-42.dll` via `vips.mk` | MXE `lcms` 2.19.1 | `MIT` | Retain copyright/notice | Listed in `versions.json` | Notice text | PARTIAL | Include notice text |
| `mozjpeg` 0826579 | Static in `libvips-42.dll` (`IS_MOZJPEG=1` default) | `build/plugins/mozjpeg/mozjpeg.mk` | `IJG AND BSD-3-Clause AND Zlib` | Retain IJG/BSD-3/Zlib notices | Listed in `versions.json` | Notice text | PARTIAL | Include notice text |
| `pango` 1.58.2 | Static in `libvips-42.dll` via `vips.mk` | MXE `pango` 1.58.2 | `LGPL-2.1-or-later` (used under `LGPL-3.0`) | Notice + LGPL-3.0 text + corresponding source | `LGPL-2.1.txt` shipped | `LGPL-3.0.txt` + `pango` source tarball | BLOCKED | Ship `LGPL-3.0.txt` + source |
| `pixman` 0.46.4 | Static in `libvips-42.dll` via `cairo` | MXE `pixman` 0.46.4 | `MIT` | Retain copyright/notice | Listed in `versions.json` | Notice text | PARTIAL | Include notice text |
| `png` 1.6.58 | Static in `libvips-42.dll` via `freetype`/`cairo` | MXE `libpng` 1.6.58 | `libpng-2.0` (permissive) | Retain copyright/notice | Listed in `versions.json` | Notice text | PARTIAL | Include notice text |
| `proxy-libintl` 0.5 | Static in `libvips-42.dll` (`IS_INTL_DUMMY=1`) | `build/plugins/proxy-libintl/proxy-libintl.mk` | `LGPL-2.1-or-later` (used under `LGPL-3.0`) | Notice + LGPL-3.0 text + corresponding source | `LGPL-2.1.txt` shipped | `LGPL-3.0.txt` + `proxy-libintl` source | BLOCKED | Ship `LGPL-3.0.txt` + source |
| `rsvg` 2.63.2 | Static in `libvips-42.dll` via `vips.mk` (Rust crates embedded in `librsvg` build) | MXE `librsvg` 2.63.2 (`patches/librsvg-2-fixes.patch`) | `LGPL-2.1-or-later` (used under `LGPL-3.0`); embedded Rust crates (MIT/Apache-2.0/etc.) | Notice + LGPL-3.0 text + corresponding source (incl. Rust vendor) | `LGPL-2.1.txt` shipped | `LGPL-3.0.txt` + `librsvg` source + Rust crate notices | BLOCKED | Ship `LGPL-3.0.txt` + `librsvg` source |
| `tiff` 4.7.2 | Static in `libvips-42.dll` via `vips.mk` | MXE `tiff` 4.7.2 | `libtiff` (BSD-like) | Retain copyright/notice | Listed in `versions.json` | Notice text | PARTIAL | Include notice text |
| `uhdr` 2.0.2 | Static in `libvips-42.dll` via `vips.mk` | `build/uhdr.mk` (`libultrahdr`) | `Apache-2.0` (`sharp-libvips` cites MIT; verify upstream `libultrahdr` LICENSE) | Retain copyright/notice | Listed in `versions.json` | Verify & include notice text | PARTIAL | Include notice text |
| `vips` 8.18.7 | Shared `libvips-42.dll` + wrapper `libvips-cpp-8.18.7.dll` | `libvips-8.18.7.tar.gz` (`5024b4b...`) | `LGPL-2.1-or-later` (used under `LGPL-3.0`) | Notice + LGPL-3.0/2.1 + source + replaceable DLL | `LGPL-2.1.txt` + `libvips` source bundle | `LGPL-3.0.txt`; portable exe lacks practical DLL replacement | BLOCKED | Ship `LGPL-3.0.txt`; address portable DLL replacement |
| `webp` 1.6.0 | Static in `libvips-42.dll` via `vips.mk` | MXE `libwebp` 1.6.0 | `BSD-3-Clause` | Retain copyright/notice | Listed in `versions.json` | Notice text | PARTIAL | Include notice text |
| `xml2` 2.15.4 | Static in `libvips-42.dll` via `librsvg` | MXE `libxml2` 2.15.4 | `MIT` | Retain copyright/notice | Listed in `versions.json` | Notice text | PARTIAL | Include notice text |
| `zlib-ng` 2.3.3 | Static in `libvips-42.dll` (`IS_ZLIB_NG=1`) | `build/plugins/zlib-ng/zlib-ng.mk` | `Zlib` | Retain copyright/notice | Listed in `versions.json` | Notice text | PARTIAL | Include notice text |

## 2b. Non-libvips native payload: `fs-native-extensions` prebuild inventory (K2)

The x64 payload ships every platform prebuild of `fs-native-extensions`, not only the Windows one. Measured read-only in the preserved seventeenth candidate, `win-unpacked/resources/app.asar.unpacked/node_modules/fs-native-extensions/prebuilds`, 13 directories, 1,375,352 bytes in total:

| Directory | Bytes | Loads on win32-x64 |
|---|---|---|
| `win32-x64` | 272K | yes (7 ms, `k4-k5-sandbox-run-2026-12-09.md` line 121) |
| `win32-arm64` | 256K | no |
| `darwin-arm64` | 152K | no |
| `android-arm64` / `android-x64` | 80K / 76K | no |
| `android-arm` / `android-ia32` | 68K / 68K | no |
| `ios-arm64` | 88K | no |
| `ios-arm64-simulator` / `ios-x64-simulator` | 76K / 36K | no |
| `linux-arm64` / `linux-x64` | 76K / 76K | no |
| `darwin-x64` | 72K | no |

`win32-x64` holds `fs-native-extensions.node` (135,680 B) and `fs-native-extensions.bare` (136,192 B). The nine foreign-platform prebuilds fail with `ERR_DLOPEN_FAILED: not a valid Win32 application` — that is the expected result on x64 and is **not** a runtime defect.

Distribution consequence for K2: these are redistributed third-party binaries for platforms this build cannot run, so they belong in the notice/inventory set rather than being deleted for size. Removal would need a rights-backed decision plus build-config change, and is explicitly not part of this qualification round.

## 3. Lawful Remediation Options (Priority Order, No Code Applied)

1. **Retain current Sharp/libvips binaries & complete notice/source bundle (Recommended)**:
   - Add `LGPL-3.0.txt`, `MPL-1.1.txt`, and `sharp-libvips/THIRD-PARTY-NOTICES.md` (plus permissive notices) into `resources/legal/`.
   - Expand `scripts/assemble-libvips-source.ts` (if authorized for a future build) or publish the complete corresponding source archive including the pinned MXE upstream tarballs (`libheif`, `glib`, `librsvg` + Cargo vendor, `cairo`, `pango`, `fribidi`, `libexif`, `proxy-libintl`) alongside `libvips`, `sharp-libvips`, and `build-win64-mxe`.
   - For the **Portable** distribution: either distribute the portable build as an extracted ZIP directory (so `resources\app.asar.unpacked\node_modules\@img\sharp-win32-x64\lib\libvips-42.dll` is directly replaceable by the user) or document/provide relinking/replacement instructions.
2. **Exclude optional codecs**: Not needed for `imagequant` (already BSD-2-Clause) or HEVC (`libde265`/`x265` already disabled).
3. **Replace Sharp**: High engineering cost, unnecessary given `libimagequant` 2.4.1 is BSD-2-Clause and `x265`/`libde265` are absent.

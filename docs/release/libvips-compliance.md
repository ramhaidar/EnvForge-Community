# libvips / Sharp compliance record

What ships, what the licence requires, what this build does, and what is still open.

## What ships

| Item | Value | Evidence |
| --- | --- | --- |
| `sharp` | 0.35.5 | `node_modules/sharp/package.json` |
| `@img/sharp-win32-x64` | 0.35.5, Apache-2.0 | `node_modules/@img/sharp-win32-x64/LICENSE` |
| libvips | **8.18.7** | `@img/sharp-win32-x64/versions.json` (`"vips"`) |
| `libvips-42.dll` | 19,018,240 bytes | `release-community/win-unpacked/resources/app.asar.unpacked/node_modules/@img/sharp-win32-x64/lib/` |
| `libvips-cpp-8.18.7.dll` | 333,312 bytes | same directory |
| `sharp-win32-x64-0.35.5.node` | 443,904 bytes | same directory |

The native binaries are **separate shared libraries**, unpacked from `app.asar` into
`app.asar.unpacked`. They are loaded dynamically by `sharp-win32-x64-0.35.5.node`; they
are not statically linked into the executable.

## What LGPL-2.1 requires for a dynamic link

1. A copy of the licence (`licenses/LGPL-2.1.txt`) — **done**, shipped inside the
   application at `resources/legal/licenses/LGPL-2.1.txt`.
2. Notice that libvips is used and under which licence — **done**, in
   `THIRD_PARTY_NOTICES.md` and in the packaged copy of it.
3. The ability to replace or relink the library — **satisfied by layout**: the DLLs
   sit in a normal directory as ordinary files and can be replaced by the user with an
   ABI-compatible build (`libvips-42.dll` and `libvips-cpp-8.18.7.dll` are the only
   names the loader resolves).
4. Access to the corresponding source of the covered library — **ASSEMBLED AND
   INTEGRATED**: `scripts/assemble-libvips-source.ts` builds
   `release-community/EnvForge-Community-libvips-8.18.7-source.tar.gz` (28,065,484 bytes,
   SHA-256 `025ed83eb64f038eda338c7b629d51128a96ca6671a1a179ee115deeaa1cfa04`), hashed
   in `SHA256SUMS.txt`, enforced by `scripts/community-release-artifacts.ts`, and
   attached in `.github/workflows/community-release.yml`.

## The corresponding source, verified

The earlier "no verifiable tag" conclusion was wrong: `v8.18.7` exists upstream. The
chain below was executed on 2026-12-08 and every URL was fetched, not guessed.

| Step | Verified fact |
| --- | --- |
| Shipment | `@img/sharp-win32-x64@0.35.5` `versions.json` reports `"vips": "8.18.7"`, `"webp": "1.6.0"`, `"zlib-ng": "2.3.3"` |
| Bundle recipe | `github.com/lovell/sharp-libvips` tag `v1.3.4` — `versions.properties` has `VERSION_VIPS=8.18.7`, `VERSION_WEBP=1.6.0`, `VERSION_ZLIB_NG=2.3.3`, matching the shipped bundle exactly |
| Binary origin | `build/win.sh` at `v1.3.4` takes `vips-dev-${ARCH}-web-${VERSION_VIPS}-static.zip` from the `libvips/build-win64-mxe` release `v8.18.7` |
| Upstream release | `https://github.com/libvips/build-win64-mxe/releases/download/v8.18.7/vips-dev-x64-web-8.18.7-static.zip` (9,398,858 bytes) — downloaded here |
| Byte identity | `bin/libvips-42.dll` in that archive has SHA-256 `06dab07cc386748513337a31672b1d5269fbc770a14ff403080575665bf0813f`, identical to the shipped `libvips-42.dll` (19,018,240 bytes) |
| Library source | `github.com/libvips/libvips` tag `v8.18.7` → commit `24ad4d042940e6bf99a68871ba886ca8847c9c82`; `libvips-8.18.7.tar.gz` (27,965,360 bytes, SHA-256 `5024b4b36f20e722c267f4a9bfbdbbafb3b37d48d7125cf425c55bbf76cc9286`); licence file is `LICENSE`, GNU LGPL version 2.1 |
| Build recipe (`sharp-libvips`) | `github.com/lovell/sharp-libvips` tag `v1.3.4`; `sharp-libvips-1.3.4.tar.gz` (24,490 bytes, SHA-256 `a8e96acb479c9bc1a5b7950f8f25aa6c8e1ef3a19755b45cf2f00d506aeaccc0`) |
| Build recipe (`build-win64-mxe`) | `github.com/libvips/build-win64-mxe` tag `v8.18.7` publishes `build.sh`, `build/`, `container/` and `packaging/`; `build-win64-mxe-8.18.7.tar.gz` (65,711 bytes, SHA-256 `6e3c03a6af46f06f15495d72d116ceeb0c91faa2bdd7a8f31ffb811a74458fbd`) |
| Second DLL | the shipped `libvips-cpp-8.18.7.dll` (333,312 bytes, SHA-256 `25001dbd05305a0a29119ab49933622c70b4a20ea12ef1d5d20ca40181db53bf`) is **not** the upstream `libvips-cpp-42.dll` (540,672 bytes): `build/win.sh` deletes the upstream C++ DLL and the bundle ships its own wrapper build, so its source is libvips 8.18.7 plus the `sharp-libvips` `v1.3.4` recipe |

## Incorporated libraries audit (`versions.json`)

`node_modules/@img/sharp-win32-x64/versions.json` records 28 libraries statically
incorporated into the prebuilt `libvips-42.dll` binary:
`aom` (3.15.1), `archive` (3.8.9), `cairo` (1.18.6), `cgif` (0.5.4), `exif` (0.6.26),
`expat` (2.8.5), `ffi` (3.8.0), `fontconfig` (2.18.3), `freetype` (2.14.3),
`fribidi` (1.0.17), `glib` (2.90.0), `harfbuzz` (14.5.0), `heif` (1.23.5),
`highway` (1.4.0), `imagequant` (2.4.1), `lcms` (2.19.1), `mozjpeg` (0826579),
`pango` (1.58.2), `pixman` (0.46.4), `png` (1.6.58), `proxy-libintl` (0.5),
`rsvg` (2.63.2), `tiff` (4.7.2), `uhdr` (2.0.2), `vips` (8.18.7), `webp` (1.6.0),
`xml2` (2.15.4), and `zlib-ng` (2.3.3).

Because these libraries are statically linked into `libvips-42.dll`, assembling the
`libvips` + `sharp-libvips` + `build-win64-mxe` corresponding-source bundle satisfies the
engineering packaging step for libvips itself, **not** a blanket legal clearance for all
statically linked transitive dependencies. Two corrections to earlier wording in this
document:

- The 28 `versions.json` entries are **not** all "transitive dependencies of libvips": the
  list includes `vips` (8.18.7) itself, which is the library the others are linked into.
  Read the list as "28 recorded components, libvips included".
- `libimagequant` 2.4.1 must not be repeated as "GPLv3/commercial". The pinned MXE recipe
  (`build/libimagequant.mk` in `build-win64-mxe` v8.18.7) points at the `lovell` fork at
  v2.4.1 and records it as **BSD 2-Clause**; the GPLv3/commercial label belongs to other
  releases of that project. The live open question is `libheif` (LGPL-3.0-or-later, with
  `libde265`/`x265` disabled in the recipe) and the LGPLv3 texts/notices missing from
  `resources/legal/`, not `imagequant`.

Per-component findings, including the licensing of each of the 28 entries, are recorded in
`docs/release/qualification/k2-native-component-evidence.md`. Transitive licensing
clearance remains **BLOCKED** pending legal review; that document replaces the informal
label list as the evidence record.

Owner approval does not create a redistribution right: that is the upstream licensors' to
grant, not the fork's to waive.

## What this build does not do

- It does not modify, recompile or rename the libvips binaries.
- It does not claim that shipping the DLLs is a licence grant.
- It does not advertise "LGPL-compliant"; it records exactly which obligations are met.

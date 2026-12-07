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
4. Access to the corresponding source of the covered library — **IDENTIFIED AND
   VERIFIED**; publishing it with the release is the remaining engineering step (below).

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
| Library source | `github.com/libvips/libvips` tag `v8.18.7` → commit `24ad4d042940e6bf99a68871ba886ca8847c9c82`; `archive/refs/tags/v8.18.7.tar.gz` returns HTTP 200; licence file is `LICENSE`, GNU LGPL version 2.1 |
| Build recipe | `github.com/libvips/build-win64-mxe` tag `v8.18.7` publishes `build.sh`, `build/`, `container/` and `packaging/` |
| Second DLL | the shipped `libvips-cpp-8.18.7.dll` (333,312 bytes, SHA-256 `25001dbd05305a0a29119ab49933622c70b4a20ea12ef1d5d20ca40181db53bf`) is **not** the upstream `libvips-cpp-42.dll` (540,672 bytes): `build/win.sh` deletes the upstream C++ DLL and the bundle ships its own wrapper build, so its source is libvips 8.18.7 plus the `sharp-libvips` `v1.3.4` recipe |

Publishing those three items beside the release (libvips `v8.18.7` source archive, the
`sharp-libvips` `v1.3.4` recipe, and the `build-win64-mxe` `v8.18.7` build scripts) or a
written offer to supply them satisfies the LGPL's source obligation without any legal
judgement by this review. Until that packaging step is done the row stays open: the
source is no longer unknown, but it is also not yet distributed.

Owner approval does not create a redistribution right: that is the upstream licensors' to
grant, not the fork's to waive.

## What this build does not do

- It does not modify, recompile or rename the libvips binaries.
- It does not claim that shipping the DLLs is a licence grant.
- It does not advertise "LGPL-compliant"; it records exactly which obligations are met.

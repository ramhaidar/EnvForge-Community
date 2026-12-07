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
4. Access to the corresponding source of the covered library — **BLOCKED**.

## Why item 4 is blocked

The exact prebuilt is `vips 8.18.7` from the `@img` bundle. A check of
`github.com/lovell/sharp-libvips` and `github.com/libvips/libvips` for a `v8.18.7` tag
returned HTTP 404 on 2026-12-07, so this review could not point at a source
distribution that provably corresponds to the shipped binary. Publishing a source link
that cannot be verified would be worse than recording the gap.

Owner action required, one of:

- obtain the source tarball used to produce this `@img/sharp-win32-x64` build and
  publish it (or a written offer) beside the release; or
- switch to an `@img` build whose exact source release is public and verifiable; or
- drop Sharp from the Windows build and lose image compression, which this review does
  not recommend and has not done.

Until one of those is recorded, the libvips row stays **BLOCKED** and no document may
call the redistribution question resolved. Owner approval does not create a
redistribution right: that is the upstream licensors' to grant, not the fork's to waive.

## What this build does not do

- It does not modify, recompile or rename the libvips binaries.
- It does not claim that shipping the DLLs is a licence grant.
- It does not advertise "LGPL-compliant"; it records exactly which obligations are met.

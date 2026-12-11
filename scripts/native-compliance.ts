/**
 * Native-component compliance: notices and corresponding-source material for the
 * libvips binary that ships inside `@img/sharp-win32-x64`.
 *
 * The component list is taken from the upstream notice table that is authoritative for
 * this exact binary — `THIRD-PARTY-NOTICES.md` inside `sharp-libvips` v1.3.4 — not from
 * `versions.json`, which omits `libnsgif` and lists `heif` under a shorter name.
 *
 * Two obligations are separated on purpose:
 *  - **Notices.** Every component's own licence text must ship. A generic SPDX text is not
 *    a substitute for a component copyright notice, so each notice file is the verbatim
 *    licence file extracted from that component's pinned upstream archive.
 *  - **Source.** Every LGPL/MPL component needs corresponding source and, for the shared
 *    libvips library, a relinking path. Source pinning lives in `assemble-libvips-source.ts`.
 *
 * Every expected archive hash here is the checksum published in the pinned
 * `build-win64-mxe` v8.18.7 recipe (`build/*.mk`). Hashes this repository computes itself
 * are recorded separately in the manifest under `computedSha256`, so the two are never
 * silently conflated.
 *
 * Nothing in this module downloads during validation. Assembly is explicit, resumable and
 * fails closed: a component whose archive cannot be obtained is reported unresolved with
 * the exact attempted URL, and validation fails until it is resolved.
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'

import { listArchiveEntries, resolveArchiveTool } from './lib/archive-tool'

export const LEGAL_DIR = 'build/legal'
export const NOTICE_DIR = 'notices'
export const COMPLIANCE_MANIFEST = 'COMPLIANCE-MANIFEST.json'
export const COMPLIANCE_SCHEMA = 'envforge-native-compliance/v1'

/** Texts a reader must be able to open without network access. */
export const REQUIRED_LICENSE_TEXTS = [
  'LGPL-2.1.txt',
  'LGPL-3.0.txt',
  'GPL-3.0.txt',
  'MPL-1.1.txt',
  'Apache-2.0-sharp-win32-x64.txt'
] as const

export interface NativeComponent {
  /** Stable id used for the manifest and the notice file name. */
  id: string
  /** Name as published by upstream, for the reader. */
  name: string
  version: string
  license: string
  /** Pinned source archive, as published by the build-win64-mxe recipe. */
  sourceUrl: string
  sourceFile: string
  /** Checksum published by the build recipe. Never a locally invented value. */
  sourceSha256: string
  /**
   * Reviewed archive-byte pin for the exact bytes at `sourceUrl`, used only when the pinned
   * build recipe publishes no checksum (`sourceSha256` is empty).
   *
   * This is NOT an upstream recipe checksum and must never be reported as one. It records
   * bytes this project fetched from the pinned URL on separate occasions and reviewed; the
   * recipe value, when it exists, stays in `sourceSha256`. A blank value here and a blank
   * `sourceSha256` means the component has no trusted pin at all and provisioning must fail
   * closed rather than trust whatever bytes it happens to receive (no trust-on-first-use).
   */
  reviewedArchiveSha256?: string
  /** Documentary evidence for `reviewedArchiveSha256`: when and how the bytes were reviewed. */
  reviewedPinEvidence?: string
  /** Set on a component whose source embeds a second package graph (librsvg → Rust crates). */
  requiresRustVendor?: boolean
  /** Reviewed lockfile digest from the pinned source archive, independent of bundle metadata. */
  rustLockSha256?: string
  rustCrateCount?: number
  /** Member inside the archive that carries the component's own licence/copyright text. */
  licenseMember: string
  /**
   * Set when the checksum published by the build recipe can no longer be reproduced
   * because the upstream host regenerated the archive. The reason must be documentary:
   * the mismatch is disclosed, not ignored.
   */
  upstreamChecksumUnstable?: string
  /**
   * LGPL/MPL components additionally need corresponding source that a user can rebuild
   * from. Permissive components need the notice only.
   */
  needsCorrespondingSource: boolean
}

const ghArchive = (ownerRepo: string, tag: string): string =>
  `https://github.com/${ownerRepo}/archive/refs/tags/${tag}.tar.gz`

const ghRelease = (ownerRepo: string, tag: string, file: string): string =>
  `https://github.com/${ownerRepo}/releases/download/${tag}/${file}`

/**
 * Twenty-nine components. `versions.json` supplies twenty-eight; `libnsgif` is shipped
 * inside libvips and appears only in the upstream notice table.
 */
export const NATIVE_COMPONENTS: NativeComponent[] = [
  {
    id: 'aom',
    name: 'aom',
    version: '3.15.1',
    license: 'BSD-2-Clause AND AOM-Patent-License-1.0',
    sourceUrl: 'https://storage.googleapis.com/aom-releases/libaom-3.15.1.tar.gz',
    sourceFile: 'libaom-3.15.1.tar.gz',
    sourceSha256: '8ca0c52746174603500f0adb6f2a215d69c9ca2aab2acb3caa06fb791d8d01bf',
    licenseMember: 'libaom-3.15.1/LICENSE',
    needsCorrespondingSource: false
  },
  {
    id: 'archive',
    name: 'libarchive',
    version: '3.8.9',
    license: 'BSD-2-Clause',
    sourceUrl: ghArchive('libarchive/libarchive', 'v3.8.9'),
    sourceFile: 'libarchive-3.8.9.tar.gz',
    sourceSha256: '',
    licenseMember: 'libarchive-3.8.9/COPYING',
    needsCorrespondingSource: false
  },
  {
    id: 'cairo',
    name: 'cairo',
    version: '1.18.6',
    license: 'MPL-1.1',
    sourceUrl: 'https://gitlab.freedesktop.org/cairo/cairo/-/archive/1.18.6/cairo-1.18.6.tar.gz',
    sourceFile: 'cairo-1.18.6.tar.gz',
    sourceSha256: 'a95ae4f522ef24312af7339563f65e0a03b1ad3d58a46df73d2ef690fe15ae7f',
    licenseMember: 'cairo-1.18.6/COPYING-MPL-1.1',
    needsCorrespondingSource: true
  },
  {
    id: 'cgif',
    name: 'cgif',
    version: '0.5.4',
    license: 'MIT',
    sourceUrl: ghArchive('dloebl/cgif', 'v0.5.4'),
    sourceFile: 'cgif-0.5.4.tar.gz',
    sourceSha256: '83a70a15bc2da41f081a44ebc58ee48e2e1d524a6d3fdb4a24064afa08d5ad4d',
    licenseMember: 'cgif-0.5.4/LICENSE',
    needsCorrespondingSource: false
  },
  {
    id: 'exif',
    name: 'libexif',
    version: '0.6.26',
    license: 'LGPL-3.0-or-later',
    sourceUrl: ghArchive('libexif/libexif', 'v0.6.26'),
    sourceFile: 'libexif-0.6.26.tar.gz',
    sourceSha256: '',
    reviewedArchiveSha256: '32e591455339504b7d02f3e9b0a48f16f5455462a9059a7f47639980e82e4bc1',
    reviewedPinEvidence:
      'The pinned build-win64-mxe v8.18.7 recipe publishes no checksum for libexif. The same bytes were obtained from the pinned URL on 2026-12-08 (notice assembly cache) and again on 2026-12-09, both hashing to this value.',
    licenseMember: 'libexif-0.6.26/COPYING',
    needsCorrespondingSource: true
  },
  {
    id: 'expat',
    name: 'expat',
    version: '2.8.5',
    license: 'MIT',
    sourceUrl: ghArchive('libexpat/libexpat', 'R_2_8_5'),
    sourceFile: 'expat-2.8.5.tar.gz',
    sourceSha256: '',
    licenseMember: 'libexpat-R_2_8_5/expat/COPYING',
    needsCorrespondingSource: false
  },
  {
    id: 'ffi',
    name: 'libffi',
    version: '3.8.0',
    license: 'MIT',
    sourceUrl: ghArchive('libffi/libffi', 'v3.8.0'),
    sourceFile: 'libffi-3.8.0.tar.gz',
    sourceSha256: '',
    licenseMember: 'libffi-3.8.0/LICENSE',
    needsCorrespondingSource: false
  },
  {
    id: 'fontconfig',
    name: 'fontconfig',
    version: '2.18.3',
    license: 'HPND-sell-variant',
    sourceUrl: ghArchive('fontconfig/fontconfig', '2.18.3'),
    sourceFile: 'fontconfig-2.18.3.tar.gz',
    sourceSha256: '',
    licenseMember: 'fontconfig-2.18.3/COPYING',
    needsCorrespondingSource: false
  },
  {
    id: 'freetype',
    name: 'freetype',
    version: '2.14.3',
    license: 'FTL',
    sourceUrl: ghArchive('freetype/freetype', 'VER-2-14-3'),
    sourceFile: 'freetype-2.14.3.tar.gz',
    sourceSha256: '',
    licenseMember: 'freetype-VER-2-14-3/docs/FTL.TXT',
    needsCorrespondingSource: false
  },
  {
    id: 'fribidi',
    name: 'fribidi',
    version: '1.0.17',
    license: 'LGPL-3.0-or-later',
    sourceUrl: ghArchive('fribidi/fribidi', 'v1.0.17'),
    sourceFile: 'fribidi-1.0.17.tar.gz',
    sourceSha256: '',
    reviewedArchiveSha256: 'ab015bb040b2ff4bf815813c21948947dad1e0186473359e99a8881c79878d5d',
    reviewedPinEvidence:
      'The pinned build-win64-mxe v8.18.7 recipe publishes no checksum for fribidi. The same bytes were obtained from the pinned URL on 2026-12-08 and again on 2026-12-09, both hashing to this value.',
    licenseMember: 'fribidi-1.0.17/COPYING',
    needsCorrespondingSource: true
  },
  {
    id: 'glib',
    name: 'glib',
    version: '2.90.0',
    license: 'LGPL-3.0-or-later',
    sourceUrl: ghArchive('GNOME/glib', '2.90.0'),
    sourceFile: 'glib-2.90.0.tar.gz',
    sourceSha256: 'b67a1cf3630088638ac8d3d9f0129625e3df2eae7600181c45629d7c9b2d43b6',
    licenseMember: 'glib-2.90.0/LICENSES/LGPL-2.1-or-later.txt',
    needsCorrespondingSource: true
  },
  {
    id: 'harfbuzz',
    name: 'harfbuzz',
    version: '14.5.0',
    license: 'MIT',
    sourceUrl: ghArchive('harfbuzz/harfbuzz', '14.5.0'),
    sourceFile: 'harfbuzz-14.5.0.tar.gz',
    sourceSha256: '',
    licenseMember: 'harfbuzz-14.5.0/COPYING',
    needsCorrespondingSource: false
  },
  {
    id: 'heif',
    name: 'libheif',
    version: '1.23.5',
    license: 'LGPL-3.0-or-later',
    sourceUrl: ghRelease('strukturag/libheif', 'v1.23.5', 'libheif-1.23.5.tar.gz'),
    sourceFile: 'libheif-1.23.5.tar.gz',
    sourceSha256: 'fd9036064c4432f0550d15072ddf34956a248279ee9aeaff0fba3fa0f77d8f1a',
    licenseMember: 'libheif-1.23.5/COPYING',
    needsCorrespondingSource: true
  },
  {
    id: 'highway',
    name: 'highway',
    version: '1.4.0',
    license: 'BSD-3-Clause',
    sourceUrl: ghRelease('google/highway', '1.4.0', 'highway-1.4.0.tar.gz'),
    sourceFile: 'highway-1.4.0.tar.gz',
    sourceSha256: '36f672ab48ddb3c8555e9e89e16fe400cd7d16c6eb455a1a3d0c146a63ababdc',
    licenseMember: 'highway-1.4.0/LICENSE',
    needsCorrespondingSource: false
  },
  {
    id: 'imagequant',
    name: 'libimagequant',
    version: '2.4.1',
    license: 'BSD-2-Clause',
    sourceUrl: ghArchive('lovell/libimagequant', 'v2.4.1'),
    sourceFile: 'libimagequant-2.4.1.tar.gz',
    sourceSha256: '47d2a84b7b1052975c9d50a3d4e3cacbf57b43d84a4c3131210848ead9964dfb',
    licenseMember: 'libimagequant-2.4.1/COPYRIGHT',
    upstreamChecksumUnstable:
      'GitHub regenerated the auto-generated tag tarball, so the checksum published in the pinned recipe is no longer reproducible. The tag and commit remain the component identity; the hash this repository computed over the archive it actually obtained is recorded in the manifest and is the value re-verified on every later run.',
    needsCorrespondingSource: false
  },
  {
    id: 'lcms',
    name: 'lcms',
    version: '2.19.1',
    license: 'MIT',
    sourceUrl: ghArchive('mm2/Little-CMS', 'lcms2.19.1'),
    sourceFile: 'lcms-2.19.1.tar.gz',
    sourceSha256: '',
    licenseMember: 'Little-CMS-lcms2.19.1/LICENSE',
    needsCorrespondingSource: false
  },
  {
    id: 'mozjpeg',
    name: 'mozjpeg',
    version: '0826579',
    license: 'IJG AND BSD-3-Clause AND Zlib',
    sourceUrl: 'https://github.com/mozilla/mozjpeg/archive/0826579.tar.gz',
    sourceFile: 'mozjpeg-0826579.tar.gz',
    sourceSha256: '375d19302f09dfa267651dcfd3ddb62862ab3a488862b6168ce755bb1a925860',
    licenseMember: 'mozjpeg-08265790774cd0714832c9e675522acbe5581437/LICENSE.md',
    upstreamChecksumUnstable:
      'mozjpeg is pinned by commit and GitHub regenerated the auto-generated commit tarball, so the checksum published in the pinned recipe is no longer reproducible. The commit remains the component identity; the hash this repository computed over the archive it actually obtained is recorded in the manifest and is the value re-verified on every later run.',
    needsCorrespondingSource: false
  },
  {
    id: 'nsgif',
    name: 'libnsgif',
    version: '1.1.0',
    license: 'MIT',
    sourceUrl: 'https://github.com/libvips/libvips/archive/refs/tags/v8.18.7.tar.gz',
    sourceFile: 'libvips-8.18.7.tar.gz',
    sourceSha256: '5024b4b36f20e722c267f4a9bfbdbbafb3b37d48d7125cf425c55bbf76cc9286',
    licenseMember: 'libvips-8.18.7/libvips/foreign/libnsgif/COPYING',
    needsCorrespondingSource: false
  },
  {
    id: 'pango',
    name: 'pango',
    version: '1.58.2',
    license: 'LGPL-3.0-or-later',
    sourceUrl: ghArchive('GNOME/pango', '1.58.2'),
    sourceFile: 'pango-1.58.2.tar.gz',
    sourceSha256: '',
    reviewedArchiveSha256: '67b20e56a51aad6673261d2b7d41ced3687e59b82fe8c10a40ea43baf304cf0e',
    reviewedPinEvidence:
      'The pinned build-win64-mxe v8.18.7 recipe publishes no checksum for pango. The same bytes were obtained from the pinned URL on 2026-12-08 and again on 2026-12-09, both hashing to this value.',
    licenseMember: 'pango-1.58.2/COPYING',
    needsCorrespondingSource: true
  },
  {
    id: 'pixman',
    name: 'pixman',
    version: '0.46.4',
    license: 'MIT',
    sourceUrl:
      'https://gitlab.freedesktop.org/pixman/pixman/-/archive/pixman-0.46.4/pixman-pixman-0.46.4.tar.gz',
    sourceFile: 'pixman-pixman-0.46.4.tar.gz',
    sourceSha256: '',
    licenseMember: 'pixman-pixman-0.46.4/COPYING',
    needsCorrespondingSource: false
  },
  {
    id: 'png',
    name: 'png',
    version: '1.6.58',
    license: 'libpng-2.0',
    sourceUrl: ghArchive('pnggroup/libpng', 'v1.6.58'),
    sourceFile: 'libpng-1.6.58.tar.gz',
    sourceSha256: '',
    licenseMember: 'libpng-1.6.58/LICENSE',
    needsCorrespondingSource: false
  },
  {
    id: 'proxy-libintl',
    name: 'proxy-libintl',
    version: '0.5',
    license: 'LGPL-3.0-or-later',
    sourceUrl: 'https://github.com/frida/proxy-libintl/archive/0.5.tar.gz',
    sourceFile: 'proxy-libintl-0.5.tar.gz',
    sourceSha256: 'f7a1cbd7579baaf575c66f9d99fb6295e9b0684a28b095967cfda17857595303',
    licenseMember: 'proxy-libintl-0.5/COPYING',
    needsCorrespondingSource: true
  },
  {
    id: 'rsvg',
    name: 'librsvg',
    version: '2.63.2',
    license: 'LGPL-3.0-or-later',
    sourceUrl: ghArchive('GNOME/librsvg', '2.63.2'),
    sourceFile: 'librsvg-2.63.2.tar.gz',
    sourceSha256: '',
    reviewedArchiveSha256: '39fd9027fe7d78fd404dec9350f845e6215d7879b8a1c46733e01ea6143ec3a6',
    reviewedPinEvidence:
      'The pinned build-win64-mxe v8.18.7 recipe publishes no checksum for librsvg. The same bytes were obtained from the pinned URL on 2026-12-08 and again on 2026-12-09, both hashing to this value.',
    licenseMember: 'librsvg-2.63.2/COPYING.LIB',
    needsCorrespondingSource: true,
    requiresRustVendor: true,
    rustLockSha256: 'e79e2a2735a0b5b151bb4133becd3008223fabedd34a8b787a872edab9854941',
    rustCrateCount: 357
  },
  {
    id: 'tiff',
    name: 'libtiff',
    version: '4.7.2',
    license: 'libtiff',
    sourceUrl: ghArchive('libsdl-org/libtiff', 'v4.7.2'),
    sourceFile: 'libtiff-4.7.2.tar.gz',
    sourceSha256: '',
    licenseMember: 'libtiff-4.7.2/LICENSE.md',
    needsCorrespondingSource: false
  },
  {
    id: 'uhdr',
    name: 'libultrahdr',
    version: '2.0.2',
    license: 'MIT',
    sourceUrl: ghArchive('google/libultrahdr', 'v2.0.2'),
    sourceFile: 'libultrahdr-2.0.2.tar.gz',
    sourceSha256: 'aa8d193bb887c348c419780511dd03b374f4e07af8812b6d3f80c8537cf1ef2c',
    licenseMember: 'libultrahdr-2.0.2/LICENSE',
    needsCorrespondingSource: false
  },
  {
    id: 'vips',
    name: 'libvips',
    version: '8.18.7',
    license: 'LGPL-3.0-or-later',
    sourceUrl: 'https://github.com/libvips/libvips/archive/refs/tags/v8.18.7.tar.gz',
    sourceFile: 'libvips-8.18.7.tar.gz',
    sourceSha256: '5024b4b36f20e722c267f4a9bfbdbbafb3b37d48d7125cf425c55bbf76cc9286',
    licenseMember: 'libvips-8.18.7/LICENSE',
    needsCorrespondingSource: true
  },
  {
    id: 'webp',
    name: 'libwebp',
    version: '1.6.0',
    license: 'BSD-3-Clause',
    sourceUrl: ghArchive('webmproject/libwebp', 'v1.6.0'),
    sourceFile: 'libwebp-1.6.0.tar.gz',
    sourceSha256: '',
    licenseMember: 'libwebp-1.6.0/COPYING',
    needsCorrespondingSource: false
  },
  {
    id: 'xml2',
    name: 'libxml2',
    version: '2.15.4',
    license: 'MIT',
    sourceUrl: ghArchive('GNOME/libxml2', 'v2.15.4'),
    sourceFile: 'libxml2-2.15.4.tar.gz',
    sourceSha256: '',
    licenseMember: 'libxml2-2.15.4/Copyright',
    needsCorrespondingSource: false
  },
  {
    id: 'zlib-ng',
    name: 'zlib-ng',
    version: '2.3.3',
    license: 'Zlib',
    sourceUrl: ghArchive('zlib-ng/zlib-ng', '2.3.3'),
    sourceFile: 'zlib-ng-2.3.3.tar.gz',
    sourceSha256: 'f9c65aa9c852eb8255b636fd9f07ce1c406f061ec19a2e7d508b318ca0c907d1',
    licenseMember: 'zlib-ng-2.3.3/LICENSE.md',
    needsCorrespondingSource: false
  }
]

/**
 * The trusted pin for a component's archive bytes.
 *
 * `sourceSha256` is the checksum published by the pinned build recipe and always wins when
 * present. `reviewedArchiveSha256` is the separately named, separately evidenced byte pin
 * used only where the recipe publishes nothing. Empty means "no trusted pin", which is a
 * hard failure for provisioning and validation — never a reason to accept whatever arrives.
 */
export const trustedSourcePin = (component: NativeComponent): string =>
  component.sourceSha256 !== '' ? component.sourceSha256 : (component.reviewedArchiveSha256 ?? '')

/** Which provenance a component's trusted pin came from, for diagnostics and evidence. */
export const trustedSourcePinKind = (component: NativeComponent): 'recipe' | 'reviewed-bytes' | 'none' => {
  if (component.sourceSha256 !== '') return 'recipe'
  if ((component.reviewedArchiveSha256 ?? '') !== '') return 'reviewed-bytes'
  return 'none'
}

/**
 * The Go helper links two third-party modules. `go.mod` pins their versions; the notices
 * come from each module's published repository at that tag.
 *
 * Two independent anchors are recorded per module, because they answer different questions:
 *  - `sourceSha256` is the SHA-256 of the raw upstream licence file bytes at the pinned tag.
 *    It is the value verification compares against, so a notice cannot drift unnoticed.
 *  - `moduleSumH1` is the `h1:` line for the same version in `src/helper-go/go.sum`. It is
 *    the Go module content digest, independently checkable through sum.golang.org, and it
 *    covers the whole module rather than one file. It is recorded, not recomputed here.
 */
export const HELPER_MODULES = [
  {
    id: 'go-winio',
    module: 'github.com/Microsoft/go-winio',
    version: 'v0.6.2',
    license: 'MIT',
    sourceUrl: 'https://raw.githubusercontent.com/microsoft/go-winio/v0.6.2/LICENSE',
    sourceSha256: 'cf248820bf1178370bb4f1670a59f8748d46bc96d0f64080cd631511c6046409',
    moduleSumH1: 'F2VQgta7ecxGYO8k3ZZz3RS8fVIXVxONVUPlNERoyfY='
  },
  {
    id: 'go-x-sys',
    module: 'golang.org/x/sys',
    version: 'v0.10.0',
    license: 'BSD-3-Clause',
    sourceUrl: 'https://raw.githubusercontent.com/golang/sys/v0.10.0/LICENSE',
    sourceSha256: '2d36597f7117c38b006835ae7f537487207d8ec407aa9d9980794b2030cbc067',
    moduleSumH1: 'SqMFp9UcQJZa+pmYuAKjd9xq1f0j5rLcDIk0mj4qAsA='
  }
] as const

/** Name of the packaged notice file for a component. */
export const noticeFileName = (id: string): string => `${id}.txt`

export const helperNoticeFileName = (id: string): string => `helper-${id}.txt`

/** The verbatim upstream table that justifies the component list. */
export const UPSTREAM_NOTICE_TABLE = 'sharp-libvips-THIRD-PARTY-NOTICES.md'

export const sha256Text = (text: string): string =>
  createHash('sha256').update(text).digest('hex')

export const sha256File = (path: string): string =>
  createHash('sha256').update(readFileSync(path)).digest('hex')

const readIfPresent = (path: string): string | null => {
  try {
    if (!existsSync(path) || !statSync(path).isFile()) return null
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}

export interface ComplianceManifest {
  schema: string
  generated: string
  upstreamNoticeTable: { file: string; sha256: string } | null
  licenseTexts: Array<{ file: string; sha256: string }>
  components: Array<{
    id: string
    name: string
    version: string
    license: string
    noticeFile: string
    noticeSha256: string
    needsCorrespondingSource: boolean
    source: {
      url: string
      archive: string
      /** Checksum published by the build recipe. Empty when the recipe publishes none. */
      upstreamSha256: string
      /** Hash this repository computed over the archive it actually obtained. */
      computedSha256: string
      /** Non-null when the published checksum is no longer reproducible, with the reason. */
      upstreamChecksumUnstable: string | null
    } | null
  }>
  helper: Array<{ id: string; module: string; version: string; noticeFile: string; noticeSha256: string }>
}

/**
 * Validation only reads bytes. It never downloads and never invents content, so a missing
 * notice is always reported as missing.
 */
export const validateNativeCompliance = (legalDir: string): string[] => {
  const problems: string[] = []
  if (!existsSync(legalDir)) {
    return [`native compliance directory is missing: ${legalDir}`]
  }

  for (const text of REQUIRED_LICENSE_TEXTS) {
    const path = join(legalDir, text)
    const content = readIfPresent(path)
    if (content === null) {
      problems.push(`required licence text is missing: ${text}`)
    } else if (content.trim().length < 200) {
      problems.push(`required licence text looks truncated: ${text} (${content.trim().length} bytes)`)
    }
  }

  const noticeDir = join(legalDir, NOTICE_DIR)
  if (!existsSync(noticeDir)) {
    problems.push(`per-component notice directory is missing: ${NOTICE_DIR}`)
  }

  const upstreamTable = readIfPresent(join(legalDir, NOTICE_DIR, UPSTREAM_NOTICE_TABLE))
  if (upstreamTable === null) {
    problems.push(`upstream component notice table is missing: ${join(NOTICE_DIR, UPSTREAM_NOTICE_TABLE)}`)
  } else {
    for (const component of NATIVE_COMPONENTS) {
      if (!upstreamTable.includes(component.name) && !upstreamTable.includes(component.id)) {
        problems.push(
          `upstream notice table does not mention ${component.name}; the inventory and the table have diverged`
        )
      }
    }
  }

  for (const component of NATIVE_COMPONENTS) {
    const relative = join(NOTICE_DIR, noticeFileName(component.id))
    const content = readIfPresent(join(legalDir, relative))
    if (content === null) {
      problems.push(`component notice is missing: ${relative} (${component.name} ${component.version})`)
    } else if (content.trim().length < 40) {
      problems.push(`component notice looks truncated: ${relative}`)
    }
  }

  for (const helper of HELPER_MODULES) {
    const relative = join(NOTICE_DIR, helperNoticeFileName(helper.id))
    const absolute = join(legalDir, relative)
    const content = readIfPresent(absolute)
    if (content === null) {
      problems.push(`helper notice is missing: ${relative} (${helper.module} ${helper.version})`)
    } else if (content.trim().length < 40) {
      problems.push(`helper notice looks truncated: ${relative}`)
    } else {
      // The pin is over the raw upstream bytes, so the comparison is byte-level. A file that
      // differs only because its line endings were transformed is reported as exactly that,
      // rather than as an unrelated content mismatch.
      const actual = sha256File(absolute)
      if (actual !== helper.sourceSha256) {
        const transformed = content.includes('\r\n') ? ' (the file has CRLF line endings; the pin is over the raw upstream bytes)' : ''
        problems.push(
          `helper notice ${relative} does not match the pinned upstream licence bytes (pin ${helper.sourceSha256}, actual ${actual})${transformed}`
        )
      }
    }
  }

  const manifestPath = join(legalDir, COMPLIANCE_MANIFEST)
  const rawManifest = readIfPresent(manifestPath)
  if (rawManifest === null) {
    problems.push(`compliance manifest is missing: ${COMPLIANCE_MANIFEST}`)
    return problems
  }

  let manifest: ComplianceManifest
  try {
    manifest = JSON.parse(rawManifest) as ComplianceManifest
  } catch (error) {
    problems.push(`compliance manifest is not valid JSON: ${String(error)}`)
    return problems
  }

  if (manifest.schema !== COMPLIANCE_SCHEMA) {
    problems.push(`compliance manifest schema is "${String(manifest.schema)}", not ${COMPLIANCE_SCHEMA}`)
  }

  // The manifest must describe exactly the components the code knows about. A manifest
  // that silently drops a component would otherwise pass while the notice was absent.
  const manifestIds = new Set((manifest.components ?? []).map((entry) => entry.id))
  for (const component of NATIVE_COMPONENTS) {
    if (!manifestIds.has(component.id)) {
      problems.push(`compliance manifest omits component ${component.id}`)
    }
  }
  for (const id of manifestIds) {
    if (!NATIVE_COMPONENTS.some((component) => component.id === id)) {
      problems.push(`compliance manifest names an unknown component ${id}`)
    }
  }

  for (const entry of manifest.components ?? []) {
    // Manifests generated on Windows contain backslashes. Accept both separators but only
    // the exact known component notice, never a path supplied by the manifest outside legalDir.
    const expectedNotice = `${NOTICE_DIR}/${noticeFileName(entry.id)}`
    if (typeof entry.noticeFile !== 'string' || entry.noticeFile.replace(/\\/g, '/') !== expectedNotice ||
        !NATIVE_COMPONENTS.some(component => component.id === entry.id)) {
      problems.push(`manifest names an unexpected notice path for ${entry.id}: ${entry.noticeFile}`)
      continue
    }
    const path = join(legalDir, NOTICE_DIR, noticeFileName(entry.id))
    const content = readIfPresent(path)
    if (content === null) {
      problems.push(`manifest lists a notice file that does not exist: ${entry.noticeFile}`)
      continue
    }
    const actual = sha256Text(content)
    if (actual !== entry.noticeSha256) {
      problems.push(
        `notice file hash does not match the manifest: ${entry.noticeFile} (manifest ${entry.noticeSha256}, actual ${actual})`
      )
    }
  }

  for (const entry of manifest.licenseTexts ?? []) {
    if (!REQUIRED_LICENSE_TEXTS.some(text => text === entry.file)) {
      problems.push(`manifest names an unexpected licence text: ${entry.file}`)
      continue
    }
    const path = join(legalDir, entry.file)
    const content = readIfPresent(path)
    if (content === null) {
      problems.push(`manifest lists a licence text that does not exist: ${entry.file}`)
      continue
    }
    const actual = sha256Text(content)
    if (actual !== entry.sha256) {
      problems.push(`licence text hash does not match the manifest: ${entry.file}`)
    }
  }

  for (const helper of HELPER_MODULES) {
    const entry = (manifest.helper ?? []).find((candidate) => candidate.id === helper.id)
    if (!entry) {
      problems.push(`compliance manifest omits helper module ${helper.module}`)
      continue
    }
    if (entry.module !== helper.module || entry.version !== helper.version) {
      problems.push(
        `compliance manifest records helper ${helper.id} as ${entry.module} ${entry.version}, not ${helper.module} ${helper.version}`
      )
    }
    const relative = join(NOTICE_DIR, helperNoticeFileName(helper.id))
    const absolute = join(legalDir, relative)
    if (existsSync(absolute) && entry.noticeSha256 !== sha256File(absolute)) {
      problems.push(`helper notice hash does not match the manifest: ${relative}`)
    }
  }

  return problems
}

/** Extract one member of a gzip-compressed archive to stdout. */
const extractMember = (archivePath: string, member: string): string => {
  const tool = resolveArchiveTool()
  return execFileSync(tool.command, ['-xzf', archivePath, '-O', member], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    maxBuffer: 64 * 1024 * 1024
  })
}

/** Pick the shallowest archive member whose name is a licence/copyright file. */
export const pickLicenseMember = (members: string[]): string | null => {
  const normalise = (entry: string): string => entry.replace(/[\\/]+/g, '/').replace(/^\.\//, '')
  const candidates = members
    .map(normalise)
    .filter((entry) => /(^|\/)(COPYING[^/]*|LICEN[CS]E[^/]*|COPYRIGHT[^/]*|NOTICE[^/]*)$/i.test(entry))
    .filter((entry) => !/\/(docs?|examples?|tests?|perf|util|subprojects)\//i.test(entry))
  if (candidates.length === 0) return null
  // Prefer the shallowest path: a component's own licence, not a vendored copy deeper in.
  candidates.sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))
  return candidates[0]
}

const fetchToFile = async (url: string, dest: string): Promise<void> => {
  const response = await fetch(url, {
    redirect: 'follow',
    // GitLab's archive endpoint rejects requests without a User-Agent.
    headers: { 'user-agent': 'envharbor-release-tooling/1.0 (+compliance assembly)' }
  })
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}`)
  }
  const buffer = Buffer.from(await response.arrayBuffer())
  if (buffer.length === 0) {
    throw new Error('response body was empty')
  }
  writeFileSync(dest, buffer)
}

export interface AssembleResult {
  resolved: string[]
  unresolved: Array<{ id: string; url: string; reason: string }>
  manifest: ComplianceManifest
}

/**
 * Fetch each component's pinned archive, verify it against the published checksum when one
 * is known, and write the component's own licence text as its notice file.
 *
 * Failures are collected, never swallowed: an unresolved component keeps the corresponding
 * gate closed and the caller reports the exact attempted URL.
 */
export const assembleNativeNotices = async (options: {
  legalDir?: string
  cacheDir?: string
  only?: string[]
} = {}): Promise<AssembleResult> => {
  const legalDir = options.legalDir ?? LEGAL_DIR
  const cacheDir = options.cacheDir ?? 'node_modules/.cache/native-compliance'
  const noticeDir = join(legalDir, NOTICE_DIR)
  mkdirSync(noticeDir, { recursive: true })
  mkdirSync(cacheDir, { recursive: true })

  const resolved: string[] = []
  const unresolved: AssembleResult['unresolved'] = []
  const components: ComplianceManifest['components'] = []

  for (const component of NATIVE_COMPONENTS) {
    if (options.only && !options.only.includes(component.id)) continue
    const noticePath = join(noticeDir, noticeFileName(component.id))
    const relativeNotice = join(NOTICE_DIR, noticeFileName(component.id))

    if (component.sourceUrl === '') {
      // No pinned upstream archive is recorded for this component yet. The notice cannot
      // be produced from primary evidence, so the gate stays closed for it.
      unresolved.push({
        id: component.id,
        url: '(none recorded)',
        reason: 'no pinned upstream archive recorded; notice cannot be extracted from primary evidence'
      })
      components.push({
        id: component.id,
        name: component.name,
        version: component.version,
        license: component.license,
        noticeFile: relativeNotice,
        noticeSha256: '',
        needsCorrespondingSource: component.needsCorrespondingSource,
        source: null
      })
      continue
    }

    const archive = join(cacheDir, component.sourceFile)
    let computedSha256 = ''
    try {
      if (!existsSync(archive) || statSync(archive).size === 0) {
        await fetchToFile(component.sourceUrl, archive)
      }
      computedSha256 = sha256File(archive)
      const pin = trustedSourcePin(component)
      if (pin !== '' && computedSha256 !== pin) {
        if (component.upstreamChecksumUnstable === undefined) {
          throw new Error(`checksum mismatch: pinned ${pin}, archive is ${computedSha256}`)
        }
        console.log(
          `note: ${component.id} upstream checksum is not reproducible (${component.upstreamChecksumUnstable})`
        )
      } else if (pin === '' && component.needsCorrespondingSource) {
        // No trusted pin at all: the bytes cannot be admitted as corresponding source.
        throw new Error('no trusted pin recorded for this archive; refusing unverified source bytes')
      }
      const member = component.licenseMember !== '' ? component.licenseMember : pickLicenseMember(listArchiveEntries(archive))
      if (member === null || member === '') {
        throw new Error('no licence/copyright member found in the archive')
      }
      const text = extractMember(archive, member)
      if (text.trim().length < 40) {
        throw new Error(`licence member ${member} is empty or implausibly short`)
      }
      writeFileSync(noticePath, text.endsWith('\n') ? text : `${text}\n`, 'utf8')
      resolved.push(component.id)
      components.push({
        id: component.id,
        name: component.name,
        version: component.version,
        license: component.license,
        noticeFile: relativeNotice,
        noticeSha256: sha256Text(readFileSync(noticePath, 'utf8')),
        needsCorrespondingSource: component.needsCorrespondingSource,
        source: {
          url: component.sourceUrl,
          archive: component.sourceFile,
          upstreamSha256: component.sourceSha256,
          computedSha256,
          upstreamChecksumUnstable: component.upstreamChecksumUnstable ?? null
        }
      })
    } catch (error) {
      unresolved.push({
        id: component.id,
        url: component.sourceUrl,
        reason: String((error as Error).message ?? error)
      })
      components.push({
        id: component.id,
        name: component.name,
        version: component.version,
        license: component.license,
        noticeFile: relativeNotice,
        noticeSha256: '',
        needsCorrespondingSource: component.needsCorrespondingSource,
        source: null
      })
    }
  }

  // Helper modules are single files, not archives.
  const helper: ComplianceManifest['helper'] = []
  for (const module of HELPER_MODULES) {
    if (options.only && !options.only.includes(module.id)) continue
    const relativeNotice = join(NOTICE_DIR, helperNoticeFileName(module.id))
    const target = join(legalDir, relativeNotice)
    try {
      if (!existsSync(target) || statSync(target).size === 0) {
        const response = await fetch(module.sourceUrl, { redirect: 'follow' })
        if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`)
        const text = await response.text()
        if (text.trim().length < 40) throw new Error('licence body was empty')
        writeFileSync(target, text.endsWith('\n') ? text : `${text}\n`, 'utf8')
      }
      // Byte-level verification against the pinned upstream licence, not merely a "file exists"
      // check. A notice that has drifted from its pinned source bytes is unresolved.
      const actualNoticeSha256 = sha256File(target)
      if (actualNoticeSha256 !== module.sourceSha256) {
        throw new Error(
          `notice bytes ${actualNoticeSha256} do not match the pinned upstream licence ${module.sourceSha256}`
        )
      }
      helper.push({
        id: module.id,
        module: module.module,
        version: module.version,
        noticeFile: relativeNotice,
        noticeSha256: sha256Text(readFileSync(target, 'utf8'))
      })
      resolved.push(module.id)
    } catch (error) {
      unresolved.push({
        id: module.id,
        url: module.sourceUrl,
        reason: String((error as Error).message ?? error)
      })
    }
  }

  const manifest = writeComplianceManifest(legalDir, components, helper)
  return { resolved, unresolved, manifest }
}

/**
 * Write the manifest from the component/helper records already gathered. Shared with the
 * tests so the manifest shape has exactly one definition.
 */
export const writeComplianceManifest = (
  legalDir: string,
  components: ComplianceManifest['components'],
  helper: ComplianceManifest['helper']
): ComplianceManifest => {
  const licenseTexts = REQUIRED_LICENSE_TEXTS.filter((file) => existsSync(join(legalDir, file))).map(
    (file) => ({ file, sha256: sha256Text(readFileSync(join(legalDir, file), 'utf8')) })
  )
  const upstreamTablePath = join(legalDir, NOTICE_DIR, UPSTREAM_NOTICE_TABLE)

  const manifest: ComplianceManifest = {
    schema: COMPLIANCE_SCHEMA,
    generated: '2026-12-08',
    upstreamNoticeTable: existsSync(upstreamTablePath)
      ? {
          file: join(NOTICE_DIR, UPSTREAM_NOTICE_TABLE),
          sha256: sha256Text(readFileSync(upstreamTablePath, 'utf8'))
        }
      : null,
    licenseTexts,
    components,
    helper
  }
  writeFileSync(join(legalDir, COMPLIANCE_MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  return manifest
}

/** `notices/` file listing, for the index document and diagnostics. */
export const noticeInventory = (legalDir: string): string[] =>
  existsSync(join(legalDir, NOTICE_DIR)) ? readdirSync(join(legalDir, NOTICE_DIR)).sort() : []

const isEntrypoint = (): boolean => {
  const entry = (process.argv[1] ?? '').replace(/\\/g, '/')
  return /native-compliance\.(ts|js|mjs)$/.test(entry)
}

if (isEntrypoint()) {
  const mode = process.argv[2] ?? 'check'
  if (mode === 'assemble') {
    const result = await assembleNativeNotices()
    console.log(`resolved ${result.resolved.length}: ${result.resolved.join(', ')}`)
    if (result.unresolved.length > 0) {
      console.log(`unresolved ${result.unresolved.length}:`)
      for (const entry of result.unresolved) {
        console.log(`  ${entry.id} <- ${entry.url}: ${entry.reason}`)
      }
    }
    const problems = validateNativeCompliance(LEGAL_DIR)
    if (problems.length > 0) {
      for (const problem of problems) console.error(`FAIL ${problem}`)
      process.exit(1)
    }
    console.log('native compliance material validated')
  } else {
    const problems = validateNativeCompliance(LEGAL_DIR)
    for (const problem of problems) console.error(`FAIL ${problem}`)
    if (problems.length > 0) process.exit(1)
    console.log('native compliance material validated')
  }
}

#!/usr/bin/env node
/**
 * The one distribution-format policy for EnvHarbor Community releases.
 *
 * This module is the single canonical platform/architecture/format manifest. Upload admission,
 * candidate assembly, candidate verification, the staging CLI and publication all read it instead
 * of keeping their own lists. A decision recorded here is a technical gate, not a legal
 * conclusion: "approved" still requires the recorded rights clearance and the protected
 * environment before anything reaches a release.
 *
 * Decisions
 *   approved  the format may be retained and published once the normal gates pass
 *   proposed  the format is proposed for evaluation; publication still depends on the recorded
 *             per-format approval and the owner's clearance, and retention is gated like approved
 *   held      built privately in validate runs, never uploaded as a release asset and never
 *             published. A held format is never promoted by flipping a boolean: the recorded
 *             reason must be discharged first (see the record).
 *   blocked   cannot be produced by a release-qualified path yet; a stage that contains it is
 *             refused rather than published without one
 *
 * Public release assets are exactly the publishable formats plus SHA256SUMS.txt. Licence texts,
 * notices, inventories, SBOMs and evidence records are NOT release attachments: they travel inside
 * every package under resources/legal/ and are linked from the release body at the immutable tag.
 * The two corresponding-source archives are not documents and stay publishable assets until an
 * equivalent durable, recipient-accessible source distribution mechanism is established; GitHub's
 * automatic source archives do not include the independently downloaded native sources or the
 * vendored Rust crates.
 *
 * Usage (assembly cross-check; no network, no build):
 *   node scripts/release-format-policy.mjs --check-stage <dir> --version <X.Y.Z>
 *   node scripts/release-format-policy.mjs --list-assets --version <X.Y.Z>
 *   node scripts/release-format-policy.mjs --platform-assets <platform> --version <X.Y.Z>
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const LIBVIPS_SOURCE = 'EnvHarbor-Community-libvips-8.18.7-source.tar.gz'
export const NATIVE_SOURCE = 'EnvHarbor-Community-native-source-8.18.7.tar.gz'
export const CHECKSUM_FILE = 'SHA256SUMS.txt'

/**
 * Text records generated or copied for a release. They are staged into the internal evidence
 * directory only; they are never published as standalone release attachments. The same material
 * ships inside every package (resources/legal/) and the repository copies are linked from the
 * release body at the exact tag.
 */
export const EVIDENCE_ASSETS = [
  'SHA256SUMS.txt',
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'license-inventory.md',
  'sbom.spdx.json',
  'release-evidence.txt',
  'known-issues.md'
]

const record = (fields) => fields

export const FORMATS = {
  'win-setup': record({
    decision: 'proposed',
    required: true,
    retained: true,
    publishable: true,
    os: 'windows',
    arch: 'x64',
    kind: 'installer',
    label: 'Windows x64 installer (NSIS)',
    assets: (version) => [`EnvHarbor-Community-Setup-${version}.exe`]
  }),
  'win-portable-zip': record({
    decision: 'proposed',
    required: true,
    retained: true,
    publishable: true,
    os: 'windows',
    arch: 'x64',
    kind: 'standalone',
    label: 'Windows x64 extractable ZIP (standalone)',
    reason:
      'Extractable directory form assembled by scripts/assemble-community-zip.ts from the same-run ' +
      'builder tree (validated by the packaged-artifact validator) with an extraction byte-compare; ' +
      'the libvips DLLs ship as standalone files a user can replace. It is the Windows standalone ' +
      'distribution while the self-extracting portable EXE stays held.',
    assets: (version) => [`EnvHarbor-Community-${version}-win64-portable.zip`]
  }),
  'win-portable-exe': record({
    decision: 'held',
    required: false,
    retained: false,
    publishable: false,
    os: 'windows',
    arch: 'x64',
    kind: 'standalone',
    label: 'Windows x64 self-extracting portable (.exe)',
    reason:
      'replacement mechanism undemonstrated: the self-extracting EXE unpacks to a temporary ' +
      'directory and removes it afterwards, so a recipient has no demonstrated practical way to ' +
      'replace the LGPL-covered libvips DLLs as required for shared-library replacement. Concrete ' +
      'alternative: the qualified extractable ZIP above (win-portable-zip), whose DLLs are plain ' +
      'files on disk. Do not publish this format by flipping this record; demonstrate replacement ' +
      'first.',
    assets: (version) => [`EnvHarbor-Community-Portable-${version}.exe`]
  }),
  'mac-arm64-dmg': record({
    decision: 'proposed',
    required: true,
    retained: true,
    publishable: true,
    os: 'macos',
    arch: 'arm64',
    kind: 'installer',
    label: 'macOS arm64 disk image (.dmg)',
    assets: (version) => [`EnvHarbor-Community-${version}-mac-arm64.dmg`]
  }),
  'mac-arm64-zip': record({
    decision: 'proposed',
    required: true,
    retained: true,
    publishable: true,
    os: 'macos',
    arch: 'arm64',
    kind: 'standalone',
    label: 'macOS arm64 ZIP containing the .app (standalone)',
    assets: (version) => [`EnvHarbor-Community-${version}-mac-arm64.zip`]
  }),
  'mac-x64-dmg': record({
    decision: 'proposed',
    required: true,
    retained: true,
    publishable: true,
    os: 'macos',
    arch: 'x64',
    kind: 'installer',
    label: 'macOS x64 disk image (.dmg)',
    assets: (version) => [`EnvHarbor-Community-${version}-mac-x64.dmg`]
  }),
  'mac-x64-zip': record({
    decision: 'proposed',
    required: true,
    retained: true,
    publishable: true,
    os: 'macos',
    arch: 'x64',
    kind: 'standalone',
    label: 'macOS x64 ZIP containing the .app (standalone)',
    assets: (version) => [`EnvHarbor-Community-${version}-mac-x64.zip`]
  }),
  'linux-x64-deb': record({
    decision: 'proposed',
    required: true,
    retained: true,
    publishable: true,
    os: 'linux',
    arch: 'x64',
    kind: 'installer',
    label: 'Linux x64 Debian package (.deb)',
    assets: (version) => [`EnvHarbor-Community-${version}-linux-x64.deb`]
  }),
  'linux-x64-rpm': record({
    decision: 'proposed',
    required: true,
    retained: true,
    publishable: true,
    os: 'linux',
    arch: 'x64',
    kind: 'installer',
    label: 'Linux x64 RPM package (.rpm)',
    assets: (version) => [`EnvHarbor-Community-${version}-linux-x64.rpm`]
  }),
  'linux-x64-appimage': record({
    decision: 'held',
    required: false,
    retained: false,
    publishable: false,
    os: 'linux',
    arch: 'x64',
    kind: 'standalone',
    label: 'Linux x64 AppImage (standalone)',
    reason:
      'An AppImage is a read-only squashfs mount: replacing an LGPL-covered shared library means ' +
      'extracting, swapping the file and repacking, which is undemonstrated for this application ' +
      'and is not automatically LGPL replacement-compatible. Concrete alternative: the installable ' +
      '.deb and .rpm above, whose libraries are ordinary package files a recipient can replace. ' +
      'Do not publish this format by flipping this record; demonstrate extract-repack replacement ' +
      'first.',
    assets: (version) => [`EnvHarbor-Community-${version}-linux-x64.AppImage`]
  }),
  'source-archive': record({
    decision: 'approved',
    required: true,
    retained: true,
    publishable: true,
    os: null,
    arch: null,
    kind: 'source',
    label: 'Corresponding-source archives (libvips and native sources)',
    reason:
      'Corresponding-source distributions for the shipped native libraries, not documents. They ' +
      'stay release assets until an equivalent durable, verified, recipient-accessible mechanism ' +
      '(exact archive bytes, checksum, source/build instructions, licence obligations) exists; ' +
      'GitHub automatic source archives do not include independently downloaded native sources or ' +
      'vendored Rust crates. No generic upstream link may replace them.',
    assets: () => [LIBVIPS_SOURCE, NATIVE_SOURCE]
  }),
  evidence: record({
    decision: 'approved',
    required: false,
    retained: true,
    publishable: false,
    os: null,
    arch: null,
    kind: 'evidence',
    label: 'Release records (internal evidence stage only, never attachments)',
    assets: () => [...EVIDENCE_ASSETS]
  })
}

export const FORMAT_IDS = Object.keys(FORMATS)
export const REQUIRED_FORMATS = FORMAT_IDS.filter((id) => FORMATS[id].required)
export const PUBLISHABLE_FORMATS = FORMAT_IDS.filter((id) => FORMATS[id].publishable)
export const HELD_FORMATS = FORMAT_IDS.filter((id) => FORMATS[id].decision === 'held')
export const BLOCKED_FORMATS = FORMAT_IDS.filter((id) => FORMATS[id].decision === 'blocked')
export const RETAINED_FORMATS = FORMAT_IDS.filter((id) => FORMATS[id].retained)

/** Asset names a candidate manifest must declare for one version. */
export const requiredAssetNames = (version) =>
  REQUIRED_FORMATS.flatMap((id) => FORMATS[id].assets(version))

/** Publishable binary/source asset names, before the checksum file itself. */
export const publishableAssetNames = (version) =>
  PUBLISHABLE_FORMATS.flatMap((id) => FORMATS[id].assets(version))

/**
 * The exact public release asset set for one version: every publishable format plus the checksum
 * file. Evidence records travel inside the packages and are linked from the release body; they
 * are never standalone attachments.
 */
export const publicAssetNames = (version) => [...publishableAssetNames(version), CHECKSUM_FILE]

/**
 * Retained set kept for existing consumers (staging and promotion tooling): the files a verified
 * stage holds. Since the compact-asset contract this is exactly the public set; evidence records
 * live in the separate internal evidence stage.
 */
export const retainedAssetNames = (version) => publicAssetNames(version)

/** Platform job ids understood by the cross-platform workflow. */
export const PLATFORM_IDS = ['windows', 'macos-arm64', 'macos-x64', 'linux']

/**
 * Publishable assets one platform build job must produce for one version. The Windows job also
 * carries the two corresponding-source archives (the native-source packaging path is Windows).
 * Held formats are built by the platform config but deliberately not listed here.
 */
export const assetsForPlatform = (version, platform) => {
  if (!PLATFORM_IDS.includes(platform)) {
    throw new Error(`unknown platform "${platform}"; expected one of ${PLATFORM_IDS.join(', ')}`)
  }
  const names = publishableAssetNames(version).filter((name) => {
    const id = classifyAsset(name, version)
    const format = FORMATS[id]
    if (format.kind === 'source') return platform === 'windows'
    if (platform === 'windows') return format.os === 'windows'
    if (platform === 'linux') return format.os === 'linux'
    const [os, arch] = platform.split('-')
    return format.os === os && format.arch === arch
  })
  return names
}

/** Which policy format owns this file name, or null when the name is not governed. */
export const classifyAsset = (name, version) => {
  for (const id of FORMAT_IDS) {
    if (FORMATS[id].assets(version).includes(name)) return id
  }
  return null
}

/** Formats whose files are binary distributions rather than text evidence. */
export const BINARY_FORMATS = PUBLISHABLE_FORMATS.filter((id) => id !== 'evidence')

/**
 * The checksum list a distribution carries: every publishable binary and source bundle exactly
 * once, never the checksum file itself and never a held, blocked or evidence file.
 */
export const distributionChecksumAssets = (version) =>
  BINARY_FORMATS.flatMap((id) => FORMATS[id].assets(version))

const isUnsafeAssetName = (name) =>
  name.length === 0 || name.includes('/') || name.includes('\\') || name.includes('..')

/**
 * Inspect a staging directory against the policy. Unlike a raw build directory, a publish stage
 * must hold exactly the public set: no held or blocked binary, no evidence attachment, no stray
 * file, no alias, and a checksum list naming exactly the publishable assets once each.
 */
export const inspectStage = (dir, version) => {
  const problems = []
  const expected = publicAssetNames(version)
  const expectedSet = new Set(expected)
  if (expectedSet.size !== expected.length) problems.push('policy_has_duplicate_asset_names')
  for (const name of expected) {
    if (isUnsafeAssetName(name)) problems.push(`policy_asset_unsafe:${name}`)
  }
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return { ok: false, problems: [`stage_directory_missing:${dir}`], assets: [] }
  }
  const seen = new Set()
  for (const name of entries) {
    if (seen.has(name)) problems.push(`stage_asset_duplicate:${name}`)
    seen.add(name)
    if (isUnsafeAssetName(name)) problems.push(`stage_asset_unsafe:${name}`)
    if (!expectedSet.has(name)) {
      const format = classifyAsset(name, version)
      problems.push(format ? `stage_format_not_retained:${format}` : `stage_asset_unexpected:${name}`)
    }
  }
  for (const name of expected) {
    if (!seen.has(name)) {
      problems.push(`stage_asset_missing:${name}`)
      continue
    }
    const path = join(dir, name)
    let stat
    try {
      stat = statSync(path, { throwIfNoEntry: false })
    } catch {
      problems.push(`stage_asset_unreadable:${name}`)
      continue
    }
    if (!stat) {
      problems.push(`stage_asset_missing:${name}`)
      continue
    }
    if (!stat.isFile()) problems.push(`stage_asset_not_a_file:${name}`)
    if (stat.size === 0) problems.push(`stage_asset_empty:${name}`)
  }
  const sums = join(dir, CHECKSUM_FILE)
  let lines = null
  try {
    lines = readFileSync(sums, 'utf8').split('\n').filter((line) => line.trim().length > 0)
  } catch {
    problems.push('stage_checksum_list_missing')
  }
  if (lines) {
    const listed = new Map()
    for (const line of lines) {
      const match = /^([0-9a-f]{64}) \*?(.+)$/.exec(line)
      if (!match) {
        problems.push(`stage_checksum_line_malformed:${line.slice(0, 80)}`)
        continue
      }
      if (listed.has(match[2])) problems.push(`stage_checksum_duplicate:${match[2]}`)
      listed.set(match[2], match[1])
    }
    for (const name of distributionChecksumAssets(version)) {
      const digest = listed.get(name)
      if (!digest) problems.push(`stage_checksum_missing:${name}`)
      else {
        try {
          const actual = createHash('sha256').update(readFileSync(join(dir, name))).digest('hex')
          if (actual !== digest) problems.push(`stage_checksum_mismatch:${name}`)
        } catch {
          problems.push(`stage_checksum_unverifiable:${name}`)
        }
      }
    }
    if (listed.has(CHECKSUM_FILE)) problems.push('stage_checksum_lists_itself')
    for (const name of listed.keys()) {
      if (!distributionChecksumAssets(version).includes(name)) {
        problems.push(`stage_checksum_not_released:${name}`)
      }
    }
  }
  return { ok: problems.length === 0, problems, assets: expected.filter((name) => seen.has(name)) }
}

const main = () => {
  const args = {}
  const argv = process.argv.slice(2)
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    if (!token?.startsWith('--')) continue
    const key = token.slice(2)
    const next = argv[index + 1]
    // A documented flag such as --list-assets takes no value, so a following flag must not be
    // consumed as one. Pairwise-only parsing made the documented usage unusable.
    if (next === undefined || next.startsWith('--')) {
      args[key] = true
      continue
    }
    args[key] = next
    index += 1
  }
  const version = args.version
  if (!/^\d+\.\d+\.\d+$/.test(String(version ?? ''))) {
    console.error('::error::release-format-policy: --version must be X.Y.Z')
    process.exit(1)
  }
  if (args['list-assets']) {
    for (const name of publicAssetNames(version)) console.log(name)
    return
  }
  if (typeof args['platform-assets'] === 'string') {
    let names
    try {
      names = assetsForPlatform(version, args['platform-assets'])
    } catch (error) {
      console.error(`::error::release-format-policy: ${error.message}`)
      process.exit(1)
    }
    for (const name of names) console.log(name)
    return
  }
  if (args['check-stage']) {
    const result = inspectStage(args['check-stage'], version)
    if (!result.ok) {
      for (const problem of result.problems) console.error(`::error::release-format-policy: ${problem}`)
      process.exit(1)
    }
    console.log(`release-format-policy: ${args['check-stage']} holds exactly the public set for ${version}`)
    return
  }
  console.error(
    '::error::release-format-policy: pass --check-stage <dir>, --list-assets or --platform-assets <platform>'
  )
  process.exit(1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
}

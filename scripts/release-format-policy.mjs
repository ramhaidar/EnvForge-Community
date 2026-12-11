#!/usr/bin/env node
/**
 * The one distribution-format policy for EnvHarbor Community releases.
 *
 * Upload admission, candidate assembly, candidate verification and publication all read this
 * module instead of keeping their own lists. A decision recorded here is a technical gate, not a
 * legal conclusion: "approved" still requires the recorded rights clearance and the protected
 * environment before anything reaches a release.
 *
 * Decisions
 *   approved  the format may be retained and published once the normal gates pass
 *   proposed  the format is proposed for evaluation; publication still depends on the recorded
 *             per-format approval and the owner's clearance, and retention is gated like approved
 *   held      built privately, never uploaded and never published
 *   blocked   cannot be produced by a release-qualified path yet; a candidate that contains it is
 *             refused rather than published without one
 *
 * Usage (assembly cross-check; no network, no build):
 *   node scripts/release-format-policy.mjs --check-stage <dir> --version <X.Y.Z>
 *   node scripts/release-format-policy.mjs --list-assets --version <X.Y.Z>
 */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const LIBVIPS_SOURCE = 'EnvHarbor-Community-libvips-8.18.7-source.tar.gz'
export const NATIVE_SOURCE = 'EnvHarbor-Community-native-source-8.18.7.tar.gz'

export const EVIDENCE_ASSETS = [
  'SHA256SUMS.txt',
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'license-inventory.md',
  'sbom.spdx.json',
  'release-evidence.txt',
  'known-issues.md',
  'RELEASE-NOTES.md'
]

export const FORMATS = {
  installer: {
    decision: 'proposed',
    required: true,
    retained: true,
    publishable: true,
    assets: (version) => [`EnvHarbor-Community-Setup-${version}.exe`]
  },
  'portable-exe': {
    decision: 'held',
    required: false,
    retained: false,
    publishable: false,
    reason: 'replacement mechanism undemonstrated',
    assets: (version) => [`EnvHarbor-Community-Portable-${version}.exe`]
  },
  zip: {
    decision: 'blocked',
    required: false,
    retained: false,
    publishable: false,
    reason: 'no release-qualified extractable assembly path and no distribution decision',
    assets: (version) => [`EnvHarbor-Community-${version}-win64-portable.zip`]
  },
  'source-archive': {
    decision: 'approved',
    required: true,
    retained: true,
    publishable: true,
    assets: () => [LIBVIPS_SOURCE, NATIVE_SOURCE]
  },
  evidence: {
    decision: 'approved',
    required: true,
    retained: true,
    publishable: true,
    assets: () => [...EVIDENCE_ASSETS]
  }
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

/** Asset names the build may hand to the retention step for one version. */
export const retainedAssetNames = (version) =>
  RETAINED_FORMATS.flatMap((id) => FORMATS[id].assets(version))

/** Which policy format owns this file name, or null when the name is not governed. */
export const classifyAsset = (name, version) => {
  for (const id of FORMAT_IDS) {
    if (FORMATS[id].assets(version).includes(name)) return id
  }
  return null
}

/** Formats whose files are binary distributions rather than text evidence. */
export const BINARY_FORMATS = RETAINED_FORMATS.filter((id) => id !== 'evidence')

/**
 * The checksum list a distribution carries: every retained binary and source bundle, never the
 * checksum file itself and never a held or blocked format.
 */
export const distributionChecksumAssets = (version) =>
  BINARY_FORMATS.flatMap((id) => FORMATS[id].assets(version))

/**
 * Inspect a staging directory against the policy. Unlike the raw build directory, a stage must
 * hold exactly the retained set: no held or blocked binary, no stray file, no alias.
 */
export const inspectStage = (dir, version) => {
  const problems = []
  const expected = retainedAssetNames(version)
  const expectedSet = new Set(expected)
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
  const sums = join(dir, 'SHA256SUMS.txt')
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
    if (listed.has('SHA256SUMS.txt')) problems.push('stage_checksum_lists_itself')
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
    for (const name of retainedAssetNames(version)) console.log(name)
    return
  }
  if (args['check-stage']) {
    const result = inspectStage(args['check-stage'], version)
    if (!result.ok) {
      for (const problem of result.problems) console.error(`::error::release-format-policy: ${problem}`)
      process.exit(1)
    }
    console.log(`release-format-policy: ${args['check-stage']} holds exactly the retained set for ${version}`)
    return
  }
  console.error('::error::release-format-policy: pass --check-stage <dir> or --list-assets')
  process.exit(1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
}

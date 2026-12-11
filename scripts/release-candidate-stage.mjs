#!/usr/bin/env node
/**
 * Assemble the retained distribution stage from a completed build directory.
 *
 * The build directory (`release-community/`) is the complete product of
 * `run-community-release.mjs`: it holds `.envforge-build-output`, `win-unpacked/`, the installer,
 * the held Portable EXE and the internal complete checksum list. None of that may be uploaded or
 * published, and the build directory must stay byte-for-byte as the build left it.
 *
 * This script therefore copies only the policy-retained files into a fresh stage, writes the
 * distribution checksum list there from those files alone, and produces a second text-only
 * directory for the public evidence upload. It never deletes or rewrites anything in the source.
 *
 * Usage:
 *   node scripts/release-candidate-stage.mjs --version X.Y.Z \
 *     --source release-community --stage release-stage --evidence-stage release-stage-evidence
 *
 * Exit 0 prints the staged asset names. Exit 1 lists the problems; nothing is published.
 */
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'

import {
  EVIDENCE_ASSETS,
  classifyAsset,
  distributionChecksumAssets,
  inspectStage,
  retainedAssetNames
} from './release-format-policy.mjs'

const fail = (problems) => {
  for (const problem of problems) console.error(`::error::release-candidate-stage: ${problem}`)
  process.exit(1)
}

const ensureFreshDirectory = (dir, label, problems) => {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
    return
  }
  const entries = readdirSync(dir)
  if (entries.length > 0) problems.push(`${label}_not_empty:${dir}`)
}

const copyAsset = (sourceDir, targetDir, name, problems) => {
  const from = join(sourceDir, name)
  let stat
  try {
    stat = lstatSync(from)
  } catch {
    problems.push(`source_asset_missing:${name}`)
    return
  }
  if (stat.isSymbolicLink()) {
    problems.push(`source_asset_is_link:${name}`)
    return
  }
  if (!stat.isFile()) {
    problems.push(`source_asset_not_a_file:${name}`)
    return
  }
  if (stat.size === 0) {
    problems.push(`source_asset_empty:${name}`)
    return
  }
  copyFileSync(from, join(targetDir, name))
}

const sha256File = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')

export const stageCandidate = ({ version, sourceDir, stageDir, evidenceDir }) => {
  const problems = []
  const retained = retainedAssetNames(version)
  if (new Set(retained).size !== retained.length) problems.push('policy_has_duplicate_asset_names')
  const checksummed = distributionChecksumAssets(version)
  for (const name of retained) {
    if (!classifyAsset(name, version)) problems.push(`policy_asset_unclassified:${name}`)
    if (basename(name) !== name) problems.push(`policy_asset_unsafe:${name}`)
  }
  if (problems.length > 0) return { ok: false, problems, staged: [], checksummed: [] }

  ensureFreshDirectory(stageDir, 'stage', problems)
  ensureFreshDirectory(evidenceDir, 'evidence_stage', problems)
  if (problems.length > 0) return { ok: false, problems, staged: [], checksummed: [] }

  for (const name of retained) {
    if (name === 'SHA256SUMS.txt') continue
    copyAsset(sourceDir, stageDir, name, problems)
  }
  if (problems.length === 0) {
    const lines = checksummed.map((name) => `${sha256File(join(stageDir, name))} *${name}`)
    writeFileSync(join(stageDir, 'SHA256SUMS.txt'), `${lines.join('\n')}\n`)
  }
  if (problems.length === 0) {
    const checked = inspectStage(stageDir, version)
    problems.push(...checked.problems)
  }
  if (problems.length === 0) {
    for (const name of EVIDENCE_ASSETS) {
      copyAsset(stageDir, evidenceDir, name, problems)
    }
  }
  return {
    ok: problems.length === 0,
    problems,
    staged: problems.length === 0 ? retained : [],
    checksummed
  }
}

const parseArgs = (argv) => {
  const out = {}
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index]
    if (!key?.startsWith('--')) continue
    out[key.slice(2)] = argv[index + 1]
  }
  return out
}

const main = () => {
  const args = parseArgs(process.argv.slice(2))
  const version = args.version
  const missing = ['version', 'source', 'stage', 'evidence-stage'].filter((key) => !args[key])
  if (missing.length > 0) fail([`missing arguments: ${missing.join(', ')}`])
  if (!/^\d+\.\d+\.\d+$/.test(String(version))) fail(['--version must be X.Y.Z'])

  const result = stageCandidate({
    version,
    sourceDir: args.source,
    stageDir: args.stage,
    evidenceDir: args['evidence-stage']
  })
  if (!result.ok) fail(result.problems)
  console.log(`retained format(s): ${result.checksummed.length} checksummed asset(s)`)
  for (const name of result.staged) console.log(`staged ${name}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
}

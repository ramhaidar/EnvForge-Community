#!/usr/bin/env node
/**
 * Assemble the publishable distribution stage from completed build output.
 *
 * A per-platform build directory holds far more than may be uploaded or published (unpacked
 * trees, held formats such as the self-extracting portable EXE and the AppImage, internal
 * checksum lists). This script copies only the policy's public asset set into a fresh stage and
 * writes the distribution checksum list there from those files alone. Text records (licence,
 * notices, inventory, SBOM, evidence) go to a second, internal evidence-only directory: they
 * travel inside every package and are linked from the release body, never uploaded as release
 * attachments. Nothing in a source directory is deleted or rewritten.
 *
 * Sources may be several per-platform artifact directories from one workflow run (Windows,
 * macOS arm64, macOS x64, Linux); an asset present in more than one source is ambiguous and
 * refuses the stage. Single-source use (--source) remains supported for local staging.
 *
 * Usage:
 *   node scripts/release-candidate-stage.mjs --version X.Y.Z \
 *     --source <windows-artifact-dir> --source <macos-artifact-dir> \
 *     --stage <stage-dir> --evidence-stage <evidence-dir>
 *
 * Exit 0 prints the staged asset names. Exit 1 lists the problems; nothing is published.
 */
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'

import {
  CHECKSUM_FILE,
  EVIDENCE_ASSETS,
  classifyAsset,
  distributionChecksumAssets,
  inspectStage,
  publicAssetNames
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

/** Locate one asset across the source directories. A name in two sources is ambiguous. */
const locateAsset = (sourceDirs, name, problems) => {
  const hits = []
  for (const dir of sourceDirs) {
    try {
      lstatSync(join(dir, name))
      hits.push(dir)
    } catch {
      // Not in this source; keep looking.
    }
  }
  if (hits.length > 1) {
    problems.push(`source_asset_duplicate:${name}`)
    return null
  }
  return hits.length === 1 ? join(hits[0], name) : null
}

const copyAsset = (from, targetDir, name, problems) => {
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

export const stageCandidate = ({ version, sourceDir, sourceDirs, stageDir, evidenceDir }) => {
  const problems = []
  const dirs = [...(sourceDirs ?? []), ...(sourceDir ? [sourceDir] : [])]
  if (dirs.length === 0) problems.push('source_directories_missing')
  const staged = publicAssetNames(version)
  if (new Set(staged).size !== staged.length) problems.push('policy_has_duplicate_asset_names')
  const checksummed = distributionChecksumAssets(version)
  for (const name of staged) {
    if (!classifyAsset(name, version) && name !== CHECKSUM_FILE) problems.push(`policy_asset_unclassified:${name}`)
    if (basename(name) !== name) problems.push(`policy_asset_unsafe:${name}`)
  }
  if (problems.length > 0) return { ok: false, problems, staged: [], checksummed: [] }

  ensureFreshDirectory(stageDir, 'stage', problems)
  ensureFreshDirectory(evidenceDir, 'evidence_stage', problems)
  if (problems.length > 0) return { ok: false, problems, staged: [], checksummed: [] }

  for (const name of staged) {
    if (name === CHECKSUM_FILE) continue
    const from = locateAsset(dirs, name, problems)
    if (from) copyAsset(from, stageDir, name, problems)
    else if (!problems.includes(`source_asset_duplicate:${name}`)) problems.push(`source_asset_missing:${name}`)
  }
  if (problems.length === 0) {
    const lines = checksummed.map((name) => `${sha256File(join(stageDir, name))} *${name}`)
    writeFileSync(join(stageDir, CHECKSUM_FILE), `${lines.join('\n')}\n`)
  }
  if (problems.length === 0) {
    const checked = inspectStage(stageDir, version)
    problems.push(...checked.problems)
  }
  if (problems.length === 0) {
    for (const name of EVIDENCE_ASSETS) {
      if (name === CHECKSUM_FILE) continue
      const from = locateAsset(dirs, name, problems)
      if (from) copyAsset(from, evidenceDir, name, problems)
      else if (!problems.includes(`source_asset_duplicate:${name}`)) {
        problems.push(`source_asset_missing:${name}`)
      }
    }
    if (problems.length === 0) copyAsset(join(stageDir, CHECKSUM_FILE), evidenceDir, CHECKSUM_FILE, problems)
  }
  return {
    ok: problems.length === 0,
    problems,
    staged: problems.length === 0 ? staged : [],
    checksummed
  }
}

const parseArgs = (argv) => {
  const out = { source: [] }
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    if (!token?.startsWith('--')) continue
    const key = token.slice(2)
    const inline = token.includes('=') ? token.split(/=(.*)/s)[1] : undefined
    const value = inline ?? argv[index + 1]
    if (value === undefined || value.startsWith('--')) {
      out[key] = true
      continue
    }
    if (inline === undefined) index += 1
    if (key === 'source') out.source.push(value)
    else if (key === 'sources') out.source.push(...value.split(',').filter(Boolean))
    else out[key] = value
  }
  return out
}

const main = () => {
  const args = parseArgs(process.argv.slice(2))
  const missing = ['version', 'stage', 'evidence-stage'].filter((key) => !args[key])
  if (missing.length > 0 || args.source.length === 0) {
    fail([`missing arguments: ${[...missing, ...(args.source.length === 0 ? ['source'] : [])].join(', ')}`])
  }
  if (!/^\d+\.\d+\.\d+$/.test(String(args.version))) fail(['--version must be X.Y.Z'])

  const result = stageCandidate({
    version: args.version,
    sourceDirs: args.source,
    stageDir: args.stage,
    evidenceDir: args['evidence-stage']
  })
  if (!result.ok) fail(result.problems)
  console.log(`public format(s): ${result.checksummed.length} checksummed asset(s)`)
  for (const name of result.staged) console.log(`staged ${name}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
}

#!/usr/bin/env node
/**
 * Digest promotion for an already qualified candidate.
 *
 * The publish job must attach the exact bytes that were packaged and qualified, not a
 * rebuild. This verifier is the local half of that rule: given a candidate manifest, the
 * reviewed digest of that manifest, and the extracted artifact directory, it decides
 * whether those bytes may be promoted. It performs no network access and uploads nothing.
 *
 * Usage:
 *   node scripts/release-candidate-promotion.mjs \
 *     --manifest candidate.json --expected-manifest-sha256 <hex> \
 *     --artifacts artifacts \
 *     --expect-repository-id 1485756000 --expect-repository ramhaidar/EnvHarbor-Community \
 *     --expect-run-id <id> --expect-run-attempt <n> \
 *     --expect-commit <sha> --expect-version <x.y.z> --expect-checkpoint <sha> \
 *     [--now <iso>] [--plan-out <path>]
 *
 * Exit 0 means every gate passed and a promotion plan is printed. Exit 1 lists reason codes.
 */
import { createHash } from 'node:crypto'
import { readFileSync, statSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const SCHEMA_VERSION = 1
export const REPOSITORY_ID = 1485756000
export const REPOSITORY_FULL_NAME = 'ramhaidar/EnvHarbor-Community'
export const WORKFLOW_PATH = '.github/workflows/community-release.yml'
export const RELEASE_ENVIRONMENT = 'release'
export const PLATFORM = 'windows-x64'

/** Distribution formats this project may offer. Membership is not a legal conclusion. */
export const FORMAT_ALLOWLIST = ['installer', 'zip', 'portable-exe', 'source-archive', 'evidence']

/** Formats held until their obligation is demonstrated, even when approved. */
export const HELD_FORMATS = ['portable-exe']

/**
 * Formats a promotion may publish today. The extractable zip stays out until its distribution
 * approval exists, and held formats stay out for their own reason.
 */
export const PUBLISHABLE_FORMATS = ['installer', 'source-archive', 'evidence']

const EVIDENCE_ASSETS = [
  'SHA256SUMS.txt',
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'license-inventory.md',
  'sbom.spdx.json',
  'release-evidence.txt',
  'known-issues.md',
  'RELEASE-NOTES.md'
]
const LIBVIPS_SOURCE = 'EnvHarbor-Community-libvips-8.18.7-source.tar.gz'
const NATIVE_SOURCE = 'EnvHarbor-Community-native-source-8.18.7.tar.gz'

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex')
const canonical = (value) => JSON.stringify(value, Object.keys(value).sort())

/** Reject anything that could escape the artifact directory or confuse asset selection. */
export const unsafeNameReason = (name) => {
  if (typeof name !== 'string' || name.length === 0) return 'asset_name_empty'
  if (name !== name.trim()) return 'asset_name_padded'
  if (name.includes('/') || name.includes('\\')) return 'asset_name_has_separator'
  if (name.startsWith('.') || name.includes('..')) return 'asset_name_has_dot_segment'
  if (/[\u0000-\u001f]/.test(name)) return 'asset_name_has_control_character'
  return null
}

const isIsoDate = (value) => typeof value === 'string' && !Number.isNaN(Date.parse(value))

const approvalComplete = (record) =>
  Boolean(record) &&
  record.approved === true &&
  typeof record.by === 'string' &&
  record.by.trim().length > 0 &&
  isIsoDate(record.at) &&
  typeof record.reference === 'string' &&
  record.reference.trim().length > 0

/**
 * Verify one candidate. Pure: reads only the files it is pointed at, returns reasons.
 * `expect` carries the values a reviewer recorded independently of the manifest.
 */
export const verifyCandidate = ({ manifestBuffer, expectedManifestSha256, artifactsDir, expect, now }) => {
  const reasons = []
  const add = (reason) => {
    if (!reasons.includes(reason)) reasons.push(reason)
  }

  if (typeof expectedManifestSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(expectedManifestSha256)) {
    add('reviewed_manifest_digest_missing')
  } else if (sha256(manifestBuffer) !== expectedManifestSha256) {
    add('manifest_digest_mismatch')
  }

  let manifest
  try {
    manifest = JSON.parse(manifestBuffer.toString('utf8'))
  } catch {
    return { ok: false, reasons: [...reasons, 'manifest_not_json'], plan: null }
  }
  if (manifest?.schemaVersion !== SCHEMA_VERSION) add('schema_version_unsupported')

  const repository = manifest?.repository ?? {}
  if (repository.id !== expect.repositoryId) add('repository_id_mismatch')
  if (repository.fullName !== expect.repository) add('repository_name_mismatch')
  if (expect.repositoryId !== REPOSITORY_ID) add('expected_repository_id_not_canonical')
  if (expect.repository !== REPOSITORY_FULL_NAME) add('expected_repository_not_canonical')

  const workflow = manifest?.workflow ?? {}
  if (workflow.path !== WORKFLOW_PATH) add('workflow_path_mismatch')
  if (typeof workflow.ref !== 'string' || workflow.ref.trim().length === 0) add('workflow_ref_missing')
  if (!/^\d+$/.test(String(workflow.runId ?? ''))) add('run_id_invalid')
  if (!/^[1-9]\d*$/.test(String(workflow.runAttempt ?? ''))) add('run_attempt_invalid')
  if (String(workflow.runId) !== String(expect.runId)) add('run_id_mismatch')
  if (String(workflow.runAttempt) !== String(expect.runAttempt)) add('run_attempt_mismatch')

  const source = manifest?.source ?? {}
  if (!/^[0-9a-f]{40}$/.test(String(source.commit ?? ''))) add('source_commit_invalid')
  if (String(source.commit) !== String(expect.commit)) add('source_commit_mismatch')
  if (!/^\d+\.\d+\.\d+$/.test(String(source.version ?? ''))) add('version_invalid')
  if (String(source.version) !== String(expect.version)) add('version_mismatch')
  if (source.platform !== PLATFORM) add('platform_mismatch')
  if (String(source.upstreamCheckpoint ?? '') !== String(expect.checkpoint)) add('upstream_checkpoint_mismatch')

  if (!isIsoDate(manifest?.builtAt)) add('built_at_missing')
  const retentionDays = manifest?.retentionDays
  if (!Number.isInteger(retentionDays) || retentionDays <= 0) add('retention_days_invalid')
  if (isIsoDate(manifest?.builtAt) && Number.isInteger(retentionDays) && isIsoDate(now)) {
    const expiry = Date.parse(manifest.builtAt) + retentionDays * 86400 * 1000
    if (Date.parse(now) > expiry) add('candidate_expired')
  }

  const approvals = manifest?.approvals ?? {}
  const formatApprovals = approvals.formats ?? {}
  for (const [format, record] of Object.entries(formatApprovals)) {
    if (!FORMAT_ALLOWLIST.includes(format)) add(`format_not_allowlisted:${format}`)
    if (!approvalComplete(record)) add(`format_approval_incomplete:${format}`)
  }

  const assets = Array.isArray(manifest?.assets) ? manifest.assets : null
  if (!assets) {
    add('assets_missing')
  } else {
    const seen = new Set()
    for (const asset of assets) {
      const unsafe = unsafeNameReason(asset?.name)
      if (unsafe) add(`${unsafe}:${String(asset?.name)}`)
      if (seen.has(asset?.name)) add(`asset_duplicate:${String(asset?.name)}`)
      seen.add(asset?.name)
      if (!FORMAT_ALLOWLIST.includes(asset?.format)) add(`asset_format_not_allowlisted:${String(asset?.name)}`)
      else if (HELD_FORMATS.includes(asset.format) && !formatApprovals[asset.format]?.obligationDemonstrated) {
        add(`format_held_pending_obligation:${asset.format}`)
      } else if (!approvalComplete(formatApprovals[asset.format])) {
        add(`format_not_approved:${asset.format}`)
      }
      if (!Number.isInteger(asset?.size) || asset.size < 0) add(`asset_size_invalid:${String(asset?.name)}`)
      if (!/^[0-9a-f]{64}$/.test(String(asset?.sha256 ?? ''))) add(`asset_digest_invalid:${String(asset?.name)}`)
    }
  }

  if (assets) {
    const formats = new Set(assets.map((asset) => asset.format))
    if (!formats.has('installer')) add('installer_missing')
    if (!formats.has('zip')) add('extractable_zip_missing')
    if (!formats.has('source-archive')) add('source_archive_missing')
    if (!formats.has('evidence')) add('evidence_missing')
    const names = assets.map((asset) => asset.name)
    for (const required of [
      `EnvHarbor-Community-Setup-${source.version}.exe`,
      EVIDENCE_ASSETS[0],
      LIBVIPS_SOURCE,
      NATIVE_SOURCE,
      ...EVIDENCE_ASSETS.slice(1)
    ]) {
      if (!names.includes(required)) add(`required_asset_missing:${required}`)
    }
  }

  const rights = approvals.rights ?? {}
  if (rights.cleared !== true) add('rights_not_cleared')
  if (typeof rights.reference !== 'string' || rights.reference.trim().length === 0) add('rights_reference_missing')

  const security = approvals.security ?? {}
  if (security.disposition !== 'complete' || security.openMaterialCount !== 0) add('security_disposition_incomplete')
  if (typeof security.reference !== 'string' || security.reference.trim().length === 0) {
    add('security_reference_missing')
  }

  const environment = approvals.environment ?? {}
  if (environment.name !== RELEASE_ENVIRONMENT) add('environment_name_mismatch')
  if (environment.protected !== true || !(Number(environment.requiredReviewers) >= 1)) {
    add('environment_not_protected')
  }
  if (!isIsoDate(environment.observedAt)) add('environment_observation_missing')

  const owner = approvals.owner ?? {}
  if (owner.authorized !== true) add('owner_authorization_missing')
  if (typeof owner.reference !== 'string' || owner.reference.trim().length === 0) add('owner_reference_missing')

  let onDisk = []
  try {
    onDisk = readdirSync(artifactsDir)
  } catch {
    add('artifacts_directory_missing')
  }
  if (assets && onDisk.length > 0) {
    const expectedNames = new Set(assets.map((asset) => asset.name))
    for (const name of onDisk) {
      if (!expectedNames.has(name)) add(`unexpected_file_in_artifacts:${name}`)
    }
    for (const asset of assets) {
      const unsafe = unsafeNameReason(asset?.name)
      if (unsafe) continue
      const path = join(artifactsDir, asset.name)
      let stat
      try {
        stat = statSync(path)
      } catch {
        add(`artifact_missing:${asset.name}`)
        continue
      }
      if (!stat.isFile()) {
        add(`artifact_not_a_file:${asset.name}`)
        continue
      }
      if (stat.size !== asset.size) add(`artifact_size_mismatch:${asset.name}`)
      if (sha256(readFileSync(path)) !== asset.sha256) add(`artifact_digest_mismatch:${asset.name}`)
    }
  }

  const plan = reasons.length > 0 ? null : {
    schemaVersion: SCHEMA_VERSION,
    repository: { id: repository.id, fullName: repository.fullName },
    workflow: { path: workflow.path, ref: workflow.ref, runId: workflow.runId, runAttempt: workflow.runAttempt },
    source: {
      commit: source.commit,
      version: source.version,
      platform: source.platform,
      upstreamCheckpoint: source.upstreamCheckpoint
    },
    candidateManifestSha256: sha256(manifestBuffer),
    assets: assets.map((asset) => ({ name: asset.name, format: asset.format, size: asset.size, sha256: asset.sha256 })),
    held: HELD_FORMATS.filter((format) => assets.some((asset) => asset.format === format)),
    promotesSameBytes: true
  }
  return {
    ok: reasons.length === 0,
    reasons,
    plan,
    planDigest: plan ? sha256(Buffer.from(canonical(plan))) : null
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
  const required = ['manifest', 'expected-manifest-sha256', 'artifacts', 'expect-repository-id', 'expect-repository',
    'expect-run-id', 'expect-run-attempt', 'expect-commit', 'expect-version', 'expect-checkpoint']
  const missing = required.filter((key) => !args[key])
  if (missing.length > 0) {
    console.error(`::error::release-candidate-promotion: missing arguments: ${missing.join(', ')}`)
    process.exit(1)
  }

  const result = verifyCandidate({
    manifestBuffer: readFileSync(args.manifest),
    expectedManifestSha256: args['expected-manifest-sha256'],
    artifactsDir: args.artifacts,
    expect: {
      repositoryId: Number(args['expect-repository-id']),
      repository: args['expect-repository'],
      runId: args['expect-run-id'],
      runAttempt: args['expect-run-attempt'],
      commit: args['expect-commit'],
      version: args['expect-version'],
      checkpoint: args['expect-checkpoint']
    },
    now: args.now ?? new Date().toISOString()
  })

  if (args['plan-out'] && result.plan) {
    writeFileSync(args['plan-out'], `${JSON.stringify(result.plan, null, 2)}\n`)
  }
  if (args['upload-list-out'] && result.plan) {
    const names = result.plan.assets
      .filter((asset) => PUBLISHABLE_FORMATS.includes(asset.format))
      .map((asset) => asset.name)
    writeFileSync(args['upload-list-out'], `${names.join('\n')}\n`)
    console.log(`promotion upload list: ${names.length} asset(s)`)
  }

  if (!result.ok) {
    console.error('::error::release-candidate-promotion: candidate refused')
    for (const reason of result.reasons) console.error(`  - ${reason}`)
    process.exit(1)
  }
  console.log(JSON.stringify({ ok: true, planDigest: result.planDigest, plan: result.plan }, null, 2))
}

if (process.argv[1] && process.argv[1].endsWith('release-candidate-promotion.mjs')) {
  main()
}

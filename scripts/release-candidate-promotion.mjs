#!/usr/bin/env node
/**
 * Digest promotion for an already qualified candidate.
 *
 * The publication job must attach the exact bytes that were packaged and qualified, not a rebuild.
 * This module is the offline half of that rule:
 *
 *   verifyCandidate  given a candidate manifest, the reviewed digest of that manifest and the
 *                    extracted artifact directory, decides whether those bytes may be promoted and
 *                    emits a promotion plan describing every asset by format, size and SHA-256.
 *   verifyPlan       runs again at the final writer, over the transported plan, so the bytes are
 *                    checked against the reviewed manifest digest and the plan digest instead of a
 *                    checksum file that travelled alongside them.
 *
 * Formats come from scripts/release-format-policy.mjs; nothing here keeps a second list.
 * Neither path performs network access and neither uploads anything.
 *
 * Usage:
 *   node scripts/release-candidate-promotion.mjs \
 *     --manifest candidate.json --expected-manifest-sha256 <hex> \
 *     --artifacts artifacts \
 *     --expect-repository-id 1485756000 --expect-repository ramhaidar/EnvHarbor-Community \
 *     --expect-run-id <id> --expect-run-attempt <n> \
 *     --expect-commit <sha> --expect-version <x.y.z> --expect-checkpoint <sha> \
 *     [--now <iso>] [--plan-out <path>] [--digest-out <path>] [--upload-list-out <path>]
 *
 *   node scripts/release-candidate-promotion.mjs \
 *     --verify-plan promotion-plan.json --artifacts artifacts \
 *     --expect-plan-digest <hex> --expect-manifest-sha256 <hex> \
 *     --expect-commit <sha> --expect-version <x.y.z> \
 *     [--upload-list-out <path>]
 *
 * Exit 0 means every gate passed. Exit 1 lists reason codes.
 */
import { createHash } from 'node:crypto'
import { readFileSync, statSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  BLOCKED_FORMATS,
  FORMAT_IDS,
  HELD_FORMATS,
  PUBLISHABLE_FORMATS,
  REQUIRED_FORMATS,
  classifyAsset,
  requiredAssetNames
} from './release-format-policy.mjs'

export { BLOCKED_FORMATS, HELD_FORMATS, PUBLISHABLE_FORMATS }
export const SCHEMA_VERSION = 1
export const REPOSITORY_ID = 1485756000
export const REPOSITORY_FULL_NAME = 'ramhaidar/EnvHarbor-Community'
export const WORKFLOW_PATH = '.github/workflows/community-release.yml'
export const RELEASE_ENVIRONMENT = 'release'
export const PLATFORM = 'windows-x64'
export const PLATFORM_IDS = ['windows-x64', 'macos-arm64', 'macos-x64', 'linux-x64']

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

const planAssets = (assets) =>
  assets.map((asset) => ({ name: asset.name, format: asset.format, size: asset.size, sha256: asset.sha256 }))

/** Every byte the plan declares must exist exactly once with that size and digest. */
const inspectArtifacts = (assetsDir, expectedAssets) => {
  const reasons = []
  const add = (reason) => {
    if (!reasons.includes(reason)) reasons.push(reason)
  }
  let onDisk = []
  try {
    onDisk = readdirSync(assetsDir)
  } catch {
    add('artifacts_directory_missing')
  }
  if (onDisk.length > 0 || expectedAssets.length > 0) {
    const expectedNames = new Set(expectedAssets.map((asset) => asset.name))
    for (const name of onDisk) {
      if (!expectedNames.has(name)) add(`unexpected_file_in_artifacts:${name}`)
    }
    for (const asset of expectedAssets) {
      const unsafe = unsafeNameReason(asset?.name)
      if (unsafe) continue
      const path = join(assetsDir, asset.name)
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
  return reasons
}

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
  if (!PLATFORM_IDS.includes(source.platform)) add('platform_mismatch')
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
    if (!FORMAT_IDS.includes(format)) add(`format_not_allowlisted:${format}`)
    if (!approvalComplete(record)) add(`format_approval_incomplete:${format}`)
  }

  const version = String(source.version ?? '')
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
      // The policy owns the name-to-format mapping: a declaration cannot relabel a held binary.
      const policyFormat = classifyAsset(asset?.name, version)
      if (!policyFormat) add(`asset_format_not_allowlisted:${String(asset?.name)}`)
      else if (asset?.format !== policyFormat) add(`asset_format_name_mismatch:${String(asset?.name)}`)
      const format = policyFormat ?? asset?.format
      if (policyFormat && BLOCKED_FORMATS.includes(policyFormat)) add(`format_blocked:${policyFormat}`)
      if (policyFormat && HELD_FORMATS.includes(policyFormat)) {
        if (!formatApprovals[policyFormat]?.obligationDemonstrated) add(`format_held_pending_obligation:${policyFormat}`)
        add(`format_not_publishable:${policyFormat}`)
      } else if (policyFormat && !approvalComplete(formatApprovals[policyFormat])) {
        add(`format_not_approved:${format}`)
      }
      if (!Number.isInteger(asset?.size) || asset.size < 0) add(`asset_size_invalid:${String(asset?.name)}`)
      if (!/^[0-9a-f]{64}$/.test(String(asset?.sha256 ?? ''))) add(`asset_digest_invalid:${String(asset?.name)}`)
    }
  }

  if (assets) {
    const formats = new Set(assets.map((asset) => asset.format))
    for (const format of REQUIRED_FORMATS) {
      if (!formats.has(format)) add(`required_format_missing:${format}`)
    }
    const names = assets.map((asset) => asset.name)
    for (const required of requiredAssetNames(version)) {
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

  if (assets) {
    for (const reason of inspectArtifacts(artifactsDir, assets)) add(reason)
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
    assets: planAssets(assets),
    publishable: assets
      .filter((asset) => PUBLISHABLE_FORMATS.includes(asset.format))
      .map((asset) => asset.name),
    held: HELD_FORMATS.filter((format) => assets.some((asset) => asset.format === format)),
    formats: REQUIRED_FORMATS,
    promotesSameBytes: true
  }
  return {
    ok: reasons.length === 0,
    reasons,
    plan,
    planDigest: plan ? sha256(Buffer.from(canonical(plan))) : null
  }
}

/**
 * Final-writer check. The plan is the transported description of the reviewed candidate; the
 * expected digests are independent inputs from the dispatch, so neither a replaced plan nor
 * replaced bytes can pass.
 */
export const verifyPlan = ({ planBuffer, expectedPlanDigest, expectedManifestSha256, expect, artifactsDir }) => {
  const reasons = []
  const add = (reason) => {
    if (!reasons.includes(reason)) reasons.push(reason)
  }

  let plan
  try {
    plan = JSON.parse(planBuffer.toString('utf8'))
  } catch {
    return { ok: false, reasons: ['plan_not_json'], uploadList: [] }
  }

  const digest = sha256(Buffer.from(canonical(plan)))
  if (typeof expectedPlanDigest !== 'string' || !/^[0-9a-f]{64}$/.test(expectedPlanDigest)) {
    add('expected_plan_digest_missing')
  } else if (digest !== expectedPlanDigest) {
    add('plan_digest_mismatch')
  }
  if (plan?.schemaVersion !== SCHEMA_VERSION) add('plan_schema_unsupported')
  if (plan?.promotesSameBytes !== true) add('plan_not_promoting_same_bytes')

  if (typeof expectedManifestSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(expectedManifestSha256)) {
    add('reviewed_manifest_digest_missing')
  } else if (plan?.candidateManifestSha256 !== expectedManifestSha256) {
    add('plan_manifest_digest_mismatch')
  }

  if (plan?.repository?.id !== REPOSITORY_ID) add('plan_repository_id_mismatch')
  if (plan?.repository?.fullName !== REPOSITORY_FULL_NAME) add('plan_repository_name_mismatch')
  if (plan?.workflow?.path !== WORKFLOW_PATH) add('plan_workflow_path_mismatch')
  if (String(plan?.source?.commit ?? '') !== String(expect.commit)) add('plan_source_commit_mismatch')
  if (String(plan?.source?.version ?? '') !== String(expect.version)) add('plan_version_mismatch')

  const assets = Array.isArray(plan?.assets) ? plan.assets : null
  if (!assets) {
    add('plan_assets_missing')
  } else {
    const names = assets.map((asset) => asset.name)
    for (const required of requiredAssetNames(String(plan?.source?.version ?? ''))) {
      if (!names.includes(required)) add(`plan_required_asset_missing:${required}`)
    }
    for (const asset of assets) {
      const policyFormat = classifyAsset(asset?.name, String(plan?.source?.version ?? ''))
      if (!policyFormat) add(`plan_asset_not_allowlisted:${String(asset?.name)}`)
      else {
        if (asset?.format !== policyFormat) add(`plan_asset_format_mismatch:${String(asset?.name)}`)
        if (BLOCKED_FORMATS.includes(policyFormat)) add(`plan_format_blocked:${policyFormat}`)
        if (HELD_FORMATS.includes(policyFormat)) add(`plan_format_held:${policyFormat}`)
      }
    }
    for (const reason of inspectArtifacts(artifactsDir, assets)) add(reason)
  }

  const uploadList = assets
    ? assets
      .filter((asset) => PUBLISHABLE_FORMATS.includes(classifyAsset(asset?.name, String(plan?.source?.version ?? ''))))
      .map((asset) => asset.name)
    : []
  if (uploadList.length === 0) add('plan_has_no_publishable_asset')

  return { ok: reasons.length === 0, reasons, uploadList, planDigest: digest }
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

const fail = (label, reasons) => {
  console.error(`::error::${label}: candidate refused`)
  for (const reason of reasons) console.error(`  - ${reason}`)
  process.exit(1)
}

const writeUploadList = (path, names) => {
  if (!path) return
  writeFileSync(path, `${names.join('\n')}\n`)
  console.log(`promotion upload list: ${names.length} asset(s)`)
}

const verifyPlanMode = (args) => {
  const required = ['artifacts', 'expect-commit', 'expect-version', 'expect-manifest-sha256']
  const missing = required.filter((key) => !args[key])
  if (missing.length > 0) {
    console.error(`::error::release-candidate-promotion: missing arguments: ${missing.join(', ')}`)
    process.exit(1)
  }
  const result = verifyPlan({
    planBuffer: readFileSync(args['verify-plan']),
    expectedPlanDigest: args['expect-plan-digest'],
    expectedManifestSha256: args['expect-manifest-sha256'],
    expect: { commit: args['expect-commit'], version: args['expect-version'] },
    artifactsDir: args.artifacts
  })
  if (!result.ok) fail('release-candidate-promotion (final writer)', result.reasons)
  writeUploadList(args['upload-list-out'], result.uploadList)
  console.log(JSON.stringify({ ok: true, verified: result.uploadList.length, planDigest: result.planDigest }, null, 2))
}

const main = () => {
  const args = parseArgs(process.argv.slice(2))
  if (args['verify-plan']) {
    verifyPlanMode(args)
    return
  }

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

  if (!result.ok) fail('release-candidate-promotion', result.reasons)

  if (args['plan-out']) {
    writeFileSync(args['plan-out'], `${JSON.stringify(result.plan, null, 2)}\n`)
  }
  if (args['digest-out']) {
    writeFileSync(args['digest-out'], `${result.planDigest}\n`)
  }
  writeUploadList(args['upload-list-out'], result.plan.publishable)
  console.log(JSON.stringify({ ok: true, planDigest: result.planDigest, plan: result.plan }, null, 2))
}

if (process.argv[1] && process.argv[1].endsWith('release-candidate-promotion.mjs')) {
  main()
}

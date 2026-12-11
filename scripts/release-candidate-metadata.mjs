#!/usr/bin/env node
/**
 * Verify the GitHub metadata of a candidate build run before its bytes are promoted.
 *
 * The promotion workflow must never pick "the latest run" or trust a caller-supplied manifest
 * alone: it downloads one specific run by ID and attempt, and this verifier refuses anything
 * whose authenticated metadata disagrees with the reviewed candidate identity.
 *
 * Usage:
 *   node scripts/release-candidate-metadata.mjs \
 *     --run run.json --artifacts artifacts.json \
 *     --expect-repository-id 1485756000 \
 *     --expect-repository ramhaidar/EnvHarbor-Community \
 *     --expect-workflow .github/workflows/community-release.yml \
 *     --expect-run-id 12345 --expect-run-attempt 1 \
 *     --expect-commit <40 hex> \
 *     --expect-artifact-name envharbor-windows-unsigned \
 *     [--now <iso>] [--outputs <GITHUB_OUTPUT file>]
 *
 * Exit 0 prints the resolved artifact identity; exit 1 lists reason codes.
 */
import { readFileSync, appendFileSync } from 'node:fs'

export const REPOSITORY_ID = 1485756000
export const REPOSITORY_FULL_NAME = 'ramhaidar/EnvHarbor-Community'
export const WORKFLOW_PATH = '.github/workflows/community-release.yml'
export const ELIGIBLE_EVENT = 'workflow_dispatch'

const isIsoDate = (value) => typeof value === 'string' && !Number.isNaN(Date.parse(value))

/** Verify one candidate's run and artifact metadata. Pure: decides from the given payloads. */
export const verifyCandidateMetadata = ({ run, artifacts, expect, now }) => {
  const reasons = []
  const add = (reason) => {
    if (!reasons.includes(reason)) reasons.push(reason)
  }

  const repository = run?.repository ?? {}
  const headRepository = run?.head_repository ?? {}

  if (repository.id !== expect.repositoryId) add('repository_id_mismatch')
  if (repository.full_name !== expect.repository) add('repository_name_mismatch')
  if (expect.repositoryId !== REPOSITORY_ID) add('expected_repository_id_not_canonical')
  if (expect.repository !== REPOSITORY_FULL_NAME) add('expected_repository_not_canonical')

  if (run?.path !== expect.workflow) add('workflow_path_mismatch')
  if (expect.workflow !== WORKFLOW_PATH) add('expected_workflow_not_canonical')

  if (String(run?.id ?? '') !== String(expect.runId)) add('run_id_mismatch')
  if (String(run?.run_attempt ?? '') !== String(expect.runAttempt)) add('run_attempt_mismatch')
  if (!/^[1-9][0-9]{0,19}$/.test(String(expect.runId ?? ''))) add('expected_run_id_invalid')
  if (!/^[1-9][0-9]{0,19}$/.test(String(expect.runAttempt ?? ''))) add('expected_run_attempt_invalid')

  if (run?.status !== 'completed' || run?.conclusion !== 'success') add('run_not_successful')
  if (run?.event !== ELIGIBLE_EVENT) add('run_event_not_eligible')
  if (!/^[0-9a-f]{40}$/.test(String(run?.head_sha ?? ''))) add('source_commit_invalid')
  if (String(run?.head_sha ?? '') !== String(expect.commit)) add('source_commit_mismatch')

  // A fork or pull-request run is not a candidate this project qualified.
  if (headRepository.id !== repository.id || headRepository.full_name !== repository.full_name) {
    add('fork_run_rejected')
  }
  if (Array.isArray(run?.pull_requests) && run.pull_requests.length > 0) add('pull_request_run_rejected')

  const list = Array.isArray(artifacts?.artifacts) ? artifacts.artifacts : null
  let artifact = null
  if (!list) {
    add('artifact_list_missing')
  } else {
    const matches = list.filter((entry) => entry?.name === expect.artifactName)
    if (matches.length === 0) add('artifact_missing')
    else if (matches.length > 1) add('artifact_ambiguous')
    else artifact = matches[0]
  }

  if (artifact) {
    if (artifact.expired === true) add('artifact_expired')
    if (isIsoDate(artifact.expires_at) && isIsoDate(now) && Date.parse(artifact.expires_at) <= Date.parse(now)) {
      add('artifact_expired')
    }
    if (!Number.isInteger(artifact.size_in_bytes) || artifact.size_in_bytes <= 0) add('artifact_empty')
    if (artifact.digest !== undefined && artifact.digest !== null) {
      if (!/^sha256:[0-9a-f]{64}$/.test(String(artifact.digest))) add('artifact_digest_malformed')
    }
  }

  const digest = typeof artifact?.digest === 'string' ? artifact.digest.replace(/^sha256:/, '') : null
  return {
    ok: reasons.length === 0,
    reasons,
    artifact: artifact
      ? {
          id: artifact.id,
          name: artifact.name,
          sizeInBytes: artifact.size_in_bytes,
          expiresAt: artifact.expires_at ?? null,
          digest
        }
      : null,
    run: {
      id: run?.id ?? null,
      attempt: run?.run_attempt ?? null,
      headSha: run?.head_sha ?? null,
      event: run?.event ?? null,
      conclusion: run?.conclusion ?? null
    }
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
  const required = [
    'run',
    'artifacts',
    'expect-repository-id',
    'expect-repository',
    'expect-workflow',
    'expect-run-id',
    'expect-run-attempt',
    'expect-commit',
    'expect-artifact-name'
  ]
  const missing = required.filter((key) => !args[key])
  if (missing.length > 0) {
    console.error(`::error::release-candidate-metadata: missing arguments: ${missing.join(', ')}`)
    process.exit(1)
  }

  const result = verifyCandidateMetadata({
    run: JSON.parse(readFileSync(args.run, 'utf8')),
    artifacts: JSON.parse(readFileSync(args.artifacts, 'utf8')),
    expect: {
      repositoryId: Number(args['expect-repository-id']),
      repository: args['expect-repository'],
      workflow: args['expect-workflow'],
      runId: args['expect-run-id'],
      runAttempt: args['expect-run-attempt'],
      commit: args['expect-commit'],
      artifactName: args['expect-artifact-name']
    },
    now: args.now ?? new Date().toISOString()
  })

  if (!result.ok) {
    console.error('::error::release-candidate-metadata: candidate run refused')
    for (const reason of result.reasons) console.error(`  - ${reason}`)
    process.exit(1)
  }

  if (args.outputs) {
    appendFileSync(args.outputs, `artifact_id=${result.artifact.id}\n`)
    appendFileSync(args.outputs, `artifact_digest=${result.artifact.digest ?? ''}\n`)
    appendFileSync(args.outputs, `artifact_size=${result.artifact.sizeInBytes}\n`)
  }
  console.log(JSON.stringify(result, null, 2))
}

if (process.argv[1] && process.argv[1].endsWith('release-candidate-metadata.mjs')) {
  main()
}

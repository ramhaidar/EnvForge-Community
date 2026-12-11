import assert from 'node:assert/strict'
import test from 'node:test'

import {
  REPOSITORY_FULL_NAME,
  REPOSITORY_ID,
  WORKFLOW_PATH,
  type MetadataExpectation,
  verifyCandidateMetadata
} from './release-candidate-metadata.mjs'

const COMMIT = 'a'.repeat(40)
const NOW = '2026-12-11T00:00:00.000Z'

const runFixture = (overrides: Record<string, unknown> = {}) => ({
  id: 48747530979,
  run_attempt: 1,
  status: 'completed',
  conclusion: 'success',
  event: 'workflow_dispatch',
  head_sha: COMMIT,
  head_branch: 'integration/flyenv-v4.21.2',
  path: WORKFLOW_PATH,
  repository: { id: REPOSITORY_ID, full_name: REPOSITORY_FULL_NAME },
  head_repository: { id: REPOSITORY_ID, full_name: REPOSITORY_FULL_NAME },
  pull_requests: [],
  ...overrides
})

const artifactsFixture = (overrides: Record<string, unknown> = {}) => ({
  total_count: 1,
  artifacts: [
    {
      id: 987654,
      name: 'envharbor-windows-unsigned',
      expired: false,
      expires_at: '2027-03-01T00:00:00Z',
      size_in_bytes: 123456,
      digest: `sha256:${'b'.repeat(64)}`,
      ...overrides
    }
  ]
})

const expectFixture = (overrides: Record<string, unknown> = {}) => ({
  repositoryId: REPOSITORY_ID,
  repository: REPOSITORY_FULL_NAME,
  workflow: WORKFLOW_PATH,
  runId: '48747530979',
  runAttempt: '1',
  commit: COMMIT,
  artifactName: 'envharbor-windows-unsigned',
  ...overrides
})

const verify = (run: unknown, artifacts: unknown, expect: MetadataExpectation = expectFixture()) =>
  verifyCandidateMetadata({ run, artifacts, expect, now: NOW })

test('a matching successful dispatch run is accepted', () => {
  const result = verify(runFixture(), artifactsFixture())
  assert.equal(result.ok, true, JSON.stringify(result.reasons))
  assert.equal(result.artifact?.id, 987654)
  assert.equal(result.artifact?.digest, 'b'.repeat(64))
  assert.equal(result.run.headSha, COMMIT)
})

test('a different repository is refused by id and name', () => {
  const result = verify(
    runFixture({ repository: { id: 1, full_name: 'someone/other' }, head_repository: { id: 1, full_name: 'someone/other' } }),
    artifactsFixture()
  )
  assert.equal(result.ok, false)
  assert.ok(result.reasons.includes('repository_id_mismatch'))
  assert.ok(result.reasons.includes('repository_name_mismatch'))
})

test('a non-canonical Expect block is refused even when the payload matches it', () => {
  const result = verify(
    runFixture({ repository: { id: 7, full_name: 'x/y' }, head_repository: { id: 7, full_name: 'x/y' } }),
    artifactsFixture(),
    expectFixture({ repositoryId: 7, repository: 'x/y' })
  )
  assert.equal(result.ok, false)
  assert.ok(result.reasons.includes('expected_repository_id_not_canonical'))
  assert.ok(result.reasons.includes('expected_repository_not_canonical'))
})

test('a failed or unfinished run is refused', () => {
  for (const overrides of [{ conclusion: 'failure' }, { conclusion: null, status: 'in_progress' }]) {
    const result = verify(runFixture(overrides), artifactsFixture())
    assert.ok(result.reasons.includes('run_not_successful'), JSON.stringify(overrides))
  }
})

test('a run that was not a workflow dispatch is refused', () => {
  for (const event of ['pull_request', 'push', 'workflow_call']) {
    const result = verify(runFixture({ event }), artifactsFixture())
    assert.ok(result.reasons.includes('run_event_not_eligible'), event)
  }
})

test('a wrong attempt is refused', () => {
  const result = verify(runFixture({ run_attempt: 2 }), artifactsFixture())
  assert.ok(result.reasons.includes('run_attempt_mismatch'))
})

test('a wrong run id is refused', () => {
  const result = verify(runFixture({ id: 2 }), artifactsFixture())
  assert.ok(result.reasons.includes('run_id_mismatch'))
})

test('a wrong source commit is refused', () => {
  const result = verify(runFixture({ head_sha: 'c'.repeat(40) }), artifactsFixture())
  assert.ok(result.reasons.includes('source_commit_mismatch'))
})

test('a fork run or a pull-request run is refused', () => {
  const forked = verify(runFixture({ head_repository: { id: 42, full_name: 'fork/repo' } }), artifactsFixture())
  assert.ok(forked.reasons.includes('fork_run_rejected'))
  const pr = verify(runFixture({ pull_requests: [{ number: 12 }] }), artifactsFixture())
  assert.ok(pr.reasons.includes('pull_request_run_rejected'))
})

test('a missing, ambiguous or expired artifact is refused', () => {
  assert.ok(verify(runFixture(), { total_count: 0, artifacts: [] }).reasons.includes('artifact_missing'))
  const duplicate = artifactsFixture()
  duplicate.artifacts.push({ ...duplicate.artifacts[0], id: 5 })
  assert.ok(verify(runFixture(), duplicate).reasons.includes('artifact_ambiguous'))
  assert.ok(verify(runFixture(), artifactsFixture({ expired: true })).reasons.includes('artifact_expired'))
  assert.ok(
    verify(runFixture(), artifactsFixture({ expires_at: '2026-12-01T00:00:00Z' })).reasons.includes('artifact_expired')
  )
})

test('an empty artifact or a malformed digest is refused', () => {
  assert.ok(verify(runFixture(), artifactsFixture({ size_in_bytes: 0 })).reasons.includes('artifact_empty'))
  assert.ok(
    verify(runFixture(), artifactsFixture({ digest: 'not-a-digest' })).reasons.includes('artifact_digest_malformed')
  )
})

test('an artifact list that is not a list is refused', () => {
  assert.ok(verify(runFixture(), { artifacts: null }).reasons.includes('artifact_list_missing'))
})

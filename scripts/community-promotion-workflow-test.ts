import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { parse } from 'yaml'

const WORKFLOW = resolve('.github/workflows/community-release.yml')
const text = readFileSync(WORKFLOW, 'utf8')
// Same structural shape the neighbouring workflow test uses; only the fields asserted below
// are read.
type Workflow = Record<string, any>
// YAML 1.1 parses the bare `on` key as the boolean true.
const doc = parse(text) as Workflow

const jobs: Record<string, any> = doc?.jobs ?? {}

const jobText = (name: string): string => {
  const steps = jobs[name]?.steps ?? []
  return steps
    .flatMap((step: any) => [step?.run ?? '', step?.uses ?? '', JSON.stringify(step?.with ?? {})])
    .join('\n')
}

const jobNames = Object.keys(jobs)

test('the release workflow stays manual only', () => {
  const triggers = doc?.on ?? doc?.true
  assert.ok(triggers && typeof triggers === 'object', 'the workflow must declare explicit triggers')
  assert.deepEqual(Object.keys(triggers), ['workflow_dispatch'])
})

test('promote mode exists and its candidate inputs are optional strings', () => {
  const inputs = (doc?.on ?? doc?.true)?.workflow_dispatch?.inputs ?? {}
  assert.ok(inputs.mode?.options.includes('promote'), 'mode must offer promote')
  for (const key of [
    'candidate_run_id',
    'candidate_run_attempt',
    'candidate_source_commit',
    'candidate_manifest_sha256'
  ]) {
    assert.equal(inputs[key]?.type, 'string', `${key} must be a string input`)
    assert.notEqual(inputs[key]?.required, true, `${key} must stay optional outside promote`)
  }
  assert.equal(inputs.candidate_manifest_path, undefined, 'a caller must never choose the manifest path')
})

test('the guard refuses candidate inputs outside promote and demands clearance for both', () => {
  const guard = jobText('guard')
  assert.match(guard, /candidate inputs are only valid in promote mode/)
  assert.match(guard, /\^\[1-9\]\[0-9\]\{0,19\}\$/)
  assert.match(guard, /candidate_source_commit must be a full 40-character lowercase commit/)
  assert.match(guard, /candidate_manifest_sha256 must be a lowercase SHA-256/)
  assert.match(guard, /legal_clearance must be true before a public release/)
  const approval = String(jobs.approval?.if ?? '')
  assert.match(approval, /promote/, 'approval must gate promote mode too')
})

test('promote never builds anything', () => {
  for (const name of ['promote-verify', 'promote-publish']) {
    assert.ok(jobNames.includes(name), `${name} must exist`)
    const body = jobText(name)
    for (const forbidden of [
      'build:win',
      'electron:install',
      'deps:install',
      'yarn test:',
      'actions/setup-node',
      'actions/setup-go',
      'install-community-deps'
    ]) {
      assert.equal(body.includes(forbidden), false, `${name} must not run ${forbidden}`)
    }
  }
})

test('the build job is excluded from promote mode', () => {
  assert.match(String(jobs.build?.if ?? ''), /mode != 'promote'/)
})

test('only the promotion writer holds a write credential', () => {
  const writers = jobNames.filter((name) => {
    const permissions = jobs[name]?.permissions
    return permissions?.contents === 'write'
  })
  assert.deepEqual(writers, ['promote-publish'])
  assert.equal(jobs['promote-verify']?.permissions?.contents, 'read')
  assert.equal(jobs['promote-verify']?.permissions?.actions, 'read')
  assert.equal(jobs['promote-publish']?.permissions?.actions, 'read')
  for (const name of ['promote-verify', 'promote-publish']) {
    assert.equal(jobs[name]?.environment, 'release', `${name} must sit behind the release environment`)
  }
})

test('there is no same-run publication mode left', () => {
  const triggers: any = (doc as any)?.on ?? (doc as any)?.true
  const modes = triggers?.workflow_dispatch?.inputs?.mode?.options ?? []
  assert.deepEqual(modes, ['validate', 'dry-run', 'promote'])
  assert.equal(jobs.publish, undefined, 'the same-run publish job must be gone')
  assert.equal(text.includes("mode == 'publish'"), false, 'no job may still branch on publish mode')
  assert.equal((text.match(/gh release create/g) ?? []).length, 1, 'exactly one publication point may exist')
  assert.equal(text.includes('--clobber'), false)
})

test('promotion reads one reviewed run by id and attempt, never the latest', () => {
  const verify = jobText('promote-verify')
  assert.match(verify, /actions\/runs\/\$\{CANDIDATE_RUN_ID\}/)
  assert.match(verify, /--expect-run-attempt/)
  assert.match(verify, /--expect-commit/)
  assert.match(verify, /release-candidate-metadata\.mjs/)
  assert.match(verify, /release-candidate-promotion\.mjs/)
  assert.match(verify, /--expected-manifest-sha256/)
  assert.match(verify, /run-\$\{CANDIDATE_RUN_ID\}\.json/)
  assert.equal(verify.includes('gh run list'), false, 'promotion must never list or select runs')
  assert.equal(/actions\/runs\?/.test(verify), false, 'no run listing query may appear')
})

test('the artifact download is scoped to the reviewed run', () => {
  const steps = jobs['promote-verify']?.steps ?? []
  const download = steps.find((step: any) => String(step?.uses ?? '').includes('download-artifact'))
  assert.ok(download, 'the verify job must download an artifact')
  assert.equal(download.with?.['run-id'], '${{ needs.guard.outputs.candidate_run_id }}')
  assert.equal(download.with?.name, 'envharbor-windows-unsigned')
})

test('publication rechecks bytes and refuses an existing release', () => {
  const publish = jobText('promote-publish')
  assert.match(publish, /--verify-plan/)
  assert.match(publish, /--expect-plan-digest "\$\{PLAN_DIGEST\}"/)
  assert.match(publish, /--expect-manifest-sha256 "\$\{CANDIDATE_MANIFEST_SHA256\}"/)
  assert.match(publish, /already exists; this pipeline never overwrites or merges assets/)
  assert.match(publish, /gh release create/)
  assert.match(publish, /--verify-tag/)
  assert.equal(publish.includes('--clobber'), false)
  assert.match(publish, /ls-remote/, 'the tag target must be verified against the candidate commit')
  assert.equal(publish.includes('sha256sum -c SHA256SUMS.txt'), false, 'a transported checksum file is not the authority')
})

test('the final writer cannot rebuild or substitute the bytes', () => {
  const publish = jobText('promote-publish')
  for (const forbidden of ['build:win', 'yarn build', 'electron:install', 'deps:install', 'actions/setup-node']) {
    assert.equal(publish.includes(forbidden), false, `the writer must never run ${forbidden}`)
  }
  const digest = jobs['promote-verify']?.outputs?.plan_digest
  assert.ok(digest, 'the verified plan digest must travel to the writer as a job output')
  assert.match(String(digest), /steps\.verify\.outputs\.plan_digest/)
  assert.equal(jobs['promote-publish']?.env?.PLAN_DIGEST, '${{ needs.promote-verify.outputs.plan_digest }}')
})

test('every release creation verifies the tag and never clobbers', () => {
  const creations = (text.match(/gh release create/g) ?? []).length
  const verifyTags = (text.match(/--verify-tag/g) ?? []).length
  assert.ok(creations >= 1)
  assert.equal(verifyTags, creations, 'each gh release create must pass --verify-tag')
  assert.equal(text.includes('--clobber'), false)
})

test('the release environment is proven protected before each write', () => {
  for (const name of ['approval', 'promote-publish']) {
    const body = jobText(name)
    assert.match(body, /environments\/release/)
    assert.match(body, /required_reviewers/)
  }
})

test('validate mode stays build-only and cannot upload or publish', () => {
  const uploads = (jobs.build?.steps ?? []).filter((step: any) =>
    String(step?.uses ?? '').includes('actions/upload-artifact')
  )
  assert.equal(uploads.length, 2, 'the candidate and the evidence uploads are separate steps')
  for (const upload of uploads) {
    assert.doesNotMatch(String(upload.if ?? ''), /mode == 'validate'/, 'validate must never match an upload condition')
  }
  const candidate = uploads.find((step: any) => step.with?.name === 'envharbor-windows-unsigned')
  assert.ok(candidate, 'the retained candidate upload must exist')
  assert.match(String(candidate.if), /mode == 'dry-run' && steps\.admission\.outputs\.allow_candidate_storage == 'true'/)
  const evidence = uploads.find((step: any) => step.with?.name === 'envharbor-release-evidence')
  assert.ok(evidence, 'the text evidence upload must exist')
  assert.match(String(evidence.if), /allow_evidence == 'true'/)
  const guard = jobText('guard')
  assert.match(guard, /dry-run must not claim legal_clearance/)
  const buildBody = jobText('build')
  assert.equal(/gh release create/.test(buildBody), false)
  assert.equal(/gh release upload/.test(buildBody), false)
})

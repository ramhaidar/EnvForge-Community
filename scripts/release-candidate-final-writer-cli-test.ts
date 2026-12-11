import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  EVIDENCE_ASSETS,
  LIBVIPS_SOURCE,
  NATIVE_SOURCE,
  PUBLISHABLE_FORMATS,
  classifyAsset
} from './release-format-policy.mjs'
import { REPOSITORY_FULL_NAME, REPOSITORY_ID, WORKFLOW_PATH } from './release-candidate-promotion.mjs'

const VERSION = '4.21.2'
const COMMIT = '9a833eea2d1cb894c914e094402866fcaef697eb'
const CHECKPOINT = 'be374583a64117bd349038aa2613ef19384aa91f'
const RUN_ID = '48747530979'
const SETUP = `EnvHarbor-Community-Setup-${VERSION}.exe`
const PORTABLE = `EnvHarbor-Community-Portable-${VERSION}.exe`

// The trusted checkout plays the part of ${GITHUB_WORKSPACE}; the workflow runs the verifier
// from there while its working directory holds only downloaded bytes.
const SCRIPTS = join(fileURLToPath(new URL('.', import.meta.url)))
const CLI = join(SCRIPTS, 'release-candidate-promotion.mjs')

const sha256 = (buffer: Buffer) => createHash('sha256').update(buffer).digest('hex')
const canonical = (value: unknown) => JSON.stringify(value, Object.keys(value as object).sort())

const approval = () => ({
  approved: true,
  by: 'TEST ONLY reviewer',
  at: '2026-12-10T00:00:00.000Z',
  reference: 'TEST ONLY, not a real approval'
})

const candidateFiles = () => {
  const files = new Map<string, Buffer>([
    [SETUP, Buffer.from('TEST ONLY installer bytes')],
    [LIBVIPS_SOURCE, Buffer.from('TEST ONLY libvips source')],
    [NATIVE_SOURCE, Buffer.from('TEST ONLY native source')],
    ...EVIDENCE_ASSETS.map((name) => [name, Buffer.from(`TEST ONLY evidence ${name}`)] as [string, Buffer])
  ])
  return files
}

type Workspace = {
  work: string
  planPath: string
  planDigest: string
  manifestSha256: string
  cleanup: () => void
}

const makeWorkspace = (): Workspace => {
  const root = mkdtempSync(join(tmpdir(), 'envharbor-final-writer-'))
  const work = join(root, 'work')
  mkdirSync(join(work, 'candidate'), { recursive: true })
  const files = candidateFiles()
  for (const [name, bytes] of files) writeFileSync(join(work, 'candidate', name), bytes)

  const assets = [...files].map(([name, bytes]) => ({
    name,
    format: classifyAsset(name, VERSION),
    size: bytes.length,
    sha256: sha256(bytes)
  }))
  const manifest = {
    schemaVersion: 1,
    repository: { id: REPOSITORY_ID, fullName: REPOSITORY_FULL_NAME },
    workflow: { path: WORKFLOW_PATH, ref: 'refs/heads/integration/flyenv-v4.21.2', runId: RUN_ID, runAttempt: 1 },
    source: { commit: COMMIT, version: VERSION, platform: 'windows-x64', upstreamCheckpoint: CHECKPOINT },
    builtAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    retentionDays: 90,
    assets,
    approvals: {
      formats: {
        installer: approval(),
        'source-archive': approval(),
        evidence: approval()
      },
      rights: { cleared: true, reference: 'TEST ONLY rights' },
      security: { disposition: 'complete', openMaterialCount: 0, reference: 'TEST ONLY security' },
      environment: { name: 'release', protected: true, requiredReviewers: 2, observedAt: '2026-12-10T00:00:00.000Z' },
      owner: { authorized: true, reference: 'TEST ONLY owner' }
    }
  }
  const manifestBuffer = Buffer.from(JSON.stringify(manifest, null, 2))
  writeFileSync(join(work, 'manifest.json'), manifestBuffer)

  const producer = run([
    '--manifest', 'manifest.json',
    '--expected-manifest-sha256', sha256(manifestBuffer),
    '--artifacts', 'candidate',
    '--expect-repository-id', String(REPOSITORY_ID),
    '--expect-repository', REPOSITORY_FULL_NAME,
    '--expect-run-id', RUN_ID,
    '--expect-run-attempt', '1',
    '--expect-commit', COMMIT,
    '--expect-version', VERSION,
    '--expect-checkpoint', CHECKPOINT,
    '--plan-out', 'promotion-plan.json',
    '--digest-out', 'plan.digest',
    '--upload-list-out', 'producer-upload.txt'
  ], work)
  assert.equal(producer.status, 0, producer.stderr)
  const planDigest = readFileSync(join(work, 'plan.digest'), 'utf8').trim()
  assert.match(planDigest, /^[0-9a-f]{64}$/)
  return {
    work,
    planPath: join(work, 'promotion-plan.json'),
    planDigest,
    manifestSha256: sha256(manifestBuffer),
    cleanup: () => rmSync(root, { recursive: true, force: true })
  }
}

/** Exactly the invocation the release workflow's final-writer step uses. */
const finalWriter = (space: Workspace, overrides: Record<string, string> = {}) => {
  const args = {
    '--verify-plan': 'promotion-plan.json',
    '--artifacts': 'candidate',
    '--expect-plan-digest': space.planDigest,
    '--expect-manifest-sha256': space.manifestSha256,
    '--expect-commit': COMMIT,
    '--expect-version': VERSION,
    '--upload-list-out': 'upload-list.txt',
    ...overrides
  }
  const argv: string[] = []
  for (const [key, value] of Object.entries(args)) argv.push(key, value)
  return run(argv, space.work)
}

function run(argv: string[], cwd: string) {
  return spawnSync(process.execPath, [CLI, ...argv], { cwd, encoding: 'utf8' })
}

const rewritePlan = (space: Workspace, mutate: (plan: any) => void) => {
  const plan = JSON.parse(readFileSync(space.planPath, 'utf8'))
  mutate(plan)
  writeFileSync(space.planPath, `${JSON.stringify(plan, null, 2)}\n`)
  return sha256(Buffer.from(canonical(plan)))
}

test('the final writer verifies the transported plan and the downloaded bytes', () => {
  const space = makeWorkspace()
  try {
    const result = finalWriter(space)
    assert.equal(result.status, 0, result.stderr)
    const uploadList = readFileSync(join(space.work, 'upload-list.txt'), 'utf8').trim().split('\n')
    const producerList = readFileSync(join(space.work, 'producer-upload.txt'), 'utf8').trim().split('\n')
    assert.deepEqual(uploadList, producerList)
    assert.ok(uploadList.includes(SETUP))
    assert.ok(uploadList.includes(LIBVIPS_SOURCE))
    assert.ok(uploadList.includes(NATIVE_SOURCE))
    assert.equal(uploadList.includes(PORTABLE), false)
    for (const name of uploadList) {
      assert.ok(PUBLISHABLE_FORMATS.includes(classifyAsset(name, VERSION) as string), `${name} is not publishable`)
    }
  } finally {
    space.cleanup()
  }
})

test('the final writer refuses substituted bytes even though the plan is unchanged', () => {
  const space = makeWorkspace()
  try {
    writeFileSync(join(space.work, 'candidate', SETUP), Buffer.from('TEST ONLY tampered installer'))
    const result = finalWriter(space)
    assert.equal(result.status, 1)
    assert.match(result.stderr, new RegExp(`artifact_digest_mismatch:${SETUP.replace(/\./g, '\\.')}`))
  } finally {
    space.cleanup()
  }
})

test('the final writer refuses a replaced plan whose digest no longer matches', () => {
  const space = makeWorkspace()
  try {
    rewritePlan(space, (plan) => {
      plan.assets = plan.assets.filter((asset: any) => asset.name !== LIBVIPS_SOURCE)
    })
    const result = finalWriter(space)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /plan_digest_mismatch/)
  } finally {
    space.cleanup()
  }
})

test('the final writer refuses a plan that smuggles a held format, even with a matching digest', () => {
  const space = makeWorkspace()
  try {
    const bytes = Buffer.from('TEST ONLY portable')
    writeFileSync(join(space.work, 'candidate', PORTABLE), bytes)
    const digest = rewritePlan(space, (plan) => {
      plan.assets = [...plan.assets, { name: PORTABLE, format: 'portable-exe', size: bytes.length, sha256: sha256(bytes) }]
    })
    const result = finalWriter(space, { '--expect-plan-digest': digest })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /plan_format_held:portable-exe/)
  } finally {
    space.cleanup()
  }
})

test('the final writer refuses a plan built for a different reviewed manifest', () => {
  const space = makeWorkspace()
  try {
    const result = finalWriter(space, { '--expect-manifest-sha256': 'f'.repeat(64) })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /plan_manifest_digest_mismatch/)
  } finally {
    space.cleanup()
  }
})

test('the final writer refuses to run without the independently supplied plan digest', () => {
  const space = makeWorkspace()
  try {
    const result = finalWriter(space, { '--expect-plan-digest': '' })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /expected_plan_digest_missing/)
  } finally {
    space.cleanup()
  }
})

test('the final writer refuses a different source commit', () => {
  const space = makeWorkspace()
  try {
    const result = finalWriter(space, { '--expect-commit': 'a'.repeat(40) })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /plan_source_commit_mismatch/)
  } finally {
    space.cleanup()
  }
})

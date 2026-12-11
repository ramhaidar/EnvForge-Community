import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import {
  REPOSITORY_FULL_NAME,
  REPOSITORY_ID,
  verifyCandidate,
  WORKFLOW_PATH
} from './release-candidate-promotion.mjs'
import { requiredAssetNames } from './release-format-policy.mjs'

const COMMIT = '9a833eea2d1cb894c914e094402866fcaef697eb'
const CHECKPOINT = 'be374583a64117bd349038aa2613ef19384aa91f'
const VERSION = '4.21.2'
const RUN_ID = '48747530979'
const BUILT_AT = '2026-12-10T00:00:00.000Z'
const NOW = '2026-12-11T00:00:00.000Z'
const sha256 = (buffer: Buffer) => createHash('sha256').update(buffer).digest('hex')

type Fixture = {
  dir: string
  artifacts: string
  manifestBuffer: Buffer
  manifestSha256: string
  cleanup: () => void
}

const baseFiles = (): Array<{ name: string; format: string; bytes: Buffer }> => [
  { name: `EnvHarbor-Community-Setup-${VERSION}.exe`, format: 'installer', bytes: Buffer.from('setup-bytes') },
  { name: 'EnvHarbor-Community-libvips-8.18.7-source.tar.gz', format: 'source-archive', bytes: Buffer.from('libvips') },
  { name: 'EnvHarbor-Community-native-source-8.18.7.tar.gz', format: 'source-archive', bytes: Buffer.from('native') },
  { name: 'SHA256SUMS.txt', format: 'evidence', bytes: Buffer.from('sums') },
  { name: 'LICENSE', format: 'evidence', bytes: Buffer.from('license') },
  { name: 'THIRD_PARTY_NOTICES.md', format: 'evidence', bytes: Buffer.from('notices') },
  { name: 'license-inventory.md', format: 'evidence', bytes: Buffer.from('inventory') },
  { name: 'sbom.spdx.json', format: 'evidence', bytes: Buffer.from('{}') },
  { name: 'release-evidence.txt', format: 'evidence', bytes: Buffer.from('evidence') },
  { name: 'known-issues.md', format: 'evidence', bytes: Buffer.from('issues') },
  { name: 'RELEASE-NOTES.md', format: 'evidence', bytes: Buffer.from('notes') }
]

const approval = (extra: Record<string, unknown> = {}) => ({
  approved: true,
  by: 'reviewer',
  at: '2026-12-10T00:00:00.000Z',
  reference: 'packet-2026-12-11',
  ...extra
})

const makeManifest = () => {
  const files = baseFiles()
  return {
    schemaVersion: 1,
    repository: { id: REPOSITORY_ID, fullName: REPOSITORY_FULL_NAME },
    workflow: { path: WORKFLOW_PATH, ref: 'refs/heads/integration/flyenv-v4.21.2', runId: RUN_ID, runAttempt: 1 },
    source: { commit: COMMIT, version: VERSION, platform: 'windows-x64', upstreamCheckpoint: CHECKPOINT },
    builtAt: BUILT_AT,
    retentionDays: 90,
    assets: files.map((file) => ({ name: file.name, format: file.format, size: file.bytes.length, sha256: sha256(file.bytes) })),
    approvals: {
      formats: {
        installer: approval(),
        'source-archive': approval(),
        evidence: approval()
      },
      rights: { cleared: true, reference: 'rights-review-1' },
      security: { disposition: 'complete', openMaterialCount: 0, reference: 'security-review-1' },
      environment: {
        name: 'release',
        protected: true,
        requiredReviewers: 2,
        observedAt: '2026-12-10T00:00:00.000Z'
      },
      owner: { authorized: true, reference: 'owner-approval-1' }
    },
    files
  }
}

const makeFixture = (mutate?: (manifest: any, files: Array<{ name: string; bytes: Buffer }>) => void): Fixture => {
  const dir = mkdtempSync(join(tmpdir(), 'envharbor-promotion-'))
  const artifacts = join(dir, 'artifacts')
  mkdirSync(artifacts)
  const manifest = makeManifest()
  const files = manifest.files
  mutate?.(manifest, files)
  for (const file of files) {
    writeFileSync(join(artifacts, file.name), file.bytes)
  }
  const serialized: Record<string, unknown> = { ...manifest }
  delete serialized.files
  const manifestBuffer = Buffer.from(JSON.stringify(serialized, null, 2))
  const manifestSha256 = sha256(manifestBuffer)
  return { dir, artifacts, manifestBuffer, manifestSha256, cleanup: () => rmSync(dir, { recursive: true, force: true }) }
}

const baseExpect = {
  repositoryId: REPOSITORY_ID,
  repository: REPOSITORY_FULL_NAME,
  runId: RUN_ID,
  runAttempt: '1',
  commit: COMMIT,
  version: VERSION,
  checkpoint: CHECKPOINT
}

const verify = (fixture: Fixture, overrides: Record<string, unknown> = {}) =>
  verifyCandidate({
    manifestBuffer: fixture.manifestBuffer,
    expectedManifestSha256: fixture.manifestSha256,
    artifactsDir: fixture.artifacts,
    expect: baseExpect,
    now: NOW,
    ...overrides
  })

test('accepts a fully approved candidate and reports the exact bytes to promote', () => {
  const fixture = makeFixture()
  try {
    const result = verify(fixture)
    assert.deepEqual(result.reasons, [])
    assert.equal(result.ok, true)
    const plan = result.plan
    assert.ok(plan, 'a verified candidate must produce a plan')
    assert.equal(plan.promotesSameBytes, true)
    assert.equal(plan.source.commit, COMMIT)
    assert.equal(plan.candidateManifestSha256, fixture.manifestSha256)
    assert.match(result.planDigest ?? '', /^[0-9a-f]{64}$/)
    assert.deepEqual(plan.held, [])
    // The extractable ZIP has no release-qualified assembly path, so it is not part of the
    // approved set and is not required to exist. Only retained, publishable formats travel.
    for (const name of [
      `EnvHarbor-Community-Setup-${VERSION}.exe`,
      'EnvHarbor-Community-libvips-8.18.7-source.tar.gz',
      'EnvHarbor-Community-native-source-8.18.7.tar.gz'
    ]) {
      assert.ok(plan.publishable.includes(name), `${name} must be publishable`)
    }
    assert.equal(plan.publishable.some((name: string) => name.endsWith('.zip')), false)
    assert.equal(plan.publishable.some((name: string) => name.includes('Portable')), false)
    assert.deepEqual(
      plan.assets.map((asset: any) => asset.name).sort(),
      [...requiredAssetNames(VERSION)].sort()
    )
  } finally {
    fixture.cleanup()
  }
})

test('refuses a manifest whose bytes differ from the reviewed digest', () => {
  const fixture = makeFixture()
  try {
    const result = verify(fixture, { expectedManifestSha256: 'f'.repeat(64) })
    assert.equal(result.ok, false)
    assert.ok(result.reasons.includes('manifest_digest_mismatch'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a different repository identity', () => {
  const fixture = makeFixture((manifest) => {
    manifest.repository = { id: 42, fullName: 'someone/else' }
  })
  try {
    const result = verify(fixture)
    assert.ok(result.reasons.includes('repository_id_mismatch'))
    assert.ok(result.reasons.includes('repository_name_mismatch'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a run identity that is not the authorized one', () => {
  const fixture = makeFixture((manifest) => {
    manifest.workflow.runAttempt = 2
    manifest.workflow.runId = '111111'
  })
  try {
    const result = verify(fixture)
    assert.ok(result.reasons.includes('run_id_mismatch'))
    assert.ok(result.reasons.includes('run_attempt_mismatch'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a workflow path that is not the release workflow', () => {
  const fixture = makeFixture((manifest) => {
    manifest.workflow.path = '.github/workflows/other.yml'
  })
  try {
    assert.ok(verify(fixture).reasons.includes('workflow_path_mismatch'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a source commit different from the reviewed revision', () => {
  const fixture = makeFixture((manifest) => {
    manifest.source.commit = 'a'.repeat(40)
  })
  try {
    assert.ok(verify(fixture).reasons.includes('source_commit_mismatch'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses an upstream checkpoint mismatch', () => {
  const fixture = makeFixture((manifest) => {
    manifest.source.upstreamCheckpoint = 'c'.repeat(40)
  })
  try {
    assert.ok(verify(fixture).reasons.includes('upstream_checkpoint_mismatch'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a candidate that is past its retention window', () => {
  const fixture = makeFixture()
  try {
    assert.ok(verify(fixture, { now: '2027-06-01T00:00:00.000Z' }).reasons.includes('candidate_expired'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses an artifact whose bytes differ from the manifest', () => {
  const fixture = makeFixture()
  try {
    writeFileSync(join(fixture.artifacts, 'LICENSE'), Buffer.from('tampered'))
    assert.ok(verify(fixture).reasons.includes('artifact_digest_mismatch:LICENSE'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a missing artifact', () => {
  const fixture = makeFixture()
  try {
    rmSync(join(fixture.artifacts, 'sbom.spdx.json'))
    assert.ok(verify(fixture).reasons.includes('artifact_missing:sbom.spdx.json'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses an unexpected extra file in the artifact set', () => {
  const fixture = makeFixture()
  try {
    writeFileSync(join(fixture.artifacts, 'stray.bin'), Buffer.from('x'))
    assert.ok(verify(fixture).reasons.includes('unexpected_file_in_artifacts:stray.bin'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a duplicate asset name', () => {
  const fixture = makeFixture((manifest) => {
    const duplicate = { ...manifest.assets[0] }
    manifest.assets = [...manifest.assets, duplicate]
  })
  try {
    assert.ok(verify(fixture).reasons.some((reason: string) => reason.startsWith('asset_duplicate:')))
  } finally {
    fixture.cleanup()
  }
})

test('refuses an asset name that could escape the artifact directory', () => {
  const fixture = makeFixture((manifest, files) => {
    manifest.assets = [...manifest.assets, { name: '../escape.exe', format: 'installer', size: 1, sha256: 'a'.repeat(64) }]
    files.push({ name: 'placeholder', bytes: Buffer.from('x') })
  })
  try {
    assert.ok(verify(fixture).reasons.some((reason: string) => reason.startsWith('asset_name_has_separator')))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a distribution format that is not on the allowlist', () => {
  const fixture = makeFixture((manifest, files) => {
    manifest.assets = [...manifest.assets, { name: 'extra.msi', format: 'msi', size: 3, sha256: sha256(Buffer.from('msi')) }]
    manifest.approvals.formats.msi = approval()
    files.push({ name: 'extra.msi', bytes: Buffer.from('msi') })
  })
  try {
    const reasons = verify(fixture).reasons
    assert.ok(reasons.some((reason: string) => reason.startsWith('format_not_allowlisted:')))
    assert.ok(reasons.some((reason: string) => reason.startsWith('asset_format_not_allowlisted:')))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a format whose approval record is incomplete', () => {
  const fixture = makeFixture((manifest) => {
    manifest.approvals.formats.installer = { approved: true, by: '', at: 'not-a-date', reference: '' }
  })
  try {
    const reasons = verify(fixture).reasons
    assert.ok(reasons.includes('format_approval_incomplete:installer'))
    assert.ok(reasons.includes('format_not_approved:installer'))
  } finally {
    fixture.cleanup()
  }
})

test('holds the self-extracting portable until its replacement obligation is demonstrated', () => {
  const fixture = makeFixture((manifest, files) => {
    const bytes = Buffer.from('portable')
    manifest.assets = [...manifest.assets, { name: `EnvHarbor-Community-Portable-${VERSION}.exe`, format: 'portable-exe', size: bytes.length, sha256: sha256(bytes) }]
    manifest.approvals.formats['portable-exe'] = approval()
    files.push({ name: `EnvHarbor-Community-Portable-${VERSION}.exe`, bytes })
  })
  try {
    assert.ok(verify(fixture).reasons.includes('format_held_pending_obligation:portable-exe'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses the canonical extractable ZIP name while its format stays blocked', () => {
  const fixture = makeFixture((manifest, files) => {
    const name = `EnvHarbor-Community-${VERSION}-win64-portable.zip`
    const bytes = Buffer.from('zip-bytes')
    manifest.assets = [...manifest.assets, { name, format: 'zip', size: bytes.length, sha256: sha256(bytes) }]
    manifest.approvals.formats.zip = approval()
    files.push({ name, bytes })
  })
  try {
    const result = verify(fixture)
    assert.ok(result.reasons.includes('format_blocked:zip'))
    assert.equal(result.plan, null)
  } finally {
    fixture.cleanup()
  }
})

test('refuses an approved ZIP under a renamed asset, which is not the same format', () => {
  const fixture = makeFixture((manifest, files) => {
    // Renaming the old archive does not make it policy-approved: the name is unknown, so the
    // asset is not allowlisted and the required required formats still have to be present.
    const name = `EnvHarbor-Community-${VERSION}-win64-extractable.zip`
    const bytes = Buffer.from('renamed-zip')
    manifest.assets = [...manifest.assets, { name, format: 'zip', size: bytes.length, sha256: sha256(bytes) }]
    manifest.approvals.formats.zip = approval()
    files.push({ name, bytes })
  })
  try {
    const reasons = verify(fixture).reasons
    assert.ok(reasons.some((reason: string) => reason.startsWith('asset_format_not_allowlisted:')))
    assert.ok(reasons.some((reason: string) => reason.startsWith('asset_name_not_in_policy:')) || reasons.some((reason: string) => reason.startsWith('asset_format_not_allowlisted:')))
  } finally {
    fixture.cleanup()
  }
})

test('refuses promotion when rights are not cleared', () => {
  const fixture = makeFixture((manifest) => {
    manifest.approvals.rights = { cleared: false, reference: '' }
  })
  try {
    const reasons = verify(fixture).reasons
    assert.ok(reasons.includes('rights_not_cleared'))
    assert.ok(reasons.includes('rights_reference_missing'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses promotion while a material advisory is still open', () => {
  const fixture = makeFixture((manifest) => {
    manifest.approvals.security = { disposition: 'open', openMaterialCount: 2, reference: 'security-review-1' }
  })
  try {
    assert.ok(verify(fixture).reasons.includes('security_disposition_incomplete'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses promotion when the release environment is not demonstrably protected', () => {
  const fixture = makeFixture((manifest) => {
    manifest.approvals.environment = { name: 'release', protected: false, requiredReviewers: 0, observedAt: '' }
  })
  try {
    const reasons = verify(fixture).reasons
    assert.ok(reasons.includes('environment_not_protected'))
    assert.ok(reasons.includes('environment_observation_missing'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses promotion without an explicit owner authorization', () => {
  const fixture = makeFixture((manifest) => {
    manifest.approvals.owner = { authorized: false, reference: '' }
  })
  try {
    const reasons = verify(fixture).reasons
    assert.ok(reasons.includes('owner_authorization_missing'))
    assert.ok(reasons.includes('owner_reference_missing'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a candidate without the required corresponding sources', () => {
  const fixture = makeFixture((manifest) => {
    manifest.assets = manifest.assets.filter(
      (asset: any) => asset.name !== 'EnvHarbor-Community-libvips-8.18.7-source.tar.gz'
    )
  })
  try {
    const reasons = verify(fixture).reasons
    assert.ok(reasons.includes('required_asset_missing:EnvHarbor-Community-libvips-8.18.7-source.tar.gz'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a candidate without the installer', () => {
  const fixture = makeFixture((manifest) => {
    manifest.assets = manifest.assets.filter((asset: any) => asset.format !== 'installer')
  })
  try {
    const reasons = verify(fixture).reasons
    assert.ok(reasons.includes('required_format_missing:installer'))
    assert.ok(reasons.includes(`required_asset_missing:EnvHarbor-Community-Setup-${VERSION}.exe`))
  } finally {
    fixture.cleanup()
  }
})

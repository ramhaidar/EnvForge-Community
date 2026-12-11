import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const here = dirname(fileURLToPath(import.meta.url))
const checker = resolve(here, 'check-upstream-sync.mjs')

const BASE = 'a'.repeat(40)
const TARGET = 'b'.repeat(40)
const CONTENT = 'c'.repeat(40)

type Entry = {
  previousUpstreamCommit: string | null
  targetUpstreamTag: string
  targetUpstreamCommit: string
  integrationMode: string
  integratedAt: string | null
  recordedAt?: string
  envharborVersion: string
  integrationCommits: string[]
  dispositions: {
    accepted: string[]
    equivalent: string[]
    adapted: string[]
    deferred: string[]
    excluded: string[]
  }
  exceptions: string[]
  baselineNote?: string
}

type Exception = {
  id: string
  scope: string
  subject: string
  material: boolean
  reason: string
  disposition: string
  followUp: string
  resolution?: unknown
  inventory?: {
    package: string
    resolvedInTree: string
    upstreamRequests: string
    futureAction: string
    security: { applicable: boolean; patchedIn?: string }
  }[]
  observations?: { package: string; relationToThisDelta: string }[]
}

type Fixture = {
  schemaVersion: number
  upstreamRepository: string
  recordPath?: string
  integratedThrough: {
    tag: string
    commit: string
    integrationMode: string
    integratedAt: string
    envharborVersion: string
    integrationCommits: string[]
  }
  history: Entry[]
  exceptions: Exception[]
}

function record(overrides: Partial<Fixture> = {}): Fixture {
  const baseline = {
    previousUpstreamCommit: null,
    targetUpstreamTag: 'v4.21.1',
    targetUpstreamCommit: BASE,
    integrationMode: 'baseline',
    integratedAt: null,
    recordedAt: '2026-12-11T00:00:00Z',
    envharborVersion: '4.21.1',
    integrationCommits: [],
    dispositions: { accepted: ['inherited history'], equivalent: [], adapted: [], deferred: [], excluded: [] },
    exceptions: []
  }
  const latest = {
    previousUpstreamCommit: BASE,
    targetUpstreamTag: 'v4.21.2',
    targetUpstreamCommit: TARGET,
    integrationMode: 'merge',
    integratedAt: '2026-12-11T06:37:47Z',
    recordedAt: '2026-12-11T06:57:00Z',
    envharborVersion: '4.21.2',
    integrationCommits: [CONTENT],
    dispositions: { accepted: ['upstream release'], equivalent: [], adapted: [], deferred: [], excluded: [] },
    exceptions: []
  }
  return {
    schemaVersion: 1,
    upstreamRepository: 'https://github.com/xpf0000/FlyEnv.git',
    recordPath: 'docs/development/upstream-sync.json',
    integratedThrough: {
      tag: 'v4.21.2',
      commit: TARGET,
      integrationMode: 'merge',
      integratedAt: '2026-12-11T06:37:47Z',
      envharborVersion: '4.21.2',
      integrationCommits: [CONTENT]
    },
    history: [baseline, latest],
    exceptions: [],
    ...overrides
  }
}

async function fixture(value: unknown, packageVersion = '4.21.2', raw?: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'eh-upstream-sync-'))
  await mkdir(join(root, 'docs/development'), { recursive: true })
  await writeFile(join(root, 'docs/development/upstream-sync.json'), raw ?? JSON.stringify(value, null, 2))
  await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'fixture', version: packageVersion }))
  return root
}

function run(root: string | undefined, args: string[] = []) {
  const target = root ? ['--root', root, ...args] : args
  const result = spawnSync(process.execPath, [checker, ...target, '--json'], { encoding: 'utf8' })
  let payload: { errors: string[]; warnings: string[] } = { errors: [], warnings: [] }
  try {
    payload = JSON.parse(result.stdout)
  } catch {
    assert.fail(`checker did not return JSON (code ${result.status}): ${result.stderr}`)
  }
  return { code: result.status, ...payload }
}

function joined(errors: string[]): string {
  return errors.join(' | ')
}

test('the committed record validates against the committed package version', () => {
  const result = run(undefined)
  assert.deepEqual(result.errors, [])
  assert.equal(result.code, 0)
})

test('rejects a missing record', async () => {
  const root = await mkdtemp(join(tmpdir(), 'eh-upstream-sync-'))
  try {
    await writeFile(join(root, 'package.json'), JSON.stringify({ version: '4.21.2' }))
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /docs\/development\/upstream-sync\.json: missing/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects malformed JSON', async () => {
  const root = await fixture(undefined, '4.21.2', '{"schemaVersion": 1,')
  try {
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /not valid JSON/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects an abbreviated upstream commit', async () => {
  const value = record()
  value.history[1].targetUpstreamCommit = BASE.slice(0, 7)
  const root = await fixture(value)
  try {
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /abbreviated commit ID/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects a checkpoint that does not match the latest history entry', async () => {
  const value = record()
  value.integratedThrough.commit = BASE
  const root = await fixture(value)
  try {
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /does not match the latest history entry/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects a version-only bump that leaves the checkpoint behind', async () => {
  const root = await fixture(record(), '4.21.3')
  try {
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /version-only bump/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects the same upstream target recorded twice', async () => {
  const value = record()
  const repeated = JSON.parse(JSON.stringify(value.history[1]))
  repeated.targetUpstreamTag = 'v4.21.3'
  repeated.previousUpstreamCommit = TARGET
  value.history.push(repeated)
  value.integratedThrough.tag = 'v4.21.3'
  const root = await fixture(value, '4.21.3')
  try {
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /already recorded/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects a material exception that would leave the target partially integrated', async () => {
  const value = record()
  value.history[1].dispositions.deferred = ['a material upstream change']
  value.history[1].exceptions = ['material-gap']
  value.exceptions = [
    {
      id: 'material-gap',
      scope: 'v4.21.2',
      subject: 'a material upstream change',
      material: true,
      reason: 'held back',
      disposition: 'deferred',
      followUp: 'integrate it'
    }
  ]
  const root = await fixture(value)
  try {
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /material exception material-gap/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('requires an exception for a deferred change', async () => {
  const value = record()
  value.history[1].dispositions.deferred = ['dependency bumps']
  const root = await fixture(value)
  try {
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /without a deferred exception/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects a non-canonical upstream repository', async () => {
  const root = await fixture(record({ upstreamRepository: 'https://github.com/someone/FlyEnv.git' }))
  try {
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /upstreamRepository/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('requires the requested upstream base tag', async () => {
  const root = await fixture(record())
  try {
    const result = run(root, ['--require-tag', 'v4.21.1'])
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /is not the required upstream base/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('never reports ancestry verified when the commit objects are absent', async () => {
  const root = await fixture(record())
  try {
    spawnSync('git', ['init', '-q'], { cwd: root })
    const result = run(root, ['--verify-git'])
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /not present locally/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the committed dependency exception records its remediation against yarn.lock', () => {
  const root = resolve(here, '..')
  const committed = JSON.parse(readFileSync(join(root, 'docs/development/upstream-sync.json'), 'utf8'))
  const held = committed.exceptions.find((item: { id: string }) => item.id === 'dependency-bumps-deferred')
  assert.ok(held, 'the dependency exception must stay recorded after remediation')
  assert.equal(held.disposition, 'resolved', 'the deferred change landed, so the exception is resolved')
  assert.ok(held.resolution, 'a resolved exception needs the evidence that closed it')

  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const lock = readFileSync(join(root, 'yarn.lock'), 'utf8')
  const lockedVersion = (selector: string) => {
    const block = lock
      .split(/\n\n(?=\S)/)
      .find((item) =>
        item
          .split('\n')[0]
          .replace(/"/g, '')
          .replace(/:$/, '')
          .split(', ')
          .includes(selector)
      )
    assert.ok(block, `${selector}: expected a yarn.lock entry`)
    const pinned = /\n\s+version "([^"]+)"/.exec(block)
    assert.ok(pinned, `${selector}: expected a resolved version`)
    return pinned[1]
  }

  assert.equal(pkg.devDependencies.tar, '^8.0.2')
  assert.equal(pkg.devDependencies.vite, '^6.4.5')
  assert.equal(pkg.engines.node, '^22.17.0 || >=24.2.0')
  assert.equal(lockedVersion('tar@^8.0.2'), '8.1.7')
  assert.equal(lockedVersion('vite@^6.4.5'), '6.4.6')
  assert.equal(lockedVersion('js-yaml@^3.13.1'), '3.15.3')
  assert.equal(lockedVersion('ip-address@^10.2.0'), '10.7.7')

  const recorded = held.resolution.after.map((entry: { resolved: string }) => entry.resolved).join(' ')
  for (const version of ['8.1.7', '6.4.6', '3.15.3', '4.3.3', '10.7.7'])
    assert.match(recorded, new RegExp(version.replace(/\./g, '\\.')), `resolution.after must name ${version}`)
  for (const entry of held.resolution.after) assert.equal(entry.advisories, 0, `${entry.package}: a resolved package carries no advisory`)
  assert.ok(held.resolution.residual.length, 'the remaining exposure is recorded, not dropped')
  const packages = held.inventory.map((entry: { package: string }) => entry.package)
  assert.deepEqual(packages, ['tar', 'vite', 'engines.node'])
  for (const seen of held.observations) assert.ok(seen.relationToThisDelta, `${seen.package}: must state its relation to the delta`)
})

test('rejects a resolved exception with no resolution evidence', async () => {
  const value = record()
  value.history[1].dispositions.deferred = ['dependency bumps']
  value.history[1].exceptions = ['resolved-without-evidence']
  value.exceptions = [
    {
      id: 'resolved-without-evidence',
      scope: 'v4.21.2',
      subject: 'dependency bumps',
      material: false,
      reason: 'held back',
      disposition: 'resolved',
      followUp: 'none'
    }
  ]
  const root = await fixture(value)
  try {
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /resolution: a resolved exception needs/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects a resolved exception whose packages still report advisories', async () => {
  const value = record()
  value.history[1].dispositions.deferred = ['dependency bumps']
  value.history[1].exceptions = ['resolved-with-advisories']
  value.exceptions = [
    {
      id: 'resolved-with-advisories',
      scope: 'v4.21.2',
      subject: 'dependency bumps',
      material: false,
      reason: 'held back',
      disposition: 'resolved',
      followUp: 'none',
      resolution: {
        resolvedAt: '2026-12-11T07:30:00Z',
        audit: 'corepack yarn audit --json',
        after: [{ package: 'tar', resolved: '7.5.24', advisories: 22 }],
        residual: []
      }
    }
  ]
  const root = await fixture(value)
  try {
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /still report advisories, so this cannot be resolved/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects a deferred exception with no inventory', async () => {
  const value = record()
  value.history[1].dispositions.deferred = ['dependency bumps']
  value.history[1].exceptions = ['deferred-without-inventory']
  value.exceptions = [
    {
      id: 'deferred-without-inventory',
      scope: 'v4.21.2',
      subject: 'dependency bumps',
      material: false,
      reason: 'held back',
      disposition: 'deferred',
      followUp: 'take them later'
    }
  ]
  const root = await fixture(value)
  try {
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /inventory: a deferred exception needs/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects an applicable advisory that names no fixed version', async () => {
  const value = record()
  value.history[1].dispositions.deferred = ['dependency bumps']
  value.history[1].exceptions = ['deferred-advisory']
  value.exceptions = [
    {
      id: 'deferred-advisory',
      scope: 'v4.21.2',
      subject: 'dependency bumps',
      material: false,
      reason: 'held back',
      disposition: 'deferred',
      followUp: 'take them later',
      inventory: [
        {
          package: 'tar',
          resolvedInTree: '7.5.22',
          upstreamRequests: '^8.0.2',
          futureAction: 'bump with the lockfile',
          security: { applicable: true }
        }
      ]
    }
  ]
  const root = await fixture(value)
  try {
    const result = run(root)
    assert.equal(result.code, 1)
    assert.match(joined(result.errors), /security\.patchedIn: an applicable advisory needs/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

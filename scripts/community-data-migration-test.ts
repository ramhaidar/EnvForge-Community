import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import test from 'node:test'

import {
  FORBIDDEN_DESTINATION_NAMES,
  LEGACY_ROOT_NAMES,
  MigrationError,
  applyMigration,
  planMigration
} from './community-data-migration'

const sha256 = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')

/** Builds a disposable EnvForge-era community root with the structure the tool expects. */
function makeLegacyRoot(): string {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'envharbor-migration-')))
  const root = join(base, 'EnvForge-Community')
  mkdirSync(join(root, 'config'), { recursive: true })
  mkdirSync(join(root, 'logs'), { recursive: true })
  mkdirSync(join(root, 'server', 'redis'), { recursive: true })
  writeFileSync(join(root, 'config', 'setting.json'), '{"theme":"dark"}', 'utf8')
  writeFileSync(join(root, 'logs', 'app.log'), 'started\n', 'utf8')
  writeFileSync(join(root, 'server', 'redis', 'redis.conf'), 'port 6379\n', 'utf8')
  return root
}

function target(base: string, name = 'EnvHarbor-Community'): string {
  return join(base, name)
}

function baseOf(legacyRoot: string): string {
  return join(legacyRoot, '..')
}

test('a dry run plans the copy and writes nothing', () => {
  const from = makeLegacyRoot()
  const to = target(baseOf(from))
  const plan = planMigration({ from, to, env: {} })
  assert.equal(plan.files.length, 3)
  assert.equal(existsSync(to), false, 'the plan must not create the destination')
  assert.deepEqual(
    plan.files.map((file) => file.relativePath).sort(),
    ['config/setting.json', 'logs/app.log', 'server/redis/redis.conf'].map((p) => p.split('/').join(sep))
  )
})

test('apply copies every byte, verifies it, and leaves the source untouched', () => {
  const from = makeLegacyRoot()
  const to = target(baseOf(from))
  const before = new Map(
    ['config/setting.json', 'logs/app.log', 'server/redis/redis.conf'].map((relative) => [
      relative,
      sha256(join(from, ...relative.split('/')))
    ])
  )

  const plan = planMigration({ from, to, env: {} })
  const result = applyMigration(plan)

  assert.equal(result.copied, 3)
  for (const [relative, expectedHash] of before) {
    assert.equal(sha256(join(to, ...relative.split('/'))), expectedHash)
    assert.equal(sha256(join(from, ...relative.split('/'))), expectedHash, 'source content must not change')
  }

  const manifest = JSON.parse(readFileSync(result.manifestPath, 'utf8'))
  assert.equal(manifest.schema, 'envharbor-data-migration/v1')
  assert.equal(manifest.from, plan.from)
  assert.equal(manifest.to, plan.to)
  assert.equal(manifest.files, 3)
  assert.equal(manifest.entries.length, 3)
  assert.equal(
    manifest.totalBytes,
    ['config/setting.json', 'logs/app.log', 'server/redis/redis.conf'].reduce(
      (sum, relative) => sum + readFileSync(join(from, ...relative.split('/'))).length,
      0
    )
  )
  assert.deepEqual(
    readdirSync(from).sort(),
    ['config', 'logs', 'server'],
    'the source root keeps its original entries only'
  )
})

test('rollback is deleting the copy; the source still plans a second migration', () => {
  const from = makeLegacyRoot()
  const to = target(baseOf(from))
  applyMigration(planMigration({ from, to, env: {} }))
  rmSync(to, { recursive: true, force: true })
  assert.equal(existsSync(to), false)
  const again = planMigration({ from, to, env: {} })
  assert.equal(again.files.length, 3)
})

test('the legacy root names are the only accepted sources', () => {
  assert.deepEqual([...LEGACY_ROOT_NAMES], ['envforge-community', 'envforge-community-data'])
  for (const name of ['EnvHarbor-Community', 'FlyEnv', 'PhpWebStudy', 'documents']) {
    const root = makeLegacyRoot()
    const from = join(baseOf(root), name)
    mkdirSync(join(from, 'config'), { recursive: true })
    writeFileSync(join(from, 'config', 'setting.json'), '{}', 'utf8')
    assert.throws(
      () => planMigration({ from, to: target(baseOf(root)), env: {} }),
      (error: Error) => error instanceof MigrationError && /EnvForge-era community data root/.test(error.message),
      `${name} must be refused as a source`
    )
  }
})

test('official and legacy roots are refused as destinations', () => {
  for (const name of FORBIDDEN_DESTINATION_NAMES) {
    const from = makeLegacyRoot()
    assert.throws(
      () => planMigration({ from, to: target(baseOf(from), name), env: {} }),
      (error: Error) => error instanceof MigrationError && /official or legacy application root/.test(error.message)
    )
  }
})

test('overlapping, nested, identical and relative paths are refused', () => {
  const from = makeLegacyRoot()
  assert.throws(() => planMigration({ from, to: from, env: {} }), /official or legacy application root|same directory/)
  assert.throws(() => planMigration({ from, to: join(from, 'copy'), env: {} }), /must not overlap or nest/)
  assert.throws(() => planMigration({ from: join(from, 'config'), to: target(baseOf(from)), env: {} }), /overlap|EnvForge-era/)
  assert.throws(() => planMigration({ from: 'EnvForge-Community', to: target(baseOf(from)), env: {} }), /absolute path/)
})

test('a populated destination is refused and never merged into', () => {
  const from = makeLegacyRoot()
  const to = target(baseOf(from))
  mkdirSync(to, { recursive: true })
  writeFileSync(join(to, 'keep.txt'), 'existing', 'utf8')
  assert.throws(() => planMigration({ from, to, env: {} }), /not empty/)
  assert.equal(readFileSync(join(to, 'keep.txt'), 'utf8'), 'existing')
})

test('an empty existing destination is accepted', () => {
  const from = makeLegacyRoot()
  const to = target(baseOf(from))
  mkdirSync(to, { recursive: true })
  assert.equal(planMigration({ from, to, env: {} }).files.length, 3)
})

test('a source without any expected data-root entry is refused', () => {
  const from = makeLegacyRoot()
  const bare = join(baseOf(from), 'EnvForge-Community-Data')
  mkdirSync(bare, { recursive: true })
  writeFileSync(join(bare, 'notes.txt'), 'unrelated folder', 'utf8')
  assert.throws(() => planMigration({ from: bare, to: target(baseOf(from)), env: {} }), /does not look like a community data root/)
})

test('an empty source is refused', () => {
  const from = makeLegacyRoot()
  const empty = join(baseOf(from), 'EnvForge-Community-Data')
  mkdirSync(join(empty, 'config'), { recursive: true })
  assert.throws(() => planMigration({ from: empty, to: target(baseOf(from)), env: {} }), /is empty/)
})

test('a configured override root is protected in both directions', () => {
  const from = makeLegacyRoot()
  const override = join(baseOf(from), 'Custom')
  mkdirSync(override, { recursive: true })
  assert.throws(
    () => planMigration({ from, to: join(override, 'nested'), env: { ENVHARBOR_COMMUNITY_DATA_ROOT: override } }),
    /protected root/
  )
  assert.throws(
    () => planMigration({ from, to: override, env: { ENVHARBOR_COMMUNITY_DATA_ROOT: override } }),
    /protected root/
  )
})

test('the tool is developer-only: no application source imports it', () => {
  const source = readFileSync('scripts/community-data-migration.ts', 'utf8')
  assert.match(source, /Dry run by default/)
  assert.match(source, /it copies,\s*\n?\s*\*? ?it never moves|it never moves/)
  for (const appRoot of ['src/main', 'src/render', 'src/shared', 'src/fork']) {
    assert.equal(existsSync(join(appRoot, 'community-data-migration.ts')), false)
  }
})

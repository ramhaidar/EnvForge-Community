import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import test from 'node:test'

import {
  FORBIDDEN_DESTINATION_NAMES,
  INCOMPLETE_MARKER,
  LEGACY_ROOT_NAMES,
  MigrationError,
  PRESERVED_SOURCE_MANIFEST,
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

const WINDOWS = process.platform === 'win32'
const linkType = WINDOWS ? 'junction' : 'dir'

/** Probes whether this host lets an ordinary (non-elevated) process create directory links. */
function canCreateLinks(): boolean {
  const probe = realpathSync(mkdtempSync(join(tmpdir(), 'envharbor-link-probe-')))
  const targetDir = join(probe, 'target')
  mkdirSync(targetDir)
  try {
    symlinkSync(targetDir, join(probe, 'link'), linkType)
    return true
  } catch {
    return false
  } finally {
    rmSync(probe, { recursive: true, force: true })
  }
}

const links = canCreateLinks()

/** A source-shaped root plus an external, protected-looking root with a sentinel. */
function makeLinkedFixture(tag: string): { from: string; base: string; official: string; appData: string } {
  const from = makeLegacyRoot()
  const base = baseOf(from)
  const appData = join(base, `AppData-${tag}`)
  const official = join(appData, 'FlyEnv')
  mkdirSync(official, { recursive: true })
  writeFileSync(join(official, 'official-sentinel.txt'), 'OFFICIAL DATA', 'utf8')
  return { from, base, official, appData }
}

test('a linked entry in the source is refused and the target is never read', { skip: !links }, () => {
  const { from, base, official, appData } = makeLinkedFixture('source-link')
  symlinkSync(official, join(from, 'official-link'), linkType)
  const to = target(base)

  assert.throws(
    () => planMigration({ from, to, env: { APPDATA: appData } }),
    (error: Error) => error instanceof MigrationError && /linked entry in the source root/.test(error.message)
  )
  assert.equal(existsSync(to), false, 'a refused plan writes nothing')
  assert.equal(readFileSync(join(official, 'official-sentinel.txt'), 'utf8'), 'OFFICIAL DATA')
  assert.deepEqual(readdirSync(official), ['official-sentinel.txt'], 'the external root keeps its exact contents')
})

test('a destination under an alias of a protected root is refused', { skip: !links }, () => {
  const { from, base, official, appData } = makeLinkedFixture('destination-alias')
  const alias = join(base, 'alias')
  symlinkSync(official, alias, linkType)

  assert.throws(
    () => planMigration({ from, to: join(alias, 'new-root'), env: { APPDATA: appData } }),
    (error: Error) => error instanceof MigrationError && /protected root/.test(error.message)
  )
  assert.equal(existsSync(join(official, 'new-root')), false, 'nothing is written through the alias')
})

test('a destination that is itself a link is refused', { skip: !links }, () => {
  const { from, base, official, appData } = makeLinkedFixture('destination-link')
  const decoy = join(base, 'decoy')
  mkdirSync(decoy, { recursive: true })
  const link = join(base, 'EnvHarbor-Community-Link')
  symlinkSync(decoy, link, linkType)

  assert.throws(
    () => planMigration({ from, to: link, env: { APPDATA: appData } }),
    (error: Error) => error instanceof MigrationError && /--to is a link/.test(error.message)
  )
  assert.deepEqual(readdirSync(decoy), [], 'the link target is untouched')
  assert.equal(readFileSync(join(official, 'official-sentinel.txt'), 'utf8'), 'OFFICIAL DATA')
})

test('an alias of the source is refused as a nested destination', { skip: !links }, () => {
  const from = makeLegacyRoot()
  const alias = join(baseOf(from), 'source-alias')
  symlinkSync(from, alias, linkType)
  assert.throws(
    () => planMigration({ from, to: join(alias, 'new-root'), env: {} }),
    (error: Error) => error instanceof MigrationError && /must not overlap or nest/.test(error.message)
  )
})

test('a destination populated after planning is refused and keeps its files', () => {
  const from = makeLegacyRoot()
  const to = target(baseOf(from))
  const plan = planMigration({ from, to, env: {} })
  const sourceHash = sha256(join(from, 'config', 'setting.json'))

  mkdirSync(join(to, 'config'), { recursive: true })
  writeFileSync(join(to, 'config', 'setting.json'), 'KEEP ME', 'utf8')

  assert.throws(
    () => applyMigration(plan),
    (error: Error) => error instanceof MigrationError && /no longer empty/.test(error.message)
  )
  assert.equal(readFileSync(join(to, 'config', 'setting.json'), 'utf8'), 'KEEP ME')
  assert.equal(sha256(join(from, 'config', 'setting.json')), sourceHash, 'the source is untouched')
})

test('a destination that appears after planning is refused', () => {
  const from = makeLegacyRoot()
  const to = target(baseOf(from))
  const plan = planMigration({ from, to, env: {} })
  mkdirSync(to, { recursive: true })
  writeFileSync(join(to, 'sentinel.txt'), 'LATE', 'utf8')

  assert.throws(() => applyMigration(plan), /no longer empty/)
  assert.deepEqual(readdirSync(to), ['sentinel.txt'])
})

test('a source file changed after planning is refused before any write', () => {
  const from = makeLegacyRoot()
  const to = target(baseOf(from))
  const plan = planMigration({ from, to, env: {} })
  writeFileSync(join(from, 'logs', 'app.log'), 'started\nrotated\n', 'utf8')

  assert.throws(
    () => applyMigration(plan),
    (error: Error) => error instanceof MigrationError && /source changed since planning/.test(error.message)
  )
  assert.equal(existsSync(to), false, 'nothing is published')
})

test('an interruption removes the owned staging copy and leaves the source intact', () => {
  const from = makeLegacyRoot()
  const base = baseOf(from)
  const to = target(base)
  const plan = planMigration({ from, to, env: {} })
  const before = new Map(
    ['config/setting.json', 'logs/app.log', 'server/redis/redis.conf'].map((relative) => [
      relative,
      sha256(join(from, ...relative.split('/')))
    ])
  )

  assert.throws(
    () =>
      applyMigration(plan, {
        afterFileCopy: (relativePath) => {
          if (relativePath.endsWith('app.log')) throw new Error('simulated interruption')
        }
      }),
    /simulated interruption/
  )
  assert.equal(existsSync(to), false, 'no partial tree is published at the final path')
  assert.deepEqual(
    readdirSync(base).filter((name) => name.startsWith('.envharbor-migration-')),
    [],
    'the staging directory this invocation owned is removed'
  )
  for (const [relative, expectedHash] of before) {
    assert.equal(sha256(join(from, ...relative.split('/'))), expectedHash, 'the source is unchanged')
  }
})

test('an in-place interruption is marked incomplete, never reported as a migration', () => {
  const from = makeLegacyRoot()
  const to = target(baseOf(from))
  mkdirSync(to, { recursive: true })
  const plan = planMigration({ from, to, env: {} })

  assert.throws(
    () =>
      applyMigration(plan, {
        afterFileCopy: (relativePath) => {
          if (relativePath.endsWith('app.log')) throw new Error('simulated interruption')
        }
      }),
    (error: Error) => error instanceof MigrationError && error.message.includes(INCOMPLETE_MARKER)
  )
  assert.equal(existsSync(join(to, INCOMPLETE_MARKER)), true, 'the incomplete copy is explicit on disk')
  assert.equal(existsSync(join(to, 'MIGRATION.json')), false, 'no completion manifest is written')
  assert.deepEqual(readdirSync(from).sort(), ['config', 'logs', 'server'], 'the source keeps its entries only')
})

test('apply publishes exactly the planned set plus the manifest', () => {
  const from = makeLegacyRoot()
  const to = target(baseOf(from))
  applyMigration(planMigration({ from, to, env: {} }))

  assert.deepEqual(readdirSync(to).sort(), ['MIGRATION.json', 'config', 'logs', 'server'])
  const manifest = JSON.parse(readFileSync(join(to, 'MIGRATION.json'), 'utf8'))
  assert.deepEqual(
    manifest.entries.map((entry: { relativePath: string }) => entry.relativePath).sort(),
    ['config/setting.json', 'logs/app.log', 'server/redis/redis.conf'].map((p) => p.split('/').join(sep)).sort()
  )
  assert.equal(existsSync(join(to, INCOMPLETE_MARKER)), false)
})

test('a pre-existing source manifest is preserved, not overwritten', () => {
  const from = makeLegacyRoot()
  const to = target(baseOf(from))
  const sourceManifest = `${JSON.stringify({ schema: 'envharbor-data-migration/v1', files: 1 }, null, 2)}\n`
  writeFileSync(join(from, 'MIGRATION.json'), sourceManifest, 'utf8')

  const plan = planMigration({ from, to, env: {} })
  assert.deepEqual(plan.preservedSourceManifest, { original: 'MIGRATION.json', copiedAs: PRESERVED_SOURCE_MANIFEST })
  const result = applyMigration(plan)

  assert.equal(readFileSync(join(to, PRESERVED_SOURCE_MANIFEST), 'utf8'), sourceManifest, 'the old record survives byte for byte')
  assert.equal(readFileSync(join(from, 'MIGRATION.json'), 'utf8'), sourceManifest, 'the source keeps its own copy')
  const manifest = JSON.parse(readFileSync(result.manifestPath, 'utf8'))
  assert.equal(manifest.preservedSourceManifest.copiedAs, PRESERVED_SOURCE_MANIFEST)
  assert.equal(
    manifest.entries.find((entry: { relativePath: string }) => entry.relativePath === PRESERVED_SOURCE_MANIFEST)
      .preservedFrom,
    'MIGRATION.json'
  )
})

test('a source that already holds both manifest names is refused', () => {
  const from = makeLegacyRoot()
  writeFileSync(join(from, 'MIGRATION.json'), '{}\n', 'utf8')
  writeFileSync(join(from, PRESERVED_SOURCE_MANIFEST), '{}\n', 'utf8')
  assert.throws(
    () => planMigration({ from, to: target(baseOf(from)), env: {} }),
    (error: Error) => error instanceof MigrationError && /rename it/.test(error.message)
  )
})

test('official runtime-root overrides are protected in both directions', () => {
  const from = makeLegacyRoot()
  const base = baseOf(from)
  const official = join(base, 'OfficialRuntime')
  mkdirSync(official, { recursive: true })
  assert.throws(
    () => planMigration({ from, to: join(official, 'nested'), env: { FLYENV_OFFICIAL_DATA_ROOT: official } }),
    /protected root/
  )
  assert.throws(
    () => planMigration({ from, to: target(base), env: { PHPWEBSTUDY_DATA_ROOT: base } }),
    /protected root/
  )
})

test('a linked destination parent that is not protected is copyable through its real path', { skip: !links }, () => {
  const from = makeLegacyRoot()
  const base = baseOf(from)
  const real = join(base, 'real-parent')
  mkdirSync(real, { recursive: true })
  const alias = join(base, 'parent-alias')
  symlinkSync(real, alias, linkType)

  const plan = planMigration({ from, to: join(alias, 'EnvHarbor-Community'), env: {} })
  applyMigration(plan)
  assert.equal(existsSync(join(real, 'EnvHarbor-Community', 'config', 'setting.json')), true)
  assert.equal(lstatSync(join(real, 'EnvHarbor-Community')).isSymbolicLink(), false)
})

test('plugin install state is copied byte for byte and the app re-checks it on scan', () => {
  const from = makeLegacyRoot()
  mkdirSync(join(from, 'plugins', 'demo'), { recursive: true })
  writeFileSync(join(from, 'plugins', 'demo', 'plugin.json'), '{"id":"demo"}', 'utf8')
  writeFileSync(join(from, 'plugins.json'), '{"version":2,"plugins":{}}', 'utf8')
  writeFileSync(join(from, '.plugin-install-secret'), 'enc:fixture-ciphertext', 'utf8')
  const to = target(baseOf(from))

  applyMigration(planMigration({ from, to, env: {} }))
  for (const relative of [join('plugins', 'demo', 'plugin.json'), 'plugins.json', '.plugin-install-secret']) {
    assert.equal(sha256(join(to, relative)), sha256(join(from, relative)), `${relative} is a byte copy`)
  }

  // Source-level invariants the guide relies on: a copy cannot bypass admission because the
  // manager recomputes the install token from the local secret, and a token-less record is
  // never invented in community mode. Behavioural proof is `test:plugin-policy`.
  const manager = readFileSync(join('src', 'main', 'plugins', 'PluginManager.ts'), 'utf8')
  assert.match(manager, /join\(dirname\(this\.statePath\), '\.plugin-install-secret'\)/)
  assert.match(manager, /assertScannedPluginAllowed/)
  assert.match(manager, /state\.installToken !== token/)
  assert.match(manager, /enc:\$\{await protector\.encrypt\(created\)\}/)
  assert.match(manager, /const licensed = this\.legacyState && \(await this\.licenseCheck\(\)\.catch\(\(\) => false\)\)/)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { mkdtemp, mkdir, readFile, rm, writeFile, access } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import PluginManager from '../../src/main/plugins/PluginManager'
import type { FlyEnvPluginCatalogItem } from '../../src/shared/plugin/PluginManifest'

const OFFICIAL_REGISTRY = 'https://official.example/registry.json'
const COMMUNITY_REGISTRY = 'https://community.example/registry.json'
const ARTIFACT_URL = 'https://community.example/community-fixture.zip'

const sevenZip = createRequire(import.meta.url)('7zip-min-electron') as {
  pack(source: string, target: string, callback: (error?: Error | null) => void): void
}

const SECRET = 'migration-fixture-secret'

function manifest(id: string, version = '1.0.0') {
  return {
    apiVersion: 1,
    id,
    name: 'Migration fixture',
    version,
    module: { typeFlag: id, moduleType: 'other', label: 'Migration fixture' },
    entry: { render: 'render/index.mjs', fork: 'fork/index.mjs' }
  }
}

async function writePluginFiles(root: string, id: string, version = '1.0.0') {
  const pluginRoot = path.join(root, 'plugins', id, version)
  await mkdir(path.join(pluginRoot, 'render'), { recursive: true })
  await mkdir(path.join(pluginRoot, 'fork'), { recursive: true })
  const raw = JSON.stringify(manifest(id, version))
  await writeFile(path.join(pluginRoot, 'plugin.json'), raw)
  await writeFile(path.join(pluginRoot, 'render/index.mjs'), 'export default {}')
  await writeFile(path.join(pluginRoot, 'fork/index.mjs'), 'export default {}')
  return { pluginRoot, raw }
}

function tokenFor(id: string, version: string, raw: string) {
  return createHash('sha256').update(`${SECRET}:${id}:${version}:${raw}`).digest('hex')
}

function managerFor(dir: string, licensed: boolean) {
  return new PluginManager({
    pluginsRoot: path.join(dir, 'plugins'),
    statePath: path.join(dir, 'plugins.json'),
    licenseCheck: async () => licensed,
    isPackaged: false
  })
}

/** Version 2 record with a valid install token, as a licensed install writes it. */
async function v2Fixture() {
  const dir = await mkdtemp(path.join(tmpdir(), 'flyenv-plugin-migration-v2-'))
  const { raw } = await writePluginFiles(dir, 'migration-fixture')
  await writeFile(path.join(dir, '.plugin-install-secret'), SECRET)
  const statePath = path.join(dir, 'plugins.json')
  await writeFile(
    statePath,
    JSON.stringify({
      version: 2,
      plugins: {
        'migration-fixture': {
          enabled: true,
          activeVersion: '1.0.0',
          installToken: tokenFor('migration-fixture', '1.0.0', raw)
        }
      },
      sources: []
    })
  )
  return { dir, statePath }
}

/**
 * Legacy version 1 record: plugin files on disk, no install token, no install
 * secret. This is the state a pre-token installation is left in.
 */
async function legacyFixture() {
  const dir = await mkdtemp(path.join(tmpdir(), 'flyenv-plugin-migration-v1-'))
  await writePluginFiles(dir, 'migration-fixture')
  const statePath = path.join(dir, 'plugins.json')
  const state = {
    version: 1,
    plugins: {
      'migration-fixture': { enabled: true, activeVersion: '1.0.0' }
    },
    sources: []
  }
  await writeFile(statePath, JSON.stringify(state))
  return { dir, statePath }
}

let archivePromise: Promise<{ bytes: Buffer; sha256: string }> | undefined

function communityPluginArchive() {
  archivePromise ??= (async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'flyenv-plugin-migration-archive-'))
    const packageRoot = path.join(dir, 'package')
    await mkdir(path.join(packageRoot, 'render'), { recursive: true })
    await mkdir(path.join(packageRoot, 'fork'), { recursive: true })
    await writeFile(
      path.join(packageRoot, 'plugin.json'),
      JSON.stringify(manifest('community-fixture'))
    )
    await writeFile(path.join(packageRoot, 'render/index.mjs'), 'export default {}')
    await writeFile(path.join(packageRoot, 'fork/index.mjs'), 'export default {}')
    const archivePath = path.join(dir, 'community-fixture.flyenv-plugin')
    await new Promise<void>((resolve, reject) =>
      sevenZip.pack(packageRoot, archivePath, (error) => (error ? reject(error) : resolve()))
    )
    const bytes = await readFile(archivePath)
    return { bytes, sha256: createHash('sha256').update(bytes).digest('hex') }
  })()
  return archivePromise
}

test('valid v2 plugin loads without a fresh license', async () => {
  const f = await v2Fixture()
  try {
    const manager = managerFor(f.dir, false)
    const installed = await manager.refresh()
    assert.equal(installed.length, 1)
    assert.equal(installed[0].id, 'migration-fixture')
    assert.deepEqual(manager.getDiagnostics(), [])
  } finally {
    await rm(f.dir, { recursive: true, force: true })
  }
})

test('tampered v2 manifest is still rejected', async () => {
  const f = await v2Fixture()
  try {
    const manifestPath = path.join(f.dir, 'plugins/migration-fixture/1.0.0/plugin.json')
    await writeFile(manifestPath, `${await readFile(manifestPath, 'utf8')} `)
    const manager = managerFor(f.dir, false)
    assert.equal((await manager.refresh()).length, 0, 'token verification must fail closed')
    assert.ok(
      manager.getDiagnostics().some((item) => /install record mismatch/i.test(item.message)),
      'a tampered manifest must be reported as an install record mismatch'
    )
  } finally {
    await rm(f.dir, { recursive: true, force: true })
  }
})

test('legacy v1 plugin without token is not silently activated in community mode', async () => {
  const f = await legacyFixture()
  try {
    const manager = managerFor(f.dir, false)
    const installed = await manager.refresh()
    assert.equal(installed.length, 0, 'tokenless legacy plugins must not activate without a license')
    const messages = manager.getDiagnostics().map((item) => item.message)
    assert.ok(
      messages.some((message) => /reinstall/i.test(message)),
      `a reinstall notice must be surfaced, got: ${JSON.stringify(messages)}`
    )
    assert.ok(
      messages.some((message) => /community/i.test(message) && /license/i.test(message)),
      'the notice must name the trusted community source and official license paths'
    )
  } finally {
    await rm(f.dir, { recursive: true, force: true })
  }
})

test('legacy plugin files and registry state remain intact when migration is refused', async () => {
  const f = await legacyFixture()
  const originalState = await readFile(f.statePath, 'utf8')
  try {
    const manager = managerFor(f.dir, false)
    await manager.refresh()
    assert.equal(await readFile(f.statePath, 'utf8'), originalState, 'state must not be rewritten')
    const saved = JSON.parse(originalState)
    assert.equal(saved.version, 1)
    assert.equal(saved.plugins['migration-fixture'].installToken, undefined)
    await access(path.join(f.dir, 'plugins/migration-fixture/1.0.0/plugin.json'))
    await access(path.join(f.dir, 'plugins/migration-fixture/1.0.0/fork/index.mjs'))
    await assert.rejects(
      access(path.join(f.dir, '.plugin-install-secret')),
      { code: 'ENOENT' },
      'a refused legacy migration must not generate an install secret'
    )
  } finally {
    await rm(f.dir, { recursive: true, force: true })
  }
})

test('reinstalling from a verified community catalog produces a valid install token', async () => {
  const archive = await communityPluginArchive()
  const dir = await mkdtemp(path.join(tmpdir(), 'flyenv-plugin-migration-reinstall-'))
  const statePath = path.join(dir, 'plugins.json')
  await writeFile(
    statePath,
    JSON.stringify({ version: 2, plugins: {}, sources: [COMMUNITY_REGISTRY] })
  )
  const entry: FlyEnvPluginCatalogItem = {
    id: 'community-fixture',
    name: 'Community fixture',
    version: '1.0.0',
    apiVersion: 1,
    license: 'MIT',
    licenseUrl: 'https://example.com/license',
    artifact: { url: ARTIFACT_URL, sha256: archive.sha256 }
  }
  const fetchImpl = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (url === COMMUNITY_REGISTRY) {
      return new Response(JSON.stringify({ schemaVersion: 1, plugins: [entry] }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      })
    }
    if (url === ARTIFACT_URL) return new Response(new Uint8Array(archive.bytes))
    return new Response('missing', { status: 404 })
  }) as typeof fetch
  try {
    const manager = new PluginManager({
      pluginsRoot: path.join(dir, 'plugins'),
      statePath,
      fetchImpl,
      licenseCheck: async () => false,
      officialRegistryUrls: [OFFICIAL_REGISTRY],
      isPackaged: false
    })
    const installed = await manager.install({
      id: 'community-fixture',
      version: '1.0.0',
      apiVersion: 1,
      url: ARTIFACT_URL,
      sha256: archive.sha256,
      source: COMMUNITY_REGISTRY
    })
    assert.equal(installed.id, 'community-fixture')
    assert.equal(installed.enabled, true)
    const saved = JSON.parse(await readFile(statePath, 'utf8'))
    assert.equal(saved.version, 2)
    assert.match(saved.plugins['community-fixture'].installToken, /^[a-f0-9]{64}$/)
    const restarted = managerFor(dir, false)
    const reloaded = await restarted.refresh()
    assert.equal(reloaded.length, 1, 'the fresh install token must verify without a license')
    assert.equal(reloaded[0].id, 'community-fixture')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

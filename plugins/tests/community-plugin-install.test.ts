import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import PluginManager from '../../src/main/plugins/PluginManager'
import type { FlyEnvPluginCatalogItem } from '../../src/shared/plugin/PluginManifest'

const OFFICIAL_REGISTRY = 'https://official.example/registry.json'
const COMMUNITY_REGISTRY = 'https://community.example/registry.json'
const UNREGISTERED_REGISTRY = 'https://unregistered.example/registry.json'
const EXTERNAL_HTTP_REGISTRY = 'http://plugins.example.com/registry.json'
const ARTIFACT_URL = 'https://community.example/community-fixture.zip'
const OFFICIAL_ARTIFACT_URL = 'https://official.example/community-fixture.zip'
const LOOPBACK_REGISTRY = 'http://127.0.0.1:45873/registry.json'
const LOOPBACK_ARTIFACT_URL = 'http://127.0.0.1:45873/community-fixture.zip'

const sevenZip = createRequire(import.meta.url)('7zip-min-electron') as {
  pack(source: string, target: string, callback: (error?: Error | null) => void): void
}

type Archive = { bytes: Buffer; sha256: string }

let archivePromise: Promise<Archive> | undefined

function pluginArchive(): Promise<Archive> {
  archivePromise ??= (async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'flyenv-community-plugin-'))
    const packageRoot = path.join(dir, 'package')
    await mkdir(path.join(packageRoot, 'render'), { recursive: true })
    await mkdir(path.join(packageRoot, 'fork'), { recursive: true })
    await writeFile(
      path.join(packageRoot, 'plugin.json'),
      JSON.stringify({
        apiVersion: 1,
        id: 'community-fixture',
        name: 'Community fixture',
        version: '1.0.0',
        module: { typeFlag: 'community-fixture', moduleType: 'other', label: 'Community fixture' },
        entry: { render: 'render/index.mjs', fork: 'fork/index.mjs' }
      })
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

type SetupOptions = {
  official?: FlyEnvPluginCatalogItem[]
  community?: FlyEnvPluginCatalogItem[]
  unregistered?: FlyEnvPluginCatalogItem[]
  stateSources?: string[]
  license?: () => Promise<boolean>
  isPackaged?: boolean
  artifactUrls?: string[]
  registryOverride?: string
  allowLoopbackSmokeTransport?: boolean
}

async function setup(options: SetupOptions = {}) {
  const archive = await pluginArchive()
  const dir = await mkdtemp(path.join(tmpdir(), 'flyenv-community-install-'))
  const statePath = path.join(dir, 'plugins.json')
  await writeFile(
    statePath,
    JSON.stringify({ version: 2, plugins: {}, sources: options.stateSources ?? [] })
  )
  const registries: Record<string, FlyEnvPluginCatalogItem[] | undefined> = {
    [OFFICIAL_REGISTRY]: options.official,
    [COMMUNITY_REGISTRY]: options.community,
    [UNREGISTERED_REGISTRY]: options.unregistered,
    [EXTERNAL_HTTP_REGISTRY]: options.community,
    [LOOPBACK_REGISTRY]: options.community
  }
  const artifacts = new Set(options.artifactUrls ?? [])
  const calls: string[] = []
  const fetchImpl = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    calls.push(url)
    const plugins = registries[url]
    if (plugins) {
      return new Response(JSON.stringify({ schemaVersion: 1, plugins }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      })
    }
    if (artifacts.has(url)) return new Response(new Uint8Array(archive.bytes))
    return new Response('missing', { status: 404 })
  }) as typeof fetch
  const licenseCalls: number[] = []
  const licenseCheck = async () => {
    licenseCalls.push(Date.now())
    return options.license ? options.license() : false
  }
  const previousRegistry = process.env.FLYENV_PLUGIN_REGISTRY_URL
  if (options.registryOverride) process.env.FLYENV_PLUGIN_REGISTRY_URL = options.registryOverride
  const manager = new PluginManager({
    pluginsRoot: path.join(dir, 'plugins'),
    statePath,
    fetchImpl,
    licenseCheck,
    isPackaged: options.isPackaged ?? false,
    allowLoopbackSmokeTransport: options.allowLoopbackSmokeTransport,
    officialRegistryUrls: options.registryOverride ? [options.registryOverride] : [OFFICIAL_REGISTRY]
  })
  return {
    dir,
    manager,
    calls,
    licenseCalls,
    sha256: archive.sha256,
    cleanup: async () => {
      await rm(dir, { recursive: true, force: true })
      if (options.registryOverride) {
        if (previousRegistry === undefined) delete process.env.FLYENV_PLUGIN_REGISTRY_URL
        else process.env.FLYENV_PLUGIN_REGISTRY_URL = previousRegistry
      }
    }
  }
}

function entry(
  sha256: string,
  overrides: Partial<FlyEnvPluginCatalogItem> = {}
): FlyEnvPluginCatalogItem {
  return {
    id: 'community-fixture',
    name: 'Community fixture',
    version: '1.0.0',
    apiVersion: 1,
    license: 'MIT',
    licenseUrl: 'https://example.com/license',
    artifact: { url: ARTIFACT_URL, sha256 },
    ...overrides
  }
}

test('catalog install only fetches selected registry and rejects official sentinel', async () => {
  const archive = await pluginArchive()
  const f = await setup({
    official: [entry(archive.sha256, {
      artifact: { url: OFFICIAL_ARTIFACT_URL, sha256: archive.sha256 }
    })],
    community: [entry(await pluginArchive().then((a) => a.sha256))],
    stateSources: [COMMUNITY_REGISTRY],
    artifactUrls: [ARTIFACT_URL, OFFICIAL_ARTIFACT_URL]
  })
  try {
    await assert.rejects(f.manager.resolveCatalogInstall({
      id: 'community-fixture', version: '1.0.0', apiVersion: 1,
      url: ARTIFACT_URL, sha256: f.sha256, source: 'official'
    }), /source/i)
    assert.deepEqual(f.calls, [])
    await f.manager.resolveCatalogInstall({
      id: 'community-fixture', version: '1.0.0', apiVersion: 1,
      url: OFFICIAL_ARTIFACT_URL, sha256: f.sha256, source: OFFICIAL_REGISTRY
    })
    assert.deepEqual(f.calls, [OFFICIAL_REGISTRY])
    f.calls.length = 0
    await f.manager.resolveCatalogInstall({
      id: 'community-fixture', version: '1.0.0', apiVersion: 1,
      url: ARTIFACT_URL, sha256: f.sha256, source: COMMUNITY_REGISTRY
    })
    assert.deepEqual(f.calls, [COMMUNITY_REGISTRY])
  } finally { await f.cleanup() }
})

test('community source installs without an official license when the source is registered', async () => {
  const f = await setup({
    community: [entry(await pluginArchive().then((a) => a.sha256))],
    stateSources: [COMMUNITY_REGISTRY],
    artifactUrls: [ARTIFACT_URL]
  })
  try {
    const sha256 = f.sha256
    const installed = await f.manager.install({
      id: 'community-fixture',
      version: '1.0.0',
      apiVersion: 1,
      url: ARTIFACT_URL,
      sha256,
      source: COMMUNITY_REGISTRY
    })
    assert.equal(installed.id, 'community-fixture')
    assert.equal(installed.enabled, true)
    assert.ok(f.calls.includes(ARTIFACT_URL))
    assert.equal(f.licenseCalls.length, 0, 'community installs must not consult the license check')
  } finally {
    await f.cleanup()
  }
})

test('official source install is rejected without an official license', async () => {
  const archive = await pluginArchive()
  const f = await setup({
    official: [
      entry(archive.sha256, { artifact: { url: OFFICIAL_ARTIFACT_URL, sha256: archive.sha256 } })
    ],
    license: async () => false,
    artifactUrls: [OFFICIAL_ARTIFACT_URL]
  })
  try {
    await assert.rejects(
      f.manager.install({
        id: 'community-fixture',
        version: '1.0.0',
        apiVersion: 1,
        url: OFFICIAL_ARTIFACT_URL,
        sha256: archive.sha256,
        source: OFFICIAL_REGISTRY
      }),
      /license/i
    )
    assert.equal(
      f.calls.includes(OFFICIAL_ARTIFACT_URL),
      false,
      'license rejection must happen before the artifact download'
    )
  } finally {
    await f.cleanup()
  }
})

test('official source install succeeds when the injected official license check succeeds', async () => {
  const archive = await pluginArchive()
  const f = await setup({
    official: [
      entry(archive.sha256, { artifact: { url: OFFICIAL_ARTIFACT_URL, sha256: archive.sha256 } })
    ],
    license: async () => true,
    artifactUrls: [OFFICIAL_ARTIFACT_URL]
  })
  try {
    const installed = await f.manager.install({
      id: 'community-fixture',
      version: '1.0.0',
      apiVersion: 1,
      url: OFFICIAL_ARTIFACT_URL,
      sha256: archive.sha256,
      source: OFFICIAL_REGISTRY
    })
    assert.equal(installed.id, 'community-fixture')
    assert.equal(f.licenseCalls.length, 1)
  } finally {
    await f.cleanup()
  }
})

test('unregistered community source is rejected', async () => {
  const archive = await pluginArchive()
  const f = await setup({
    unregistered: [entry(archive.sha256)],
    artifactUrls: [ARTIFACT_URL]
  })
  try {
    await assert.rejects(
      f.manager.install({
        id: 'community-fixture',
        version: '1.0.0',
        apiVersion: 1,
        url: ARTIFACT_URL,
        sha256: archive.sha256,
        source: UNREGISTERED_REGISTRY
      }),
      /registered|source/i
    )
    assert.equal(
      f.calls.includes(UNREGISTERED_REGISTRY),
      false,
      'an unregistered registry must not even be fetched'
    )
  } finally {
    await f.cleanup()
  }
})

test('renderer source label cannot reclassify an official registry entry', async () => {
  const archive = await pluginArchive()
  const f = await setup({
    official: [
      entry(archive.sha256, { artifact: { url: OFFICIAL_ARTIFACT_URL, sha256: archive.sha256 } })
    ],
    license: async () => false,
    artifactUrls: [OFFICIAL_ARTIFACT_URL]
  })
  try {
    await assert.rejects(
      f.manager.install({
        id: 'community-fixture',
        version: '1.0.0',
        apiVersion: 1,
        url: OFFICIAL_ARTIFACT_URL,
        sha256: archive.sha256,
        source: OFFICIAL_REGISTRY
      }),
      /license/i
    )
    assert.equal(f.calls.includes(OFFICIAL_ARTIFACT_URL), false)
  } finally {
    await f.cleanup()
  }
})

test('id, version, artifact URL, and checksum must match the catalog entry', async () => {
  const archive = await pluginArchive()
  const f = await setup({
    community: [entry(archive.sha256)],
    stateSources: [COMMUNITY_REGISTRY],
    artifactUrls: [ARTIFACT_URL]
  })
  try {
    const mismatches = [
      { id: 'other-fixture' },
      { version: '2.0.0' },
      { url: 'https://community.example/other.zip' },
      { sha256: 'b'.repeat(64) }
    ]
    for (const mismatch of mismatches) {
      await assert.rejects(
        f.manager.install({
          id: 'community-fixture',
          version: '1.0.0',
          apiVersion: 1,
          url: ARTIFACT_URL,
          sha256: archive.sha256,
          source: COMMUNITY_REGISTRY,
          ...mismatch
        }),
        /match|not found|catalog/i,
        `mismatched ${JSON.stringify(mismatch)} must be rejected`
      )
    }
    assert.equal(f.calls.includes(ARTIFACT_URL), false)
  } finally {
    await f.cleanup()
  }
})

test('missing community SHA-256 or license metadata is rejected before download', async () => {
  const archive = await pluginArchive()
  const noChecksum = await setup({
    community: [entry(archive.sha256, { artifact: { url: ARTIFACT_URL } })],
    stateSources: [COMMUNITY_REGISTRY],
    artifactUrls: [ARTIFACT_URL]
  })
  try {
    await assert.rejects(
      noChecksum.manager.install({
        id: 'community-fixture',
        version: '1.0.0',
        apiVersion: 1,
        url: ARTIFACT_URL,
        source: COMMUNITY_REGISTRY
      }),
      /sha-?256|checksum/i
    )
    assert.equal(noChecksum.calls.includes(ARTIFACT_URL), false)
  } finally {
    await noChecksum.cleanup()
  }

  const noLicense = await setup({
    community: [entry(archive.sha256, { license: undefined })],
    stateSources: [COMMUNITY_REGISTRY],
    artifactUrls: [ARTIFACT_URL]
  })
  try {
    await assert.rejects(
      noLicense.manager.install({
        id: 'community-fixture',
        version: '1.0.0',
        apiVersion: 1,
        url: ARTIFACT_URL,
        sha256: archive.sha256,
        source: COMMUNITY_REGISTRY
      }),
      /license/i
    )
    assert.equal(noLicense.calls.includes(ARTIFACT_URL), false)
  } finally {
    await noLicense.cleanup()
  }
})

test('external community HTTP registry or artifact URL is rejected', async () => {
  const archive = await pluginArchive()
  const httpRegistry = await setup({
    community: [entry(archive.sha256)],
    stateSources: [EXTERNAL_HTTP_REGISTRY],
    artifactUrls: [ARTIFACT_URL]
  })
  try {
    await assert.rejects(
      httpRegistry.manager.install({
        id: 'community-fixture',
        version: '1.0.0',
        apiVersion: 1,
        url: ARTIFACT_URL,
        sha256: archive.sha256,
        source: EXTERNAL_HTTP_REGISTRY
      }),
      /https/i
    )
  } finally {
    await httpRegistry.cleanup()
  }

  const httpArtifact = await setup({
    community: [
      entry(archive.sha256, {
        artifact: { url: 'http://plugins.example.com/p.zip', sha256: archive.sha256 }
      })
    ],
    stateSources: [COMMUNITY_REGISTRY]
  })
  try {
    await assert.rejects(
      httpArtifact.manager.install({
        id: 'community-fixture',
        version: '1.0.0',
        apiVersion: 1,
        url: 'http://plugins.example.com/p.zip',
        sha256: archive.sha256,
        source: COMMUNITY_REGISTRY
      }),
      /https/i
    )
    assert.equal(httpArtifact.calls.includes('http://plugins.example.com/p.zip'), false)
  } finally {
    await httpArtifact.cleanup()
  }
})

test('development localhost fixtures remain usable in test mode', async () => {
  const archive = await pluginArchive()
  const f = await setup({
    community: [
      entry(archive.sha256, { artifact: { url: LOOPBACK_ARTIFACT_URL, sha256: archive.sha256 } })
    ],
    stateSources: [LOOPBACK_REGISTRY],
    artifactUrls: [LOOPBACK_ARTIFACT_URL],
    allowLoopbackSmokeTransport: true
  })
  try {
    const installed = await f.manager.install({
      id: 'community-fixture',
      version: '1.0.0',
      apiVersion: 1,
      url: LOOPBACK_ARTIFACT_URL,
      sha256: archive.sha256,
      source: LOOPBACK_REGISTRY
    })
    assert.equal(installed.id, 'community-fixture')
  } finally {
    await f.cleanup()
  }
})

test('development registry override from FLYENV_PLUGIN_REGISTRY_URL stays official for the smoke fixture', async () => {
  const archive = await pluginArchive()
  const f = await setup({
    community: [
      {
        id: 'community-fixture',
        name: 'Community fixture',
        version: '1.0.0',
        apiVersion: 1,
        artifact: { url: LOOPBACK_ARTIFACT_URL, sha256: archive.sha256 }
      }
    ],
    registryOverride: LOOPBACK_REGISTRY,
    allowLoopbackSmokeTransport: true,
    license: async () => true,
    artifactUrls: [LOOPBACK_ARTIFACT_URL]
  })
  try {
    const installed = await f.manager.install({
      id: 'community-fixture',
      version: '1.0.0',
      apiVersion: 1,
      url: LOOPBACK_ARTIFACT_URL,
      sha256: archive.sha256,
      source: LOOPBACK_REGISTRY
    })
    assert.equal(installed.id, 'community-fixture')
  } finally {
    await f.cleanup()
  }
})

test('packaged builds reject direct arbitrary URL installs', async () => {
  const archive = await pluginArchive()
  const f = await setup({ isPackaged: true })
  try {
    await assert.rejects(
      f.manager.install({
        id: 'community-fixture',
        version: '1.0.0',
        apiVersion: 1,
        url: ARTIFACT_URL,
        sha256: archive.sha256
      }),
      /packaged|direct|arbitrary/i
    )
    assert.equal(f.calls.includes(ARTIFACT_URL), false)
  } finally {
    await f.cleanup()
  }
})

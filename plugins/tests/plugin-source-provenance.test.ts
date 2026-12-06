import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import PluginManager from '../../src/main/plugins/PluginManager'
import type { FlyEnvPluginCatalogItem } from '../../src/shared/plugin/PluginManifest'

const OFFICIAL = 'https://official.example/registry.json'
const COMMUNITY_A = 'https://community-a.example/registry.json'
const COMMUNITY_B = 'https://community-b.example/registry.json'
const ARTIFACT_OFFICIAL = 'https://official.example/plugin.zip'
const ARTIFACT_A = 'https://community-a.example/plugin.zip'
const ARTIFACT_B = 'https://community-b.example/plugin.zip'
const HASH = 'a'.repeat(64)

function plugin(url: string): FlyEnvPluginCatalogItem {
  return {
    id: 'duplicate-plugin',
    name: 'Duplicate plugin',
    version: '1.0.0',
    apiVersion: 1,
    license: 'MIT',
    artifact: { url, sha256: HASH }
  }
}

function manager(
  registries: Record<string, FlyEnvPluginCatalogItem[] | undefined>,
  calls: string[],
  officialRegistryUrls: string[] = [OFFICIAL]
) {
  return new PluginManager({
    pluginsRoot: 'unused-plugin-root',
    statePath: path.join(tmpdir(), `plugin-source-provenance-${randomUUID()}.json`),
    officialRegistryUrls,
    isPackaged: true,
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      calls.push(url)
      const items = registries[url]
      if (items) {
        return new Response(JSON.stringify({ schemaVersion: 1, plugins: items }), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        })
      }
      return new Response('unavailable', { status: 503 })
    }) as typeof fetch
  })
}

async function stateSources(manager: PluginManager, sources: string[]) {
  for (const source of sources) await manager.addSource(source)
}

function installInput(source: string, url: string) {
  return {
    id: 'duplicate-plugin',
    version: '1.0.0',
    apiVersion: 1,
    url,
    sha256: HASH,
    source
  }
}

test('unavailable official registry fails closed despite an identical community mirror', async () => {
  const calls: string[] = []
  const instance = manager(
    { [COMMUNITY_A]: [plugin(ARTIFACT_A)] },
    calls
  )
  await stateSources(instance, [COMMUNITY_A])
  await assert.rejects(instance.resolveCatalogInstall(installInput(OFFICIAL, ARTIFACT_A)), /503/)
  assert.deepEqual(calls, [OFFICIAL])
  assert.equal(calls.includes(ARTIFACT_A), false)
})

test('unavailable community registry fails without trying another source', async () => {
  const calls: string[] = []
  const instance = manager(
    { [OFFICIAL]: [plugin(ARTIFACT_OFFICIAL)] },
    calls
  )
  await stateSources(instance, [COMMUNITY_A])
  await assert.rejects(instance.resolveCatalogInstall(installInput(COMMUNITY_A, ARTIFACT_A)), /503/)
  assert.deepEqual(calls, [COMMUNITY_A])
  assert.equal(calls.includes(OFFICIAL), false)
})

test('unregistered community source is rejected before any fetch', async () => {
  const calls: string[] = []
  const dir = await mkdtemp(path.join(tmpdir(), 'plugin-source-provenance-'))
  try {
    const statePath = path.join(dir, 'plugins.json')
    await writeFile(statePath, JSON.stringify({ version: 2, plugins: {}, sources: [] }))
    const instance = new PluginManager({
      pluginsRoot: path.join(dir, 'plugins'),
      statePath,
      officialRegistryUrls: [OFFICIAL],
      isPackaged: true,
      fetchImpl: (async (input: RequestInfo | URL) => {
        calls.push(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
        return new Response(JSON.stringify({ schemaVersion: 1, plugins: [plugin(ARTIFACT_A)] }))
      }) as typeof fetch
    })
    await assert.rejects(instance.resolveCatalogInstall(installInput(COMMUNITY_A, ARTIFACT_A)), /registered/i)
    assert.deepEqual(calls, [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('duplicate plugin ID installs only from the explicitly selected source', async () => {
  const calls: string[] = []
  const instance = manager(
    {
      [COMMUNITY_A]: [plugin(ARTIFACT_A)],
      [COMMUNITY_B]: [plugin(ARTIFACT_B)]
    },
    calls
  )
  await stateSources(instance, [COMMUNITY_A, COMMUNITY_B])
  const resolved = await instance.resolveCatalogInstall(installInput(COMMUNITY_B, ARTIFACT_B))
  assert.equal(resolved.sourceUrl, COMMUNITY_B)
  assert.equal(resolved.url, ARTIFACT_B)
  assert.deepEqual(calls, [COMMUNITY_B])
  assert.equal(calls.includes(COMMUNITY_A), false)
  assert.equal(calls.includes(ARTIFACT_A), false)
})

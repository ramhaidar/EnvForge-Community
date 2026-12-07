import assert from 'node:assert/strict'
import { test } from 'node:test'
import PluginManager from '../../src/main/plugins/PluginManager'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

const catalogEntry = (id: string, source: string) => ({
  id, name: id, version: '2.0.0', apiVersion: 1, license: 'MIT',
  artifact: { url: `${source}/plugin.zip`, sha256: 'a'.repeat(64) }
})

async function updateFixture(sources: string[], id: string, sourceUrl?: string, artifactBytes?: Uint8Array) {
  const dir = await mkdtemp(path.join(tmpdir(), 'legacy-update-'))
  const statePath = path.join(dir, 'plugins.json')
  await writeFile(statePath, JSON.stringify({ version: 1, plugins: { [id]: { enabled: false, activeVersion: '1.0.0', ...(sourceUrl ? { sourceUrl } : {}) } }, sources }))
  const requested: string[] = []
  const catalogCalls: string[] = []
  const fetchImpl = async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    requested.push(url)
    if (sources.includes(url)) catalogCalls.push(url)
    const source = sources.find((item) => item === url)
    if (url.endsWith('/plugin.zip') && artifactBytes) return new Response(artifactBytes, { status: 200 })
    return new Response(JSON.stringify({ schemaVersion: 1, plugins: source ? [catalogEntry(id, source)] : [] }), { status: 200 })
  }
  const manager = new PluginManager({ pluginsRoot: path.join(dir, 'plugins'), statePath, fetchImpl, officialRegistryUrls: [], isPackaged: false })
  return { dir, manager, requested, catalogCalls }
}

test('source-less legacy updates reject duplicate catalog provenance', async () => {
  const sources = ['https://one.example/registry.json', 'https://two.example/registry.json']
  const { dir, manager } = await updateFixture(sources, 'ambiguous-plugin')
  try {
    await assert.rejects(manager.update('ambiguous-plugin'), /choose.*source|source selection/i)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('source-less legacy update proceeds from the sole matching catalog URL', async () => {
  const source = 'https://one.example/registry.json'
  const artifact = new Uint8Array([80, 75, 3, 4])
  const { dir, manager, requested, catalogCalls } = await updateFixture([source], 'single-plugin', undefined, artifact)
  try {
    await assert.rejects(manager.update('single-plugin'), /checksum verification failed/i)
    assert.ok(catalogCalls.length >= 1)
    assert.ok(catalogCalls.every((url) => url === source), 'catalog requests use only the exact selected registry URL')
    assert.ok(requested.includes(`${source}/plugin.zip`), 'artifact request stays under that selected registry')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('source-sticky update fetches only the recorded source', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'sticky-update-'))
  const source = 'https://one.example/registry.json'
  const other = 'https://two.example/registry.json'
  const requested: string[] = []
  const statePath = path.join(dir, 'plugins.json')
  await writeFile(statePath, JSON.stringify({ version: 2, plugins: { 'sticky-plugin': { enabled: false, activeVersion: '1.0.0', sourceUrl: source } }, sources: [source, other] }))
  const fetchImpl = async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    requested.push(url)
    return new Response(JSON.stringify({ schemaVersion: 1, plugins: [catalogEntry('sticky-plugin', source)] }), { status: 200 })
  }
  try {
    const manager = new PluginManager({ pluginsRoot: path.join(dir, 'plugins'), statePath, fetchImpl, officialRegistryUrls: [], isPackaged: false })
    await assert.rejects(manager.update('sticky-plugin'), /Plugin download failed|fetch failed|ENOTFOUND|checksum verification failed/i)
    assert.ok(requested.length > 0)
    assert.ok(requested.every((url) => url === source || url === `${source}/plugin.zip`))
    assert.ok(!requested.includes(other))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

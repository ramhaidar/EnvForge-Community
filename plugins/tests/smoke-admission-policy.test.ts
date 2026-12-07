import assert from 'node:assert/strict'
import { test } from 'node:test'
import PluginManager, { createProxiedPluginFetch } from '../../src/main/plugins/PluginManager'
import { admitsPluginRuntimeSmoke } from '../../src/main/plugins/SmokeAdmissionPolicy'

test('smoke admission requires unpackaged app and deliberate invocation', () => {
  assert.equal(admitsPluginRuntimeSmoke({ isPackaged: false, smoke: '1' }), true)
  assert.equal(admitsPluginRuntimeSmoke({ isPackaged: true, smoke: '1' }), false)
  assert.equal(admitsPluginRuntimeSmoke({ isPackaged: false, smoke: undefined }), false)
  const previous = process.env.NODE_ENV
  process.env.NODE_ENV = 'test'
  try {
    assert.equal(admitsPluginRuntimeSmoke({ isPackaged: false, smoke: undefined }), false)
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previous
  }
})

test('packaged startup ignores inherited smoke and registry override', async () => {
  const priorSmoke = process.env.FLYENV_PLUGIN_SMOKE
  const priorRegistry = process.env.FLYENV_PLUGIN_REGISTRY_URL
  const requested: string[] = []
  process.env.FLYENV_PLUGIN_SMOKE = '1'
  process.env.FLYENV_PLUGIN_REGISTRY_URL = 'http://127.0.0.1:43127/fixture.json'
  try {
    const manager = new PluginManager({
      pluginsRoot: 'unused-packaged-smoke-root', statePath: 'unused-packaged-smoke-state.json', isPackaged: true,
      fetchImpl: (async (input: RequestInfo | URL) => {
        requested.push(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
        return new Response('unavailable', { status: 503 })
      }) as typeof fetch
    })
    await assert.rejects(manager.resolveCatalogInstall({
      id: 'runtime-smoke-plugin', version: '1.0.0', apiVersion: 1,
      url: 'http://127.0.0.1:43127/plugin.zip', sha256: 'a'.repeat(64), source: 'http://127.0.0.1:43127/fixture.json'
    }), /HTTPS|secure/i)
    await assert.rejects(manager.resolveCatalogInstall({
      id: 'runtime-smoke-plugin', version: '1.0.0', apiVersion: 1,
      url: 'https://artifact.example/plugin.zip', sha256: 'a'.repeat(64), source: 'http://127.0.0.1:43127/fixture.json'
    }), /HTTPS|secure/i)
    assert.deepEqual(requested, [])
    assert.deepEqual(await manager.listCatalog(), [])
    assert.deepEqual(requested, ['https://oss.macphpstudy.com/plugins/registry.json'])
    const request = (async () => { throw new Error('request must not run') }) as never
    await assert.rejects(createProxiedPluginFetch(true, request)('http://127.0.0.1:43127/fixture.json'), /HTTPS/i)
    assert.equal(admitsPluginRuntimeSmoke({ isPackaged: true, smoke: process.env.FLYENV_PLUGIN_SMOKE }), false)
  } finally {
    if (priorSmoke === undefined) delete process.env.FLYENV_PLUGIN_SMOKE
    else process.env.FLYENV_PLUGIN_SMOKE = priorSmoke
    if (priorRegistry === undefined) delete process.env.FLYENV_PLUGIN_REGISTRY_URL
    else process.env.FLYENV_PLUGIN_REGISTRY_URL = priorRegistry
  }
})


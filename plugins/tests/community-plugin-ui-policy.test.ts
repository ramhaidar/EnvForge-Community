import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  assertCommunityRegistryUrl,
  findPluginCatalogConflicts,
  pluginCatalogItemKey,
  requiresCommunityPluginAcknowledgement,
  resolvePluginInstallRoute,
  type FlyEnvPluginCatalogItem
} from '../../src/shared/plugin/PluginManifest'

const SHA256 = 'a'.repeat(64)

const catalogItem = (
  overrides: Partial<FlyEnvPluginCatalogItem> = {}
): FlyEnvPluginCatalogItem => ({
  id: 'sample-plugin',
  name: 'Sample plugin',
  version: '1.0.0',
  artifact: { url: 'https://plugins.example.com/sample-plugin.zip', sha256: SHA256 },
  license: 'MIT',
  licenseUrl: 'https://plugins.example.com/license',
  source: 'https://plugins.example.com/registry.json',
  official: false,
  ...overrides
})

const root = join(import.meta.dirname, '..', '..')
const read = (relativePath: string) => readFileSync(join(root, relativePath), 'utf8')

test('community install does not route to official license page', () => {
  const item = catalogItem({ official: false })
  assert.equal(resolvePluginInstallRoute(item, false), 'community-install')
  assert.equal(resolvePluginInstallRoute(item, true), 'community-install')
})

test('official install still routes to optional official-license flow when unlicensed', () => {
  const item = catalogItem({
    official: true,
    source: 'https://oss.macphpstudy.com/plugins/registry.json'
  })
  assert.equal(resolvePluginInstallRoute(item, false), 'official-license')
  assert.equal(resolvePluginInstallRoute(item, true), 'official-install')
})

test('third-party source acknowledgement is required before community install', () => {
  const item = catalogItem({ source: 'https://plugins.example.com/registry.json' })
  assert.equal(requiresCommunityPluginAcknowledgement(item, new Set()), true)
  assert.equal(requiresCommunityPluginAcknowledgement(item, [item.source!]), false)
  assert.equal(
    requiresCommunityPluginAcknowledgement(
      catalogItem({ official: true, source: 'https://oss.macphpstudy.com/plugins/registry.json' }),
      new Set()
    ),
    false
  )
})

test('source URL must be HTTPS in production', () => {
  assert.equal(
    assertCommunityRegistryUrl('https://plugins.example.com/registry.json'),
    'https://plugins.example.com/registry.json'
  )
  assert.throws(
    () => assertCommunityRegistryUrl('http://plugins.example.com/registry.json'),
    /HTTPS/
  )
  assert.throws(() => assertCommunityRegistryUrl('http://127.0.0.1:45873/registry.json'), /HTTPS/)
  assert.equal(
    assertCommunityRegistryUrl('http://127.0.0.1:45873/registry.json', { allowLoopbackHttp: true }),
    'http://127.0.0.1:45873/registry.json'
  )
  assert.throws(() => assertCommunityRegistryUrl('file:///tmp/registry.json'), /HTTPS/)
})

test('duplicate plugin IDs across sources are surfaced as conflicts', () => {
  const conflicts = findPluginCatalogConflicts([
    catalogItem({ id: 'dup', source: 'https://b.example/registry.json' }),
    catalogItem({ id: 'dup', source: 'https://a.example/registry.json' }),
    catalogItem({ id: 'unique', source: 'https://a.example/registry.json' })
  ])
  assert.deepEqual(conflicts, [
    { id: 'dup', sources: ['https://a.example/registry.json', 'https://b.example/registry.json'] }
  ])
  // Deterministic regardless of input order.
  assert.deepEqual(
    findPluginCatalogConflicts([
      catalogItem({ id: 'dup', source: 'https://a.example/registry.json' }),
      catalogItem({ id: 'dup', source: 'https://b.example/registry.json' })
    ]),
    conflicts
  )
})

test('catalog item key includes source identity', () => {
  const first = catalogItem({ source: 'https://a.example/registry.json' })
  const second = catalogItem({ source: 'https://b.example/registry.json' })
  assert.notEqual(pluginCatalogItemKey(first), pluginCatalogItemKey(second))
  assert.equal(pluginCatalogItemKey(first), 'https://a.example/registry.json::sample-plugin')
})

test('license action revalidates URLs immediately before opening externally', () => {
  const view = read('src/render/components/Setup/Plugins/index.vue')
  assert.match(view, /const openLicense[\s\S]*?new URL\(url\)[\s\S]*?shell\.openExternal\(validatedUrl\)/)
  assert.match(view, /show an error|ElMessage\.error/)
})

test('plugin market defaults to the community catalog and gates only official entries', () => {
  const view = read('src/render/components/Setup/Plugins/index.vue')
  const controller = read('src/render/components/Setup/Plugins/controller.ts')
  assert.match(view, /const tab = ref\('community'\)/)
  assert.match(view, /resolvePluginInstallRoute\(item, licensed\.value\)/)
  assert.match(view, /requiresCommunityPluginAcknowledgement\(/)
  assert.match(view, /:key="pluginCatalogItemKey\(item\)"/)
  assert.match(view, /addSource\(url, \{ allowLoopbackHttp: import\.meta\.env\.DEV \}\)/)
  assert.doesNotMatch(view, /if \(!licensed\.value\) \{/)
  assert.match(controller, /assertCommunityRegistryUrl/)
  assert.doesNotMatch(controller, /!licensed\.value/)
})

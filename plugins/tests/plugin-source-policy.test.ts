import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  OFFICIAL_PLUGIN_REGISTRY_URLS,
  normalizePluginSourceUrl,
  classifyPluginSource,
  canInstallFromPluginSource,
  isCommunityCatalogEntryInstallable,
  assertCommunityCatalogEntryInstallable
} from '../../src/main/plugins/PluginSourcePolicy'
import { validatePluginCatalog, type FlyEnvPluginCatalogItem } from '../../src/shared/plugin/PluginManifest'

const SHA256 = 'a'.repeat(64)

const communityEntry = (overrides: Partial<FlyEnvPluginCatalogItem> = {}): FlyEnvPluginCatalogItem => ({
  id: 'community-fixture',
  name: 'Community fixture',
  version: '1.0.0',
  license: 'MIT',
  licenseUrl: 'https://example.com/license',
  artifact: { url: 'https://example.com/community-fixture.zip', sha256: SHA256 },
  ...overrides
})

test('known official registry URLs classify as official', () => {
  for (const registryUrl of OFFICIAL_PLUGIN_REGISTRY_URLS) {
    assert.equal(classifyPluginSource(registryUrl), 'official')
  }
  // Trailing slash and host casing do not make a known official registry community.
  assert.equal(
    classifyPluginSource('https://OSS.macphpstudy.com/plugins/registry.json/'),
    'official'
  )
})

test('user-added registry URLs classify as community', () => {
  assert.equal(classifyPluginSource('https://plugins.example.com/registry.json'), 'community')
  assert.equal(classifyPluginSource('https://raw.githubusercontent.com/someone/fork/master/registry.json'), 'community')
  assert.equal(classifyPluginSource('https://oss.macphpstudy.com.evil.example/plugins/registry.json'), 'community')
  assert.equal(classifyPluginSource('https://raw.githubusercontent.com/xpf0000/FlyEnv/master/plugins/registry.json?ref=main'), 'official')
  assert.equal(classifyPluginSource('https://raw.githubusercontent.com/xpf0000/FlyEnv/master/plugins/registry.json#mirror'), 'official')
  assert.equal(classifyPluginSource('https://raw.githubusercontent.com/xpf0000/FlyEnv/master/plugins/other.json'), 'community')
  assert.equal(classifyPluginSource('https://raw.githubusercontent.com.evil/xpf0000/FlyEnv/master/plugins/registry.json'), 'community')
  assert.equal(classifyPluginSource('https://user:pass@oss.macphpstudy.com/plugins/registry.json'), 'community')
  assert.equal(classifyPluginSource('http://oss.macphpstudy.com/plugins/registry.json'), 'community')
})

test('exact registered source identity preserves meaningful query and ignores fragments', () => {
  assert.equal(normalizePluginSourceUrl('https://plugins.example/registry.json?channel=a#one'), 'https://plugins.example/registry.json?channel=a')
  assert.notEqual(
    normalizePluginSourceUrl('https://plugins.example/registry.json?channel=a'),
    normalizePluginSourceUrl('https://plugins.example/registry.json?channel=b')
  )
  assert.equal(normalizePluginSourceUrl('https://user:pass@plugins.example/registry.json'), undefined)
  assert.equal(normalizePluginSourceUrl('file:///plugins/registry.json'), undefined)
  assert.equal(normalizePluginSourceUrl('http://localhost:80/registry.json'), 'http://localhost/registry.json')
  assert.equal(normalizePluginSourceUrl('https://PLUGINS.example:443/registry.json'), 'https://plugins.example/registry.json')
})

test('explicit official override list is honored and does not leak into defaults', () => {
  const override = ['https://localhost:4444/registry.json']
  assert.equal(classifyPluginSource(override[0], override), 'official')
  assert.equal(classifyPluginSource(override[0]), 'community')
})

test('official source requires valid official license', () => {
  assert.equal(canInstallFromPluginSource('official', true), true)
  assert.equal(canInstallFromPluginSource('official', false), false)
})

test('community source does not require official license', () => {
  assert.equal(canInstallFromPluginSource('community', false), true)
  assert.equal(canInstallFromPluginSource('community', true), true)
})

test('community catalog entry with license metadata and SHA-256 is installable', () => {
  assert.equal(isCommunityCatalogEntryInstallable(communityEntry()), true)
  assert.doesNotThrow(() => assertCommunityCatalogEntryInstallable(communityEntry()))
})

test('community catalog entry without license metadata is not installable', () => {
  const missingLicense = communityEntry({ license: undefined })
  assert.equal(isCommunityCatalogEntryInstallable(missingLicense), false)
  assert.throws(() => assertCommunityCatalogEntryInstallable(missingLicense), /license/i)

  const blankLicense = communityEntry({ license: '   ' })
  assert.equal(isCommunityCatalogEntryInstallable(blankLicense), false)
})

test('community catalog entry without a valid SHA-256 is not installable', () => {
  assert.equal(
    isCommunityCatalogEntryInstallable(communityEntry({ artifact: { url: 'https://example.com/p.zip' } })),
    false
  )
  assert.equal(
    isCommunityCatalogEntryInstallable(
      communityEntry({ artifact: { url: 'https://example.com/p.zip', sha256: 'not-a-sha' } })
    ),
    false
  )
  assert.equal(
    isCommunityCatalogEntryInstallable(
      communityEntry({ artifact: { url: 'https://example.com/p.zip', sha256: 'b'.repeat(64) } })
    ),
    true
  )
})

test('community catalog entry allows absent license URL and rejects invalid URLs', () => {
  assert.equal(isCommunityCatalogEntryInstallable(communityEntry({ licenseUrl: undefined })), true)
  for (const licenseUrl of [
    'http://example.com/license',
    'not a URL',
    'https://user:password@example.com/license'
  ]) {
    assert.equal(isCommunityCatalogEntryInstallable(communityEntry({ licenseUrl })), false, licenseUrl)
  }
  assert.equal(isCommunityCatalogEntryInstallable(communityEntry({ licenseUrl: 'https://example.com/license' })), true)
})

test('legacy official catalog without license fields remains parseable', () => {
  const catalog = validatePluginCatalog({
    schemaVersion: 1,
    plugins: [
      {
        apiVersion: 1,
        id: 'legacy-official',
        name: 'Legacy official',
        version: '1.0.0',
        artifact: { url: 'https://oss.macphpstudy.com/plugins/legacy-official.zip', sha256: SHA256 }
      }
    ]
  })
  assert.equal(catalog.plugins.length, 1)
  assert.equal(catalog.plugins[0].license, undefined)
  assert.equal(catalog.plugins[0].licenseUrl, undefined)
})

test('catalog with license metadata parses and preserves both fields', () => {
  const catalog = validatePluginCatalog({ plugins: [communityEntry()] })
  assert.equal(catalog.plugins[0].license, 'MIT')
  assert.equal(catalog.plugins[0].licenseUrl, 'https://example.com/license')
})

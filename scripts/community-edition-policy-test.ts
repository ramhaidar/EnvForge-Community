import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')

test('all community local features are enabled without license state', async () => {
  const mod = await import('../src/shared/community-edition-policy')
  const expectedFeatures = [
    'sites',
    'language-projects',
    'cron-jobs',
    'cloudflare-tunnels',
    'startup-groups',
    'custom-modules',
    'code-library',
    'ollama-chat',
    'image-compression',
    'screenshot'
  ] as const

  assert.deepEqual(mod.COMMUNITY_LOCAL_FEATURES, expectedFeatures)
  for (const feature of expectedFeatures) {
    assert.equal(mod.isCommunityLocalFeatureEnabled(feature), true)
  }
})

test('policy module does not read Pinia, global.Server.Licenses, machine ID, or network state', () => {
  const source = readFileSync(join(root, 'src/shared/community-edition-policy.ts'), 'utf8')
  assert.doesNotMatch(source, /SetupStore|pinia|global\.Server|Licenses|machineId|fetch|axios|http/)
})

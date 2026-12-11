import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const source = (path: string) => readFileSync(join(root, path), 'utf8')

test('community updater policy blocks persisted, default, manual and direct Fork checks', async () => {
  const policy = await import('../src/shared/build-edition')
  assert.equal(policy.isCommunityEdition(), true)
  assert.equal(policy.shouldCheckForUpdates(), false)
  assert.equal(policy.shouldCheckForUpdates(true), false)
  assert.equal(policy.shouldCheckForUpdates(false), false)

  const fork = source('src/fork/module/App/index.ts')
  const guard = fork.indexOf('if (!shouldCheckForUpdates())')
  const request = fork.indexOf('await axios({', fork.indexOf('checkAppVersionUpdate()'))
  assert.ok(guard >= 0 && guard < request)
  assert.match(fork.slice(guard, request), /resolve\(/)
})

test('renderer never sends updater IPC in community mode and About identifies community attribution', () => {
  const store = source('src/render/store/app.ts')
  assert.match(store, /shouldCheckForUpdates\([^)]*\)/)
  const about = source('src/render/components/About/index.vue')
  assert.match(about, /EnvHarbor Community/)
  assert.match(about, /based on FlyEnv/i)
  assert.doesNotMatch(about, /flyenv\.com|github\.com\/xpf0000\/FlyEnv|checkUpdate\(/i)
  const auto = source('src/render/components/Setup/AutoUpdate/index.vue')
  assert.match(auto, /community|separately/i)
})

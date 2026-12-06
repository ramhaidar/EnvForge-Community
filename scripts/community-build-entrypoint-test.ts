import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')

test('all Windows build entrypoints refuse official identity for community source', async () => {
  const pkg = JSON.parse(read('package.json'))
  assert.match(pkg.scripts['build:win'], /build:win:community/)
  assert.match(read('scripts/app-builder-win-local.ts'), /community/i)
  const community = await import('../configs/electron-builder.win.community')
  assert.equal(community.default.productName, 'EnvForge Community')
  assert.notEqual(community.default.executableName, 'FlyEnv')
  assert.notEqual(community.default.appId, 'phpstudy.xpfme.com')
})

test('Windows CI refuses to package or upload modified community source as FlyEnv', () => {
  const workflow = read('.github/workflows/windows-version-build.yml')
  assert.match(workflow, /Community fork cannot use the official FlyEnv release workflow/)
  assert.match(workflow, /if:\s+false/)
})

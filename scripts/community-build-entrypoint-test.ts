import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')

test('all Windows build entrypoints refuse official identity for community source', async () => {
  const pkg = JSON.parse(read('package.json'))
  assert.match(pkg.scripts['build:win'], /build:win:community/)
  assert.match(read('scripts/app-builder-win-local.ts'), /community/i)
  const community = await import('../configs/electron-builder.win.community')
  assert.equal(community.default.productName, 'EnvHarbor Community')
  assert.notEqual(community.default.executableName, 'FlyEnv')
  assert.notEqual(community.default.appId, 'phpstudy.xpfme.com')
})

test('no official FlyEnv release workflow remains, and community release stays manual', () => {
  // The upstream Windows/macOS/Linux release workflows were removed: they packaged
  // official FlyEnv artifacts and depended on upstream signing and secrets. The guard
  // that they refused community source is therefore obsolete; what must hold now is
  // that no such workflow exists and that releasing is manual and gated.
  for (const removed of [
    '.github/workflows/windows-version-build.yml',
    '.github/workflows/macos-version-build.yml',
    '.github/workflows/linux-version-build.yml'
  ]) {
    assert.equal(existsSync(join(root, removed)), false, `${removed} must stay deleted`)
  }
  const release = read('.github/workflows/community-release.yml')
  assert.match(release, /^\s*workflow_dispatch:/m)
  assert.doesNotMatch(release, /^\s*push:/m)
  assert.match(release, /environment:\s*release/)
  assert.match(release, /required_reviewers/)
})

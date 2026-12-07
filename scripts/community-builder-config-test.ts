import test from 'node:test'
import assert from 'node:assert/strict'

test('community Windows build config uses a distinct app identity', async () => {
  const { default: communityConfig } = await import('../configs/electron-builder.win.community')

  assert.equal(communityConfig.productName, 'EnvForge Community')
  assert.equal(communityConfig.executableName, 'EnvForge')
  assert.equal(communityConfig.appId, 'org.envforge.community')
  assert.equal(communityConfig.directories?.output, 'release-community')
  assert.equal(communityConfig.nsis?.artifactName, 'EnvForge-Community-Setup-${version}.${ext}')
  assert.equal(communityConfig.portable?.artifactName, 'EnvForge-Community-Portable-${version}.${ext}')
  assert.deepEqual(communityConfig.win?.target, [
    { target: 'nsis', arch: ['x64'] },
    { target: 'portable', arch: ['x64'] }
  ])
  assert.deepEqual(communityConfig.publish, [])
})

test('Windows community build entrypoint never selects official product identity', async () => {
  const { default: communityConfig } = await import('../configs/electron-builder.win.community')

  assert.equal(communityConfig.productName, 'EnvForge Community')
  assert.equal(communityConfig.executableName, 'EnvForge')
  assert.equal(communityConfig.appId, 'org.envforge.community')
  assert.equal(communityConfig.directories?.output, 'release-community')
  assert.notEqual(communityConfig.productName, 'FlyEnv')
  assert.notEqual(communityConfig.appId, 'phpstudy.xpfme.com')
})

test('Windows community build target selector supports nsis, portable, and combined targets', async () => {
  const { resolveCommunityWinTargets } = await import('./app-builder-win-community')
  assert.deepEqual(resolveCommunityWinTargets([], {}), ['nsis', 'portable'])
  assert.deepEqual(resolveCommunityWinTargets(['--target=nsis'], {}), ['nsis'])
  assert.deepEqual(resolveCommunityWinTargets(['--target=portable'], {}), ['portable'])
  assert.deepEqual(resolveCommunityWinTargets(['--target=all'], {}), ['nsis', 'portable'])
  assert.deepEqual(resolveCommunityWinTargets([], { ENVFORGE_WIN_TARGET: 'portable' }), ['portable'])
  assert.throws(() => resolveCommunityWinTargets(['--target=dmg'], {}), /Unsupported Windows community target/)
})

import test from 'node:test'
import assert from 'node:assert/strict'

test('community Windows build config uses a distinct app identity', async () => {
  const { default: communityConfig } = await import('../configs/electron-builder.win.community')

  assert.equal(communityConfig.productName, 'EnvForge Community')
  assert.equal(communityConfig.executableName, 'EnvForge')
  assert.equal(communityConfig.appId, 'org.envforge.community')
  assert.equal(communityConfig.directories?.output, 'release-community')
  assert.equal(communityConfig.nsis?.artifactName, 'EnvForge-Community-Setup-${version}.${ext}')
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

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

test('official Windows build config keeps its identity', async () => {
  const { default: officialConfig } = await import('../configs/electron-builder.win')

  assert.equal(officialConfig.productName, 'FlyEnv')
  assert.equal(officialConfig.executableName, 'FlyEnv')
  assert.equal(officialConfig.appId, 'phpstudy.xpfme.com')
  assert.equal(officialConfig.directories?.output, 'release')
  assert.equal(officialConfig.artifactName, 'FlyEnv-Setup-${version}.${ext}')
  assert.equal(officialConfig.win?.artifactName, 'FlyEnv-Setup-${version}.${ext}')
})

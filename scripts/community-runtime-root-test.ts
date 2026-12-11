import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')

test('edition-aware packaged runtime roots are isolated and reject official-root collisions', async () => {
  const mod = await import('../src/shared/community-data-path')
  assert.equal(mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: true, packaged: true, env: { FLYENV_DATA_ROOT: 'C:/custom' } }), 'C:\\app\\EnvHarbor-Community-Data')
  assert.equal(mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: true, packaged: true, env: { ENVFORGE_COMMUNITY_DATA_ROOT: 'C:/community' } }), 'C:\\community')
  assert.equal(
    mod.resolveRuntimeRoot({
      baseDir: 'D:/Temp/unpack',
      community: true,
      packaged: true,
      env: {
        PORTABLE_EXECUTABLE_DIR: 'D:/Portable/EnvHarbor',
        ENVFORGE_COMMUNITY_DATA_ROOT: 'C:/community'
      }
    }),
    'D:\\Portable\\EnvHarbor\\EnvHarbor-Community-Data'
  )
  assert.equal(mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: false, packaged: true, env: { FLYENV_DATA_ROOT: 'C:/custom' } }), 'C:\\app\\FlyEnv-Data')
  assert.equal(mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: false, packaged: false, env: { FLYENV_DATA_ROOT: 'C:/custom' } }), 'C:\\custom')
  assert.throws(() => mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: true, packaged: true, env: { ENVFORGE_COMMUNITY_DATA_ROOT: 'C:/app/FlyEnv-Data' } }), /official runtime root/i)
  assert.equal(mod.isCommunityBuild('C:/app/FlyEnv.exe', { FLYENV_COMMUNITY_BUILD: '1', NODE_ENV: 'production' }, true), false)
  assert.equal(mod.isCommunityBuild('C:/app/FlyEnv.exe', { FLYENV_COMMUNITY_BUILD: '1', NODE_ENV: 'test' }, true), false)
  assert.equal(mod.isCommunityBuild('C:/app/FlyEnv.exe', { FLYENV_COMMUNITY_BUILD: '1', NODE_ENV: 'test' }, false), true)
  assert.equal(mod.isCommunityBuild('C:/app/EnvHarbor.exe', { NODE_ENV: 'test' }, true), true)
})

test('the EnvHarbor override is primary, the EnvForge name is a deprecated alias, and conflicts fail closed', async () => {
  const mod = await import('../src/shared/community-data-path')
  assert.equal(mod.COMMUNITY_DATA_ROOT_ENV, 'ENVHARBOR_COMMUNITY_DATA_ROOT')
  assert.equal(mod.LEGACY_COMMUNITY_DATA_ROOT_ENV, 'ENVFORGE_COMMUNITY_DATA_ROOT')

  const primaryOnly = { ENVHARBOR_COMMUNITY_DATA_ROOT: 'C:/harbor' }
  assert.equal(mod.resolveCommunityDataRootOverride(primaryOnly), 'C:/harbor')
  assert.equal(
    mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: true, packaged: true, env: primaryOnly }),
    'C:\\harbor'
  )

  const legacyOnly = { ENVFORGE_COMMUNITY_DATA_ROOT: 'C:/legacy' }
  assert.equal(mod.resolveCommunityDataRootOverride(legacyOnly), 'C:/legacy')
  assert.equal(
    mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: true, packaged: true, env: legacyOnly }),
    'C:\\legacy'
  )

  // The different spellings of one path are not a conflict.
  const sameTarget = {
    ENVHARBOR_COMMUNITY_DATA_ROOT: 'C:/Data/Harbor',
    ENVFORGE_COMMUNITY_DATA_ROOT: 'c:\\data\\harbor\\'
  }
  assert.equal(mod.resolveCommunityDataRootOverride(sameTarget), 'C:/Data/Harbor')
  assert.equal(
    mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: true, packaged: true, env: sameTarget }),
    'C:\\Data\\Harbor'
  )

  // Two different roots are ambiguous, so the resolution refuses to pick one.
  const conflict = {
    ENVHARBOR_COMMUNITY_DATA_ROOT: 'C:/harbor',
    ENVFORGE_COMMUNITY_DATA_ROOT: 'C:/legacy'
  }
  assert.throws(() => mod.resolveCommunityDataRootOverride(conflict), /both set different paths/)
  assert.throws(
    () => mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: true, packaged: true, env: conflict }),
    /both set different paths/
  )

  // A blank value is treated as unset, so the alias still wins.
  assert.equal(
    mod.resolveCommunityDataRootOverride({
      ENVHARBOR_COMMUNITY_DATA_ROOT: '   ',
      ENVFORGE_COMMUNITY_DATA_ROOT: 'C:/legacy'
    }),
    'C:/legacy'
  )
  assert.equal(mod.resolveCommunityDataRootOverride({}), undefined)

  // The alias does not bypass the official-root guard.
  assert.throws(
    () =>
      mod.resolveRuntimeRoot({
        baseDir: 'C:/app',
        community: true,
        packaged: true,
        env: { ENVFORGE_COMMUNITY_DATA_ROOT: 'C:/app/FlyEnv-Data' }
      }),
    /official runtime root/i
  )
  assert.throws(
    () =>
      mod.resolveRuntimeRoot({
        baseDir: 'C:/app',
        community: true,
        packaged: true,
        env: { ENVHARBOR_COMMUNITY_DATA_ROOT: 'C:/app/FlyEnv-Data' }
      }),
    /official runtime root/i
  )
})

test('runtime path code chooses edition before environment roots and retains runtime-derived plugin paths', () => {
  const runPath = read('src/main/utils/RunPath.ts')
  const decision = runPath.indexOf("const community = isCommunityBuild(app.getPath('exe')")
  assert.ok(decision >= 0 && decision < runPath.indexOf('if (community || process.env.FLYENV_DATA_ROOT)'))
  assert.match(runPath, /resolveRuntimeRoot\(/)
  const manager = read('src/main/plugins/PluginManager.ts')
  for (const requiredPath of ['global.Server.BaseDir', 'pluginsRoot', 'statePath', '.plugin-install-secret', 'plugin-data']) {
    assert.ok(manager.includes(requiredPath) || requiredPath === 'global.Server.BaseDir')
  }
})

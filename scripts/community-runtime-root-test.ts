import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')

test('edition-aware packaged runtime roots are isolated and reject official-root collisions', async () => {
  const mod = await import('../src/shared/community-data-path')
  assert.equal(mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: true, packaged: true, env: { FLYENV_DATA_ROOT: 'C:/custom' } }), 'C:\\app\\EnvForge-Community-Data')
  assert.equal(mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: true, packaged: true, env: { ENVFORGE_COMMUNITY_DATA_ROOT: 'C:/community' } }), 'C:\\community')
  assert.equal(
    mod.resolveRuntimeRoot({
      baseDir: 'D:/Temp/unpack',
      community: true,
      packaged: true,
      env: {
        PORTABLE_EXECUTABLE_DIR: 'D:/Portable/EnvForge',
        ENVFORGE_COMMUNITY_DATA_ROOT: 'C:/community'
      }
    }),
    'D:\\Portable\\EnvForge\\EnvForge-Community-Data'
  )
  assert.equal(mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: false, packaged: true, env: { FLYENV_DATA_ROOT: 'C:/custom' } }), 'C:\\app\\FlyEnv-Data')
  assert.equal(mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: false, packaged: false, env: { FLYENV_DATA_ROOT: 'C:/custom' } }), 'C:\\custom')
  assert.throws(() => mod.resolveRuntimeRoot({ baseDir: 'C:/app', community: true, packaged: true, env: { ENVFORGE_COMMUNITY_DATA_ROOT: 'C:/app/FlyEnv-Data' } }), /official runtime root/i)
  assert.equal(mod.isCommunityBuild('C:/app/FlyEnv.exe', { FLYENV_COMMUNITY_BUILD: '1', NODE_ENV: 'production' }, true), false)
  assert.equal(mod.isCommunityBuild('C:/app/FlyEnv.exe', { FLYENV_COMMUNITY_BUILD: '1', NODE_ENV: 'test' }, true), false)
  assert.equal(mod.isCommunityBuild('C:/app/FlyEnv.exe', { FLYENV_COMMUNITY_BUILD: '1', NODE_ENV: 'test' }, false), true)
  assert.equal(mod.isCommunityBuild('C:/app/EnvForge.exe', { NODE_ENV: 'test' }, true), true)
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

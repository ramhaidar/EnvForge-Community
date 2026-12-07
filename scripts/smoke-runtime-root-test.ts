import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')

test('admitted smoke data root overrides development default only with a validated fixture', async () => {
  const { resolveRuntimeRoot } = await import('../src/shared/community-data-path')
  const fixtureRoot = mkdtempSync(join(tmpdir(), 'flyenv-plugin-runtime-smoke-test-'))
  try {
    writeFileSync(join(fixtureRoot, '.flyenv-smoke-root'), 'owned', { flag: 'wx' })
    const fixture = join(fixtureRoot, 'data')
    const env = { FLYENV_PLUGIN_SMOKE: '1', FLYENV_DATA_ROOT: fixture, FLYENV_SMOKE_ROOT: fixtureRoot }
    assert.equal(resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env }), fixture)
    assert.throws(() => resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env: { ...env, FLYENV_DATA_ROOT: '' } }))
    assert.throws(() => resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env: { ...env, FLYENV_DATA_ROOT: join(fixtureRoot, 'FlyEnv-Data') } }))
    assert.throws(() => resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env: { ...env, FLYENV_DATA_ROOT: join(fixtureRoot, '..', 'outside'), FLYENV_SMOKE_ROOT: join(fixtureRoot, 'nested') } }))
    assert.throws(() => resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env: { ...env, FLYENV_SMOKE_ROOT: '', FLYENV_DATA_ROOT: fixture } }))
    assert.notEqual(resolveRuntimeRoot({ baseDir: 'C:\\app', community: false, packaged: true, env }), fixture)
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true })
  }
})

test('smoke path initialization precedes Launcher import and locks', () => {
  const index = read('src/main/index.ts')
  const paths = index.indexOf("setPath('userData'")
  const launcher = index.indexOf("await import('./Launcher')")
  assert.ok(paths >= 0 && launcher > paths)
  assert.match(index, /setPath\('sessionData'/)
  assert.match(index, /setPath\('logs'/)
  assert.match(index, /FLYENV_PLUGIN_SMOKE/)
})

test('smoke runner validates fixture ownership, storage layout, phase identity, and writes atomically', () => {
  const runner = read('scripts/plugin-runtime-smoke.ts')
  assert.match(runner, /FLYENV_SMOKE_ROOT/)
  assert.match(runner, /\.flyenv-smoke-root/)
  assert.match(runner, /BaseDir/)
  assert.match(runner, /pluginsRoot/)
  assert.match(runner, /plugins\.json/)
  assert.match(runner, /\.plugin-install-secret/)
  assert.match(runner, /plugins-data/)
  assert.match(runner, /rename\(/)
  assert.match(read('scripts/smoke-runner-lifecycle.ts'), /taskkill\.exe/)
  assert.match(runner, /stopOwnedChild/)
  assert.doesNotMatch(runner, /setTimeout\(resolve,\s*1_000\)/)
})

test('smoke dev runner disables watcher restarts and tracks owned process', () => {
  const runner = read('scripts/dev-runner.ts')
  assert.match(runner, /FLYENV_PLUGIN_SMOKE/)
  assert.match(runner, /ElectronKill\(electronProcess\)/)
  assert.doesNotMatch(runner, /ElectronKillWin\(/)
  assert.match(read('scripts/electron-process-kill.ts'), /taskkill\.exe.*\/PID.*\/T.*\/F/s)
  assert.doesNotMatch(read('scripts/electron-kill.ps1'), /Get-CimInstance.*electron\.exe/s)
})

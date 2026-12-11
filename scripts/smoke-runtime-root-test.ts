import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync, rmSync, mkdirSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, win32 } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')

test('admitted smoke data root overrides development default only with a validated fixture', async () => {
  const { resolveRuntimeRoot, validateSmokeFixtureLayout } = await import('../src/shared/community-data-path')
  const fixtureRoot = mkdtempSync(join(tmpdir(), 'flyenv-plugin-runtime-smoke-test-'))
  const outsideDir = mkdtempSync(join(tmpdir(), 'flyenv-outside-test-'))
  try {
    const nonce = 'nonce-123'
    writeFileSync(
      join(fixtureRoot, '.flyenv-smoke-root'),
      JSON.stringify({ owner: 'plugin-runtime-smoke', nonce, createdAt: new Date().toISOString() }),
      { flag: 'wx' }
    )
    const fixture = join(fixtureRoot, 'data')
    const env = {
      FLYENV_PLUGIN_SMOKE: '1',
      FLYENV_DATA_ROOT: fixture,
      FLYENV_SMOKE_ROOT: fixtureRoot,
      FLYENV_SMOKE_NONCE: nonce
    }
    assert.equal(resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env }), fixture)
    assert.throws(() => resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env: { ...env, FLYENV_DATA_ROOT: '' } }))
    assert.throws(() => resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env: { ...env, FLYENV_DATA_ROOT: join(fixtureRoot, 'FlyEnv-Data') } }))
    assert.throws(() => resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env: { ...env, FLYENV_DATA_ROOT: join(fixtureRoot, 'EnvHarbor-Community-Data') } }))
    assert.throws(() => resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env: { ...env, FLYENV_DATA_ROOT: join(fixtureRoot, '..', 'outside'), FLYENV_SMOKE_ROOT: join(fixtureRoot, 'nested') } }))
    assert.throws(() => resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env: { ...env, FLYENV_SMOKE_ROOT: '', FLYENV_DATA_ROOT: fixture } }))
    assert.throws(() => resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env: { ...env, FLYENV_DATA_ROOT: fixtureRoot } }))
    assert.throws(() => resolveRuntimeRoot({ baseDir: fixtureRoot, community: true, packaged: false, env: { ...env, FLYENV_SMOKE_NONCE: 'wrong-nonce' } }))
    assert.notEqual(resolveRuntimeRoot({ baseDir: 'C:\\app', community: false, packaged: true, env }), fixture)

    // Protected root parent/child overlap
    assert.throws(() =>
      resolveRuntimeRoot({
        baseDir: fixtureRoot,
        community: true,
        packaged: false,
        env: { ...env, FLYENV_OFFICIAL_DATA_ROOT: join(fixture, 'sub') }
      })
    )

    // Symlink/junction ancestor with nonexistent leaf
    const junctionPath = join(fixtureRoot, 'linked-dir')
    try {
      symlinkSync(outsideDir, junctionPath, process.platform === 'win32' ? 'junction' : 'dir')
      assert.throws(() =>
        resolveRuntimeRoot({
          baseDir: fixtureRoot,
          community: true,
          packaged: false,
          env: { ...env, FLYENV_DATA_ROOT: join(junctionPath, 'nonexistent-leaf') }
        })
      )
    } catch {
      // Skip if platform disallows symlink creation without privilege
    }

    // Pure win32 path containment cases (sibling escape, drive escape, UNC)
    assert.throws(() =>
      validateSmokeFixtureLayout({
        fixtureRoot: 'C:\\temp\\smoke-root',
        dataRoot: 'C:\\temp\\smoke-root\\..\\outside',
        env: { FLYENV_SMOKE_NONCE: nonce },
        platform: 'win32',
        skipFilesystemChecks: true
      })
    )
    assert.throws(() =>
      validateSmokeFixtureLayout({
        fixtureRoot: 'C:\\temp\\smoke-root',
        dataRoot: 'D:\\other\\data',
        env: { FLYENV_SMOKE_NONCE: nonce },
        platform: 'win32',
        skipFilesystemChecks: true
      })
    )
    assert.throws(() =>
      validateSmokeFixtureLayout({
        fixtureRoot: 'C:\\temp\\smoke-root',
        dataRoot: '\\\\server\\share\\data',
        env: { FLYENV_SMOKE_NONCE: nonce },
        platform: 'win32',
        skipFilesystemChecks: true
      })
    )
    assert.throws(() =>
      validateSmokeFixtureLayout({
        fixtureRoot: 'C:\\',
        dataRoot: 'C:\\data',
        env: { FLYENV_SMOKE_NONCE: nonce },
        platform: 'win32',
        skipFilesystemChecks: true
      })
    )
    const winLayout = validateSmokeFixtureLayout({
      fixtureRoot: 'C:\\temp\\smoke-root',
      dataRoot: 'C:\\temp\\smoke-root\\data',
      env: { FLYENV_SMOKE_NONCE: nonce },
      platform: 'win32',
      skipFilesystemChecks: true
    })
    assert.equal(winLayout.userData, win32.join('C:\\temp\\smoke-root', 'electron-user-data'))

    // Malformed marker
    const badMarkerRoot = mkdtempSync(join(tmpdir(), 'flyenv-bad-marker-'))
    try {
      writeFileSync(join(badMarkerRoot, '.flyenv-smoke-root'), 'owned', { flag: 'wx' })
      assert.throws(() =>
        resolveRuntimeRoot({
          baseDir: badMarkerRoot,
          community: true,
          packaged: false,
          env: { ...env, FLYENV_SMOKE_ROOT: badMarkerRoot, FLYENV_DATA_ROOT: join(badMarkerRoot, 'data') }
        })
      )
    } finally {
      rmSync(badMarkerRoot, { recursive: true, force: true })
    }
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true })
    rmSync(outsideDir, { recursive: true, force: true })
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

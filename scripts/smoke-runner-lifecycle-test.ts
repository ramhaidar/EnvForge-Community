import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { taskkillOwnedPid } from './smoke-runner-lifecycle'

const require = createRequire(import.meta.url)

test('Electron preflight rejects missing binary and wrong version', async () => {
  const { resolveElectronExecutable } = await import('./smoke-runner-lifecycle')
  assert.throws(() => resolveElectronExecutable({ packagePath: '/missing/electron.exe', exists: () => false, version: 'v39.8.10' }), /missing/)
  assert.throws(() => resolveElectronExecutable({ packagePath: '/electron.exe', exists: () => true, version: 'v39.8.9' }), /v39.8.10/)
})

test('lifecycle reports launch errors and nonzero exit promptly with captured stderr', async () => {
  const { waitForSmokeResult } = await import('./smoke-runner-lifecycle')
  const missing = spawn(path.join(tmpdir(), 'no-such-electron-binary'), [])
  await assert.rejects(waitForSmokeResult({ child: missing, resultPath: path.join(tmpdir(), 'missing-result.json'), timeoutMs: 5000 }), (error: unknown) => error instanceof Error && /ENOENT/.test(error.message))
  const child = spawn(process.execPath, ['-e', "console.error('child diagnostic'); process.exit(7)"])
  await assert.rejects(waitForSmokeResult({ child, resultPath: path.join(tmpdir(), 'no-result.json'), timeoutMs: 5000 }), (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error)
    return message.includes('Electron exited 7') && message.includes('child diagnostic')
  })
})

test('lifecycle accepts result written before successful child exit with empty or delayed stdout', async () => {
  const { waitForSmokeResult } = await import('./smoke-runner-lifecycle')
  const root = await mkdtemp(path.join(tmpdir(), 'smoke-lifecycle-'))
  const resultPath = path.join(root, 'result.json')
  const validStoragePaths = {
    userData: path.join(root, 'electron-user-data'),
    sessionData: path.join(root, 'electron-session-data'),
    logs: path.join(root, 'logs'),
    runtimeRoot: path.join(root, 'data'),
    BaseDir: path.join(root, 'data', 'server'),
    pluginsRoot: path.join(root, 'data', 'plugins'),
    pluginsJson: path.join(root, 'data', 'plugins.json'),
    installSecret: path.join(root, 'data', '.plugin-install-secret')
  }
  try {
    const validResult = {
      runId: 'run-123',
      phase: 'install' as const,
      ok: true as const,
      checkpoints: ['install'],
      storagePaths: validStoragePaths
    }
    await writeFile(resultPath, JSON.stringify(validResult))
    const emptyStdoutChild = spawn(process.execPath, ['-e', 'process.exit(0)'])
    assert.deepEqual(
      await waitForSmokeResult({
        child: emptyStdoutChild,
        resultPath,
        timeoutMs: 3000,
        expectedRunId: 'run-123',
        expectedPhase: 'install'
      }),
      validResult
    )

    const delayedStdoutChild = spawn(process.execPath, [
      '-e',
      "setTimeout(() => { console.log('delayed stdout'); process.exit(0) }, 150)"
    ])
    assert.deepEqual(
      await waitForSmokeResult({
        child: delayedStdoutChild,
        resultPath,
        timeoutMs: 3000,
        expectedRunId: 'run-123',
        expectedPhase: 'install'
      }),
      validResult
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('lifecycle preserves failed install result error and rejects mismatched or malformed results', async () => {
  const { waitForSmokeResult } = await import('./smoke-runner-lifecycle')
  const root = await mkdtemp(path.join(tmpdir(), 'smoke-lifecycle-'))
  const resultPath = path.join(root, 'result.json')
  try {
    const failedResult = {
      runId: 'run-fail',
      phase: 'install' as const,
      ok: false as const,
      checkpoints: ['install'],
      error: 'Error: checksum mismatch'
    }
    await writeFile(resultPath, JSON.stringify(failedResult))
    const child1 = spawn(process.execPath, ['-e', 'setTimeout(() => process.exit(0), 200)'])
    assert.deepEqual(
      await waitForSmokeResult({
        child: child1,
        resultPath,
        timeoutMs: 3000,
        expectedRunId: 'run-fail',
        expectedPhase: 'install'
      }),
      failedResult
    )

    const child2 = spawn(process.execPath, ['-e', 'setTimeout(() => process.exit(0), 200)'])
    await assert.rejects(
      waitForSmokeResult({
        child: child2,
        resultPath,
        timeoutMs: 3000,
        expectedRunId: 'run-other',
        expectedPhase: 'install'
      }),
      /runId mismatch/
    )

    const child3 = spawn(process.execPath, ['-e', 'setTimeout(() => process.exit(0), 200)'])
    await assert.rejects(
      waitForSmokeResult({
        child: child3,
        resultPath,
        timeoutMs: 3000,
        expectedRunId: 'run-fail',
        expectedPhase: 'verify'
      }),
      /phase mismatch/
    )

    await writeFile(
      resultPath,
      JSON.stringify({
        runId: 'run-bad',
        phase: 'verify',
        ok: true,
        checkpoints: ['install'],
        storagePaths: { userData: 'only-one-key' }
      })
    )
    const child4 = spawn(process.execPath, ['-e', 'setTimeout(() => process.exit(0), 200)'])
    await assert.rejects(
      waitForSmokeResult({
        child: child4,
        resultPath,
        timeoutMs: 3000,
        expectedRunId: 'run-bad',
        expectedPhase: 'verify'
      }),
      /missing storagePaths\./
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('lifecycle timeout remains bounded and cleanup is idempotent', async () => {
  const { waitForSmokeResult, stopOwnedChild } = await import('./smoke-runner-lifecycle')
  const root = await mkdtemp(path.join(tmpdir(), 'smoke-lifecycle-'))
  const resultPath = path.join(root, 'result.json')
  const child: ChildProcess = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { detached: process.platform !== 'win32' })
  try {
    await assert.rejects(waitForSmokeResult({ child, resultPath, timeoutMs: 100 }), /Timed out/)
    await stopOwnedChild(child)
    await stopOwnedChild(child)
    assert.equal(child.exitCode !== null || child.signalCode !== null, true)
    await mkdir(root, { recursive: true })
  } finally {
    await stopOwnedChild(child)
    await rm(root, { recursive: true, force: true })
  }
})

test('Windows cleanup targets the owned PID and its descendants', () => {
  const source = taskkillOwnedPid.toString()
  assert.match(source, /taskkill\.exe/)
  assert.match(source, /\/PID/)
  assert.match(source, /\/T/)
})

test('installed Electron package resolves to the expected binary/version and verifies binary --version', async () => {
  const { verifyElectronBinaryVersion } = await import('./smoke-runner-lifecycle')
  const electronPath = require('electron') as string
  assert.equal(path.basename(electronPath), 'electron.exe')
  assert.equal(require('electron/package.json').version, '39.8.10')

  const okScript = 'console.log("v39.8.10")'
  assert.equal(
    await verifyElectronBinaryVersion(process.execPath, { args: ['-e', okScript], timeoutMs: 3000 }),
    'v39.8.10'
  )
  await assert.rejects(
    verifyElectronBinaryVersion(process.execPath, { args: ['-e', 'console.log("v39.8.9")'], timeoutMs: 3000 }),
    /v39\.8\.10/
  )
  await assert.rejects(
    verifyElectronBinaryVersion(process.execPath, { args: ['-e', 'setInterval(() => {}, 1000)'], timeoutMs: 100 }),
    /Timed out/
  )
})

import type { ChildProcess } from 'node:child_process'
import { spawn } from 'node:child_process'
import { access, readFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { validateSmokeResult, type SmokePhase, type SmokeResult } from '../src/shared/plugin-smoke-result'

export type { SmokePhase, SmokeResult }

const EXPECTED_ELECTRON_VERSION = `v${JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).devDependencies.electron.replace(/^[^0-9]*/, '')}`

export function resolveElectronExecutable(input: { packagePath: string; exists: (path: string) => boolean; version: string }) {
  if (!input.exists(input.packagePath)) throw new Error(`Local Electron binary is missing: ${input.packagePath}`)
  if (input.version !== EXPECTED_ELECTRON_VERSION) {
    throw new Error(`Expected local Electron ${EXPECTED_ELECTRON_VERSION}, got ${input.version}`)
  }
  return input.packagePath
}

export async function verifyElectronBinaryVersion(
  executablePath: string,
  options: { expectedVersion?: string; timeoutMs?: number; args?: string[] } = {}
): Promise<string> {
  const expectedVersion = options.expectedVersion ?? EXPECTED_ELECTRON_VERSION
  const timeoutMs = options.timeoutMs ?? 5000
  const args = options.args ?? ['--version']
  return new Promise<string>((resolve, reject) => {
    let settled = false
    let stdout = ''
    let stderr = ''
    const child = spawn(executablePath, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    const finish = (error?: Error, version?: string) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      child.removeListener('error', onError)
      child.removeListener('close', onClose)
      if (error) reject(error)
      else resolve(version!)
    }
    child.stdout?.on('data', (chunk: Buffer) => {
      stdout += chunk.toString()
    })
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString()
    })
    const onError = (error: Error) => {
      finish(new Error(`Electron binary check failed: ${error.message}`))
    }
    const onClose = (code: number | null) => {
      const actual = stdout.trim()
      if (code !== 0) {
        finish(new Error(`Electron --version exited ${code}: ${stderr.trim() || actual}`))
        return
      }
      if (actual !== expectedVersion) {
        finish(new Error(`Expected Electron binary ${expectedVersion}, got ${actual || 'empty'}`))
        return
      }
      finish(undefined, actual)
    }
    const timer = setTimeout(() => {
      try {
        if (process.platform === 'win32' && child.pid) {
          taskkillOwnedPid(child.pid)
        } else {
          child.kill('SIGKILL')
        }
      } catch {}
      finish(new Error(`Timed out verifying Electron binary version after ${timeoutMs}ms`))
    }, timeoutMs)
    child.once('error', onError)
    child.once('close', onClose)
  })
}

export async function getLocalElectronExecutable(require: NodeRequire) {
  // Electron 45 types the module surface (CrossProcessExports), but the package entry point is
  // plain Node code that returns the executable path as a string.
  const loaded: unknown = require('electron')
  const packagePath = typeof loaded === 'string' ? loaded : ''
  const version = `v${(require('electron/package.json') as { version: string }).version}`
  return resolveElectronExecutable({ packagePath, exists: (file) => require('node:fs').existsSync(file), version })
}

export async function waitForSmokeResult(input: {
  child: ChildProcess
  resultPath: string
  timeoutMs: number
  expectedRunId?: string
  expectedPhase?: SmokePhase
}): Promise<SmokeResult> {
  let stderr = ''
  input.child.stderr?.on('data', (chunk: Buffer) => { stderr = `${stderr}${chunk.toString()}`.slice(-20_000) })
  input.child.stdout?.on('data', (chunk: Buffer) => { stderr = `${stderr}${chunk.toString()}`.slice(-20_000) })
  return new Promise<SmokeResult>((resolve, reject) => {
    let settled = false
    const finish = (error?: Error, result?: SmokeResult) => {
      if (settled) return
      settled = true
      clearInterval(poll)
      clearTimeout(timeout)
      input.child.removeListener('error', onError)
      input.child.removeListener('exit', onExit)
      input.child.removeListener('close', onClose)
      error ? reject(new Error(`${error.message}${stderr ? `\n${stderr}` : ''}`)) : resolve(result!)
    }
    const readResult = async () => {
      try {
        const parsed = JSON.parse(await readFile(input.resultPath, 'utf8')) as unknown
        const result = validateSmokeResult(parsed, {
          runId: input.expectedRunId,
          phase: input.expectedPhase
        })
        finish(undefined, result)
      } catch (error) {
        if (error instanceof SyntaxError || (error instanceof Error && 'code' in error && error.code === 'ENOENT')) return
        finish(error instanceof Error ? error : new Error(String(error)))
      }
    }
    const onError = (error: Error) => finish(new Error(`Electron launch failed: ${error.message}`))
    const onExit = (code: number | null, signal: NodeJS.Signals | null) => {
      void readResult().then(() => {
        if (settled) return
        if (code === 0) finish(new Error('Electron exited successfully without writing a smoke result'))
        else finish(new Error(`Electron exited ${code ?? signal ?? 'unknown'}`))
      })
    }
    const onClose = onExit
    const poll = setInterval(() => void readResult(), 100)
    const timeout = setTimeout(() => finish(new Error(`Timed out waiting for Electron smoke result after ${input.timeoutMs}ms`)), input.timeoutMs)
    input.child.once('error', onError)
    input.child.once('exit', onExit)
    input.child.once('close', onClose)
    void readResult()
  })
}

export async function stopOwnedChild(child: ChildProcess, timeoutMs = 5000) {
  if (child.exitCode !== null || child.signalCode !== null) return
  if (process.platform === 'win32' && child.pid) {
    await waitForChildExit(child, timeoutMs)
    if (child.exitCode === null && child.signalCode === null) {
      const killer = taskkillOwnedPid(child.pid)
      await new Promise<void>((resolve, reject) => {
        killer.once('error', reject)
        killer.once('exit', (code) =>
          code === 0 ? resolve() : reject(new Error(`taskkill exited ${code}`))
        )
      })
      await waitForChildExit(child, timeoutMs)
      if (child.exitCode === null && child.signalCode === null) {
        throw new Error(`Owned child PID ${child.pid} did not terminate after taskkill`)
      }
    }
  } else if (child.pid) {
    try { process.kill(-child.pid, 'SIGTERM') } catch { child.kill('SIGTERM') }
    await waitForChildExit(child, timeoutMs)
    if (child.exitCode === null && child.signalCode === null) {
      try { process.kill(-child.pid, 'SIGKILL') } catch { child.kill('SIGKILL') }
      await waitForChildExit(child, timeoutMs)
    }
  }
}

function waitForChildExit(child: ChildProcess, timeoutMs: number) {
  return new Promise<void>((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve()
    let settled = false
    const done = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      child.removeListener('exit', done)
      child.removeListener('close', done)
      resolve()
    }
    const timer = setTimeout(done, timeoutMs)
    child.once('exit', done)
    child.once('close', done)
  })
}

export async function assertPathExists(file: string) {
  await access(file)
}

export function taskkillOwnedPid(pid: number) {
  return spawn('taskkill.exe', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
}

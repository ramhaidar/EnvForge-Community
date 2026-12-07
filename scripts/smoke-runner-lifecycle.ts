import type { ChildProcess } from 'node:child_process'
import { spawn } from 'node:child_process'
import { access, readFile } from 'node:fs/promises'

export function resolveElectronExecutable(input: { packagePath: string; exists: (path: string) => boolean; version: string }) {
  if (!input.exists(input.packagePath)) throw new Error(`Local Electron binary is missing: ${input.packagePath}`)
  if (input.version !== 'v39.8.10') throw new Error(`Expected local Electron v39.8.10, got ${input.version}`)
  return input.packagePath
}

export async function getLocalElectronExecutable(require: NodeRequire) {
  const packagePath = require('electron') as string
  const version = `v${(require('electron/package.json') as { version: string }).version}`
  return resolveElectronExecutable({ packagePath, exists: (file) => require('node:fs').existsSync(file), version })
}

export type SmokeResult = { ok: boolean; checkpoints: string[]; error?: string }

export async function waitForSmokeResult(input: { child: ChildProcess; resultPath: string; timeoutMs: number }): Promise<SmokeResult> {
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
        const result = JSON.parse(await readFile(input.resultPath, 'utf8')) as SmokeResult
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

export async function stopOwnedChild(child: ChildProcess) {
  if (child.exitCode !== null || child.signalCode !== null) return
  if (process.platform === 'win32' && child.pid) {
    await waitForChildExit(child, 5000)
    if (child.exitCode === null && child.signalCode === null) {
      const killer = taskkillOwnedPid(child.pid)
      await new Promise<void>((resolve, reject) => {
        killer.once('error', reject)
        killer.once('exit', (code) => code === 0 ? resolve() : reject(new Error(`taskkill exited ${code}`)))
      })
    }
  } else if (child.pid) {
    try { process.kill(-child.pid, 'SIGTERM') } catch { child.kill('SIGTERM') }
  }
  await waitForChildExit(child, 5000)
}

function waitForChildExit(child: ChildProcess, timeoutMs: number) {
  return new Promise<void>((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve()
    child.once('exit', () => resolve())
    setTimeout(resolve, timeoutMs)
  })
}

export async function assertPathExists(file: string) {
  await access(file)
}

export function taskkillOwnedPid(pid: number) {
  return spawn('taskkill.exe', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
}

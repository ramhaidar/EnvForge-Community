import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { ChildProcess } from 'node:child_process'

const execFilePromise = promisify(execFile)

export async function ElectronKill(child?: ChildProcess | null): Promise<void> {
  if (!child?.pid) return
  try {
    if (process.platform === 'win32') await execFilePromise('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'])
    else process.kill(child.pid, 'SIGTERM')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error
  }
}

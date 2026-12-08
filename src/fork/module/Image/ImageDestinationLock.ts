import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { open, readFile, rename, unlink } from 'node:fs/promises'
import { cpus } from 'node:os'

export const MAX_IMAGE_TASK_CONCURRENCY = 4

/**
 * Bounds Sharp/libvips batch concurrency to avoid unbounded whole-image memory
 * pressure on high-core-count machines while keeping small batches parallel.
 */
export function resolveImageTaskConcurrency(cpuCount: number = cpus().length): number {
  if (!Number.isFinite(cpuCount) || cpuCount < 1) {
    return 1
  }
  return Math.max(1, Math.min(MAX_IMAGE_TASK_CONCURRENCY, Math.floor(cpuCount)))
}

export interface DestinationLockPayload {
  kind: 'envforge-image-lock'
  version: 1
  pid: number
  createdAt: number
  token: string
}

export interface DestinationLockHandle {
  lockPath: string
  token: string
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error: any) {
    if (error?.code === 'ESRCH') {
      return false
    }
    // EPERM means the process exists even if we lack signal permission.
    return true
  }
}

function parseLockPayload(raw: string): DestinationLockPayload | null {
  try {
    const parsed = JSON.parse(raw)
    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.kind === 'envforge-image-lock' &&
      parsed.version === 1 &&
      typeof parsed.pid === 'number' &&
      Number.isInteger(parsed.pid) &&
      parsed.pid > 0 &&
      typeof parsed.token === 'string' &&
      parsed.token.length > 0
    ) {
      return parsed as DestinationLockPayload
    }
  } catch {
    return null
  }
  return null
}

async function tryCreateLockFile(
  lockPath: string,
  payload: DestinationLockPayload
): Promise<boolean> {
  try {
    const handle = await open(
      lockPath,
      constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY
    )
    try {
      await handle.writeFile(JSON.stringify(payload), 'utf8')
    } finally {
      await handle.close()
    }
    return true
  } catch (error: any) {
    if (error?.code === 'EEXIST') {
      return false
    }
    throw error
  }
}

/**
 * Acquires a per-destination lock sidecar (`<dest>.envforge-lock`) using O_EXCL.
 * Conservatively recovers stale locks only when the lock payload is valid and
 * the owning PID is no longer alive (`ESRCH`). Never deletes non-lock files.
 */
export async function acquireDestinationLock(targetPath: string): Promise<DestinationLockHandle> {
  const lockPath = `${targetPath}.envforge-lock`
  const token = randomUUID()
  const payload: DestinationLockPayload = {
    kind: 'envforge-image-lock',
    version: 1,
    pid: process.pid,
    createdAt: Date.now(),
    token
  }

  if (await tryCreateLockFile(lockPath, payload)) {
    return { lockPath, token }
  }

  let existingRaw = ''
  try {
    existingRaw = await readFile(lockPath, 'utf8')
  } catch (error: any) {
    if (error?.code === 'ENOENT') {
      if (await tryCreateLockFile(lockPath, payload)) {
        return { lockPath, token }
      }
    }
    throw new Error(`Destination is locked and unreadable: "${targetPath}"`)
  }

  const existing = parseLockPayload(existingRaw)
  if (!existing) {
    throw new Error(`Destination lock exists and is not a valid EnvForge lock: "${lockPath}"`)
  }

  if (existing.pid === process.pid) {
    throw new Error(`Destination "${targetPath}" is already locked by an active task`)
  }

  if (isProcessAlive(existing.pid)) {
    throw new Error(
      `Destination "${targetPath}" is locked by active process ${existing.pid}`
    )
  }

  // Stale lock from a dead process: atomically move aside before unlinking so two
  // recovering processes cannot both unlink a newly acquired lock.
  const stalePath = `${lockPath}.stale.${process.pid}.${randomUUID()}`
  try {
    await rename(lockPath, stalePath)
  } catch (error: any) {
    if (error?.code === 'ENOENT') {
      if (await tryCreateLockFile(lockPath, payload)) {
        return { lockPath, token }
      }
    }
    throw new Error(`Failed to recover stale destination lock "${lockPath}": ${error?.message ?? error}`)
  }

  await unlink(stalePath).catch(() => {})

  if (await tryCreateLockFile(lockPath, payload)) {
    return { lockPath, token }
  }

  throw new Error(`Destination "${targetPath}" was locked concurrently during recovery`)
}

/**
 * Releases a previously acquired per-destination lock only if our token still owns it.
 */
export async function releaseDestinationLock(lock: DestinationLockHandle | undefined): Promise<void> {
  if (!lock) return
  try {
    const raw = await readFile(lock.lockPath, 'utf8')
    const parsed = parseLockPayload(raw)
    if (parsed?.token === lock.token) {
      await unlink(lock.lockPath).catch(() => {})
    }
  } catch {
    // Already removed or inaccessible; nothing to release.
  }
}

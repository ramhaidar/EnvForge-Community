import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { link, lstat, open, readdir, readFile, rename, unlink } from 'node:fs/promises'
import { cpus } from 'node:os'
import { basename, dirname, join } from 'node:path'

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

export interface TempOutputOwnership {
  path: string
  dev: string
  ino: string
}

export interface DestinationLockPayloadV1 {
  kind: 'envforge-image-lock'
  version: 1
  pid: number
  createdAt: number
  token: string
  tempOutputPath?: string
}

export interface DestinationLockPayloadV2 {
  kind: 'envforge-image-lock'
  version: 2
  pid: number
  createdAt: number
  token: string
  tempOutput?: TempOutputOwnership
}

export type DestinationLockPayload = DestinationLockPayloadV1 | DestinationLockPayloadV2

interface RecoveryLockPayload {
  kind: 'envforge-image-recovery-lock'
  version: 1
  pid: number
  createdAt: number
  token: string
}

export interface DestinationLockHandle {
  lockPath: string
  token: string
}

export interface AcquireDestinationLockOptions {
  beforeWritePayload?: (tempLockPath: string) => Promise<void> | void
  beforePublishLock?: (tempLockPath: string, lockPath: string) => Promise<void> | void
  beforeAcquireRecoveryLock?: () => Promise<void> | void
  linkFn?: (existingPath: string, newPath: string) => Promise<void>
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

function isDigitString(value: unknown): value is string {
  return typeof value === 'string' && /^\d+$/.test(value)
}

function parseLockPayload(raw: string): DestinationLockPayload | null {
  try {
    const parsed = JSON.parse(raw)
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.kind !== 'envforge-image-lock' ||
      typeof parsed.pid !== 'number' ||
      !Number.isInteger(parsed.pid) ||
      parsed.pid <= 0 ||
      typeof parsed.token !== 'string' ||
      parsed.token.length === 0
    ) {
      return null
    }
    if (parsed.version === 1) {
      return parsed as DestinationLockPayloadV1
    }
    if (parsed.version === 2) {
      if (parsed.tempOutput !== undefined) {
        const t = parsed.tempOutput
        if (
          !t ||
          typeof t !== 'object' ||
          typeof t.path !== 'string' ||
          t.path.length === 0 ||
          !isDigitString(t.dev) ||
          !isDigitString(t.ino)
        ) {
          return null
        }
      }
      return parsed as DestinationLockPayloadV2
    }
  } catch {
    return null
  }
  return null
}

function parseRecoveryLockPayload(raw: string): RecoveryLockPayload | null {
  try {
    const parsed = JSON.parse(raw)
    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.kind === 'envforge-image-recovery-lock' &&
      parsed.version === 1 &&
      typeof parsed.pid === 'number' &&
      Number.isInteger(parsed.pid) &&
      parsed.pid > 0 &&
      typeof parsed.token === 'string' &&
      parsed.token.length > 0
    ) {
      return parsed as RecoveryLockPayload
    }
  } catch {
    return null
  }
  return null
}

function isSafeAssociatedTempPath(
  targetPath: string,
  lockPath: string,
  candidate?: string
): candidate is string {
  if (!candidate || typeof candidate !== 'string') {
    return false
  }
  if (candidate === targetPath || candidate === lockPath) {
    return false
  }
  if (dirname(candidate) !== dirname(targetPath)) {
    return false
  }
  const base = basename(candidate)
  return base.startsWith(`${basename(targetPath)}.`) && base.endsWith('.tmp')
}

async function tryCreateLockFile(
  lockPath: string,
  payload: DestinationLockPayload | RecoveryLockPayload,
  options?: AcquireDestinationLockOptions
): Promise<boolean> {
  const tempLockPath = `${lockPath}.tmp.${process.pid}.${randomUUID()}`
  try {
    const handle = await open(
      tempLockPath,
      constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY
    )
    try {
      if (options?.beforeWritePayload) {
        await options.beforeWritePayload(tempLockPath)
      }
      await handle.writeFile(JSON.stringify(payload), 'utf8')
      await handle.sync()
    } finally {
      await handle.close()
    }

    if (options?.beforePublishLock) {
      await options.beforePublishLock(tempLockPath, lockPath)
    }

    const linkImpl = options?.linkFn ?? link
    try {
      await linkImpl(tempLockPath, lockPath)
      return true
    } catch (error: any) {
      if (error?.code === 'EEXIST') {
        return false
      }
      if (error?.code === 'EXDEV' || error?.code === 'ENOTSUP' || error?.code === 'EPERM') {
        throw new Error(
          `Cannot atomically publish destination lock "${lockPath}" without replace-safe hard links (${error.code})`
        )
      }
      throw error
    }
  } finally {
    await unlink(tempLockPath).catch(() => {})
  }
}

/**
 * Cleans up `.envforge-lock.tmp.<pid>.<uuid>` residue ONLY when the file is a
 * regular non-symlink file containing a complete valid lock payload whose owning
 * PID is demonstrably dead (`ESRCH`). Partial/corrupt files or arbitrary user
 * files are never deleted.
 */
async function cleanupVerifiedDeadTempLocks(lockPath: string): Promise<void> {
  const dir = dirname(lockPath)
  const prefix = `${basename(lockPath)}.tmp.`
  let entries: string[]
  try {
    entries = await readdir(dir)
  } catch {
    return
  }
  for (const name of entries) {
    if (!name.startsWith(prefix)) continue
    const candidate = join(dir, name)
    try {
      const st = await lstat(candidate)
      if (st.isSymbolicLink() || !st.isFile()) continue
      const raw = await readFile(candidate, 'utf8')
      const parsed = parseLockPayload(raw)
      if (!parsed || parsed.pid === process.pid || isProcessAlive(parsed.pid)) {
        continue
      }
      await unlink(candidate).catch(() => {})
    } catch {
      // Ignore unreadable or vanished temp lock files.
    }
  }
}

async function cleanupVerifiedTempOutput(
  targetPath: string,
  lockPath: string,
  tempOutput: TempOutputOwnership
): Promise<void> {
  if (!isSafeAssociatedTempPath(targetPath, lockPath, tempOutput.path)) {
    return
  }
  try {
    // Use lstat so symlinks are never followed and identity is checked on the entry itself.
    const st = await lstat(tempOutput.path, { bigint: true })
    if (st.isSymbolicLink() || !st.isFile()) {
      return
    }
    if (String(st.dev) !== tempOutput.dev || String(st.ino) !== tempOutput.ino) {
      return
    }
    await unlink(tempOutput.path).catch(() => {})
  } catch {
    // Missing or inaccessible; do not guess or delete.
  }
}

async function acquireRecoveryLock(
  lockPath: string,
  options?: AcquireDestinationLockOptions
): Promise<DestinationLockHandle> {
  const recoveryPath = `${lockPath}.recovering`
  const token = randomUUID()
  const payload: RecoveryLockPayload = {
    kind: 'envforge-image-recovery-lock',
    version: 1,
    pid: process.pid,
    createdAt: Date.now(),
    token
  }

  if (await tryCreateLockFile(recoveryPath, payload, { linkFn: options?.linkFn })) {
    return { lockPath: recoveryPath, token }
  }

  let existingRaw = ''
  try {
    existingRaw = await readFile(recoveryPath, 'utf8')
  } catch (error: any) {
    if (error?.code === 'ENOENT') {
      if (await tryCreateLockFile(recoveryPath, payload, { linkFn: options?.linkFn })) {
        return { lockPath: recoveryPath, token }
      }
    }
    throw new Error(`Destination recovery lock is busy or unreadable: "${recoveryPath}"`)
  }

  const existing = parseRecoveryLockPayload(existingRaw)
  if (!existing) {
    throw new Error(`Destination recovery lock exists and is invalid: "${recoveryPath}"`)
  }
  if (existing.pid === process.pid || isProcessAlive(existing.pid)) {
    throw new Error(
      `Destination "${lockPath}" is already undergoing stale-lock recovery by process ${existing.pid}`
    )
  }

  // Dead recovery process: fail closed rather than racing recursively on .recovering,
  // unless we atomically rename it away only if it is still the exact same dead token.
  throw new Error(
    `Destination recovery lock "${recoveryPath}" was left by dead process ${existing.pid}; manual removal required`
  )
}

async function releaseRecoveryLock(handle: DestinationLockHandle | undefined): Promise<void> {
  if (!handle) return
  try {
    const raw = await readFile(handle.lockPath, 'utf8')
    const parsed = parseRecoveryLockPayload(raw)
    if (parsed?.token === handle.token) {
      await unlink(handle.lockPath).catch(() => {})
    }
  } catch {
    // Already removed.
  }
}

/**
 * Acquires a per-destination lock sidecar (`<dest>.envforge-lock`) by writing,
 * syncing, and closing a sibling temp file and atomically publishing it via
 * replace-safe `link()`. Serializes stale-lock recovery with an exclusive
 * `.recovering` lock, re-verifies lock token/PID before recovery, and cleans up
 * associated temp outputs only when `lstat` `dev`/`ino` identity matches.
 */
export async function acquireDestinationLock(
  targetPath: string,
  options?: AcquireDestinationLockOptions
): Promise<DestinationLockHandle> {
  const lockPath = `${targetPath}.envforge-lock`
  await cleanupVerifiedDeadTempLocks(lockPath)

  const token = randomUUID()
  const payload: DestinationLockPayloadV2 = {
    kind: 'envforge-image-lock',
    version: 2,
    pid: process.pid,
    createdAt: Date.now(),
    token
  }

  if (await tryCreateLockFile(lockPath, payload, options)) {
    return { lockPath, token }
  }

  let existingRaw = ''
  try {
    existingRaw = await readFile(lockPath, 'utf8')
  } catch (error: any) {
    if (error?.code === 'ENOENT') {
      if (await tryCreateLockFile(lockPath, payload, options)) {
        return { lockPath, token }
      }
    }
    throw new Error(`Destination is locked and unreadable: "${targetPath}"`)
  }

  const existing = parseLockPayload(existingRaw)
  if (!existing) {
    throw new Error(`Destination lock exists and is not a valid EnvHarbor lock: "${lockPath}"`)
  }

  if (existing.pid === process.pid) {
    throw new Error(`Destination "${targetPath}" is already locked by an active task`)
  }

  if (isProcessAlive(existing.pid)) {
    throw new Error(
      `Destination "${targetPath}" is locked by active process ${existing.pid}`
    )
  }

  if (options?.beforeAcquireRecoveryLock) {
    await options.beforeAcquireRecoveryLock()
  }

  const recoveryHandle = await acquireRecoveryLock(lockPath, options)
  try {
    // Re-read inside the exclusive recovery critical section to verify the lock
    // was not already recovered and replaced by another process.
    let currentRaw = ''
    try {
      currentRaw = await readFile(lockPath, 'utf8')
    } catch (error: any) {
      if (error?.code === 'ENOENT') {
        if (await tryCreateLockFile(lockPath, payload, options)) {
          return { lockPath, token }
        }
      }
      throw new Error(`Destination lock changed during stale-lock recovery: "${targetPath}"`)
    }

    const current = parseLockPayload(currentRaw)
    if (
      !current ||
      current.token !== existing.token ||
      current.pid !== existing.pid ||
      isProcessAlive(current.pid)
    ) {
      throw new Error(
        `Destination "${targetPath}" lock changed concurrently during stale-lock recovery`
      )
    }

    const stalePath = `${lockPath}.stale.${process.pid}.${randomUUID()}`
    await rename(lockPath, stalePath)

    // Version 2 locks carry verifiable dev/ino temp output identity; version 1 locks
    // are recovered conservatively without deleting unverified temp files.
    if (current.version === 2 && current.tempOutput) {
      await cleanupVerifiedTempOutput(targetPath, lockPath, current.tempOutput)
    }
    await unlink(stalePath).catch(() => {})

    if (await tryCreateLockFile(lockPath, payload, options)) {
      return { lockPath, token }
    }

    throw new Error(`Destination "${targetPath}" was locked concurrently during recovery`)
  } finally {
    await releaseRecoveryLock(recoveryHandle)
  }
}

/** Bounded retry policy for the lock-metadata rename (Windows sharing violations). */
export const LOCK_METADATA_RETRY = { maxAttempts: 6, baseDelayMs: 10 } as const

export interface LockMetadataRetryDeps {
  renameFn?: (from: string, to: string) => Promise<void>
  readFileFn?: (path: string, encoding: 'utf8') => Promise<string>
  sleep?: (ms: number) => Promise<void>
  maxAttempts?: number
  baseDelayMs?: number
}

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

async function assertLockOwnership(
  lockPath: string,
  token: string,
  readFileFn: (path: string, encoding: 'utf8') => Promise<string>
): Promise<void> {
  const raw = await readFileFn(lockPath, 'utf8')
  const parsed = parseLockPayload(raw)
  if (!parsed || parsed.token !== token || parsed.pid !== process.pid) {
    throw new Error(`Destination lock ownership lost before attaching temp output: "${lockPath}"`)
  }
}

/**
 * Publish an updated lock payload by renaming the temp file over the lock, retrying ONLY a
 * Windows sharing violation (`EPERM`/`EACCES`) that a concurrent reader can cause. Ownership
 * is re-verified immediately before every rename attempt, so a lost lock is never overwritten.
 * The retry is bounded; on exhaustion the original failure is surfaced (fail-closed).
 */
export async function publishLockMetadataRetry(
  tempPath: string,
  lockPath: string,
  token: string,
  deps: LockMetadataRetryDeps = {}
): Promise<void> {
  const renameFn = deps.renameFn ?? rename
  const readFileFn = deps.readFileFn ?? ((path: string, encoding: 'utf8') => readFile(path, encoding))
  const sleep = deps.sleep ?? defaultSleep
  const maxAttempts = Math.max(1, deps.maxAttempts ?? LOCK_METADATA_RETRY.maxAttempts)
  const baseDelayMs = Math.max(0, deps.baseDelayMs ?? LOCK_METADATA_RETRY.baseDelayMs)

  for (let attempt = 1; ; attempt += 1) {
    // Revalidate ownership before every destructive rename so a lost lock is never replaced.
    await assertLockOwnership(lockPath, token, readFileFn)
    try {
      await renameFn(tempPath, lockPath)
      return
    } catch (error: any) {
      const code = error?.code
      const transient = code === 'EPERM' || code === 'EACCES'
      if (!transient || attempt >= maxAttempts) {
        throw new Error(
          `Failed to record temp output in destination lock after ${attempt} attempt(s) (${String(code ?? 'unknown')}): "${lockPath}"`
        )
      }
      await sleep(baseDelayMs * attempt)
    }
  }
}

/**
 * Atomically records the verified temp output file's filesystem identity in the
 * caller-owned destination lock so a crash during streaming/finalization can
 * safely clean up only that verified file.
 */
export async function attachTempOutputToLock(
  lock: DestinationLockHandle,
  tempOutput: TempOutputOwnership,
  deps: LockMetadataRetryDeps = {}
): Promise<void> {
  const readFileFn = deps.readFileFn ?? ((path: string, encoding: 'utf8') => readFile(path, encoding))
  const raw = await readFileFn(lock.lockPath, 'utf8')
  const parsed = parseLockPayload(raw)
  if (!parsed || parsed.token !== lock.token || parsed.pid !== process.pid) {
    throw new Error(`Destination lock ownership lost before attaching temp output: "${lock.lockPath}"`)
  }

  const updated: DestinationLockPayloadV2 = {
    kind: 'envforge-image-lock',
    version: 2,
    pid: process.pid,
    createdAt: parsed.createdAt,
    token: lock.token,
    tempOutput
  }

  const tempUpdatedPath = `${lock.lockPath}.tmp.${process.pid}.${randomUUID()}`
  try {
    const handle = await open(
      tempUpdatedPath,
      constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY
    )
    try {
      await handle.writeFile(JSON.stringify(updated), 'utf8')
      await handle.sync()
    } finally {
      await handle.close()
    }
    await publishLockMetadataRetry(tempUpdatedPath, lock.lockPath, lock.token, deps)
  } finally {
    await unlink(tempUpdatedPath).catch(() => {})
  }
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

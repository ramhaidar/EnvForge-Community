import { filterWindowsRedisOwnedProcesses, type RedisRunTarget } from './RedisProcessOwnership'
import type { ServiceStartSpawnResult } from '../../util/ServiceStart'

/**
 * One poll of a process list. The fields match what `@shared/Process` returns on
 * Windows; the coordinator never reads anything else from a process.
 */
export interface RedisStartProcessItem {
  COMMAND?: string
  EXECUTABLE?: string
  PID?: string
  CREATED?: string
}

export interface RedisWindowsStartDeps {
  /** Start the launcher. In production this is `serviceStartSpawn(..., deferExitOutcome: true)`. */
  launch: () => Promise<ServiceStartSpawnResult>
  listProcesses: () => Promise<RedisStartProcessItem[]>
  /** PIDs listening on the loopback port, used as readiness corroboration. */
  loopbackListeningPids: (port: string) => Promise<string[]>
  /** Record this attempt's proven PID for a later stop. */
  recordLaunch: (pid: string) => Promise<void>
  /**
   * Forget the previous attempt's record before launching. A stale record binds an old
   * PID and creation time, so keeping it during recovery would hide this attempt's own
   * daemon (observed on MSYS2: the second start could not match its fresh process).
   */
  clearLaunchRecord: () => Promise<void>
  sleep: (ms: number) => Promise<void>
  now: () => number
  /** Emit the caller's single terminal diagnostic. Called at most once. */
  log: (level: 'info' | 'error', message: string) => void
  successMessage: (pid: string) => string
  /** Build the classified terminal error from the launcher failure, if any. */
  classifyFailure: (launcherError?: unknown) => Promise<Error>
  target: RedisRunTarget
  /** Active `port` directive; undefined when the configuration disables TCP. */
  port?: number
}

export type RedisWindowsStartOutcome =
  | { started: true; pid: string; recovered: boolean }
  | {
      started: false
      reason: 'launcher-exited' | 'spawn-failure' | 'no-process' | 'not-ready' | 'ambiguous'
      error: Error
    }

const DEFAULT_TIMEOUT_MS = 5000
const DEFAULT_POLL_MS = 250
/** A daemon forked by this invocation cannot predate the launcher by more than this. */
const CREATION_TOLERANCE_MS = 2000

function createdRecently(
  item: RedisStartProcessItem,
  launchStartedAt: number,
  toleranceMs = CREATION_TOLERANCE_MS
): boolean {
  if (!item.CREATED) return false
  const created = Date.parse(item.CREATED)
  if (Number.isNaN(created)) return false
  return created >= launchStartedAt - toleranceMs
}

/**
 * Resolve the final managed-service outcome of one Windows Redis start attempt.
 *
 * The launcher is not the service: with `daemonize yes` it forks and exits, and the
 * server it leaves behind is the thing the user asked for. A launcher exit is
 * therefore only an outcome, and a zero exit is not success on its own. This
 * coordinator accepts a process only when it matches this root and binary, was
 * created by this attempt, and (when the port is known) is the process listening on
 * the configured port. Anything unproven fails closed with one terminal diagnostic.
 */
export async function startWindowsRedisService(
  deps: RedisWindowsStartDeps
): Promise<RedisWindowsStartOutcome> {
  const launchStartedAt = deps.now()
  await deps.clearLaunchRecord()
  let launcher: ServiceStartSpawnResult
  try {
    launcher = await deps.launch()
  } catch (launcherError) {
    const error = await deps.classifyFailure(launcherError)
    deps.log('error', error.message)
    return { started: false, reason: 'spawn-failure', error }
  }

  const announcedPid = launcher['APP-Service-Start-PID']
  if (announcedPid) {
    await deps.recordLaunch(announcedPid)
    deps.log('info', deps.successMessage(announcedPid))
    return { started: true, pid: announcedPid, recovered: false }
  }

  const timeoutMs = DEFAULT_TIMEOUT_MS
  const pollMs = DEFAULT_POLL_MS
  const deadline = launchStartedAt + timeoutMs
  let sawForeignCandidate = false
  let sawOwnedButNotReady = false
  let previousOwnedPid: string | undefined

  while (deps.now() <= deadline) {
    const all = await deps.listProcesses()
    const owned = filterWindowsRedisOwnedProcesses(all, deps.target)
    const fresh = owned.filter((item) => createdRecently(item, launchStartedAt))
    if (owned.length > 0 && fresh.length === 0) sawForeignCandidate = true

    for (const candidate of fresh) {
      const pid = `${candidate.PID ?? ''}`
      if (!pid) continue
      if (deps.port !== undefined) {
        const listeners = await deps.loopbackListeningPids(`${deps.port}`)
        if (listeners.includes(pid)) {
          await deps.recordLaunch(pid)
          deps.log('info', deps.successMessage(pid))
          return { started: true, pid, recovered: true }
        }
        sawOwnedButNotReady = true
      } else if (previousOwnedPid === pid) {
        // Without a port to probe, require two consecutive sightings: the process
        // survived one poll interval instead of being an intermediary fork.
        await deps.recordLaunch(pid)
        deps.log('info', deps.successMessage(pid))
        return { started: true, pid, recovered: true }
      } else {
        previousOwnedPid = pid
      }
    }
    if (deps.now() + pollMs > deadline) break
    await deps.sleep(pollMs)
  }

  const reason: 'ambiguous' | 'not-ready' | 'no-process' = sawOwnedButNotReady
    ? 'not-ready'
    : sawForeignCandidate
      ? 'ambiguous'
      : 'no-process'
  const error = await deps.classifyFailure()
  deps.log('error', error.message)
  return { started: false, reason, error }
}

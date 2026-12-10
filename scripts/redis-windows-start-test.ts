import assert from 'node:assert/strict'
import test from 'node:test'
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { redisRunTarget } from '../src/fork/module/Redis/RedisProcessOwnership'
import {
  startWindowsRedisService,
  type RedisStartProcessItem,
  type RedisWindowsStartDeps
} from '../src/fork/module/Redis/RedisWindowsStart'

const root = mkdtempSync(join(tmpdir(), 'envforge-redis-start-'))
const children = new Set<ChildProcess>()

function targetFor(bin = 'D:\\app\\redis-8.12.2\\redis-server.exe') {
  return redisRunTarget({ version: '8.12.2', bin }, true, root)
}

function daemonFor(target: ReturnType<typeof targetFor>, pid: number, created: string) {
  return {
    PID: `${pid}`,
    COMMAND: `"${target.canonicalBinary}" ${target.runConfName}`,
    EXECUTABLE: target.canonicalBinary,
    CREATED: created
  }
}

interface Harness {
  deps: RedisWindowsStartDeps
  logs: string[]
  polls: number
  recorded: string[]
  cleared: number
}

function harness(
  overrides: Partial<RedisWindowsStartDeps> & {
    /** Poll index at which the daemon first appears; 0 = immediately. */
    appearAtPoll?: number
    daemonPid?: string
    daemonCreated?: string
    target?: ReturnType<typeof targetFor>
    port?: number
    readyAfterPoll?: number
    staleCandidate?: boolean
  } = {}
): Harness {
  const logs: string[] = []
  const recorded: string[] = []
  const state = { polls: 0, cleared: 0, clearedBeforeLaunch: -1 }
  const clock = { ms: Date.UTC(2026, 11, 10, 4, 0, 0) }
  const target = overrides.target ?? targetFor()
  const daemonPid = overrides.daemonPid ?? '4242'
  const daemonCreated = overrides.daemonCreated ?? new Date(clock.ms).toISOString()
  const appearAtPoll = overrides.appearAtPoll ?? 0
  const deps: RedisWindowsStartDeps = {
    target,
    port: overrides.port ?? 6379,
    launch: overrides.launch ?? (async () => ({ 'APP-Service-Start-PID': '' })),
    listProcesses: async () => {
      state.polls++
      const items: RedisStartProcessItem[] = []
      if (state.polls > appearAtPoll) {
        items.push(daemonFor(target, Number(daemonPid), daemonCreated))
      }
      if (overrides.staleCandidate) {
        items.push(daemonFor(target, 999, new Date(clock.ms - 86_400_000).toISOString()))
      }
      return items
    },
    loopbackListeningPids: async () =>
      state.polls >= (overrides.readyAfterPoll ?? 0) ? [daemonPid] : [],
    clearLaunchRecord: async () => {
      state.cleared++
      state.clearedBeforeLaunch = state.polls
    },
    recordLaunch: async (pid: string) => {
      recorded.push(pid)
    },
    sleep: async (ms: number) => {
      clock.ms += ms
    },
    now: () => clock.ms,
    log: (level: string, message: string) => {
      logs.push(`${level}:${message}`)
    },
    successMessage: (pid: string) => `started pid=${pid}`,
    classifyFailure: async (launcherError?: unknown) => {
      const detail = launcherError instanceof Error ? launcherError.message : 'classified failure'
      return new Error(`[REDIS_TEST_CLASSIFIED] ${detail}`)
    }
  }
  Object.assign(deps, overrides)
  return {
    deps,
    logs,
    recorded,
    get polls() {
      return state.polls
    },
    get cleared() {
      return state.cleared
    }
  }
}

function startForeground(): ChildProcess {
  const cp = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
    stdio: 'ignore',
    windowsHide: true
  })
  children.add(cp)
  return cp
}

test.after(() => {
  for (const cp of children) if (cp.exitCode === null && cp.signalCode === null) cp.kill('SIGTERM')
  rmSync(root, { recursive: true, force: true })
})

test('early exit 0 followed by a verified daemon is one success with the real PID', async () => {
  const target = targetFor()
  const daemon = startForeground()
  const pid = `${daemon.pid}`
  const h = harness({
    target,
    daemonPid: pid,
    launch: async () => ({ 'APP-Service-Start-PID': '', 'APP-Service-Launcher-Exit': { code: 0, signal: null } })
  })
  const outcome = await startWindowsRedisService(h.deps)
  assert.equal(outcome.started, true)
  assert.equal(outcome.started && outcome.pid, pid, 'the reported PID is the live daemon')
  assert.equal(outcome.started && outcome.recovered, true)
  assert.deepEqual(h.logs.length, 1)
  assert.match(h.logs[0], /^info:started pid=/)
  assert.deepEqual(h.recorded, [pid])
})

test('exit 0 with no daemon is one terminal failure and no success', async () => {
  const h = harness({ appearAtPoll: 10_000 })
  const outcome = await startWindowsRedisService(h.deps)
  assert.equal(outcome.started, false)
  assert.equal(!outcome.started && outcome.reason, 'no-process')
  assert.equal(h.logs.length, 1)
  assert.match(h.logs[0], /^error:\[REDIS_TEST_CLASSIFIED\]/)
})

test('a nonzero launcher exit keeps its evidence and still fails once', async () => {
  const h = harness({
    appearAtPoll: 10_000,
    launch: async () => ({
      'APP-Service-Start-PID': '',
      'APP-Service-Launcher-Exit': { code: 1, signal: null }
    })
  })
  const outcome = await startWindowsRedisService(h.deps)
  assert.equal(outcome.started, false)
  assert.equal(h.logs.length, 1)
  assert.match(h.logs[0], /^error:/)
})

test('a spawn failure is one classified failure', async () => {
  const h = harness({
    launch: async () => {
      throw new Error('spawn redis-server ENOENT')
    }
  })
  const outcome = await startWindowsRedisService(h.deps)
  assert.equal(outcome.started, false)
  assert.equal(!outcome.started && outcome.reason, 'spawn-failure')
  assert.equal(h.logs.length, 1)
  assert.match(h.logs[0], /ENOENT/)
})

test('slow readiness succeeds without a premature failure', async () => {
  const h = harness({ appearAtPoll: 3, readyAfterPoll: 4 })
  const outcome = await startWindowsRedisService(h.deps)
  assert.equal(outcome.started, true)
  assert.equal(h.polls >= 4, true, 'polled until the daemon was both present and listening')
  assert.equal(h.logs.length, 1)
  assert.match(h.logs[0], /^info:/)
})

test('the previous attempt record is cleared before launching', async () => {
  const daemon = startForeground()
  let clearedBeforeLaunch = -1
  let launched = false
  const h = harness({
    daemonPid: `${daemon.pid}`,
    launch: async () => {
      launched = true
      clearedBeforeLaunch = launched && h.cleared
      return { 'APP-Service-Start-PID': '', 'APP-Service-Launcher-Exit': { code: 0, signal: null } }
    }
  })
  const outcome = await startWindowsRedisService(h.deps)
  assert.equal(outcome.started, true)
  assert.equal(clearedBeforeLaunch, 1, 'the stale record is gone before the launcher runs')
  assert.equal(h.cleared, 1)
})

test('an owned but stale candidate fails closed as ambiguous', async () => {
  const h = harness({ appearAtPoll: 10_000, staleCandidate: true })
  const outcome = await startWindowsRedisService(h.deps)
  assert.equal(outcome.started, false)
  assert.equal(!outcome.started && outcome.reason, 'ambiguous')
  assert.equal(h.logs.length, 1)
})

test('an owned daemon that never listens fails as not-ready', async () => {
  const h = harness({ readyAfterPoll: 10_000 })
  const outcome = await startWindowsRedisService(h.deps)
  assert.equal(outcome.started, false)
  assert.equal(!outcome.started && outcome.reason, 'not-ready')
  assert.equal(h.logs.length, 1)
})

test('the wait is bounded by the deadline, not by the caller', async () => {
  const h = harness({ appearAtPoll: 10_000 })
  const outcome = await startWindowsRedisService(h.deps)
  assert.equal(outcome.started, false)
  assert.equal(h.polls <= 22, true, `bounded polls, saw ${h.polls}`)
})

test('a foreground service announces its own PID and is not polled', async () => {
  const daemon = startForeground()
  let listed = 0
  const h = harness({
    launch: async () => ({ 'APP-Service-Start-PID': `${daemon.pid}` }),
    listProcesses: async () => {
      listed++
      return []
    }
  })
  const outcome = await startWindowsRedisService(h.deps)
  assert.equal(outcome.started, true)
  assert.equal(outcome.started && outcome.pid, `${daemon.pid}`)
  assert.equal(outcome.started && outcome.recovered, false)
  assert.equal(listed, 0, 'no process polling for a foreground launcher')
  assert.equal(h.logs.length, 1)
  assert.deepEqual(h.recorded, [`${daemon.pid}`])
})

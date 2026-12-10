/**
 * Host proof for the corrected Windows Redis start path.
 *
 * This drives the production coordinator (`startWindowsRedisService`) against the real
 * MSYS2 Redis binaries, the real ownership predicate and the real Windows process and
 * listener queries. Each start uses the same launch shape the module uses: a bare
 * per-root configuration name with the root as the working directory, which is what
 * MSYS2 builds can actually open.
 *
 * Usage: tsx scripts/redis-start-host-proof.ts <redis-runtime-dir> [...]
 *
 * It creates disposable roots under the temp directory, starts and stops only the
 * processes it launched, and leaves host services alone.
 */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { execFile } from 'node:child_process'
import { mkdir, readFile, rm, writeFile, cp } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import {
  filterWindowsRedisOwnedProcesses,
  isWindowsRedisOwnedProcess,
  readRedisLaunchRecord,
  redisRunTarget,
  removeRedisLaunchRecord,
  writeRedisLaunchRecord
} from '../src/fork/module/Redis/RedisProcessOwnership'
import { startWindowsRedisService } from '../src/fork/module/Redis/RedisWindowsStart'
import {
  collectRedisStartDiagnostics,
  detectRedisBindFailure,
  detectRedisPortCollision,
  formatRedisBindFailureMessage,
  formatRedisPortCollisionMessage
} from '../src/fork/module/Redis/RedisStartError'
import { ProcessListFetch, fetchLoopbackListeningPids } from '../src/shared/Process'

const execFileAsync = promisify(execFile)
const repoRoot = process.cwd()
const proofRoot = join(tmpdir(), 'envforge-redis-host-proof')
const CONSECUTIVE_STARTS = 10
let lastLauncherOutput = (): string => ''

/** redis.conf on this platform accepts the forward-slash form the module also writes. */
function unixPath(target: string): string {
  return target.replace(/\\/g, '/')
}

interface Runtime {
  label: string
  dir: string
  bin: string
  cli: string
  version: string
}

function runtimeFrom(input: string): Runtime {
  const dir = input
  const bin = join(dir, 'redis-server.exe')
  const cli = join(dir, 'redis-cli.exe')
  assert.ok(existsSync(bin), `missing redis-server.exe in ${dir}`)
  assert.ok(existsSync(cli), `missing redis-cli.exe in ${dir}`)
  const version = (dir.match(/Redis-([\d.]+)-Windows/) ?? [])[1]
  assert.ok(version, `cannot read the version from ${dir}`)
  return { label: `msys2-${version}`, dir, bin, cli, version }
}

async function freePort(): Promise<number> {
  const net = await import('node:net')
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close(() => resolve(port))
    })
  })
}

async function writeConf(options: {
  redisDir: string
  major: string
  port: number
  daemonize: boolean
}): Promise<string> {
  const template = await readFile(join(repoRoot, 'static/tmpl/Windows/redis.conf'), 'utf-8')
  const dbDir = join(options.redisDir, `db-${options.major}`)
  await mkdir(dbDir, { recursive: true })
  const content = template
    .replace(/#PID_PATH#/g, unixPath(join(options.redisDir, 'redis.pid')))
    .replace(/#LOG_PATH#/g, unixPath(join(options.redisDir, `redis-${options.major}.log`)))
    .replace(/#DB_PATH#/g, unixPath(dbDir))
    .replace(/^port\s+\d+$/m, `port ${options.port}`)
    .replace(/^daemonize\s+\w+$/m, `daemonize ${options.daemonize ? 'yes' : 'no'}`)
  const file = join(options.redisDir, `redis-${options.major}.conf`)
  await writeFile(file, content)
  return file
}

async function cli(cliPath: string, port: number, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync(cliPath, ['-h', '127.0.0.1', '-p', `${port}`, ...args], {
    timeout: 8000,
    windowsHide: true
  })
  return stdout.trim()
}

async function startOnce(options: {
  runtime: Runtime
  redisDir: string
  port: number
  daemonize: boolean
  target: ReturnType<typeof redisRunTarget>
}): Promise<{ started: boolean; pid: string; logs: string[]; error?: string; elapsedMs: number }> {
  const { runtime, redisDir, target, port } = options
  const major = options.runtime.version.split('.')[0]
  const sourceConf = await writeConf({ redisDir, major, port, daemonize: options.daemonize })
  const runConf = target.canonicalRunConf
  await cp(sourceConf, runConf)
  const logs: string[] = []
  const startedAt = Date.now()
  const outcome = await startWindowsRedisService({
    target,
    port,
    launch: async () => {
      const child = spawn(runtime.bin, [target.runConfName], {
        cwd: redisDir,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true
      })
      let launcherOutput = ''
      child.stdout?.on('data', (chunk) => (launcherOutput += `${chunk}`))
      child.stderr?.on('data', (chunk) => (launcherOutput += `${chunk}`))
      lastLauncherOutput = () => launcherOutput
      const exit = await new Promise<
        | { running: true }
        | { running: false; code: number | null; signal: NodeJS.Signals | null }
      >((resolve) => {
        const timer = setTimeout(() => resolve({ running: true }), 4000)
        child.once('exit', (code, signal) => {
          clearTimeout(timer)
          resolve({ running: false, code, signal })
        })
      })
      if (exit.running) return { 'APP-Service-Start-PID': `${child.pid}` }
      return {
        'APP-Service-Start-PID': '',
        'APP-Service-Launcher-Exit': { code: exit.code, signal: exit.signal }
      }
    },
    listProcesses: () => ProcessListFetch(),
    loopbackListeningPids: (value) => fetchLoopbackListeningPids(value),
    clearLaunchRecord: () => removeRedisLaunchRecord(redisDir, target.runConfName),
    recordLaunch: async (pid: string) => {
      const list = await ProcessListFetch()
      const identity = list.find((item) => `${item.PID}` === pid)
      await writeRedisLaunchRecord(redisDir, {
        runConfName: target.runConfName,
        canonicalRoot: target.canonicalRoot,
        canonicalBinary: target.canonicalBinary,
        pid,
        created: identity?.CREATED
      })
    },
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now: () => Date.now(),
    log: (level, message) => {
      logs.push(`${level}:${message}`)
    },
    successMessage: (pid) => `started pid=${pid}`,
    classifyFailure: async (launcherError) => {
      const errMsg = launcherError instanceof Error ? launcherError.message : String(launcherError ?? '')
      const diag = await collectRedisStartDiagnostics({
        read: async () =>
          [join(redisDir, `redis-${major}.log`)]
            .filter((path) => existsSync(path))
            .map((path) => readFileSync(path, 'utf8'))
            .concat(lastLauncherOutput())
            .join('\n'),
        sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms))
      })
      const bind = detectRedisBindFailure(diag, errMsg, port)
      const occupied =
        bind.isBindFailure && bind.kind === 'unknown'
          ? (await fetchLoopbackListeningPids(`${port}`)).length > 0
          : false
      const collision = detectRedisPortCollision(diag, errMsg, port, {
        configuredPortOccupied: occupied
      })
      if (collision.isPortCollision) {
        return new Error(formatRedisPortCollisionMessage(collision.port, collision.detail))
      }
      if (bind.isBindFailure) {
        return new Error(formatRedisBindFailureMessage(bind.kind ?? 'unknown', bind.port ?? port, bind.detail))
      }
      return new Error(`start failed: ${errMsg}`)
    }
  })
  return {
    started: outcome.started,
    pid: outcome.started ? outcome.pid : '',
    logs,
    error: outcome.started ? undefined : outcome.error.message,
    elapsedMs: Date.now() - startedAt
  }
}

async function stopOwned(redisDir: string, target: ReturnType<typeof redisRunTarget>): Promise<number> {
  const record = await readRedisLaunchRecord(redisDir, target.runConfName)
  const owned = filterWindowsRedisOwnedProcesses(await ProcessListFetch(), {
    ...target,
    launchRecord: record
  })
  for (const item of owned) process.kill(Number(item.PID))
  await new Promise((resolve) => setTimeout(resolve, 600))
  return owned.length
}

async function assertStopped(redisDir: string, target: ReturnType<typeof redisRunTarget>): Promise<void> {
  const owned = filterWindowsRedisOwnedProcesses(await ProcessListFetch(), {
    ...target,
    launchRecord: await readRedisLaunchRecord(redisDir, target.runConfName)
  })
  assert.equal(owned.length, 0, 'no owned Redis process may survive a reported stop')
}

async function occupyPort(): Promise<{ port: number; pid: string; close: () => Promise<void> }> {
  const port = await freePort()
  // The template has no `bind` directive, so Redis listens on the wildcard address.
  // A loopback-only listener does not conflict with that on this platform, and a plain
  // Node listener can even be taken over through SO_REUSEADDR. .NET can request an
  // exclusive wildcard address, which makes the bind fail the way a foreign server
  // holding the user's port does.
  const command = [
    `$l = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, ${port})`,
    '$l.ExclusiveAddressUse = $true',
    '$l.Start()',
    'Start-Sleep -Seconds 240'
  ].join('; ')
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
    stdio: 'ignore',
    windowsHide: true
  })
  for (let attempt = 0; attempt < 40; attempt++) {
    const listeners = await fetchLoopbackListeningPids(`${port}`)
    if (listeners.length > 0) break
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  const listeners = await fetchLoopbackListeningPids(`${port}`)
  assert.equal(listeners.includes(`${child.pid}`), true, 'the occupying listener must own the port')
  return {
    port,
    pid: `${child.pid}`,
    close: async () => {
      if (child.exitCode === null) child.kill()
      for (let attempt = 0; attempt < 60; attempt++) {
        if ((await fetchLoopbackListeningPids(`${port}`)).length === 0) return
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      throw new Error(`the occupying listener on ${port} did not release`)
    }
  }
}

const report: string[] = []
function record(line: string): void {
  report.push(line)
  console.log(line)
}

async function main(): Promise<void> {
  const runtimes = process.argv.slice(2).map(runtimeFrom)
  assert.ok(runtimes.length > 0, 'pass at least one Redis runtime directory')
  await rm(proofRoot, { recursive: true, force: true })
  await mkdir(proofRoot, { recursive: true })

  for (const runtime of runtimes) {
    const asciiRoot = join(proofRoot, `${runtime.label}-rootA`)
    const relocatedRoot = join(proofRoot, `${runtime.label} reloc uni \u00e9\u00e8`)
    for (const redisDir of [asciiRoot, relocatedRoot]) await mkdir(redisDir, { recursive: true })
    const targetA = redisRunTarget({ version: runtime.version, bin: runtime.bin }, true, asciiRoot)
    const targetB = redisRunTarget({ version: runtime.version, bin: runtime.bin }, true, relocatedRoot)
    record(`RUNTIME ${runtime.label} bin=${runtime.bin}`)
    record(`ROOTS ascii=${JSON.stringify(asciiRoot)} relocated=${JSON.stringify(relocatedRoot)}`)
    record(`RUN_CONF_A=${targetA.runConfName} RUN_CONF_B=${targetB.runConfName}`)
    assert.notEqual(targetA.runConfName, targetB.runConfName, 'per-root run conf must differ')
    // Stop anything this proof itself left behind from an interrupted earlier run.
    await stopOwned(asciiRoot, targetA)
    await stopOwned(relocatedRoot, targetB)

    // 1. Consecutive daemonized starts, one terminal success each, no false failure.
    const portA = await freePort()
    let failures = 0
    for (let index = 1; index <= CONSECUTIVE_STARTS; index++) {
      const attempt = await startOnce({
        runtime,
        redisDir: asciiRoot,
        port: portA,
        daemonize: true,
        target: targetA
      })
      const listeners = await fetchLoopbackListeningPids(`${portA}`)
      const ok =
        attempt.started &&
        attempt.logs.length === 1 &&
        attempt.logs[0].startsWith('info:') &&
        listeners.includes(attempt.pid) &&
        (await cli(runtime.cli, portA, ['PING'])) === 'PONG'
      if (!ok) failures++
      record(
        `START ${index}/${CONSECUTIVE_STARTS} daemonize=yes started=${attempt.started} pid=${attempt.pid} listeners=${listeners.join(',')} logs=${attempt.logs.length} ms=${attempt.elapsedMs} ok=${ok} error=${JSON.stringify(attempt.error ?? '')}`
      )
      assert.equal(attempt.started, true, `start ${index} must succeed`)
      assert.equal(attempt.logs.length, 1, `start ${index} must emit exactly one terminal log`)
      assert.match(attempt.logs[0], /^info:/, `start ${index} must not log a terminal failure`)
      assert.equal(listeners.includes(attempt.pid), true, `the reported PID owns the port`)
      await cli(runtime.cli, portA, ['SHUTDOWN', 'NOSAVE'])
      await new Promise((resolve) => setTimeout(resolve, 300))
      await assertStopped(asciiRoot, targetA)
    }
    record(`CONSECUTIVE_RESULT runtime=${runtime.label} starts=${CONSECUTIVE_STARTS} false_failures=${failures}`)
    assert.equal(failures, 0, 'no start may log a false terminal failure')

    // 2. Foreground mode: the launcher is the service.
    const foregroundPort = await freePort()
    const foreground = await startOnce({
      runtime,
      redisDir: asciiRoot,
      port: foregroundPort,
      daemonize: false,
      target: targetA
    })
    record(
      `FOREGROUND started=${foreground.started} pid=${foreground.pid} logs=${JSON.stringify(foreground.logs)}`
    )
    assert.equal(foreground.started, true)
    assert.equal((await cli(runtime.cli, foregroundPort, ['PING'])), 'PONG')
    await stopOwned(asciiRoot, targetA)
    await assertStopped(asciiRoot, targetA)

    // 3. A real occupied port fails closed, names the port, and leaves the listener alone.
    const occupied = await occupyPort()
    const collisionAttempt = await startOnce({
      runtime,
      redisDir: asciiRoot,
      port: occupied.port,
      daemonize: true,
      target: targetA
    })
    record(
      `COLLISION started=${collisionAttempt.started} error=${JSON.stringify(collisionAttempt.error)}`
    )
    assert.equal(collisionAttempt.started, false, 'a real collision must fail the start')
    assert.ok(collisionAttempt.error, 'the failure must be reported')
    assert.match(collisionAttempt.error!, new RegExp(`^\\[REDIS_PORT_COLLISION:PORT=${occupied.port}\\]`))
    const survivingListeners = await fetchLoopbackListeningPids(`${occupied.port}`)
    assert.equal(
      survivingListeners.includes(occupied.pid),
      true,
      'the unrelated listener must survive and still own the port'
    )
    await occupied.close()
    await assertStopped(asciiRoot, targetA)

    // 4. Free-port recovery through the active run configuration.
    const recoveryPort = await freePort()
    const recovered = await startOnce({
      runtime,
      redisDir: asciiRoot,
      port: recoveryPort,
      daemonize: true,
      target: targetA
    })
    record(`FREEPORT_RECOVERY started=${recovered.started} pid=${recovered.pid}`)
    assert.equal(recovered.started, true)
    assert.equal(await cli(runtime.cli, recoveryPort, ['PING']), 'PONG')

    // 5. Restart persistence: a key written before the stop survives the restart.
    assert.equal(await cli(runtime.cli, recoveryPort, ['SET', 'proof:sentinel', 'survived']), 'OK')
    assert.equal(await cli(runtime.cli, recoveryPort, ['SAVE']), 'OK')
    const beforeStop = await cli(runtime.cli, recoveryPort, ['GET', 'proof:sentinel'])
    const stoppedCount = await stopOwned(asciiRoot, targetA)
    await assertStopped(asciiRoot, targetA)
    const restarted = await startOnce({
      runtime,
      redisDir: asciiRoot,
      port: recoveryPort,
      daemonize: true,
      target: targetA
    })
    const afterRestart = await cli(runtime.cli, recoveryPort, ['GET', 'proof:sentinel'])
    record(
      `RESTART stopped=${stoppedCount} started=${restarted.started} key_before=${beforeStop} key_after=${afterRestart}`
    )
    assert.equal(afterRestart, 'survived', 'the sentinel key must survive stop and restart')

    // 6. Two isolated roots with the same executable: independent ownership.
    const portB = await freePort()
    const rootBStart = await startOnce({
      runtime,
      redisDir: relocatedRoot,
      port: portB,
      daemonize: true,
      target: targetB
    })
    const processB = (await ProcessListFetch()).find((item) => `${item.PID}` === rootBStart.pid)
    assert.ok(processB, 'the relocated root daemon must exist')
    assert.equal(
      isWindowsRedisOwnedProcess(processB!, { ...targetA, launchRecord: await readRedisLaunchRecord(asciiRoot, targetA.runConfName) }),
      false,
      'root A must not own root B process'
    )
    assert.equal(
      isWindowsRedisOwnedProcess(processB!, { ...targetB, launchRecord: await readRedisLaunchRecord(relocatedRoot, targetB.runConfName) }),
      true,
      'root B must own its own process'
    )
    assert.equal(await cli(runtime.cli, portB, ['PING']), 'PONG')
    // Root A still answers on its port while root B runs: no cross-root interference.
    assert.equal(await cli(runtime.cli, recoveryPort, ['PING']), 'PONG')
    const rootAAlive = (await ProcessListFetch()).find((item) => `${item.PID}` === restarted.pid)
    assert.ok(rootAAlive, 'root A process must survive root B start')
    record(
      `TWO_ROOTS a_pid=${restarted.pid} b_pid=${rootBStart.pid} a_ok=true b_ok=true isolated=true`
    )
    await stopOwned(relocatedRoot, targetB)
    await assertStopped(relocatedRoot, targetB)
    await cli(runtime.cli, recoveryPort, ['SHUTDOWN', 'NOSAVE'])
    await new Promise((resolve) => setTimeout(resolve, 300))
    await assertStopped(asciiRoot, targetA)
    record(`RUNTIME_DONE ${runtime.label}`)
  }
  record('HOST_PROOF_OK')
}

try {
  await main()
} catch (error) {
  console.error(`HOST_PROOF_FAILED: ${error}`)
  process.exitCode = 1
}

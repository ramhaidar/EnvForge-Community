/**
 * Opt-in live Windows scenarios for the Redis module. Not part of the automated
 * suites: it needs real Redis runtimes (native 7.4.0 and the MSYS2 8.12.2 build)
 * and starts real servers on loopback ports.
 *
 *   ENVFORGE_REDIS_NATIVE_BIN=<redis-server.exe> \
 *   ENVFORGE_REDIS_MSYS2_BIN=<redis-server.exe> \
 *   tsx scripts/redis-module-windows-scenarios.ts
 *
 * Scenarios:
 *   1. two managed roots sharing one executable: stopping A leaves B serving
 *   2. unrelated server with the same executable and the legacy relative
 *      configuration name is never adopted by either root
 *   3. real bind collision on an occupied port: reported as a collision, no
 *      managed child left behind, the unrelated listener keeps serving
 */
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

function findUnusedLoopbackPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close((err) => (err ? reject(err) : resolve(port)))
    })
  })
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error: any) {
    return error?.code !== 'ESRCH'
  }
}

function ping(cli: string, port: number): string {
  const res = spawnSync(cli, ['-h', '127.0.0.1', '-p', String(port), 'PING'], {
    encoding: 'utf8'
  })
  return `${res.stdout ?? ''}`.trim()
}

async function main() {
  if (process.platform !== 'win32') throw new Error('Windows only')

  const nativeBin = process.env.ENVFORGE_REDIS_NATIVE_BIN?.trim()
  const msys2Bin = process.env.ENVFORGE_REDIS_MSYS2_BIN?.trim()
  if (!nativeBin || !msys2Bin) {
    throw new Error('Set ENVFORGE_REDIS_NATIVE_BIN and ENVFORGE_REDIS_MSYS2_BIN')
  }
  for (const bin of [nativeBin, msys2Bin]) {
    if (!existsSync(bin)) throw new Error(`Missing runtime: ${bin}`)
  }

  const root = mkdtempSync(join(tmpdir(), 'envforge-redis-scenarios-'))
  const dataRoot = join(root, 'EnvHarbor-Community-Data')
  const staticDir = join(root, 'static')
  mkdirSync(join(staticDir, 'tmpl'), { recursive: true })
  writeFileSync(
    join(staticDir, 'tmpl', 'redis.conf'),
    readFileSync(join(process.cwd(), 'static', 'tmpl', 'Windows', 'redis.conf'), 'utf8')
  )
  ;(global as any).Server = {
    BaseDir: join(dataRoot, 'server'),
    RedisDir: join(dataRoot, 'server', 'redis'),
    Static: staticDir,
    isCommunity: true,
    Lang: 'en'
  }

  const { default: redis } = await import('../src/fork/module/Redis/index')
  const { redisRunTarget, redisWindowsAppConfName } = await import(
    '../src/fork/module/Redis/RedisProcessOwnership'
  )
  const cli = (bin: string) => join(dirname(bin), 'redis-cli.exe')

  const versionFor = (bin: string, version: string) => ({
    version,
    bin,
    path: dirname(bin),
    typeFlag: 'redis',
    num: Number(version.split('.')[0]) * 10
  })

  const started: string[] = []
  const cleanup = () => {
    for (const pid of started) {
      if (!pid) continue
      if (isProcessAlive(Number(pid))) {
        spawnSync('taskkill.exe', ['/PID', pid, '/T', '/F'], { stdio: 'ignore' })
      }
    }
  }

  const prepareRoot = async (bin: string, version: string, tag: string, port: number) => {
    const redisDir = join(dataRoot, tag, 'server', 'redis')
    ;(global as any).Server.RedisDir = redisDir
    redis.init()
    const ver: any = versionFor(bin, version)
    const confFile = await redis.initConf(ver)
    const text =
      readFileSync(confFile, 'utf8')
        .replace(/^port\s+\d+/m, `port ${port}`)
        .replace(/^daemonize\s+yes/m, 'daemonize no') + '\nbind 127.0.0.1\n'
    writeFileSync(confFile, text)
    return { ver, redisDir, confFile }
  }

  try {
    // --- Scenario 1: two roots, one executable, stop isolation -----------------
    const portA = await findUnusedLoopbackPort()
    const portB = await findUnusedLoopbackPort()
    const a = await prepareRoot(msys2Bin, '8.12.2', 'PortableA', portA)
    const startA: any = await redis.startService(a.ver)
    const pidA = String(startA['APP-Service-Start-PID'])
    started.push(pidA)
    assert.equal(ping(cli(msys2Bin), portA), 'PONG', 'root A did not start')

    const b = await prepareRoot(msys2Bin, '8.12.2', 'PortableB', portB)
    const startB: any = await redis.startService(b.ver)
    const pidB = String(startB['APP-Service-Start-PID'])
    started.push(pidB)
    assert.equal(ping(cli(msys2Bin), portB), 'PONG', 'root B did not start')

    const nameA = redisRunTarget(a.ver, true, a.redisDir).runConfName
    const nameB = redisRunTarget(b.ver, true, b.redisDir).runConfName
    assert.notEqual(nameA, nameB, 'two roots must not share one run configuration name')

    // --- Scenario 2: unrelated server with the legacy relative name ------------
    const portC = await findUnusedLoopbackPort()
    const legacyDir = join(root, 'UnrelatedLaragonRedis')
    mkdirSync(legacyDir, { recursive: true })
    const legacyConfName = redisWindowsAppConfName('8.12.2', true)
    const legacyConf = join(legacyDir, legacyConfName)
    writeFileSync(
      legacyConf,
      `port ${portC}\nbind 127.0.0.1\nprotected-mode yes\ndaemonize no\ndir "${legacyDir.replace(/\\/g, '/')}"\nlogfile "${join(legacyDir, 'legacy.log').replace(/\\/g, '/')}"\n`
    )
    const legacy = spawn(msys2Bin, [legacyConfName], {
      cwd: legacyDir,
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    })
    legacy.unref()
    const legacyPid = String(legacy.pid ?? '')
    started.push(legacyPid)
    await new Promise((resolve) => setTimeout(resolve, 1200))
    assert.equal(ping(cli(msys2Bin), portC), 'PONG', 'unrelated server did not start')

    // Stop root A: B and the unrelated server must both keep serving.
    ;(global as any).Server.RedisDir = a.redisDir
    redis.init()
    const stopA: any = await redis.stopService({ ...a.ver, pid: pidA })
    assert.ok(stopA['APP-Service-Stop-PID'].includes(pidA), 'stop A did not report its own PID')
    assert.equal(isProcessAlive(Number(pidA)), false, 'root A still alive')
    assert.equal(ping(cli(msys2Bin), portB), 'PONG', 'stopping A also stopped B')
    assert.equal(isProcessAlive(Number(pidB)), true, 'root B process gone')
    assert.equal(ping(cli(msys2Bin), portC), 'PONG', 'stopping A killed the unrelated server')

    // Stop B.
    ;(global as any).Server.RedisDir = b.redisDir
    redis.init()
    const stopB: any = await redis.stopService({ ...b.ver, pid: pidB })
    assert.ok(stopB['APP-Service-Stop-PID'].includes(pidB))
    assert.equal(isProcessAlive(Number(pidB)), false, 'root B still alive')
    assert.equal(ping(cli(msys2Bin), portC), 'PONG', 'unrelated server was killed')

    // --- Scenario 3: real bind collision with a valid config -------------------
    const occupied = await new Promise<Server>((resolve, reject) => {
      const server = createServer((socket) => socket.end())
      server.once('error', reject)
      server.listen(portA, '127.0.0.1', () => resolve(server))
    })
    try {
      ;(global as any).Server.RedisDir = a.redisDir
      redis.init()
      let collisionError = ''
      try {
        const res: any = await redis.startService(a.ver)
        const pid = String(res['APP-Service-Start-PID'] ?? '')
        if (pid) started.push(pid)
        assert.fail(`expected a bind failure, got PID ${pid}`)
      } catch (error: any) {
        collisionError = `${error?.message ?? error}`
      }
      assert.match(collisionError, /^\[REDIS_PORT_COLLISION:PORT=\d+\]/, 'collision not reported')
      assert.equal(collisionError.includes(String(portA)), true, 'collision message lacks the port')
      const leftovers = spawnSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-Command',
          `@(Get-CimInstance Win32_Process -Filter "Name='redis-server.exe'" | Where-Object { $_.CommandLine -like '*${nameA}*' }).Count`
        ],
        { encoding: 'utf8' }
      )
      assert.equal(`${leftovers.stdout}`.trim(), '0', 'managed child left behind after bind failure')
    } finally {
      await new Promise<void>((resolve) => occupied.close(() => resolve()))
    }

    // Correct the port in the managed config and retry: the same root must start.
    const fixedPort = await findUnusedLoopbackPort()
    const retryText = readFileSync(a.confFile, 'utf8').replace(/^port\s+\d+/m, `port ${fixedPort}`)
    writeFileSync(a.confFile, retryText)
    ;(global as any).Server.RedisDir = a.redisDir
    redis.init()
    const retry: any = await redis.startService(a.ver)
    const retryPid = String(retry['APP-Service-Start-PID'])
    started.push(retryPid)
    assert.equal(ping(cli(msys2Bin), fixedPort), 'PONG', 'retry on the corrected port failed')
    await redis.stopService({ ...a.ver, pid: retryPid })
    assert.equal(isProcessAlive(Number(retryPid)), false)

    console.log(
      JSON.stringify({
        ok: true,
        nameA,
        nameB,
        portA,
        portB,
        portC,
        fixedPort,
        collisionReported: true,
        isolation: 'stop A left B and the unrelated server alive',
        retryAfterPortFix: 'PONG'
      })
    )
  } finally {
    cleanup()
    rmSync(root, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

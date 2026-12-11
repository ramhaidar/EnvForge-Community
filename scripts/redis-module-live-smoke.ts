import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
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

async function main() {
  if (process.platform !== 'win32') {
    throw new Error('scripts/redis-module-live-smoke.ts requires Windows')
  }

  const redisBin =
    process.env.ENVFORGE_REDIS_BIN?.trim() ||
    'D:\\laragonzo\\bin\\redis\\redis-x64-7.4.0\\redis-server.exe'
  const redisVersion = process.env.ENVFORGE_REDIS_VERSION?.trim() || '7.4.0'
  const major = redisVersion.split('.')[0]
  const keepDaemonize = process.env.ENVFORGE_REDIS_DAEMONIZE?.trim() === 'keep'
  const redisCli = join(dirname(redisBin), 'redis-cli.exe')
  if (!existsSync(redisBin) || !existsSync(redisCli)) {
    throw new Error(`Native Redis binaries not found at ${redisBin} / ${redisCli}`)
  }

  const root = mkdtempSync(join(tmpdir(), 'envforge-redis-module-smoke-'))
  const dataRoot = join(root, 'EnvHarbor-Community-Data')
  const redisDir = join(dataRoot, 'server', 'redis')
  const distStatic = join(process.cwd(), 'dist', 'electron', 'static')
  let staticDir = distStatic
  if (!existsSync(join(distStatic, 'tmpl', 'redis.conf'))) {
    staticDir = join(root, 'static')
    mkdirSync(join(staticDir, 'tmpl'), { recursive: true })
    writeFileSync(
      join(staticDir, 'tmpl', 'redis.conf'),
      readFileSync(join(process.cwd(), 'static', 'tmpl', 'Windows', 'redis.conf'), 'utf8')
    )
  }

  ;(global as any).Server = {
    BaseDir: join(dataRoot, 'server'),
    RedisDir: redisDir,
    Static: staticDir,
    isCommunity: true,
    Lang: 'en'
  }

  const { default: redis } = await import('../src/fork/module/Redis/index')
  redis.init()

  const port = await findUnusedLoopbackPort()
  const version: any = {
    version: redisVersion,
    bin: redisBin,
    path: dirname(redisBin),
    typeFlag: 'redis',
    num: Number(major) * 10
  }

  let startedPid: string | undefined
  try {
    const confFile = await redis.initConf(version)
    assert.equal(existsSync(join(redisDir, `redis-${major}.managed.json`)), true)
    let confText = readFileSync(confFile, 'utf8')
    confText = confText
      .replace(/^port\s+\d+/m, `port ${port}`)
      .replace(/^daemonize\s+yes/m, keepDaemonize ? 'daemonize yes' : 'daemonize no')
    confText += '\nbind 127.0.0.1\nprotected-mode yes\n'
    writeFileSync(confFile, confText)

    const runOne = async () => {
      const startRes: any = await redis.startService(version)
      const pid = String(startRes['APP-Service-Start-PID'] ?? '')
      assert.ok(pid, 'Redis module startService did not return a PID')
      await new Promise((resolve) => setTimeout(resolve, 1000))
      const ping = spawnSync(redisCli, ['-h', '127.0.0.1', '-p', String(port), 'PING'], {
        encoding: 'utf8'
      })
      assert.equal(ping.status, 0, `redis-cli PING failed: ${ping.stderr}`)
      assert.equal(ping.stdout.trim(), 'PONG')
      return { pid, ping: ping.stdout.trim() }
    }

    const first = await runOne()
    startedPid = first.pid

    const set = spawnSync(
      redisCli,
      ['-h', '127.0.0.1', '-p', String(port), 'SET', 'envforge:smoke:sentinel', 'ok'],
      { encoding: 'utf8' }
    )
    assert.equal(set.status, 0, `redis-cli SET failed: ${set.stderr}`)
    const save = spawnSync(redisCli, ['-h', '127.0.0.1', '-p', String(port), 'SAVE'], {
      encoding: 'utf8'
    })
    assert.equal(save.status, 0, `redis-cli SAVE failed: ${save.stderr}`)
    const get = spawnSync(
      redisCli,
      ['-h', '127.0.0.1', '-p', String(port), 'GET', 'envforge:smoke:sentinel'],
      { encoding: 'utf8' }
    )
    assert.equal(get.stdout.trim(), 'ok')
    const rdbPath = join(redisDir, `db-${major}`, 'dump.rdb')
    assert.equal(existsSync(rdbPath), true, `Expected RDB at ${rdbPath}`)

    const stopRes: any = await redis.stopService({ ...version, pid: first.pid })
    assert.ok(
      Array.isArray(stopRes['APP-Service-Stop-PID']) &&
        stopRes['APP-Service-Stop-PID'].includes(first.pid),
      `Expected stopService to stop PID ${first.pid}`
    )
    assert.equal(isProcessAlive(Number(first.pid)), false, `Redis PID ${first.pid} still alive`)
    startedPid = undefined

    // Restart on the same root and prove the sentinel survived on disk.
    const second = await runOne()
    startedPid = second.pid
    const getAfter = spawnSync(
      redisCli,
      ['-h', '127.0.0.1', '-p', String(port), 'GET', 'envforge:smoke:sentinel'],
      { encoding: 'utf8' }
    )
    assert.equal(getAfter.stdout.trim(), 'ok', 'sentinel lost across restart')
    const stopAgain: any = await redis.stopService({ ...version, pid: second.pid })
    assert.ok(stopAgain['APP-Service-Stop-PID'].includes(second.pid))
    assert.equal(isProcessAlive(Number(second.pid)), false, `Redis PID ${second.pid} still alive`)
    startedPid = undefined

    console.log(
      JSON.stringify({
        ok: true,
        version: redisVersion,
        daemonize: keepDaemonize ? 'yes' : 'no',
        port,
        firstPid: first.pid,
        secondPid: second.pid,
        ping: first.ping,
        rdb: rdbPath,
        sentinelAfterRestart: getAfter.stdout.trim(),
        stopped: true
      })
    )
  } finally {
    if (startedPid && isProcessAlive(Number(startedPid))) {
      spawnSync('taskkill.exe', ['/PID', startedPid, '/T', '/F'], { stdio: 'ignore' })
    }
    rmSync(root, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

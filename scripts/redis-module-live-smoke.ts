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
  const redisCli = join(dirname(redisBin), 'redis-cli.exe')
  if (!existsSync(redisBin) || !existsSync(redisCli)) {
    throw new Error(`Native Redis binaries not found at ${redisBin} / ${redisCli}`)
  }

  const root = mkdtempSync(join(tmpdir(), 'envforge-redis-module-smoke-'))
  const dataRoot = join(root, 'EnvForge-Community-Data')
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
    version: '7.4.0',
    bin: redisBin,
    path: dirname(redisBin),
    typeFlag: 'redis',
    num: 74
  }

  let startedPid: string | undefined
  try {
    const confFile = await redis.initConf(version)
    assert.equal(existsSync(join(redisDir, 'redis-7.managed.json')), true)
    let confText = readFileSync(confFile, 'utf8')
    confText =
      confText
        .replace(/^port\s+\d+/m, `port ${port}`)
        .replace(/^daemonize\s+yes/m, 'daemonize no') +
      '\nbind 127.0.0.1\nprotected-mode yes\n'
    writeFileSync(confFile, confText)

    const startRes: any = await redis.startService(version)
    startedPid = String(startRes['APP-Service-Start-PID'] ?? '')
    assert.ok(startedPid, 'Redis module startService did not return a PID')

    await new Promise((resolve) => setTimeout(resolve, 1000))
    const ping = spawnSync(redisCli, ['-h', '127.0.0.1', '-p', String(port), 'PING'], {
      encoding: 'utf8'
    })
    assert.equal(ping.status, 0, `redis-cli PING failed: ${ping.stderr}`)
    assert.equal(ping.stdout.trim(), 'PONG')

    const stopRes: any = await redis.stopService({ ...version, pid: startedPid })
    assert.ok(
      Array.isArray(stopRes['APP-Service-Stop-PID']) &&
        stopRes['APP-Service-Stop-PID'].includes(startedPid),
      `Expected stopService to stop PID ${startedPid}`
    )
    assert.equal(isProcessAlive(Number(startedPid)), false, `Redis PID ${startedPid} still alive`)
    startedPid = undefined
    console.log(
      JSON.stringify({
        ok: true,
        port,
        pid: stopRes['APP-Service-Stop-PID'][0],
        ping: ping.stdout.trim(),
        exited: true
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

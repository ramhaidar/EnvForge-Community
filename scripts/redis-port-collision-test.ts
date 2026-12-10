import assert from 'node:assert/strict'
import test from 'node:test'
import {
  collectRedisStartDiagnostics,
  detectRedisBindFailure,
  detectRedisPortCollision,
  formatRedisBindFailureMessage,
  formatRedisPortCollisionMessage,
  parseRedisConfiguredPort,
  parseRedisPortCollisionMarker
} from '../src/fork/module/Redis/RedisStartError'

test('parseRedisConfiguredPort extracts active port directive and ignores comments', () => {
  const conf = `
# port 6388
bind 127.0.0.1
port 6379
daemonize yes
`
  assert.equal(parseRedisConfiguredPort(conf), 6379)
  assert.equal(parseRedisConfiguredPort('# port 6379\n'), undefined)
  assert.equal(parseRedisConfiguredPort('port invalid\n'), undefined)
})

test('parseRedisConfiguredPort uses the last effective directive, as redis.conf does', () => {
  assert.equal(parseRedisConfiguredPort('port 6379\nport 6380\n'), 6380)
  // The last line decides: a disabled TCP port is not a port to name in a diagnostic.
  assert.equal(parseRedisConfiguredPort('port 6379\nport 0\n'), undefined)
  assert.equal(parseRedisConfiguredPort('port 0\nport 6379\n'), 6379)
  assert.equal(parseRedisConfiguredPort('port 6379 # main\n'), 6379)
})

test('detectRedisPortCollision identifies genuine TCP bind failures and extracts port', () => {
  const winLog = `
[1234] 08 Dec 09:00:00.000 # Warning: Could not create server TCP listening socket *:6379: bind: No error
[1234] 08 Dec 09:00:00.000 # Failed listening on port 6379 (TCP), aborting.
`
  // The MSYS2 builds lose the socket error and print `bind: No error`, so the bind
  // line alone is not collision evidence; occupancy of the configured port is.
  const resWinUncorroborated = detectRedisPortCollision(winLog, 'Start failed\nexit code: 1', 6379)
  assert.equal(resWinUncorroborated.isPortCollision, false)
  const resWin = detectRedisPortCollision(winLog, 'Start failed\nexit code: 1', 6379, {
    configuredPortOccupied: true
  })
  assert.equal(resWin.isPortCollision, true)
  assert.equal(resWin.port, 6379)

  const unixLog = `Creating Server TCP listening socket 127.0.0.1:16379: bind: Address already in use`
  const resUnix = detectRedisPortCollision(unixLog, 'Start failed', 6379)
  assert.equal(resUnix.isPortCollision, true)
  assert.equal(resUnix.port, 16379)

  const genericBind = `bind: WSAEADDRINUSE`
  const resFallbackPort = detectRedisPortCollision(genericBind, 'Start failed', 6385)
  assert.equal(resFallbackPort.isPortCollision, true)
  assert.equal(resFallbackPort.port, 6385)
})

test('detectRedisPortCollision does not classify non-collision startup errors as port collisions', () => {
  const badDirective = `*** FATAL CONFIG FILE ERROR (Redis 7.4.0) ***\nReading the configuration file, at line 12\n>>> 'unknown-directive yes'\nBad directive or wrong number of arguments`
  const res1 = detectRedisPortCollision(badDirective, 'Start failed\nexit code: 1', 6379)
  assert.equal(res1.isPortCollision, false)

  const missingBin = `spawn D:\\missing\\redis-server.exe ENOENT`
  const res2 = detectRedisPortCollision('', missingBin, 6379)
  assert.equal(res2.isPortCollision, false)
})

test('a bind failure that is not an occupied port is never reported as a collision', () => {
  const permission = `Creating Server TCP listening socket 127.0.0.1:6379: bind: Permission denied`
  const resPermission = detectRedisPortCollision(permission, 'Start failed', 6379)
  assert.equal(resPermission.isPortCollision, false)

  const unavailable = `Could not create server TCP listening socket 10.0.0.5:6379: bind: Cannot assign requested address`
  const resUnavailable = detectRedisPortCollision(unavailable, 'Start failed', 6379)
  assert.equal(resUnavailable.isPortCollision, false)

  // The follow-up line alone says a listen failed, not why.
  const followUpOnly = `# Failed listening on port 6379 (TCP), aborting.`
  assert.equal(detectRedisPortCollision(followUpOnly, 'Start failed', 6379).isPortCollision, false)

  const kindPermission = detectRedisBindFailure(permission, '', 6379)
  assert.equal(kindPermission.isBindFailure, true)
  assert.equal(kindPermission.kind, 'permission')
  assert.equal(kindPermission.port, 6379)

  const kindUnavailable = detectRedisBindFailure(unavailable, '', 6379)
  assert.equal(kindUnavailable.isBindFailure, true)
  assert.equal(kindUnavailable.kind, 'address-unavailable')

  const kindCollision = detectRedisBindFailure(unixCollision(), '', 6379)
  assert.equal(kindCollision.kind, 'collision')
  assert.equal(kindCollision.port, 16379)

  // A permission problem is never dressed up as a conflict in the message.
  const message = formatRedisBindFailureMessage('permission', 6379, 'bind: Permission denied')
  assert.equal(message.startsWith('[REDIS_BIND_ERROR:PERMISSION]'), true)
  assert.equal(/already in use/i.test(message), false)
  assert.match(message, /6379/)
})

test('formatRedisPortCollisionMessage and parseRedisPortCollisionMarker round-trip cleanly', () => {
  const formatted = formatRedisPortCollisionMessage(16379, 'bind: Address already in use')
  const parsed = parseRedisPortCollisionMarker(formatted)
  assert.equal(parsed.isPortCollision, true)
  assert.equal(parsed.port, 16379)
  assert.match(parsed.displayMessage, /16379/)

  const nonCollision = parseRedisPortCollisionMarker('Start failed\nexit code: 1')
  assert.equal(nonCollision.isPortCollision, false)
  assert.equal(nonCollision.port, undefined)
})

test('the marker survives the fork IPC payload shape the renderer actually reads', () => {
  // ForkItem sends `error.message` as `msg`; the renderer parses that string directly.
  const error = new Error(formatRedisPortCollisionMessage(6379, 'bind: Address already in use'))
  const parsed = parseRedisPortCollisionMarker(error.message)
  assert.equal(parsed.isPortCollision, true)
  assert.equal(parsed.port, 6379)

  // A log line prefixes the error with "Error: ", which is not the IPC payload; the
  // anchored parser must keep rejecting arbitrary substrings of untrusted log text.
  assert.equal(parseRedisPortCollisionMarker(`Error: ${error.message}`).isPortCollision, false)
})

test('diagnostics are collected per invocation across launcher and late daemon logs', async () => {
  const reads = ['', '', `[9] 10 Dec 09:00:00.000 # Failed listening on port 6379 (TCP), aborting.`]
  let index = 0
  const sleeps: number[] = []
  const collected = await collectRedisStartDiagnostics({
    read: async () => reads[Math.min(index++, reads.length - 1)],
    sleep: async (ms: number) => {
      sleeps.push(ms)
    }
  })
  assert.match(collected, /Failed listening on port 6379/)
  assert.equal(sleeps.length, 2, 'waited through the late write without unbounded polling')
})

test('diagnostics collection stays bounded when no evidence ever appears', async () => {
  let calls = 0
  const collected = await collectRedisStartDiagnostics({
    read: async () => {
      calls++
      return 'no usable evidence'
    },
    sleep: async () => {},
    attempts: 4
  })
  assert.equal(collected, 'no usable evidence')
  assert.equal(calls, 4, 'bounded attempts, not an open-ended loop')
})

function unixCollision(): string {
  return `Creating Server TCP listening socket 127.0.0.1:16379: bind: Address already in use`
}

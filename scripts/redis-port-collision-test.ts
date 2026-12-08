import assert from 'node:assert/strict'
import test from 'node:test'
import {
  detectRedisPortCollision,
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

test('detectRedisPortCollision identifies genuine TCP bind failures and extracts port', () => {
  const winLog = `
[1234] 08 Dec 09:00:00.000 # Warning: Could not create server TCP listening socket *:6379: bind: No error
[1234] 08 Dec 09:00:00.000 # Failed listening on port 6379 (TCP), aborting.
`
  const resWin = detectRedisPortCollision(winLog, 'Start failed\nexit code: 1', 6379)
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

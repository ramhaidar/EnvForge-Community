import test from 'node:test'
import assert from 'node:assert/strict'
import {
  isWindowsRedisOwnedProcess,
  redisWindowsAppConfName
} from '../src/fork/module/Redis/RedisProcessOwnership'

test('Redis Windows config name is distinct for community and official editions', () => {
  assert.equal(redisWindowsAppConfName('7.4.0', true), 'envforge-app-redis-7.conf')
  assert.equal(redisWindowsAppConfName('7.4.0', false), 'pws-app-redis-7.conf')
})

test('Redis Windows process ownership rejects Laragon and unrelated instances sharing the same binary', () => {
  const conf = redisWindowsAppConfName('7.4.0', true)
  const sameBin = 'D:\\laragonzo\\bin\\redis\\redis-x64-7.4.0\\redis-server.exe'

  // EnvForge-managed Redis instance
  assert.equal(
    isWindowsRedisOwnedProcess({ COMMAND: `"${sameBin}" ${conf}` }, conf),
    true
  )
  assert.equal(
    isWindowsRedisOwnedProcess({ COMMAND: `${sameBin} "${conf}"` }, conf),
    true
  )

  // Laragon or standalone Redis instance using the exact same binary
  assert.equal(
    isWindowsRedisOwnedProcess({ COMMAND: `"${sameBin}" redis.windows.conf` }, conf),
    false
  )
  assert.equal(
    isWindowsRedisOwnedProcess({ COMMAND: `"${sameBin}"` }, conf),
    false
  )
  // Official FlyEnv Redis instance
  assert.equal(
    isWindowsRedisOwnedProcess({ COMMAND: `"${sameBin}" pws-app-redis-7.conf` }, conf),
    false
  )
  // Substring collision guard
  assert.equal(
    isWindowsRedisOwnedProcess({ COMMAND: `"${sameBin}" other-${conf}` }, conf),
    false
  )
})

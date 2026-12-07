import test from 'node:test'
import assert from 'node:assert/strict'
import { reconcileRelocatedRedisConfig } from '../src/fork/module/Redis/RedisConfigRelocation'

test('reconcileRelocatedRedisConfig updates old managed portable paths while preserving user customizations', () => {
  const oldConf = [
    'daemonize yes',
    'pidfile "D:/PortableA/EnvForge-Community-Data/server/redis/redis.pid"',
    'port 16379',
    'bind 127.0.0.1',
    'logfile "D:/PortableA/EnvForge-Community-Data/server/redis/redis-7.log"',
    'dir "D:/PortableA/EnvForge-Community-Data/server/redis/db-7"',
    'requirepass my-secret'
  ].join('\n')

  const result = reconcileRelocatedRedisConfig(oldConf, {
    redisDir: 'D:\\PortableB\\EnvForge-Community-Data\\server\\redis',
    major: '7'
  })

  assert.equal(result.changed, true)
  assert.match(result.content, /^pidfile "D:\/PortableB\/EnvForge-Community-Data\/server\/redis\/redis\.pid"$/m)
  assert.match(result.content, /^logfile "D:\/PortableB\/EnvForge-Community-Data\/server\/redis\/redis-7\.log"$/m)
  assert.match(result.content, /^dir "D:\/PortableB\/EnvForge-Community-Data\/server\/redis\/db-7"$/m)
  assert.match(result.content, /^port 16379$/m)
  assert.match(result.content, /^bind 127\.0\.0\.1$/m)
  assert.match(result.content, /^requirepass my-secret$/m)

  // Idempotent on second run at same location
  const second = reconcileRelocatedRedisConfig(result.content, {
    redisDir: 'D:\\PortableB\\EnvForge-Community-Data\\server\\redis',
    major: '7'
  })
  assert.equal(second.changed, false)
})

test('reconcileRelocatedRedisConfig preserves intentionally configured external paths', () => {
  const customConf = [
    'daemonize yes',
    'pidfile "D:/PortableA/EnvForge-Community-Data/server/redis/redis.pid"',
    'logfile "E:/CustomLogs/redis-prod.log"',
    'dir "E:/ExternalRedisData/db"'
  ].join('\n')

  const result = reconcileRelocatedRedisConfig(customConf, {
    redisDir: 'D:\\PortableB\\EnvForge-Community-Data\\server\\redis',
    major: '7'
  })

  assert.equal(result.changed, true)
  assert.match(result.content, /^pidfile "D:\/PortableB\/EnvForge-Community-Data\/server\/redis\/redis\.pid"$/m)
  assert.match(result.content, /^logfile "E:\/CustomLogs\/redis-prod\.log"$/m)
  assert.match(result.content, /^dir "E:\/ExternalRedisData\/db"$/m)
})

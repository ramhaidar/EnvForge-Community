import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { reconcileRelocatedRedisConfig } from '../src/fork/module/Redis/RedisConfigRelocation'

test('reconcileRelocatedRedisConfig preserves external paths that share generic /server/redis/* suffixes', () => {
  const conf = [
    'daemonize yes',
    'pidfile "E:/CustomBackup/server/redis/redis.pid"',
    'logfile "E:/CustomBackup/server/redis/redis-7.log"',
    'dir "E:/CustomBackup/server/redis/db-7"',
    'port 16379'
  ].join('\n')

  const result = reconcileRelocatedRedisConfig(conf, {
    redisDir: 'D:\\PortableB\\EnvForge-Community-Data\\server\\redis',
    major: '7'
  })

  assert.equal(result.changed, false)
  assert.equal(result.content, conf)
})

test('reconcileRelocatedRedisConfig supports repeated relocation with metadata and is idempotent', () => {
  const root = mkdtempSync(join(tmpdir(), 'redis-reloc-meta-'))
  try {
    const dirA = join(root, 'locA', 'EnvForge-Community-Data', 'server', 'redis')
    const dirB = join(root, 'locB', 'CustomPortableFolder', 'redis')
    const dirC = join(root, 'locC', 'MovedAgain', 'redis')

    const toUnix = (p: string) => p.replace(/\\/g, '/')
    const initialConf = [
      'daemonize yes',
      `pidfile "${toUnix(join(dirA, 'redis.pid'))}"`,
      'port 16379',
      'bind 127.0.0.1',
      `logfile "${toUnix(join(dirA, 'redis-7.log'))}"`,
      `dir "${toUnix(join(dirA, 'db-7'))}"`,
      'requirepass keep-me'
    ].join('\n')

    // First relocation: locA -> locB (even though locB does not use EnvForge-Community-Data in its path)
    const step1 = reconcileRelocatedRedisConfig(initialConf, {
      redisDir: dirB,
      major: '7',
      previousMetadata: {
        redisDir: toUnix(dirA),
        pidfile: toUnix(join(dirA, 'redis.pid')),
        logfile: toUnix(join(dirA, 'redis-7.log')),
        dir: toUnix(join(dirA, 'db-7'))
      }
    })
    assert.equal(step1.changed, true)
    assert.ok(step1.content.includes(`pidfile "${toUnix(join(dirB, 'redis.pid'))}"`))
    assert.ok(step1.content.includes(`logfile "${toUnix(join(dirB, 'redis-7.log'))}"`))
    assert.ok(step1.content.includes(`dir "${toUnix(join(dirB, 'db-7'))}"`))
    assert.match(step1.content, /^port 16379$/m)
    assert.match(step1.content, /^requirepass keep-me$/m)

    // Second relocation: locB -> locC using updated metadata from step1
    const step2 = reconcileRelocatedRedisConfig(step1.content, {
      redisDir: dirC,
      major: '7',
      previousMetadata: step1.metadata
    })
    assert.equal(step2.changed, true)
    assert.ok(step2.content.includes(`pidfile "${toUnix(join(dirC, 'redis.pid'))}"`))
    assert.ok(step2.content.includes(`logfile "${toUnix(join(dirC, 'redis-7.log'))}"`))
    assert.ok(step2.content.includes(`dir "${toUnix(join(dirC, 'db-7'))}"`))

    // Idempotent at locC
    const step3 = reconcileRelocatedRedisConfig(step2.content, {
      redisDir: dirC,
      major: '7',
      previousMetadata: step2.metadata
    })
    assert.equal(step3.changed, false)
    assert.equal(step3.content, step2.content)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('reconcileRelocatedRedisConfig preserves external path even when metadata exists for other directives', () => {
  const dirA = 'D:/PortableA/EnvForge-Community-Data/server/redis'
  const dirB = 'D:/PortableB/EnvForge-Community-Data/server/redis'
  const conf = [
    `pidfile "${dirA}/redis.pid"`,
    `logfile "${dirA}/redis-7.log"`,
    'dir "E:/External/EnvForge-Community-Data/server/redis/db-7"'
  ].join('\n')

  const result = reconcileRelocatedRedisConfig(conf, {
    redisDir: dirB,
    major: '7',
    previousMetadata: {
      redisDir: dirA,
      pidfile: `${dirA}/redis.pid`,
      logfile: `${dirA}/redis-7.log`,
      dir: `${dirA}/db-7`
    }
  })

  assert.equal(result.changed, true)
  assert.ok(result.content.includes(`pidfile "${dirB}/redis.pid"`))
  assert.ok(result.content.includes(`logfile "${dirB}/redis-7.log"`))
  assert.ok(result.content.includes('dir "E:/External/EnvForge-Community-Data/server/redis/db-7"'))
})

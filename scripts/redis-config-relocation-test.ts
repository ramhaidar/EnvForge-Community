import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  buildRedisManagedPathsMetadata,
  readRedisManagedPathsMetadata,
  reconcileRelocatedRedisConfig,
  redisManagedMetadataPath,
  validateRedisManagedPathsMetadata,
  writeRedisManagedPathsMetadata
} from '../src/fork/module/Redis/RedisConfigRelocation'

const toUnix = (p: string) => p.replace(/\\/g, '/')

test('preserves external paths sharing full EnvHarbor/FlyEnv suffix when no metadata or legacy proof exists', () => {
  const conf = [
    'daemonize yes',
    'pidfile "E:/External/EnvHarbor-Community-Data/server/redis/redis.pid"',
    'logfile "E:/External/EnvHarbor-Community-Data/server/redis/redis-7.log"',
    'dir "E:/External/EnvHarbor-Community-Data/server/redis/db-7"',
    'port 16379'
  ].join('\n')

  const result = reconcileRelocatedRedisConfig(conf, {
    redisDir: 'D:\\PortableB\\EnvHarbor-Community-Data\\server\\redis',
    major: '7'
  })

  assert.equal(result.changed, false)
  assert.equal(result.content, conf)
})

test('migrates genuine legacy EnvHarbor and official FlyEnv paths when independently established via default conf or knownPreviousRedisDirs', () => {
  const envforgeOld = 'D:/PortableA/EnvHarbor-Community-Data/server/redis'
  const envforgeNew = 'D:/PortableB/EnvHarbor-Community-Data/server/redis'
  const envforgeLegacyDefault = [
    'daemonize yes',
    `pidfile "${envforgeOld}/redis.pid"`,
    'port 6379',
    `logfile "${envforgeOld}/redis-7.log"`,
    `dir "${envforgeOld}/db-7"`
  ].join('\n')
  const envforgeUserConf = [
    'daemonize yes',
    `pidfile "${envforgeOld}/redis.pid"`,
    'port 16379',
    `logfile "${envforgeOld}/redis-7.log"`,
    `dir "${envforgeOld}/db-7"`,
    'requirepass legacy-secret'
  ].join('\n')

  const migratedEnvforge = reconcileRelocatedRedisConfig(envforgeUserConf, {
    redisDir: envforgeNew,
    major: '7',
    legacyDefaultContent: envforgeLegacyDefault
  })
  assert.equal(migratedEnvforge.changed, true)
  assert.ok(migratedEnvforge.content.includes(`pidfile "${envforgeNew}/redis.pid"`))
  assert.ok(migratedEnvforge.content.includes(`logfile "${envforgeNew}/redis-7.log"`))
  assert.ok(migratedEnvforge.content.includes(`dir "${envforgeNew}/db-7"`))
  assert.match(migratedEnvforge.content, /^port 16379$/m)
  assert.match(migratedEnvforge.content, /^requirepass legacy-secret$/m)

  // Official FlyEnv legacy path via knownPreviousRedisDirs
  const officialOld = 'C:/Program Files/FlyEnv/FlyEnv-Data/server/redis'
  const officialNew = 'D:/FlyEnvMoved/FlyEnv-Data/server/redis'
  const officialConf = [
    `pidfile "${officialOld}/redis.pid"`,
    `logfile "${officialOld}/redis-7.log"`,
    `dir "${officialOld}/db-7"`
  ].join('\n')
  const migratedOfficial = reconcileRelocatedRedisConfig(officialConf, {
    redisDir: officialNew,
    major: '7',
    knownPreviousRedisDirs: [officialOld]
  })
  assert.equal(migratedOfficial.changed, true)
  assert.ok(migratedOfficial.content.includes(`dir "${officialNew}/db-7"`))
})

test('supports repeated relocation A -> B -> C and idempotent reconciliation while preserving external paths', () => {
  const dirA = 'D:/PortableA/EnvHarbor-Community-Data/server/redis'
  const dirB = 'D:/PortableB/Moved1/redis'
  const dirC = 'D:/PortableC/Moved2/redis'

  const confA = [
    'daemonize yes',
    `pidfile "${dirA}/redis.pid"`,
    'port 16379',
    `logfile "${dirA}/redis-7.log"`,
    'dir "E:/External/EnvHarbor-Community-Data/server/redis/db-7"'
  ].join('\n')

  const metaA = buildRedisManagedPathsMetadata(dirA, '7')
  const step1 = reconcileRelocatedRedisConfig(confA, {
    redisDir: dirB,
    major: '7',
    previousMetadata: metaA
  })
  assert.equal(step1.changed, true)
  assert.ok(step1.content.includes(`pidfile "${dirB}/redis.pid"`))
  assert.ok(step1.content.includes(`logfile "${dirB}/redis-7.log"`))
  assert.ok(step1.content.includes('dir "E:/External/EnvHarbor-Community-Data/server/redis/db-7"'))

  const step2 = reconcileRelocatedRedisConfig(step1.content, {
    redisDir: dirC,
    major: '7',
    previousMetadata: step1.metadata
  })
  assert.equal(step2.changed, true)
  assert.ok(step2.content.includes(`pidfile "${dirC}/redis.pid"`))
  assert.ok(step2.content.includes(`logfile "${dirC}/redis-7.log"`))
  assert.ok(step2.content.includes('dir "E:/External/EnvHarbor-Community-Data/server/redis/db-7"'))

  const step3 = reconcileRelocatedRedisConfig(step2.content, {
    redisDir: dirC,
    major: '7',
    previousMetadata: step2.metadata
  })
  assert.equal(step3.changed, false)
  assert.equal(step3.content, step2.content)
})

test('validates metadata schema and path relationships; rejects missing, malformed, and mismatched metadata', () => {
  const root = mkdtempSync(join(tmpdir(), 'redis-meta-valid-'))
  try {
    const redisDir = join(root, 'redis')
    mkdirSync(redisDir, { recursive: true })
    const metaFile = redisManagedMetadataPath(redisDir, '7')

    // Missing
    assert.equal(readRedisManagedPathsMetadata(redisDir, '7'), undefined)

    // Invalid JSON
    writeFileSync(metaFile, '{not-json')
    assert.equal(readRedisManagedPathsMetadata(redisDir, '7'), undefined)

    // Invalid schema (missing dir)
    writeFileSync(metaFile, JSON.stringify({ redisDir: toUnix(redisDir), pidfile: 'a' }))
    assert.equal(readRedisManagedPathsMetadata(redisDir, '7'), undefined)

    // Mismatched path relationship (dir outside redisDir)
    writeFileSync(
      metaFile,
      JSON.stringify({
        redisDir: toUnix(redisDir),
        pidfile: toUnix(join(redisDir, 'redis.pid')),
        logfile: toUnix(join(redisDir, 'redis-7.log')),
        dir: 'E:/Outside/db-7'
      })
    )
    assert.equal(readRedisManagedPathsMetadata(redisDir, '7'), undefined)
    assert.equal(
      validateRedisManagedPathsMetadata(
        {
          redisDir: toUnix(redisDir),
          pidfile: toUnix(join(redisDir, 'redis.pid')),
          logfile: toUnix(join(redisDir, 'redis-8.log')),
          dir: toUnix(join(redisDir, 'db-7'))
        },
        '7'
      ),
      undefined
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('writeRedisManagedPathsMetadata writes atomically, rejects invalid metadata, and cleans up temp files on failure', async () => {
  const root = mkdtempSync(join(tmpdir(), 'redis-meta-atomic-'))
  try {
    const redisDir = join(root, 'redis')
    mkdirSync(redisDir, { recursive: true })
    const valid = buildRedisManagedPathsMetadata(redisDir, '7')
    await writeRedisManagedPathsMetadata(redisDir, '7', valid)
    assert.deepEqual(readRedisManagedPathsMetadata(redisDir, '7'), valid)
    assert.deepEqual(readdirSync(redisDir), ['redis-7.managed.json'])

    // Attempting to write invalid/incomplete metadata must fail and preserve existing valid file
    await assert.rejects(
      writeRedisManagedPathsMetadata(redisDir, '7', {
        ...valid,
        dir: 'E:/Outside/db-7'
      }),
      /Invalid Redis managed paths metadata/
    )
    assert.deepEqual(readRedisManagedPathsMetadata(redisDir, '7'), valid)

    // Failure during rename cleans up temporary file and preserves valid metadata
    const beforeContent = readFileSync(redisManagedMetadataPath(redisDir, '7'), 'utf8')
    await assert.rejects(
      writeRedisManagedPathsMetadata(redisDir, '7', valid, {
        renameImpl: async () => {
          throw new Error('simulated rename failure')
        }
      }),
      /simulated rename failure/
    )
    assert.deepEqual(readdirSync(redisDir), ['redis-7.managed.json'])
    assert.equal(readFileSync(redisManagedMetadataPath(redisDir, '7'), 'utf8'), beforeContent)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

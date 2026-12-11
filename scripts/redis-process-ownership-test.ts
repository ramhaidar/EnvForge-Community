import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  buildRedisRunConfName,
  filterWindowsRedisOwnedProcesses,
  isWindowsRedisOwnedProcess,
  readRedisLaunchRecord,
  redisLaunchRecordPath,
  redisRunTarget,
  redisWindowsAppConfName,
  removeRedisLaunchRecord,
  resolveRedisRunConfigPath,
  writeRedisLaunchRecord
} from '../src/fork/module/Redis/RedisProcessOwnership'
import {
  detectRedisConfigUnreadable,
  detectRedisPortCollision,
  formatRedisConfigUnreadableMessage
} from '../src/fork/module/Redis/RedisStartError'

test('Redis Windows config name is distinct for community and official editions', () => {
  assert.equal(redisWindowsAppConfName('7.4.0', true), 'envforge-app-redis-7.conf')
  assert.equal(redisWindowsAppConfName('7.4.0', false), 'pws-app-redis-7.conf')
})

test('Redis Windows process ownership distinguishes two EnvHarbor portable copies, Laragon, and official FlyEnv sharing the same binary', () => {
  const sameBin = 'D:\\laragonzo\\bin\\redis\\redis-x64-7.4.0\\redis-server.exe'
  const confName = redisWindowsAppConfName('7.4.0', true)
  const portableAConf = resolveRedisRunConfigPath('D:\\PortableA\\EnvHarbor-Community-Data\\server\\redis', confName)
  const portableBConf = resolveRedisRunConfigPath('D:\\PortableB\\EnvHarbor-Community-Data\\server\\redis', confName)
  const officialConf = resolveRedisRunConfigPath(
    'C:\\Program Files\\FlyEnv\\FlyEnv-Data\\server\\redis',
    redisWindowsAppConfName('7.4.0', false)
  )

  const processes = [
    { PID: '101', COMMAND: `"${sameBin}" "${portableAConf}"` },
    { PID: '102', COMMAND: `"${sameBin}" "${portableBConf}"` },
    { PID: '103', COMMAND: `"${sameBin}" redis.windows.conf` },
    { PID: '104', COMMAND: `"${sameBin}"` },
    { PID: '105', COMMAND: `"${sameBin}" "${officialConf}"` },
    { PID: '106', COMMAND: `"${sameBin}" ${confName}` } // filename-only must NOT match canonical absolute owner
  ]

  // Portable A owns only PID 101 (both shutdown predicate and startup recovery filter)
  assert.equal(isWindowsRedisOwnedProcess(processes[0], portableAConf), true)
  assert.equal(isWindowsRedisOwnedProcess(processes[1], portableAConf), false)
  assert.equal(isWindowsRedisOwnedProcess(processes[2], portableAConf), false)
  assert.equal(isWindowsRedisOwnedProcess(processes[3], portableAConf), false)
  assert.equal(isWindowsRedisOwnedProcess(processes[4], portableAConf), false)
  assert.equal(isWindowsRedisOwnedProcess(processes[5], portableAConf), false)

  assert.deepEqual(
    filterWindowsRedisOwnedProcesses(processes, portableAConf).map((p) => p.PID),
    ['101']
  )
  assert.deepEqual(
    filterWindowsRedisOwnedProcesses(processes, portableBConf).map((p) => p.PID),
    ['102']
  )

  // Case-insensitive and forward-slash normalization on Windows
  assert.equal(
    isWindowsRedisOwnedProcess(
      { COMMAND: `"${sameBin}" d:/portablea/envharbor-community-data/server/redis/envforge-app-redis-7.conf` },
      portableAConf
    ),
    true
  )
})

test('per-root run configuration name is unique, stable, bare and edition-aware', () => {
  const a = buildRedisRunConfName('8.12.2', true, 'D:\\PortableA\\EnvHarbor-Community-Data\\server\\redis')
  const b = buildRedisRunConfName('8.12.2', true, 'D:\\PortableB\\EnvHarbor-Community-Data\\server\\redis')
  const aAgain = buildRedisRunConfName('8.12.2', true, 'd:/portablea/envharbor-community-data/server/redis')

  assert.notEqual(a, b, 'two portable roots must not share one run configuration name')
  assert.equal(a, aAgain, 'the same root must produce one stable name across separators and case')
  assert.match(a, /^envforge-app-redis-8-[0-9a-f]{10}\.conf$/)
  assert.equal(a.includes('\\'), false, 'the launch argument must stay a bare file name')
  assert.equal(a.includes('/'), false, 'the launch argument must stay a bare file name')
  assert.match(
    buildRedisRunConfName('8.12.2', false, 'C:\\Program Files\\FlyEnv\\FlyEnv-Data\\server\\redis'),
    /^pws-app-redis-8-[0-9a-f]{10}\.conf$/
  )
})

test('object ownership needs the unique per-root name and the real executable path', () => {
  const bin =
    'D:\\Mise\\builds\\app\\redis-8.12.2\\Redis-8.12.2-Windows-x64-msys2\\redis-server.exe'
  const otherBin = 'D:\\laragonzo\\bin\\redis\\redis-x64-7.4.0\\redis-server.exe'
  const targetA = redisRunTarget(
    { version: '8.12.2', bin },
    true,
    'D:\\PortableA\\EnvHarbor-Community-Data\\server\\redis'
  )
  const targetB = redisRunTarget(
    { version: '8.12.2', bin },
    true,
    'D:\\PortableB\\EnvHarbor-Community-Data\\server\\redis'
  )
  assert.notEqual(targetA.runConfName, targetB.runConfName)

  const owned = { PID: '201', COMMAND: `"${bin}" ${targetA.runConfName}`, EXECUTABLE: bin }
  assert.equal(isWindowsRedisOwnedProcess(owned, targetA), true)
  assert.equal(isWindowsRedisOwnedProcess(owned, targetB), false)
  assert.deepEqual(
    filterWindowsRedisOwnedProcesses([owned], targetA).map((item) => item.PID),
    ['201']
  )

  // Same root and same conf name, different executable: not ours.
  assert.equal(
    isWindowsRedisOwnedProcess(
      { PID: '202', COMMAND: `"${otherBin}" ${targetA.runConfName}`, EXECUTABLE: otherBin },
      targetA
    ),
    false
  )
  // Fail-closed: no readable executable path means no ownership claim.
  assert.equal(
    isWindowsRedisOwnedProcess({ PID: '203', COMMAND: `"${bin}" ${targetA.runConfName}` }, targetA),
    false
  )
  // The legacy, non-unique name and an unrelated configuration never match.
  assert.equal(
    isWindowsRedisOwnedProcess(
      { PID: '204', COMMAND: `"${bin}" envforge-app-redis-8.conf`, EXECUTABLE: bin },
      targetA
    ),
    false
  )
  assert.equal(
    isWindowsRedisOwnedProcess(
      { PID: '205', COMMAND: `"${bin}" redis.windows.conf`, EXECUTABLE: bin },
      targetA
    ),
    false
  )
})

test('launch record binds PID and creation time together and rejects PID reuse', () => {
  const bin = 'D:\\app\\redis-8.12.2\\redis-server.exe'
  const targetA = redisRunTarget({ version: '8.12.2', bin }, true, 'D:\\PortableA\\Redis')
  const record = {
    schema: 1 as const,
    runConfName: targetA.runConfName,
    canonicalRoot: targetA.canonicalRoot,
    canonicalBinary: targetA.canonicalBinary,
    pid: '301',
    created: '2026-12-10T02:00:00.000Z',
    recordedAt: '2026-12-10T02:00:05.000Z'
  }
  const bound = { ...targetA, launchRecord: record }
  const base = { COMMAND: `"${bin}" ${targetA.runConfName}`, EXECUTABLE: bin, PID: '301' }

  // Recorded PID plus the recorded creation time: the only positive case.
  assert.equal(
    isWindowsRedisOwnedProcess({ ...base, CREATED: '2026-12-10T02:00:00.500Z' }, bound),
    true
  )
  // Same PID, different creation time: a reused PID is not the recorded process.
  assert.equal(
    isWindowsRedisOwnedProcess({ ...base, CREATED: '2026-12-10T03:00:00.000Z' }, bound),
    false
  )
  // A different PID with a similar creation time is not the recorded process either.
  assert.equal(
    isWindowsRedisOwnedProcess({ ...base, PID: '302', CREATED: '2026-12-10T02:00:00.400Z' }, bound),
    false
  )
  // Matching PID but no current creation evidence, while the record carries one: unproven.
  assert.equal(isWindowsRedisOwnedProcess(base, bound), false)
  // A record without a creation time can still bind by PID alone.
  const pidOnlyRecord = { ...record, created: undefined }
  assert.equal(isWindowsRedisOwnedProcess(base, { ...targetA, launchRecord: pidOnlyRecord }), true)
  assert.equal(
    isWindowsRedisOwnedProcess({ ...base, PID: '303' }, { ...targetA, launchRecord: pidOnlyRecord }),
    false
  )
  // A record from another root never authorises this one.
  const foreign = { ...record, canonicalRoot: 'd:\\portableb\\redis' }
  assert.equal(isWindowsRedisOwnedProcess({ ...base, CREATED: record.created }, { ...targetA, launchRecord: foreign }), false)
})

test('launch record round-trips on disk and rejects foreign or malformed content', async () => {
  const root = mkdtempSync(join(tmpdir(), 'envforge-redis-record-'))
  try {
    const target = redisRunTarget({ version: '8.12.2', bin: 'D:\\app\\redis-server.exe' }, true, root)
    await writeRedisLaunchRecord(root, {
      runConfName: target.runConfName,
      canonicalRoot: target.canonicalRoot,
      canonicalBinary: target.canonicalBinary,
      pid: '401',
      created: '2026-12-10T02:00:00.000Z'
    })
    const file = redisLaunchRecordPath(root, target.runConfName)
    assert.equal(existsSync(file), true)
    const parsed = await readRedisLaunchRecord(root, target.runConfName)
    assert.equal(parsed?.pid, '401')
    assert.equal(parsed?.canonicalRoot, target.canonicalRoot)

    writeFileSync(file, 'not json')
    assert.equal(await readRedisLaunchRecord(root, target.runConfName), undefined)

    writeFileSync(
      file,
      JSON.stringify({ schema: 1, runConfName: 'other.conf', pid: '401', recordedAt: 'x' })
    )
    assert.equal(await readRedisLaunchRecord(root, target.runConfName), undefined)

    await removeRedisLaunchRecord(root, target.runConfName)
    assert.equal(existsSync(file), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('MSYS2 config-open failure is config-unreadable, never a port collision', () => {
  const fatal =
    "1215:C 10 Dec 2026 09:32:19.035 # Fatal error, can't open config file '/cygdrive/d/Mise/temp/redis-data/server/redis/D:/Mise/temp/redis-data/server/redis/envforge-app-redis-8.conf': No such file or directory"
  const config = detectRedisConfigUnreadable(fatal, 'exit code: 1, signal: none')
  assert.equal(config.isConfigUnreadable, true)
  assert.match(config.path ?? '', /envforge-app-redis-8\.conf$/)
  assert.equal(detectRedisPortCollision(fatal, 'exit code: 1', 6379).isPortCollision, false)

  const message = formatRedisConfigUnreadableMessage(config.path, config.detail)
  assert.match(message, /^\[REDIS_CONFIG_UNREADABLE\]/)
  assert.equal(/REDIS_PORT_COLLISION/.test(message), false)
  assert.match(message, /not a port collision/)
})

test('a real bind failure still classifies as a port collision', () => {
  const bind =
    'Warning: Could not create server TCP listening socket 127.0.0.1:6391: bind: Only one usage of each socket address (protocol/network address/port) is normally permitted.'
  const collision = detectRedisPortCollision(bind, 'exit code: 1', 6391)
  assert.equal(collision.isPortCollision, true)
  assert.equal(collision.port, 6391)
  assert.equal(detectRedisConfigUnreadable(bind, 'exit code: 1').isConfigUnreadable, false)
})

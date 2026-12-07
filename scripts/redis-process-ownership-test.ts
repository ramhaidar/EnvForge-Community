import test from 'node:test'
import assert from 'node:assert/strict'
import {
  filterWindowsRedisOwnedProcesses,
  isWindowsRedisOwnedProcess,
  redisWindowsAppConfName,
  resolveRedisRunConfigPath
} from '../src/fork/module/Redis/RedisProcessOwnership'

test('Redis Windows config name is distinct for community and official editions', () => {
  assert.equal(redisWindowsAppConfName('7.4.0', true), 'envforge-app-redis-7.conf')
  assert.equal(redisWindowsAppConfName('7.4.0', false), 'pws-app-redis-7.conf')
})

test('Redis Windows process ownership distinguishes two EnvForge portable copies, Laragon, and official FlyEnv sharing the same binary', () => {
  const sameBin = 'D:\\laragonzo\\bin\\redis\\redis-x64-7.4.0\\redis-server.exe'
  const confName = redisWindowsAppConfName('7.4.0', true)
  const portableAConf = resolveRedisRunConfigPath('D:\\PortableA\\EnvForge-Community-Data\\server\\redis', confName)
  const portableBConf = resolveRedisRunConfigPath('D:\\PortableB\\EnvForge-Community-Data\\server\\redis', confName)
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
      { COMMAND: `"${sameBin}" d:/portablea/envforge-community-data/server/redis/envforge-app-redis-7.conf` },
      portableAConf
    ),
    true
  )
})

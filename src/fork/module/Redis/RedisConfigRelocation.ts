import { join } from 'node:path'

function toUnixPath(value: string): string {
  return value.replace(/\\/g, '/')
}

export function reconcileRelocatedRedisConfig(
  content: string,
  options: { redisDir: string; major: string }
): { content: string; changed: boolean } {
  const unixRedisDir = toUnixPath(options.redisDir).replace(/\/+$/, '')
  const currentPidPath = toUnixPath(join(options.redisDir, 'redis.pid'))
  const currentLogPath = toUnixPath(join(options.redisDir, `redis-${options.major}.log`))
  const currentDbDir = toUnixPath(join(options.redisDir, `db-${options.major}`))

  const managedPidSuffix = '/server/redis/redis.pid'
  const managedLogSuffix = `/server/redis/redis-${options.major}.log`.toLowerCase()
  const managedDbSuffix = `/server/redis/db-${options.major}`.toLowerCase()

  const lineBreak = content.includes('\r\n') ? '\r\n' : '\n'
  const lines = content.split(/\r?\n/)
  let changed = false

  const updated = lines.map((line) => {
    const match = line.match(/^(\s*(pidfile|logfile|dir)\s+)(?:"([^"]+)"|'([^']+)'|(\S+))(\s*)$/i)
    if (!match) return line

    const prefix = match[1]
    const directive = match[2].toLowerCase()
    const rawValue = match[3] ?? match[4] ?? match[5] ?? ''
    const suffix = match[6] ?? ''
    const normalizedValue = toUnixPath(rawValue).replace(/\/+$/, '')
    const lowerValue = normalizedValue.toLowerCase()

    if (directive === 'pidfile' && lowerValue.endsWith(managedPidSuffix)) {
      if (normalizedValue !== currentPidPath) {
        changed = true
        return `${prefix}"${currentPidPath}"${suffix}`
      }
    } else if (directive === 'logfile' && lowerValue.endsWith(managedLogSuffix)) {
      if (normalizedValue !== currentLogPath) {
        changed = true
        return `${prefix}"${currentLogPath}"${suffix}`
      }
    } else if (directive === 'dir' && lowerValue.endsWith(managedDbSuffix)) {
      if (normalizedValue !== currentDbDir && unixRedisDir) {
        changed = true
        return `${prefix}"${currentDbDir}"${suffix}`
      }
    }

    return line
  })

  return {
    content: changed ? updated.join(lineBreak) : content,
    changed
  }
}

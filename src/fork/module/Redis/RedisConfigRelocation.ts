import { existsSync, readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export type RedisManagedPathsMetadata = {
  redisDir: string
  pidfile: string
  logfile: string
  dir: string
}

function toUnixPath(value: string): string {
  return value.replace(/\\/g, '/').replace(/\/+$/, '')
}

export function buildRedisManagedPathsMetadata(
  redisDir: string,
  major: string
): RedisManagedPathsMetadata {
  return {
    redisDir: toUnixPath(redisDir),
    pidfile: toUnixPath(join(redisDir, 'redis.pid')),
    logfile: toUnixPath(join(redisDir, `redis-${major}.log`)),
    dir: toUnixPath(join(redisDir, `db-${major}`))
  }
}

export function redisManagedMetadataPath(redisDir: string, major: string): string {
  return join(redisDir, `redis-${major}.managed.json`)
}

export function readRedisManagedPathsMetadata(
  redisDir: string,
  major: string
): RedisManagedPathsMetadata | undefined {
  const file = redisManagedMetadataPath(redisDir, major)
  if (!existsSync(file)) return undefined
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as Partial<RedisManagedPathsMetadata>
    if (
      typeof parsed?.redisDir === 'string' &&
      typeof parsed?.pidfile === 'string' &&
      typeof parsed?.logfile === 'string' &&
      typeof parsed?.dir === 'string'
    ) {
      return {
        redisDir: parsed.redisDir,
        pidfile: parsed.pidfile,
        logfile: parsed.logfile,
        dir: parsed.dir
      }
    }
  } catch {}
  return undefined
}

export async function writeRedisManagedPathsMetadata(
  redisDir: string,
  major: string,
  metadata: RedisManagedPathsMetadata
): Promise<void> {
  await writeFile(redisManagedMetadataPath(redisDir, major), JSON.stringify(metadata, null, 2))
}

export function reconcileRelocatedRedisConfig(
  content: string,
  options: {
    redisDir: string
    major: string
    previousMetadata?: RedisManagedPathsMetadata
  }
): { content: string; changed: boolean; metadata: RedisManagedPathsMetadata } {
  const current = buildRedisManagedPathsMetadata(options.redisDir, options.major)
  const prev = options.previousMetadata

  const isLegacyEditionManagedPath = (lowerValue: string, leaf: string): boolean =>
    lowerValue.endsWith(`/envforge-community-data/server/redis/${leaf.toLowerCase()}`) ||
    lowerValue.endsWith(`/flyenv-data/server/redis/${leaf.toLowerCase()}`)

  const isOwnedDirectivePath = (
    directive: 'pidfile' | 'logfile' | 'dir',
    normalizedValue: string
  ): boolean => {
    const lowerValue = normalizedValue.toLowerCase()
    if (prev) {
      return lowerValue === toUnixPath(prev[directive]).toLowerCase()
    }
    const leaf =
      directive === 'pidfile'
        ? 'redis.pid'
        : directive === 'logfile'
          ? `redis-${options.major}.log`
          : `db-${options.major}`
    return isLegacyEditionManagedPath(lowerValue, leaf)
  }

  const lineBreak = content.includes('\r\n') ? '\r\n' : '\n'
  const lines = content.split(/\r?\n/)
  let changed = false

  const updated = lines.map((line) => {
    const match = line.match(/^(\s*(pidfile|logfile|dir)\s+)(?:"([^"]+)"|'([^']+)'|(\S+))(\s*)$/i)
    if (!match) return line

    const prefix = match[1]
    const directive = match[2].toLowerCase() as 'pidfile' | 'logfile' | 'dir'
    const rawValue = match[3] ?? match[4] ?? match[5] ?? ''
    const suffix = match[6] ?? ''
    const normalizedValue = toUnixPath(rawValue)

    if (isOwnedDirectivePath(directive, normalizedValue) && normalizedValue !== current[directive]) {
      changed = true
      return `${prefix}"${current[directive]}"${suffix}`
    }

    return line
  })

  return {
    content: changed ? updated.join(lineBreak) : content,
    changed,
    metadata: current
  }
}

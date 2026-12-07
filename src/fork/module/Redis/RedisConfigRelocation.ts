import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { open, rename, rm } from 'node:fs/promises'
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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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

export function validateRedisManagedPathsMetadata(
  raw: unknown,
  major: string
): RedisManagedPathsMetadata | undefined {
  if (!isPlainObject(raw)) return undefined
  const { redisDir, pidfile, logfile, dir } = raw
  if (
    typeof redisDir !== 'string' ||
    !redisDir.trim() ||
    typeof pidfile !== 'string' ||
    !pidfile.trim() ||
    typeof logfile !== 'string' ||
    !logfile.trim() ||
    typeof dir !== 'string' ||
    !dir.trim()
  ) {
    return undefined
  }
  const expected = buildRedisManagedPathsMetadata(redisDir, major)
  const norm = {
    redisDir: toUnixPath(redisDir),
    pidfile: toUnixPath(pidfile),
    logfile: toUnixPath(logfile),
    dir: toUnixPath(dir)
  }
  if (
    norm.pidfile.toLowerCase() !== expected.pidfile.toLowerCase() ||
    norm.logfile.toLowerCase() !== expected.logfile.toLowerCase() ||
    norm.dir.toLowerCase() !== expected.dir.toLowerCase()
  ) {
    return undefined
  }
  return norm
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
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as unknown
    return validateRedisManagedPathsMetadata(parsed, major)
  } catch {
    return undefined
  }
}

export async function writeRedisManagedPathsMetadata(
  redisDir: string,
  major: string,
  metadata: RedisManagedPathsMetadata,
  options: { renameImpl?: typeof rename } = {}
): Promise<void> {
  const validated = validateRedisManagedPathsMetadata(metadata, major)
  if (!validated) {
    throw new Error(`Invalid Redis managed paths metadata for major version ${major}`)
  }
  const targetFile = redisManagedMetadataPath(redisDir, major)
  const tempFile = join(redisDir, `redis-${major}.managed.${process.pid}.${randomUUID()}.tmp`)
  const doRename = options.renameImpl ?? rename
  let handle: Awaited<ReturnType<typeof open>> | undefined
  try {
    handle = await open(tempFile, 'w')
    await handle.writeFile(JSON.stringify(validated, null, 2), 'utf8')
    await handle.sync()
    await handle.close()
    handle = undefined
    await doRename(tempFile, targetFile)
  } catch (error) {
    if (handle) {
      await handle.close().catch(() => {})
    }
    await rm(tempFile, { force: true }).catch(() => {})
    throw error
  }
}

export function extractLegacyManagedPathsFromDefaultConf(
  defaultConfContent: string,
  major: string
): RedisManagedPathsMetadata | undefined {
  const found: Partial<Record<'pidfile' | 'logfile' | 'dir', string>> = {}
  for (const line of defaultConfContent.split(/\r?\n/)) {
    const match = line.match(/^\s*(pidfile|logfile|dir)\s+(?:"([^"]+)"|'([^']+)'|(\S+))\s*$/i)
    if (!match) continue
    const directive = match[1].toLowerCase() as 'pidfile' | 'logfile' | 'dir'
    found[directive] = toUnixPath(match[2] ?? match[3] ?? match[4] ?? '')
  }
  if (!found.pidfile || !found.logfile || !found.dir) return undefined
  const pidSuffix = '/redis.pid'
  if (!found.pidfile.toLowerCase().endsWith(pidSuffix)) return undefined
  const inferredRedisDir = found.pidfile.slice(0, -pidSuffix.length)
  if (!inferredRedisDir) return undefined
  return validateRedisManagedPathsMetadata(
    {
      redisDir: inferredRedisDir,
      pidfile: found.pidfile,
      logfile: found.logfile,
      dir: found.dir
    },
    major
  )
}

export function reconcileRelocatedRedisConfig(
  content: string,
  options: {
    redisDir: string
    major: string
    previousMetadata?: RedisManagedPathsMetadata
    legacyDefaultContent?: string
    knownPreviousRedisDirs?: string[]
  }
): { content: string; changed: boolean; metadata: RedisManagedPathsMetadata } {
  const current = buildRedisManagedPathsMetadata(options.redisDir, options.major)
  const establishedOwners: RedisManagedPathsMetadata[] = []

  const validatedPrev = options.previousMetadata
    ? validateRedisManagedPathsMetadata(options.previousMetadata, options.major)
    : undefined
  if (validatedPrev) {
    establishedOwners.push(validatedPrev)
  } else if (options.legacyDefaultContent) {
    const legacyOwner = extractLegacyManagedPathsFromDefaultConf(
      options.legacyDefaultContent,
      options.major
    )
    if (legacyOwner) establishedOwners.push(legacyOwner)
  }

  for (const knownDir of options.knownPreviousRedisDirs ?? []) {
    if (knownDir.trim()) {
      establishedOwners.push(buildRedisManagedPathsMetadata(knownDir, options.major))
    }
  }

  const isOwnedDirectivePath = (
    directive: 'pidfile' | 'logfile' | 'dir',
    normalizedValue: string
  ): boolean => {
    const lowerValue = normalizedValue.toLowerCase()
    return establishedOwners.some(
      (owner) => lowerValue === toUnixPath(owner[directive]).toLowerCase()
    )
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

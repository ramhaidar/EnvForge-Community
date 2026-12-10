import { createHash } from 'node:crypto'
import { existsSync, realpathSync } from 'node:fs'
import { win32 } from 'node:path'
import { readFile, remove, writeFile } from '../../Fn'

export function redisWindowsAppConfName(
  version: string | null | undefined,
  community: boolean
): string {
  const major = version?.split('.')?.[0] ?? ''
  return community ? `envforge-app-redis-${major}.conf` : `pws-app-redis-${major}.conf`
}

export function resolveRedisRunConfigPath(baseDir: string, appConfName: string): string {
  const resolvedBase = existsSync(baseDir) ? realpathSync(baseDir) : win32.resolve(baseDir)
  return win32.resolve(resolvedBase, appConfName)
}

function canonicalPath(value: string): string {
  const trimmed = `${value ?? ''}`.trim().replace(/^["']|["']$/g, '')
  if (!trimmed) return ''
  let resolved = trimmed
  try {
    if (existsSync(trimmed)) {
      resolved = realpathSync(trimmed)
    } else if (/^[a-zA-Z]:[\\/]/.test(trimmed) || /^\\\\/.test(trimmed)) {
      resolved = win32.resolve(trimmed)
    }
  } catch {
    resolved = trimmed
  }
  return resolved.replace(/\//g, '\\').toLowerCase()
}

function normalizeWindowsCmdForComparison(value: string): string {
  return value.replace(/\//g, '\\').toLowerCase()
}

function commandHasStandaloneToken(normalizedCmd: string, token: string): boolean {
  if (!normalizedCmd || !token) return false
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`(?:^|[\\s"'])${escaped}(?:$|[\\s"'])`)
  return pattern.test(normalizedCmd)
}

/**
 * Per-root run configuration name.
 *
 * The MSYS2 Windows Redis build treats a `D:/...` argument as relative — it
 * prepends its cwd and fails to open the file — so the launcher must pass a
 * bare file name with `cwd` set to the managed root. A bare name is only
 * usable as an ownership identity if it is unique per managed root, so the
 * name carries a digest of the canonical root: two portable copies sharing one
 * executable and one major version still get different names.
 */
export function buildRedisRunConfName(
  version: string | null | undefined,
  community: boolean,
  baseDir: string
): string {
  const base = redisWindowsAppConfName(version, community).replace(/\.conf$/i, '')
  const root = canonicalPath(baseDir)
  const digest = createHash('sha256').update(root).digest('hex').slice(0, 10)
  return `${base}-${digest}.conf`
}

export interface RedisRunTarget {
  /** Bare configuration file name passed as argv[1] (relative to `cwd`). */
  runConfName: string
  /** Absolute path of the same file, for diagnostics and metadata only. */
  canonicalRunConf: string
  /** Canonical managed root; the run conf lives directly inside it. */
  canonicalRoot: string
  /** Canonical executable path of the selected runtime. */
  canonicalBinary: string
}

export function redisRunTarget(
  version: { version?: string | null; bin?: string } | undefined,
  community: boolean,
  baseDir: string
): RedisRunTarget {
  const runConfName = buildRedisRunConfName(version?.version, community, baseDir)
  return {
    runConfName,
    canonicalRunConf: resolveRedisRunConfigPath(baseDir, runConfName),
    canonicalRoot: canonicalPath(baseDir),
    canonicalBinary: canonicalPath(version?.bin ?? '')
  }
}

export interface RedisLaunchRecord {
  schema: 1
  runConfName: string
  canonicalRoot: string
  canonicalBinary: string
  pid: string
  created?: string
  recordedAt: string
}

export function redisLaunchRecordPath(baseDir: string, runConfName: string): string {
  return resolveRedisRunConfigPath(baseDir, runConfName.replace(/\.conf$/i, '.launch.json'))
}

/**
 * The launch record binds a live process to the managed root and binary the
 * launcher started. It is supplementary evidence: ownership still requires the
 * executable path and the per-root configuration token to match.
 */
export async function writeRedisLaunchRecord(
  baseDir: string,
  record: Omit<RedisLaunchRecord, 'schema' | 'recordedAt'>
): Promise<void> {
  const payload: RedisLaunchRecord = {
    schema: 1,
    ...record,
    recordedAt: new Date().toISOString()
  }
  await writeFile(redisLaunchRecordPath(baseDir, record.runConfName), JSON.stringify(payload))
}

export async function readRedisLaunchRecord(
  baseDir: string,
  runConfName: string
): Promise<RedisLaunchRecord | undefined> {
  const file = redisLaunchRecordPath(baseDir, runConfName)
  if (!existsSync(file)) return undefined
  try {
    const parsed = JSON.parse(await readFile(file, 'utf-8')) as Partial<RedisLaunchRecord>
    if (parsed?.schema !== 1) return undefined
    if (parsed.runConfName !== runConfName) return undefined
    if (!parsed.pid || !/^\d+$/.test(parsed.pid)) return undefined
    return parsed as RedisLaunchRecord
  } catch {
    return undefined
  }
}

export async function removeRedisLaunchRecord(
  baseDir: string,
  runConfName: string
): Promise<void> {
  const file = redisLaunchRecordPath(baseDir, runConfName)
  if (!existsSync(file)) return
  // Advisory record only: a stale file is rejected by readRedisLaunchRecord's
  // pid/creation-time validation, so a failed cleanup must not fail the stop.
  try {
    await remove(file)
  } catch {}
}

function createdAtMatches(itemCreated: string | undefined, recorded: string | undefined): boolean {
  if (!itemCreated || !recorded) return false
  if (itemCreated === recorded) return true
  const a = Date.parse(itemCreated)
  const b = Date.parse(recorded)
  if (Number.isNaN(a) || Number.isNaN(b)) return false
  return Math.abs(a - b) <= 2000
}

/**
 * Ownership for a Redis root process on Windows.
 *
 * Accepts the historical canonical-absolute-config string (exact path in the
 * command line; kept for existing callers and tests) or a full target object,
 * which adds executable-path evidence and, when a launch record exists, the
 * creation-time binding that survives PID reuse.
 *
 * Fail-closed: an unreadable executable path or a missing configuration token
 * means the process is not ours, so a stop never kills an unrelated server.
 */
export function isWindowsRedisOwnedProcess(
  processItem: { COMMAND?: string; EXECUTABLE?: string; PID?: string; CREATED?: string },
  target: string | (RedisRunTarget & { launchRecord?: RedisLaunchRecord })
): boolean {
  const command = processItem.COMMAND ?? ''
  if (!command) return false
  const normalizedCmd = normalizeWindowsCmdForComparison(command)

  if (typeof target === 'string') {
    if (!target) return false
    return commandHasStandaloneToken(normalizedCmd, normalizeWindowsCmdForComparison(target))
  }

  if (!target.runConfName) return false
  const token = normalizeWindowsCmdForComparison(target.runConfName)
  if (!commandHasStandaloneToken(normalizedCmd, token)) return false
  if (target.canonicalBinary) {
    const executable = canonicalPath(processItem.EXECUTABLE ?? '')
    if (!executable) return false
    if (executable !== target.canonicalBinary) return false
  }
  const record = target.launchRecord
  if (record) {
    if (record.canonicalRoot && record.canonicalRoot !== target.canonicalRoot) return false
    if (record.canonicalBinary && record.canonicalBinary !== target.canonicalBinary) return false
    // The record binds one process identity, not one of two attributes: a PID on its
    // own can be reused and a creation time on its own is shared by unrelated
    // processes started in the same window. Both must agree with the record.
    if (!processItem.PID || processItem.PID !== record.pid) return false
    // A record carrying a creation time needs the current creation time to confirm it;
    // absent evidence is unproven, not a match. Only a record without one falls back
    // to the PID, which is the retained limitation of this advisory record.
    if (record.created) return createdAtMatches(processItem.CREATED, record.created)
    return true
  }
  return true
}

export function filterWindowsRedisOwnedProcesses<
  T extends { COMMAND?: string; EXECUTABLE?: string; PID?: string; CREATED?: string }
>(processes: T[], target: string | (RedisRunTarget & { launchRecord?: RedisLaunchRecord })): T[] {
  return processes.filter((item) => isWindowsRedisOwnedProcess(item, target))
}

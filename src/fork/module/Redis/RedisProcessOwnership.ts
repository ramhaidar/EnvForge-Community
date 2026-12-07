import { existsSync, realpathSync } from 'node:fs'
import { win32 } from 'node:path'

export function redisWindowsAppConfName(
  version: string | undefined,
  community: boolean
): string {
  const major = version?.split('.')?.[0] ?? ''
  return community ? `envforge-app-redis-${major}.conf` : `pws-app-redis-${major}.conf`
}

export function resolveRedisRunConfigPath(baseDir: string, appConfName: string): string {
  const resolvedBase = existsSync(baseDir) ? realpathSync(baseDir) : win32.resolve(baseDir)
  return win32.resolve(resolvedBase, appConfName)
}

function normalizeWindowsCmdForComparison(value: string): string {
  return value.replace(/\//g, '\\').toLowerCase()
}

export function isWindowsRedisOwnedProcess(
  processItem: { COMMAND?: string },
  canonicalRunConf: string
): boolean {
  const command = processItem.COMMAND ?? ''
  if (!command || !canonicalRunConf) return false
  const normalizedCmd = normalizeWindowsCmdForComparison(command)
  const normalizedTarget = normalizeWindowsCmdForComparison(canonicalRunConf)
  const escaped = normalizedTarget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`(?:^|[\\s"'])${escaped}(?:$|[\\s"'])`)
  return pattern.test(normalizedCmd)
}

export function filterWindowsRedisOwnedProcesses<T extends { COMMAND?: string }>(
  processes: T[],
  canonicalRunConf: string
): T[] {
  return processes.filter((item) => isWindowsRedisOwnedProcess(item, canonicalRunConf))
}

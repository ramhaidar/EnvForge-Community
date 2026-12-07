export function redisWindowsAppConfName(
  version: string | undefined,
  community: boolean
): string {
  const major = version?.split('.')?.[0] ?? ''
  return community ? `envforge-app-redis-${major}.conf` : `pws-app-redis-${major}.conf`
}

export function isWindowsRedisOwnedProcess(
  processItem: { COMMAND?: string },
  appConfName: string
): boolean {
  const command = processItem.COMMAND ?? ''
  if (!command || !appConfName) return false
  const escaped = appConfName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`(?:^|[\\s"'])${escaped}(?:$|[\\s"'])`, 'i')
  return pattern.test(command)
}

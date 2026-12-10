import {
  formatRedisPortCollisionMessage,
  parseRedisPortCollisionMarker
} from '@shared/RedisPortCollision'

export { formatRedisPortCollisionMessage, parseRedisPortCollisionMarker }

export interface RedisPortCollisionResult {
  isPortCollision: boolean
  port?: number
  detail: string
}

export type RedisBindFailureKind = 'collision' | 'permission' | 'address-unavailable' | 'unknown'

export interface RedisBindFailureResult {
  isBindFailure: boolean
  kind?: RedisBindFailureKind
  port?: number
  detail: string
}

const SOCKET_BIND_LINE =
  /(?:Creating Server TCP listening socket|Could not create server TCP listening socket)\s+[^\r\n]*?:(\d+):\s*bind:\s*([^\r\n]+)/i
const BARE_BIND_REASON = /(?:^|[^a-z])bind:\s*([^\r\n]+)/i
const FAILED_LISTENING = /Failed listening on port\s+(\d+)\s*\(TCP\)/i
const COLLISION_REASON =
  /Address already in use|WSAEADDRINUSE|EADDRINUSE|Only one usage of each socket address/i
const PERMISSION_REASON = /Permission denied|Access is denied|WSAEACCES/i
const ADDRESS_REASON = /Cannot assign requested address|WSAEADDRNOTAVAIL/i

function validPort(value: unknown): number | undefined {
  const port = typeof value === 'string' && value.trim() ? Number(value) : value
  return typeof port === 'number' && Number.isInteger(port) && port > 0 && port <= 65535
    ? port
    : undefined
}

/**
 * Extracts the effective `port <number>` directive from a redis.conf string.
 *
 * redis.conf applies the last assignment, so a later `port` overrides an earlier one
 * and `port 0` disables TCP; a diagnostic that named the first line would name a port
 * the server never used.
 */
export function parseRedisConfiguredPort(confContent: string): number | undefined {
  let effective: number | undefined
  for (const rawLine of confContent.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const match = line.match(/^port\s+(\d+)(?:\s+#.*)?$/i)
    if (!match) continue
    effective = validPort(Number(match[1]))
  }
  return effective
}

function analyzeBindFailure(
  logDelta: string,
  errorMessage: string,
  configuredPort?: number
): RedisBindFailureResult {
  const combined = [logDelta, errorMessage].filter(Boolean).join('\n')
  const socketLine = combined.match(SOCKET_BIND_LINE)
  const bareLine = socketLine ? undefined : combined.match(BARE_BIND_REASON)
  const failedListening = combined.match(FAILED_LISTENING)
  const reason = (socketLine?.[2] ?? bareLine?.[1] ?? '').trim()
  const port =
    validPort(socketLine?.[1] ?? failedListening?.[1]) ?? validPort(configuredPort)

  if (!socketLine && !bareLine && !failedListening) {
    return { isBindFailure: false, detail: errorMessage }
  }

  const kind: RedisBindFailureKind = COLLISION_REASON.test(reason)
    ? 'collision'
    : PERMISSION_REASON.test(reason)
      ? 'permission'
      : ADDRESS_REASON.test(reason)
        ? 'address-unavailable'
        : 'unknown'
  return {
    isBindFailure: true,
    kind,
    port,
    detail: (socketLine?.[0] ?? bareLine?.[0] ?? failedListening?.[0] ?? '').trim()
  }
}

/**
 * Classifies whether a Redis startup failure was caused by a TCP port bind collision.
 *
 * Only an explicit "Address already in use"/WSAEADDRINUSE reason establishes a
 * collision on its own. A runtime that loses the socket error (the MSYS2 builds print
 * `bind: No error` followed by `Failed listening on port ...`) leaves a generic bind
 * failure: it is classified as a collision only when the caller corroborates that the
 * configured port was actually occupied during this attempt. Permission and address
 * problems never reach a bind and are never reported as collisions.
 */
export function detectRedisPortCollision(
  logDelta: string,
  errorMessage: string,
  configuredPort?: number,
  options?: { configuredPortOccupied?: boolean }
): RedisPortCollisionResult {
  const bind = analyzeBindFailure(logDelta, errorMessage, configuredPort)
  if (!bind.isBindFailure) return { isPortCollision: false, detail: errorMessage }
  const port = validPort(bind.port) ?? validPort(configuredPort)
  const corroborated =
    bind.kind === 'unknown' &&
    options?.configuredPortOccupied === true &&
    port !== undefined &&
    port === validPort(configuredPort)
  if (bind.kind === 'collision' || corroborated) {
    return { isPortCollision: true, port, detail: bind.detail }
  }
  return { isPortCollision: false, detail: bind.detail }
}

/**
 * Reports which kind of bind problem ended a start, for an honest message on the
 * failures that are not port collisions.
 */
export function detectRedisBindFailure(
  logDelta: string,
  errorMessage: string,
  configuredPort?: number
): RedisBindFailureResult {
  return analyzeBindFailure(logDelta, errorMessage, configuredPort)
}

export function formatRedisBindFailureMessage(
  kind: RedisBindFailureKind,
  port: number | undefined,
  detail: string
): string {
  const portText = port !== undefined ? `port ${port}` : 'its listening port'
  const reason = detail.trim()
  const head =
    kind === 'permission'
      ? `[REDIS_BIND_ERROR:PERMISSION] Redis could not bind ${portText}: the operating system denied access. This is not a port conflict.`
      : kind === 'address-unavailable'
        ? `[REDIS_BIND_ERROR:ADDRESS_UNAVAILABLE] Redis could not bind ${portText}: the configured address is not available on this machine. This is not a port conflict.`
        : `[REDIS_BIND_ERROR:UNKNOWN] Redis could not bind ${portText}, but the runtime did not report a port conflict.`
  return reason ? `${head}\n${reason}` : head
}

const CONFIG_UNREADABLE_PATTERNS = [
  /can't open config file '([^']*)'/i,
  /Failed to load server configuration/i,
  /Bad file format reading the config file/i,
  /Unrecoverable error in the config file/i
]

export interface RedisConfigUnreadableResult {
  isConfigUnreadable: boolean
  path?: string
  detail: string
}

/**
 * Classifies a startup failure that happened while the server was reading its
 * configuration file. This is deliberately separate from port collision: an
 * exit code 1 with an unreadable config never reached a TCP bind, so reporting
 * it as a collision would be false.
 */
export function detectRedisConfigUnreadable(
  logDelta: string,
  errorMessage: string
): RedisConfigUnreadableResult {
  const combined = [logDelta, errorMessage].filter(Boolean).join('\n')
  for (const pattern of CONFIG_UNREADABLE_PATTERNS) {
    const match = combined.match(pattern)
    if (!match) continue
    const path = match[1]?.trim()
    return {
      isConfigUnreadable: true,
      path: path || undefined,
      detail: (combined.match(/[^\r\n]*can'?t open config file[^\r\n]*/i)?.[0] ?? match[0]).trim()
    }
  }
  return { isConfigUnreadable: false, detail: errorMessage }
}

export function formatRedisConfigUnreadableMessage(path: string | undefined, detail: string): string {
  const target = path ? ` ${path}` : ''
  const reason = detail.trim()
  const base = `Redis could not read its configuration file${target}. The server never started, so this is not a port collision.`
  return reason ? `[REDIS_CONFIG_UNREADABLE] ${base}\n${reason}` : `[REDIS_CONFIG_UNREADABLE] ${base}`
}

/** True when the text carries a startup cause worth reporting to the user. */
export function hasRedisStartEvidence(text: string): boolean {
  return (
    SOCKET_BIND_LINE.test(text) ||
    BARE_BIND_REASON.test(text) ||
    FAILED_LISTENING.test(text) ||
    CONFIG_UNREADABLE_PATTERNS.some((pattern) => pattern.test(text))
  )
}

/**
 * Collects this invocation's diagnostics with a bounded wait.
 *
 * A daemonizing launcher exits before its server writes the fatal line, and the log
 * it writes first is not always the one that explains the failure. Reading once and
 * classifying can therefore miss the cause entirely. The wait is bounded and never
 * becomes an open-ended poll; a late write inside the window is still reported.
 */
export async function collectRedisStartDiagnostics(input: {
  read: () => Promise<string>
  sleep: (ms: number) => Promise<void>
  attempts?: number
  intervalMs?: number
}): Promise<string> {
  const attempts = input.attempts ?? 6
  const intervalMs = input.intervalMs ?? 250
  let text = await input.read()
  for (let attempt = 1; attempt < attempts; attempt++) {
    if (hasRedisStartEvidence(text)) return text
    await input.sleep(intervalMs)
    text = await input.read()
  }
  return text
}

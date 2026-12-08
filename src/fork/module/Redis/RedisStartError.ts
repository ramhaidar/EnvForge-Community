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

const BIND_ERROR_PATTERNS = [
  /Creating Server TCP listening socket\s+[^\r\n]*?:(\d+):\s*bind:\s*([^\r\n]+)/i,
  /Could not create server TCP listening socket\s+[^\r\n]*?:(\d+):\s*bind:\s*([^\r\n]+)/i,
  /Failed listening on port\s+(\d+)\s*\(TCP\)/i,
  /bind:\s*(Address already in use|WSAEADDRINUSE|Permission denied|Cannot assign requested address)/i
]

/**
 * Extracts the active `port <number>` directive from a redis.conf string.
 */
export function parseRedisConfiguredPort(confContent: string): number | undefined {
  for (const rawLine of confContent.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const match = line.match(/^port\s+(\d+)$/i)
    if (!match) continue
    const port = Number(match[1])
    if (Number.isInteger(port) && port > 0 && port <= 65535) {
      return port
    }
  }
  return undefined
}

/**
 * Classifies whether a Redis startup failure was caused by a TCP port bind collision.
 * Unrelated errors (bad config, missing binary, permissions on files) return isPortCollision=false.
 */
export function detectRedisPortCollision(
  logDelta: string,
  errorMessage: string,
  configuredPort?: number
): RedisPortCollisionResult {
  const combined = [logDelta, errorMessage].filter(Boolean).join('\n')
  for (const pattern of BIND_ERROR_PATTERNS) {
    const match = combined.match(pattern)
    if (match) {
      const candidatePort = match[1] && /^\d+$/.test(match[1]) ? Number(match[1]) : configuredPort
      const port =
        candidatePort !== undefined &&
        Number.isInteger(candidatePort) &&
        candidatePort > 0 &&
        candidatePort <= 65535
          ? candidatePort
          : undefined
      return {
        isPortCollision: true,
        port,
        detail: match[0].trim()
      }
    }
  }
  return {
    isPortCollision: false,
    detail: errorMessage
  }
}

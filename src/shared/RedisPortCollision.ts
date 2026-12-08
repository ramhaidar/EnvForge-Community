const MARKER_PREFIX = '[REDIS_PORT_COLLISION'

/**
 * Formats a structured Redis port-collision error message that preserves
 * the conflicting port for the renderer UI without altering non-collision errors.
 */
export function formatRedisPortCollisionMessage(
  port: number | undefined,
  detail: string
): string {
  const tag = port !== undefined ? `${MARKER_PREFIX}:PORT=${port}]` : `${MARKER_PREFIX}]`
  const portText = port !== undefined ? `port ${port}` : 'the configured port'
  const reason = detail.trim()
  const base = `Redis failed to start because ${portText} is already in use by another process. Open Redis Configuration to choose another port.`
  return reason ? `${tag} ${base}\n${reason}` : `${tag} ${base}`
}

/**
 * Parses a structured Redis port-collision marker from a service start error string.
 */
export function parseRedisPortCollisionMarker(message: string): {
  isPortCollision: boolean
  port?: number
  displayMessage: string
} {
  const match = message.match(/^\[REDIS_PORT_COLLISION(?::PORT=(\d+))?\]\s*([\s\S]*)$/)
  if (!match) {
    return {
      isPortCollision: false,
      displayMessage: message
    }
  }
  const parsedPort = match[1] ? Number(match[1]) : undefined
  const port =
    parsedPort !== undefined && Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535
      ? parsedPort
      : undefined
  return {
    isPortCollision: true,
    port,
    displayMessage: match[2]?.trim() || message
  }
}

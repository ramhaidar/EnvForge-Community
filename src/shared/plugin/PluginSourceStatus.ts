/**
 * Per-source registry status.
 *
 * The status is derived from the same registry request that produces the
 * catalog, so a source can never be labelled reachable without a validated
 * response having been parsed. Nothing here is persisted: it describes the
 * last attempt in this process only.
 */

export type PluginSourceState = 'unknown' | 'connected' | 'failed'

export type PluginSourceFailureCode =
  | 'certificate'
  | 'network'
  | 'timeout'
  | 'http'
  | 'schema'
  | 'blocked'
  | 'unknown'

export type PluginSourceStatus = {
  url: string
  official: boolean
  state: PluginSourceState
  /** Present only when state is 'failed'. */
  code?: PluginSourceFailureCode
  /** Sanitized, user-safe explanation. Never a stack trace, token or query string. */
  detail?: string
  /** Number of catalog entries the registry contributed after filtering. */
  itemCount?: number
  /** True when the registry was valid but contributed no entries. */
  empty?: boolean
  /** Epoch ms of the attempt this status describes. */
  checkedAt?: number
}

const MAX_DETAIL = 200

const CERTIFICATE_CODES = [
  'CERT_',
  'UNABLE_TO_VERIFY',
  'UNABLE_TO_GET_ISSUER',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'CERT_HAS_EXPIRED'
]

const NETWORK_CODES = [
  'ENOTFOUND',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EAI_AGAIN',
  'EPIPE'
]

function errorChain(error: unknown, depth = 0): Array<{ code: string; message: string }> {
  if (!error || depth > 4) return []
  const value = error as { code?: unknown; message?: unknown; name?: unknown; cause?: unknown }
  const current = {
    code: typeof value.code === 'string' ? value.code : '',
    message:
      (typeof value.message === 'string' ? value.message : '') +
      (typeof value.name === 'string' && value.name !== 'Error' ? ` ${value.name}` : '')
  }
  return [current, ...errorChain(value.cause, depth + 1)]
}

/**
 * Map a thrown registry error onto the four operator-visible families plus the
 * policy/schema cases. Certificate failures are checked first: TLS errors can
 * arrive wrapped as generic fetch failures and must never read as "network".
 */
export function classifyPluginSourceError(error: unknown): PluginSourceFailureCode {
  const chain = errorChain(error)
  const codes = chain.map((entry) => entry.code).join(' ')
  const messages = chain.map((entry) => entry.message).join(' ')

  if (
    CERTIFICATE_CODES.some((prefix) => codes.includes(prefix)) ||
    /certificate|self[- ]signed|subject alternative name/i.test(messages)
  ) {
    return 'certificate'
  }
  if (/TimeoutError|AbortError/.test(messages) || /timed? ?out|aborted due to timeout/i.test(messages)) {
    return 'timeout'
  }
  if (NETWORK_CODES.some((code) => codes.includes(code)) || /getaddrinfo|socket hang up|fetch failed/i.test(messages)) {
    return 'network'
  }
  if (/Registry request failed:\s*\d{3}/.test(messages)) return 'http'
  if (/invalid plugin catalog|plugins is required|schema/i.test(messages)) return 'schema'
  if (/not permitted|blocked|unsupported protocol/i.test(messages)) return 'blocked'
  return 'unknown'
}

/**
 * Strip anything that must not reach the UI or a log: userinfo, query strings,
 * fragments, stack frames and control characters. The result is a short,
 * actionable sentence, not a diagnostic dump.
 */
export function sanitizePluginSourceDetail(message: string): string {
  const withoutStack = String(message ?? '')
    .split('\n')
    .filter((line) => !/^\s+at\s/.test(line))
    .join(' ')
  const sanitized = withoutStack
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+:[^\s/@]+@/gi, '$1')
    .replace(/([a-z][a-z0-9+.-]*:\/\/[^\s?#]*)[?#][^\s]*/gi, '$1')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return sanitized.length > MAX_DETAIL ? `${sanitized.slice(0, MAX_DETAIL - 1)}…` : sanitized
}

/** Locale key for the truthful text label of a source row. */
export function pluginSourceStatusLabelKey(status: Pick<PluginSourceStatus, 'state'>): string {
  if (status.state === 'connected') return 'setup.pluginsSourceConnected'
  if (status.state === 'failed') return 'setup.pluginsSourceFailed'
  return 'setup.pluginsSourceUnknown'
}

export function isPluginSourceStatus(value: unknown): value is PluginSourceStatus {
  if (!value || typeof value !== 'object') return false
  const status = value as PluginSourceStatus
  return (
    typeof status.url === 'string' &&
    typeof status.official === 'boolean' &&
    (status.state === 'unknown' || status.state === 'connected' || status.state === 'failed')
  )
}

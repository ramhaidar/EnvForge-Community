import { ElMessageBox } from 'element-plus'
import { parseRedisPortCollisionMarker } from '@shared/RedisPortCollision'
import { I18nT } from '@lang/index'
import { MessageError } from '@/util/Element'

export type RedisStartNotice =
  | { kind: 'collision'; port?: number; title: string; message: string }
  | { kind: 'error'; message: string }
  | { kind: 'none' }

export interface RedisStartNoticeDeps {
  typeFlag: string
  result: unknown
}

/**
 * Decides what a resolved service-start result should tell the user.
 *
 * A start resolves `true` on success, so anything that is not a string is silent:
 * there is nothing to report and a dialog here would be a false failure. A string is
 * either the classified Redis port collision or an ordinary error message.
 */
export function classifyRedisStartResult(
  typeFlag: string,
  result: unknown
): RedisStartNotice {
  if (typeof result !== 'string') return { kind: 'none' }
  const text = result.trim()
  if (!text) return { kind: 'none' }
  if (typeFlag === 'redis') {
    // The marker normally starts the message. A main-process wrapper may prefix it
    // with `Error: `, and a prefixed marker must still reach the dialog.
    const parsed = parseRedisPortCollisionMarker(text.replace(/^error:\s*/i, ''))
    if (parsed.isPortCollision) {
      return {
        kind: 'collision',
        port: parsed.port,
        title: parsed.port !== undefined ? `Redis Port ${parsed.port} In Use` : 'Redis Port Conflict',
        message: parsed.displayMessage
      }
    }
  }
  return { kind: 'error', message: text }
}

const reportedNotices = new Map<string, number>()
const DUPLICATE_WINDOW_MS = 1500

function isDuplicate(notice: RedisStartNotice, now: number): boolean {
  if (notice.kind === 'none') return false
  const key =
    notice.kind === 'collision'
      ? `collision:${notice.port ?? ''}:${notice.message}`
      : `error:${notice.message}`
  for (const [existing, at] of reportedNotices) {
    if (now - at > DUPLICATE_WINDOW_MS) reportedNotices.delete(existing)
  }
  if (reportedNotices.has(key)) return true
  reportedNotices.set(key, now)
  return false
}

/** Test seam: a duplicate window that never suppresses anything. */
export function resetRedisStartNoticeHistory() {
  reportedNotices.clear()
}

/**
 * Shows a start failure to the user. The collision path opens a dialog whose
 * confirmation navigates to the Redis configuration tab; every other path keeps the
 * existing error message. Returns the outcome so callers (and tests) can assert it.
 */
export function showRedisStartNotice(
  notice: RedisStartNotice,
  deps: { openConfiguration: () => void }
): Promise<'opened' | 'dismissed' | 'message' | 'duplicate' | 'none'> {
  if (notice.kind === 'none') return Promise.resolve('none')
  if (isDuplicate(notice, Date.now())) return Promise.resolve('duplicate')
  if (notice.kind === 'error') {
    MessageError(notice.message)
    return Promise.resolve('message')
  }
  return ElMessageBox.confirm(notice.message, notice.title, {
    confirmButtonText: 'Open Redis Configuration',
    cancelButtonText: I18nT('base.cancel'),
    type: 'error'
  })
    .then(() => {
      deps.openConfiguration()
      return 'opened' as const
    })
    .catch(() => 'dismissed' as const)
}

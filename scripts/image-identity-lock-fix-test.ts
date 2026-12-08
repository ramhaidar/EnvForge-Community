/**
 * Regression tests for the two owner-authorized fixes (2026-12-08):
 *
 *  A1 — exact filesystem identity: `fileIdentityKey` must use BigInt stat so distinct files
 *       above 2^53 are never classified as the same hard-link alias, while genuine hard links
 *       still collapse and non-files (directories, junctions) yield no identity.
 *  A2 — destination-lock metadata publish: a bounded, ownership-aware retry around the
 *       `rename` that can fail with a Windows sharing violation (`EPERM`/`EACCES`). It must
 *       retry only transient errors, re-verify ownership before every attempt, never overwrite
 *       a lost lock, and fail closed with bounded attempts.
 */
import assert from 'node:assert/strict'
import { linkSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import {
  fileIdentityKey,
  formatFileIdentity
} from '../src/fork/module/Image/ImagePathSafety'
import {
  LOCK_METADATA_RETRY,
  publishLockMetadataRetry
} from '../src/fork/module/Image/ImageDestinationLock'

const tempDir = mkdtempSync(join(tmpdir(), 'envforge-id-lock-'))
test.after(() => rmSync(tempDir, { recursive: true, force: true }))

const ownerPayload = (token: string): string =>
  JSON.stringify({
    kind: 'envforge-image-lock',
    version: 2,
    pid: process.pid,
    createdAt: 1,
    token
  })

const errno = (code: string): NodeJS.ErrnoException =>
  Object.assign(new Error(code), { code })

// --- A1: exact identity ----------------------------------------------------

test('formatFileIdentity keeps ids above 2^53 distinct', () => {
  const a = formatFileIdentity(1n, 2n ** 54n + 1n)
  const b = formatFileIdentity(1n, 2n ** 54n + 2n)
  assert.ok(a && b)
  assert.notEqual(a, b, 'two distinct ids must not collapse to one key')
})

test('formatFileIdentity treats a zero inode as an unavailable identity', () => {
  assert.equal(formatFileIdentity(1n, 0n), undefined)
})

test('distinct files with identical content are not aliases; a hard link is', () => {
  const dir = mkdtempSync(join(tempDir, 'files-'))
  const a = join(dir, 'a.bin')
  const b = join(dir, 'b.bin')
  const h = join(dir, 'h.bin')
  writeFileSync(a, 'same-bytes')
  writeFileSync(b, 'same-bytes')
  linkSync(a, h)

  const ka = fileIdentityKey(a)
  const kb = fileIdentityKey(b)
  const kh = fileIdentityKey(h)
  assert.ok(ka && kb, 'existing files must have an identity')
  assert.notEqual(ka, kb, 'distinct files must never be treated as hard-link aliases')
  assert.equal(ka, kh, 'a genuine hard link must share identity')
})

test('a directory has no file identity', () => {
  const dir = mkdtempSync(join(tempDir, 'dir-'))
  assert.equal(fileIdentityKey(dir), undefined)
})

// --- A2: bounded ownership-aware retry -------------------------------------

test('publishLockMetadataRetry retries a transient EPERM and then succeeds', async () => {
  let calls = 0
  const sleeps: number[] = []
  await publishLockMetadataRetry('tmp', 'lock', 'tok', {
    renameFn: async () => {
      calls += 1
      if (calls < 3) throw errno('EPERM')
    },
    readFileFn: async () => ownerPayload('tok'),
    sleep: async (ms) => {
      sleeps.push(ms)
    },
    maxAttempts: 5,
    baseDelayMs: 10
  })
  assert.equal(calls, 3)
  assert.deepEqual(sleeps, [10, 20], 'backoff must be bounded and monotonic')
})

test('publishLockMetadataRetry fails closed after bounded attempts', async () => {
  let calls = 0
  await assert.rejects(
    () =>
      publishLockMetadataRetry('tmp', 'lock', 'tok', {
        renameFn: async () => {
          calls += 1
          throw errno('EPERM')
        },
        readFileFn: async () => ownerPayload('tok'),
        sleep: async () => {},
        maxAttempts: 3,
        baseDelayMs: 1
      }),
    /after 3 attempt/
  )
  assert.equal(calls, 3, 'must stop at the bound, not retry forever')
})

test('publishLockMetadataRetry does not retry a non-transient error', async () => {
  let calls = 0
  let sleeps = 0
  await assert.rejects(() =>
    publishLockMetadataRetry('tmp', 'lock', 'tok', {
      renameFn: async () => {
        calls += 1
        throw errno('EIO')
      },
      readFileFn: async () => ownerPayload('tok'),
      sleep: async () => {
        sleeps += 1
      }
    })
  )
  assert.equal(calls, 1, 'a non-transient error must not be retried')
  assert.equal(sleeps, 0)
})

test('publishLockMetadataRetry aborts without overwriting when ownership is lost', async () => {
  let renameCalls = 0
  let reads = 0
  await assert.rejects(
    () =>
      publishLockMetadataRetry('tmp', 'lock', 'tok', {
        renameFn: async () => {
          renameCalls += 1
          throw errno('EPERM')
        },
        readFileFn: async () => {
          reads += 1
          // First read: still ours. Second read (before retry): a different owner.
          return ownerPayload(reads === 1 ? 'tok' : 'someone-else')
        },
        sleep: async () => {},
        maxAttempts: 5,
        baseDelayMs: 1
      }),
    /ownership lost/i
  )
  assert.equal(renameCalls, 1, 'must not attempt rename once ownership is lost')
})

test('the retry policy is bounded and small by construction', () => {
  assert.ok(Number.isInteger(LOCK_METADATA_RETRY.maxAttempts))
  assert.ok(LOCK_METADATA_RETRY.maxAttempts > 1 && LOCK_METADATA_RETRY.maxAttempts <= 10)
})

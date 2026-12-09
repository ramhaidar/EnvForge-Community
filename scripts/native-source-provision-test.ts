/**
 * Provisioning of the reviewed native corresponding-source inputs.
 *
 * The release defect this closes: the workflow assembled a source bundle from a cache that no
 * step ever filled, so a clean runner could only fail closed, and four of the nine required
 * archives had no pin at all. The tests below are about refusal, not about downloading: every
 * case that hands the provisioner bytes it cannot verify must fail, and must leave the cache
 * exactly as it found it.
 *
 * The fetch implementation is injected, so these run with no network access and assert on
 * actual bytes rather than on HTTP call counts.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import type { NativeComponent } from './native-compliance'
import { provisionNativeSource } from './lib/native-source-provision'

const workDir = mkdtempSync(join(tmpdir(), 'envforge-provision-'))
test.after(() => rmSync(workDir, { recursive: true, force: true }))

const sha = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex')

const makeCache = (): string => mkdtempSync(join(workDir, 'cache-'))

const component = (overrides: Partial<NativeComponent> = {}): NativeComponent => ({
  id: 'pango',
  name: 'pango',
  version: '1.0.0',
  license: 'LGPL-3.0-or-later',
  sourceUrl: 'https://github.com/GNOME/pango/archive/refs/tags/1.0.0.tar.gz',
  sourceFile: 'pango-1.0.0.tar.gz',
  sourceSha256: '',
  licenseMember: 'pango-1.0.0/COPYING',
  needsCorrespondingSource: true,
  ...overrides
})

interface FakeResponseSpec {
  status?: number
  body?: Buffer
  headers?: Record<string, string>
}

/** Records every URL the provisioner asked for, and answers from a table. */
const fakeFetch = (
  routes: Record<string, FakeResponseSpec | Buffer | string>,
  calls: string[] = []
): typeof fetch =>
  async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    calls.push(url)
    const route = routes[url]
    if (route === undefined) {
      return new Response('not found', { status: 404, statusText: 'Not Found' })
    }
    if (Buffer.isBuffer(route)) {
      return new Response(route, { status: 200, headers: { 'content-length': String(route.length) } })
    }
    if (typeof route === 'string') {
      return new Response(route, { status: 200 })
    }
    return new Response(route.body ?? null, {
      status: route.status ?? 200,
      headers: route.headers ?? {}
    })
  }

const quiet = (): void => {}

test('a component with no trusted pin is a hard failure, never trust-on-first-use', async () => {
  const cacheDir = makeCache()
  const calls: string[] = []
  const unpinned = component({ reviewedArchiveSha256: undefined })
  const outcome = await provisionNativeSource({
    cacheDir,
    components: [unpinned],
    fetchImpl: fakeFetch({ [unpinned.sourceUrl]: Buffer.from('anything') }, calls),
    log: quiet
  })

  assert.equal(outcome.ok, false)
  assert.match(outcome.failures[0]?.reason ?? '', /no trusted pin/)
  assert.equal(calls.length, 0, 'no request may be made for an unpinned component')
  assert.deepEqual(readdirSync(cacheDir), [], 'nothing may be written to the cache')
})

test('a cold cache downloads the pinned bytes, verifies them and installs them atomically', async () => {
  const cacheDir = makeCache()
  const bytes = Buffer.from('reviewed archive bytes')
  const pinned = component({ reviewedArchiveSha256: sha(bytes) })
  const outcome = await provisionNativeSource({
    cacheDir,
    components: [pinned],
    fetchImpl: fakeFetch({ [pinned.sourceUrl]: bytes }),
    log: quiet
  })

  assert.equal(outcome.ok, true, JSON.stringify(outcome.failures))
  assert.equal(outcome.components[0]?.status, 'downloaded')
  assert.equal(outcome.components[0]?.pinKind, 'reviewed-bytes')
  assert.equal(sha(readFileSync(join(cacheDir, pinned.sourceFile))), sha(bytes))
  assert.deepEqual(
    readdirSync(cacheDir).filter((entry) => entry.startsWith('.tmp-')),
    [],
    'the temporary file must not survive a successful install'
  )
})

test('a warm cache verifies offline and makes no network request', async () => {
  const cacheDir = makeCache()
  const bytes = Buffer.from('cached verified bytes')
  const pinned = component({ reviewedArchiveSha256: sha(bytes) })
  writeFileSync(join(cacheDir, pinned.sourceFile), bytes)
  const calls: string[] = []

  const outcome = await provisionNativeSource({
    cacheDir,
    offline: true,
    components: [pinned],
    fetchImpl: fakeFetch({}, calls),
    log: quiet
  })

  assert.equal(outcome.ok, true, JSON.stringify(outcome.failures))
  assert.equal(outcome.components[0]?.status, 'cache')
  assert.equal(calls.length, 0)
})

test('offline mode reports every missing component id instead of succeeding as a no-op', async () => {
  const cacheDir = makeCache()
  const present = component({ id: 'glib', sourceFile: 'glib-2.0.0.tar.gz' })
  const bytes = Buffer.from('glib bytes')
  present.reviewedArchiveSha256 = sha(bytes)
  writeFileSync(join(cacheDir, present.sourceFile), bytes)
  const absent = component({ id: 'pango', sourceFile: 'pango-2.0.0.tar.gz' })
  absent.reviewedArchiveSha256 = sha(Buffer.from('pango bytes'))

  const outcome = await provisionNativeSource({
    cacheDir,
    offline: true,
    components: [present, absent],
    log: quiet
  })

  assert.equal(outcome.ok, false)
  assert.deepEqual(
    outcome.failures.map((failure) => failure.id),
    ['pango']
  )
  assert.match(outcome.failures[0]?.reason ?? '', /not present in the cache/)
})

test('a cached archive with the wrong hash never passes, even offline', async () => {
  const cacheDir = makeCache()
  const pinned = component({ reviewedArchiveSha256: sha(Buffer.from('expected')) })
  writeFileSync(join(cacheDir, pinned.sourceFile), Buffer.from('corrupted'))

  const outcome = await provisionNativeSource({
    cacheDir,
    offline: true,
    components: [pinned],
    log: quiet
  })

  assert.equal(outcome.ok, false)
  assert.match(outcome.failures[0]?.reason ?? '', /not the pinned/)
})

test('a wrong cached archive is replaced online only by bytes that match the pin', async () => {
  const cacheDir = makeCache()
  const good = Buffer.from('the reviewed bytes')
  const pinned = component({ reviewedArchiveSha256: sha(good) })
  writeFileSync(join(cacheDir, pinned.sourceFile), Buffer.from('corrupted copy'))

  const outcome = await provisionNativeSource({
    cacheDir,
    components: [pinned],
    fetchImpl: fakeFetch({ [pinned.sourceUrl]: good }),
    log: quiet
  })

  assert.equal(outcome.ok, true, JSON.stringify(outcome.failures))
  assert.equal(outcome.components[0]?.status, 'downloaded')
  assert.equal(sha(readFileSync(join(cacheDir, pinned.sourceFile))), sha(good))
})

test('downloaded bytes that disagree with the pin are rejected and never installed', async () => {
  const cacheDir = makeCache()
  const pinned = component({ reviewedArchiveSha256: sha(Buffer.from('expected bytes')) })

  const outcome = await provisionNativeSource({
    cacheDir,
    components: [pinned],
    fetchImpl: fakeFetch({ [pinned.sourceUrl]: Buffer.from('tampered bytes') }),
    log: quiet
  })

  assert.equal(outcome.ok, false)
  assert.match(outcome.failures[0]?.reason ?? '', /not the pinned/)
  assert.deepEqual(readdirSync(cacheDir), [], 'a rejected download leaves no file behind')
})

test('a truncated download is rejected and the temporary file is cleaned up', async () => {
  const cacheDir = makeCache()
  const pinned = component({ reviewedArchiveSha256: sha(Buffer.from('complete content')) })

  const outcome = await provisionNativeSource({
    cacheDir,
    components: [pinned],
    // Shorter than the declared length, so the hash cannot match.
    fetchImpl: fakeFetch({
      [pinned.sourceUrl]: {
        body: Buffer.from('trunc'),
        headers: { 'content-length': '15' }
      }
    }),
    log: quiet
  })

  assert.equal(outcome.ok, false)
  assert.deepEqual(readdirSync(cacheDir), [])
})

test('a redirect to a host that is not allowed for the pin fails', async () => {
  const cacheDir = makeCache()
  const pinned = component({ reviewedArchiveSha256: sha(Buffer.from('x')) })

  const outcome = await provisionNativeSource({
    cacheDir,
    components: [pinned],
    fetchImpl: fakeFetch({
      [pinned.sourceUrl]: { status: 302, headers: { location: 'https://evil.example/payload.tar.gz' } }
    }),
    log: quiet
  })

  assert.equal(outcome.ok, false)
  assert.match(outcome.failures[0]?.reason ?? '', /not an allowed origin/)
  assert.deepEqual(readdirSync(cacheDir), [])
})

test('a redirect to the CDN host of the same pin is followed', async () => {
  const cacheDir = makeCache()
  const bytes = Buffer.from('bytes served from the CDN')
  const pinned = component({ reviewedArchiveSha256: sha(bytes) })
  const cdn = 'https://codeload.github.com/GNOME/pango/tar.gz/refs/tags/1.0.0'

  const outcome = await provisionNativeSource({
    cacheDir,
    components: [pinned],
    fetchImpl: fakeFetch({
      [pinned.sourceUrl]: { status: 302, headers: { location: cdn } },
      [cdn]: bytes
    }),
    log: quiet
  })

  assert.equal(outcome.ok, true, JSON.stringify(outcome.failures))
  assert.equal(sha(readFileSync(join(cacheDir, pinned.sourceFile))), sha(bytes))
})

test('a download larger than the configured bound is rejected', async () => {
  const cacheDir = makeCache()
  const bytes = Buffer.from('x'.repeat(4096))
  const pinned = component({ reviewedArchiveSha256: sha(bytes) })

  const outcome = await provisionNativeSource({
    cacheDir,
    components: [pinned],
    maxBytes: 1024,
    fetchImpl: fakeFetch({ [pinned.sourceUrl]: bytes }),
    log: quiet
  })

  assert.equal(outcome.ok, false)
  assert.match(outcome.failures[0]?.reason ?? '', /exceeds the 1024-byte bound/)
  assert.deepEqual(readdirSync(cacheDir), [])
})

test('a non-HTTPS source URL is refused', async () => {
  const cacheDir = makeCache()
  const plain = component({ sourceUrl: 'http://example.invalid/x.tar.gz' })
  plain.reviewedArchiveSha256 = sha(Buffer.from('x'))
  const calls: string[] = []

  const outcome = await provisionNativeSource({
    cacheDir,
    components: [plain],
    fetchImpl: fakeFetch({}, calls),
    log: quiet
  })

  assert.equal(outcome.ok, false)
  assert.match(outcome.failures[0]?.reason ?? '', /non-HTTPS/)
  assert.equal(calls.length, 0)
})

test('stale temporary files left by an earlier hard kill are removed before provisioning', async () => {
  const cacheDir = makeCache()
  const bytes = Buffer.from('fresh bytes')
  const pinned = component({ reviewedArchiveSha256: sha(bytes) })
  writeFileSync(join(cacheDir, '.tmp-pango-1.0.0.tar.gz.123.abcdef'), Buffer.from('stale'))
  mkdirSync(join(cacheDir, 'unrelated'), { recursive: true })

  const outcome = await provisionNativeSource({
    cacheDir,
    components: [pinned],
    fetchImpl: fakeFetch({ [pinned.sourceUrl]: bytes }),
    log: quiet
  })

  assert.equal(outcome.ok, true, JSON.stringify(outcome.failures))
  assert.equal(existsSync(join(cacheDir, '.tmp-pango-1.0.0.tar.gz.123.abcdef')), false)
  assert.equal(existsSync(join(cacheDir, 'unrelated')), true, 'files this tool does not own are left alone')
})

test('the nine corresponding-source components all resolve to a trusted pin', async () => {
  const { NATIVE_COMPONENTS, trustedSourcePin, trustedSourcePinKind } = await import('./native-compliance')
  const selected = NATIVE_COMPONENTS.filter((entry) => entry.needsCorrespondingSource)
  assert.equal(selected.length, 9)
  for (const entry of selected) {
    assert.notEqual(
      trustedSourcePin(entry),
      '',
      `${entry.id} has no trusted pin, so clean-runner provisioning cannot verify it`
    )
    assert.match(trustedSourcePin(entry), /^[0-9a-f]{64}$/)
    assert.ok(['recipe', 'reviewed-bytes'].includes(trustedSourcePinKind(entry)))
  }
})

/**
 * Deterministic provisioning of the reviewed native corresponding-source inputs.
 *
 * A clean runner has no source cache, so the release workflow could never produce a
 * corresponding-source bundle from it. This module fills exactly that cache from the pinned
 * origins, and refuses to fill it with anything it cannot verify.
 *
 * Rules, each of which exists because its absence was an actual defect:
 *  - The expected bytes come from a trusted pin (`trustedSourcePin`). A component with no pin
 *    is a hard failure, never a trust-on-first-use event.
 *  - Every cache hit is re-hashed. A cached wrong file never passes, in either mode.
 *  - Downloads go to a unique temporary file inside the cache directory, are hashed from
 *    disk, and only then replace the cache entry by atomic rename. A partial or interrupted
 *    download leaves the previous state untouched.
 *  - Redirects are followed by this module rather than by a transport, and only to hosts
 *    explicitly allowed for that pin, so a pinned URL cannot bounce the fetch to an arbitrary
 *    origin. HTTPS is required for every hop; there is no option to disable verification.
 *  - Size and time are bounded.
 *
 * Two transports exist because one origin refuses one of them: `gitlab.freedesktop.org` answers
 * 406 to Node's fetch and 200 to curl for the identical URL, so a fetch-only provisioner cannot
 * obtain cairo at all. Redirect, allowlist, size and time policy lives here rather than in the
 * transport, so both transports are governed identically, and accepted bytes are in every case
 * decided by the pin hash rather than by the transport.
 *
 * Offline mode does the same verification with no network access and reports the component
 * ids that are missing, so an unseeded cache can never look like a successful no-op.
 */
import { execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import {
  NATIVE_COMPONENTS,
  type NativeComponent,
  trustedSourcePin,
  trustedSourcePinKind
} from '../native-compliance'

/** Default cache, relative to the repository root. Mirrors the CI flag. */
export const DEFAULT_NATIVE_SOURCE_CACHE = '.native-source-cache'

/** No single reviewed input is close to this; the bound exists so a wrong URL cannot fill a disk. */
export const MAX_ARCHIVE_BYTES = 256 * 1024 * 1024

/** The slowest reviewed input is cairo: 47,841,770 bytes needed 369.7s at 129 KB/s on a real Windows host, so a 300s cap could never fetch it. */
export const DOWNLOAD_TIMEOUT_MS = 600_000
export const MAX_REDIRECTS = 5

/**
 * Redirect targets accepted for a pinned origin. Explicit host lists, never a wildcard: a pin
 * names the origin it was reviewed at, plus the CDN hops that origin legitimately uses.
 *
 * `release-assets.githubusercontent.com` is required: GitHub answers a release-asset download
 * with a redirect to it, so without the entry libheif cannot be provisioned at all.
 */
export const ALLOWED_REDIRECT_HOSTS: Record<string, string[]> = {
  'github.com': [
    'github.com',
    'codeload.github.com',
    'objects.githubusercontent.com',
    'github-releases.githubusercontent.com',
    'release-assets.githubusercontent.com'
  ],
  'raw.githubusercontent.com': ['raw.githubusercontent.com'],
  'storage.googleapis.com': ['storage.googleapis.com'],
  'gitlab.freedesktop.org': ['gitlab.freedesktop.org']
}

/** Sent on every request, including the redirect probe. */
export const PROVISION_USER_AGENT = 'envharbor-release-tooling/1.0 (+native corresponding source)'

export interface ProvisionedComponent {
  id: string
  file: string
  sha256: string
  status: 'cache' | 'downloaded'
  pinKind: 'recipe' | 'reviewed-bytes'
  transport?: 'cache' | 'fetch' | 'curl'
}

export interface ProvisionFailure {
  id: string
  file: string
  url: string
  reason: string
}

export interface ProvisionOutcome {
  ok: boolean
  cacheDir: string
  offline: boolean
  components: ProvisionedComponent[]
  failures: ProvisionFailure[]
}

export type ProvisionTransportName = 'auto' | 'fetch' | 'curl'

export interface ProvisionOptions {
  cacheDir?: string
  /** Verify only what is already present; never touch the network. */
  offline?: boolean
  /** Restrict to these component ids. Defaults to every component needing corresponding source. */
  only?: string[]
  components?: NativeComponent[]
  /** Inject a fetch implementation (tests). Forces the fetch transport. */
  fetchImpl?: typeof fetch
  /** Inject a curl executable (tests, or a non-PATH curl). */
  curlPath?: string
  /** Force one transport. Defaults to auto: curl when available, otherwise fetch. */
  transport?: ProvisionTransportName
  maxBytes?: number
  timeoutMs?: number
  log?: (message: string) => void
}

interface Hop {
  status: number
  location: string | null
}

interface Limits {
  maxBytes: number
  timeoutMs: number
}

export interface Transport {
  name: 'fetch' | 'curl'
  /**
   * Request one URL without following redirects. When `destPath` is given the body is written
   * there for a 2xx response; otherwise only the status and Location are read.
   */
  request(url: string, destPath: string | null, limits: Limits): Promise<Hop>
}

const sha256Of = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex')
const sha256OfFile = (path: string): string => sha256Of(readFileSync(path))
const hostOf = (url: string): string => new URL(url).host

/** Hosts a redirect may point at for a given pinned URL. */
export const allowedHostsFor = (url: string): string[] => {
  const origin = hostOf(url)
  return ALLOWED_REDIRECT_HOSTS[origin] ?? [origin]
}

const fetchTransport = (fetchImpl: typeof fetch): Transport => ({
  name: 'fetch',
  async request(url, destPath, limits) {
    const response = await fetchImpl(url, {
      redirect: 'manual',
      headers: { 'user-agent': PROVISION_USER_AGENT },
      signal: AbortSignal.timeout(limits.timeoutMs)
    })
    const hop: Hop = { status: response.status, location: response.headers.get('location') }
    if (response.status < 200 || response.status >= 300) {
      // A redirect or error body is not evidence and must never be stored.
      await response.body?.cancel()
      return hop
    }
    if (destPath === null) {
      await response.body?.cancel()
      return hop
    }
    if (!response.body) throw new Error('response has no body')

    const declared = Number(response.headers.get('content-length') ?? '0')
    if (declared > limits.maxBytes) {
      throw new Error(`declared size ${declared} exceeds the ${limits.maxBytes}-byte bound`)
    }
    const handle = openSync(destPath, 'w')
    try {
      const reader = response.body.getReader()
      let total = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        if (!value || value.length === 0) continue
        total += value.length
        if (total > limits.maxBytes) {
          throw new Error(`download exceeded the ${limits.maxBytes}-byte bound`)
        }
        writeSync(handle, value)
      }
      if (total === 0) throw new Error('response body was empty')
      fsyncSync(handle)
    } finally {
      closeSync(handle)
    }
    return hop
  }
})

const curlVersion = (exe: string): string | null => {
  try {
    const first = execFileSync(exe, ['--version'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    })
      .split('\n')[0]
      .trim()
    return first === '' ? null : first
  } catch {
    return null
  }
}

/** The last header block curl reported, so proxy CONNECT chatter cannot hide the real headers. */
const lastHeaderBlock = (raw: string): string => {
  const blocks = raw.split(/\r?\n\r?\n/).filter((block) => block.trim() !== '')
  return blocks[blocks.length - 1] ?? ''
}

const curlTransport = (exe: string): Transport => ({
  name: 'curl',
  async request(url, destPath, limits) {
    const stamp = `${process.pid}.${randomBytes(6).toString('hex')}`
    const headerPath = join(tmpdir(), `envforge-curl-${stamp}.headers`)
    const bodyPath = destPath ?? join(tmpdir(), `envforge-curl-${stamp}.body`)
    try {
      // No `-L`: this module follows redirects itself, so every hop passes the host allowlist.
      execFileSync(
        exe,
        [
          '-sS',
          '--proto',
          '=https',
          '--proto-redir',
          '=https',
          '--max-redirs',
          '0',
          '--max-time',
          String(Math.max(1, Math.ceil(limits.timeoutMs / 1000))),
          '--max-filesize',
          String(limits.maxBytes),
          '-A',
          PROVISION_USER_AGENT,
          '-D',
          headerPath,
          '-o',
          bodyPath,
          '-w',
          '%{http_code}',
          url
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
      )
      const headers = lastHeaderBlock(readFileSync(headerPath, 'utf8'))
      const statusLine = headers.split(/\r?\n/)[0] ?? ''
      const status = Number(statusLine.split(/\s+/)[1] ?? '0')
      const location = /^location:[ \t]*(.+)$/im.exec(headers)?.[1]?.trim() ?? null
      return { status, location }
    } catch (error) {
      const detail = (error as { stderr?: Buffer | string }).stderr
      const text = detail === undefined ? '' : String(detail).trim().slice(0, 300)
      throw new Error(`curl failed for ${hostOf(url)}: ${text || (error as Error).message}`)
    } finally {
      if (existsSync(headerPath)) unlinkSync(headerPath)
      if (destPath === null && existsSync(bodyPath)) unlinkSync(bodyPath)
    }
  }
})

/** Choose a transport, preferring curl because one pinned origin refuses Node's fetch. */
export const selectTransport = (options: ProvisionOptions = {}): Transport => {
  const requested = options.transport ?? 'auto'
  if (requested === 'fetch' || options.fetchImpl) {
    return fetchTransport(options.fetchImpl ?? fetch)
  }
  const exe = options.curlPath ?? 'curl'
  if (curlVersion(exe) !== null) return curlTransport(exe)
  if (requested === 'curl') {
    throw new Error(`transport "curl" was requested but ${exe} is not usable`)
  }
  return fetchTransport(fetch)
}

/**
 * Walk from a pinned URL to the final URL, following at most MAX_REDIRECTS hops, rejecting any
 * hop whose host is not allowed for this pin, and write the accepted body to `destPath`.
 *
 * One request per hop: the body is written on the hop that is tried, and discarded when that
 * hop turns out to be a redirect or an error. Probing first and downloading second would double
 * the traffic on every large input for no gain.
 */
const resolveAndFetch = async (
  url: string,
  transport: Transport,
  destPath: string,
  limits: Limits,
  log: (message: string) => void
): Promise<void> => {
  const allowed = allowedHostsFor(url)
  let current = url
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const parsed = new URL(current)
    if (parsed.protocol !== 'https:') {
      throw new Error(`refusing a non-HTTPS source URL: ${parsed.protocol}//${parsed.host}`)
    }
    if (!allowed.includes(parsed.host)) {
      throw new Error(
        `redirect target ${parsed.host} is not an allowed origin for this pin (allowed: ${allowed.join(', ')})`
      )
    }
    const result = await transport.request(current, destPath, limits)
    if (result.status >= 300 && result.status < 400) {
      if (!result.location) throw new Error(`redirect ${result.status} without a Location header`)
      if (existsSync(destPath)) unlinkSync(destPath)
      current = new URL(result.location, current).toString()
      log(`  redirect ${result.status} -> ${new URL(current).host}`)
      continue
    }
    if (result.status < 200 || result.status >= 300) {
      throw new Error(`HTTP ${result.status}`)
    }
    return
  }
  throw new Error(`more than ${MAX_REDIRECTS} redirects`)
}

/** Download one pinned archive into `cacheDir`, returning the verified digest. */
const downloadVerified = async (
  component: NativeComponent,
  pin: string,
  cacheDir: string,
  options: Limits & { transport: Transport; log: (message: string) => void }
): Promise<string> => {
  const target = join(cacheDir, component.sourceFile)
  const temp = join(
    cacheDir,
    `.tmp-${component.sourceFile}.${process.pid}.${randomBytes(6).toString('hex')}`
  )
  try {
    await resolveAndFetch(
      component.sourceUrl,
      options.transport,
      temp,
      { maxBytes: options.maxBytes, timeoutMs: options.timeoutMs },
      options.log
    )
    const actual = sha256OfFile(temp)
    if (actual !== pin) {
      throw new Error(`downloaded bytes hash to ${actual}, not the pinned ${pin}`)
    }
    // Atomic on the same volume; a reader either sees the old file or the verified new one.
    renameSync(temp, target)
    return actual
  } finally {
    if (existsSync(temp)) {
      try {
        unlinkSync(temp)
      } catch {
        /* owned file already gone */
      }
    }
  }
}

/** Remove any temporary files this tool owns, left behind by an earlier hard kill. */
export const cleanOwnedTemporaries = (cacheDir: string): string[] => {
  if (!existsSync(cacheDir)) return []
  const removed: string[] = []
  for (const entry of readdirSync(cacheDir)) {
    if (!entry.startsWith('.tmp-')) continue
    try {
      rmSync(join(cacheDir, entry), { force: true })
      removed.push(entry)
    } catch {
      /* leave it; not ours to force */
    }
  }
  return removed
}

/**
 * Provision (or, with `offline`, verify) every reviewed corresponding-source input.
 *
 * Returns a structured outcome rather than throwing, so the caller can report every missing
 * component id at once instead of failing on the first.
 */
export const provisionNativeSource = async (options: ProvisionOptions = {}): Promise<ProvisionOutcome> => {
  const cacheDir = resolve(options.cacheDir ?? DEFAULT_NATIVE_SOURCE_CACHE)
  const offline = options.offline === true
  const log = options.log ?? ((message: string) => console.log(message))
  const maxBytes = options.maxBytes ?? MAX_ARCHIVE_BYTES
  const timeoutMs = options.timeoutMs ?? DOWNLOAD_TIMEOUT_MS
  const transport = offline ? null : selectTransport(options)

  const selected = (options.components ?? NATIVE_COMPONENTS.filter((c) => c.needsCorrespondingSource)).filter(
    (component) => !options.only || options.only.includes(component.id)
  )

  const components: ProvisionedComponent[] = []
  const failures: ProvisionFailure[] = []

  if (!offline) {
    mkdirSync(cacheDir, { recursive: true })
    for (const stale of cleanOwnedTemporaries(cacheDir)) {
      log(`removed stale temporary ${stale}`)
    }
  }

  for (const component of selected) {
    const pin = trustedSourcePin(component)
    const pinKind = trustedSourcePinKind(component)
    const target = join(cacheDir, component.sourceFile)

    if (pin === '' || pinKind === 'none') {
      failures.push({
        id: component.id,
        file: component.sourceFile,
        url: component.sourceUrl,
        reason:
          'no trusted pin recorded (neither a recipe checksum nor a reviewed archive-byte pin); refusing to admit unverified source'
      })
      continue
    }

    if (existsSync(target) && statSync(target).isFile()) {
      const cached = sha256OfFile(target)
      if (cached === pin) {
        components.push({
          id: component.id,
          file: component.sourceFile,
          sha256: cached,
          status: 'cache',
          pinKind,
          transport: 'cache'
        })
        continue
      }
      if (offline) {
        failures.push({
          id: component.id,
          file: component.sourceFile,
          url: component.sourceUrl,
          reason: `cached archive hashes to ${cached}, not the pinned ${pin}; it is not usable`
        })
        continue
      }
      log(`${component.id}: cached bytes are wrong (${cached}); re-fetching from the pinned origin`)
    } else if (offline) {
      failures.push({
        id: component.id,
        file: component.sourceFile,
        url: component.sourceUrl,
        reason: 'not present in the cache; offline mode cannot fetch it'
      })
      continue
    }

    try {
      log(`${component.id}: fetching ${component.sourceUrl}`)
      const actual = await downloadVerified(component, pin, cacheDir, {
        maxBytes,
        timeoutMs,
        transport: transport as Transport,
        log
      })
      components.push({
        id: component.id,
        file: component.sourceFile,
        sha256: actual,
        status: 'downloaded',
        pinKind,
        transport: (transport as Transport).name
      })
    } catch (error) {
      failures.push({
        id: component.id,
        file: component.sourceFile,
        url: component.sourceUrl,
        reason: String((error as Error).message ?? error)
      })
    }
  }

  return { ok: failures.length === 0, cacheDir, offline, components, failures }
}

/** Operator-facing summary. Callers that need the data use the returned outcome. */
export const formatProvisionOutcome = (outcome: ProvisionOutcome): string => {
  const lines: string[] = []
  const mode = outcome.offline ? 'offline verification' : 'provisioning'
  lines.push(
    `${mode} of ${outcome.components.length + outcome.failures.length} component(s) in ${outcome.cacheDir}`
  )
  for (const component of outcome.components) {
    const via = component.transport ? `, ${component.transport}` : ''
    lines.push(
      `  OK    ${component.id} ${component.sha256.slice(0, 12)} (${component.status}, ${component.pinKind} pin${via})`
    )
  }
  for (const failure of outcome.failures) {
    lines.push(`  FAIL  ${failure.id} ${failure.file}`)
    lines.push(`        ${failure.reason}`)
    if (failure.url) lines.push(`        ${failure.url}`)
  }
  if (!outcome.ok) {
    lines.push(
      `missing ${outcome.failures.length} component id(s): ${outcome.failures.map((f) => f.id).join(', ')}`
    )
  }
  return lines.join('\n')
}

/** SHA-256 fingerprint of a provisioned cache, for recording in release evidence. */
export const cacheFingerprint = (outcome: ProvisionOutcome): string =>
  sha256Of(
    Buffer.from(
      outcome.components
        .map((component) => `${component.id}:${component.sha256}`)
        .sort()
        .join('\n'),
      'utf8'
    )
  )

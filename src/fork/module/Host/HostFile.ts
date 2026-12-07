import { dirname, join } from 'path'
import type { AppHost } from '@shared/app'
import { constants, createHash, publicDecrypt, randomBytes } from 'node:crypto'
import { existsSync } from 'fs'
import {
  open,
  readFile as readFileAsync,
  rename,
  unlink,
  writeFile as writeFileAsync
} from 'node:fs/promises'

/**
 * Local site list (`host.json`).
 *
 * Upstream obfuscated this file with `node-rsa`, encrypting with an RSA **private** key
 * that shipped inside the application and decrypting with the matching **public** key.
 * Both halves were in the client, so the scheme gave no confidentiality and no
 * authenticity: anyone holding the published source could produce a file the app
 * accepted.
 *
 * This fork removes the private key entirely. What remains here is the *public* half,
 * used for one purpose only: decoding site lists written by older builds. Producing such
 * a blob requires the (compromised, no longer shipped) private key, but reading one back
 * only needs the public half - the RSA public operation - so legitimate user data can be
 * migrated offline without restoring the secret.
 *
 * Decoding is NOT authentication. A successfully decoded blob proves nothing about who
 * wrote it; every migrated record is treated as untrusted input and validated.
 *
 * Current format: versioned JSON envelope with a SHA-256 checksum of the site list. The
 * checksum detects corrupted files and casual edits. It is not a signature, not a MAC,
 * and not a proof of origin.
 */

export const HOST_STORE_VERSION = 2

/** Written next to `host.json` while unreadable data waits for a recovery decision. */
export const HOST_RECOVERY_MARKER = 'host.json.recovery-required'

/**
 * Public half of the retired key pair. Retained only to decode legacy `host.json` blobs.
 * It cannot encrypt anything for this app, cannot sign, and grants no authority.
 */
const LEGACY_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDOfO7Yt4oeDdrK5/maLWE0MjP5
xVe/YNYFmfX95IlJ5EHwGSgtxrwX3cDr12UPmVYRYy8acOfHjYG6jbd/0s/1VpPQ
A5BspwCNHG0uc2xoaqyeOl1XAjIpcK2FU8n3Aph8ZowV6BmQyYi/NT6QRrsWI6Q6
nxhT1GP88r4zyT2EzwIDAQAB
-----END PUBLIC KEY-----
`

/** 1024-bit modulus, and the block size `node-rsa` used when it encrypted in chunks. */
const LEGACY_BLOCK_BYTES = 128

const PORT_FIELDS = ['nginx', 'nginx_ssl', 'apache', 'apache_ssl', 'caddy', 'caddy_ssl'] as const
const OPTIONAL_PORT_FIELDS = ['frankenphp', 'frankenphp_ssl', 'tomcat', 'tomcat_ssl'] as const

type HostStoreEnvelope = {
  version: number
  hosts: Array<AppHost>
  sha256: string
}

export type HostStoreErrorCode =
  | 'HOST_STORE_SCHEMA'
  | 'HOST_STORE_CORRUPT'
  | 'HOST_STORE_RECOVERY_REQUIRED'

export class HostStoreError extends Error {
  readonly code: HostStoreErrorCode
  readonly recoveryFile?: string

  constructor(code: HostStoreErrorCode, message: string, recoveryFile?: string) {
    super(message)
    this.name = 'HostStoreError'
    this.code = code
    this.recoveryFile = recoveryFile
  }
}

export type SaveHostListOptions = {
  /**
   * Explicit recovery authorization. Allows replacing a `host.json` this build could not
   * read. Only pass this after the user has acknowledged the preserved copy.
   */
  recoverUnreadable?: boolean
}

const checksum = (hosts: Array<AppHost>): string =>
  createHash('sha256').update(JSON.stringify(hosts)).digest('hex')

const baseDir = (): string => global.Server.BaseDir!

const hostFilePath = (): string => join(baseDir(), 'host.json')

const markerFilePath = (): string => join(baseDir(), HOST_RECOVERY_MARKER)

const uniqueRecoveryPath = (): string => {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const nonce = randomBytes(4).toString('hex')
  return join(baseDir(), `host.recovery-${stamp}-${nonce}.json`)
}

/** Copy the original bytes verbatim to a name that can never collide with an older copy. */
const preserveOriginal = async (bytes: Buffer): Promise<string> => {
  for (let attempt = 0; attempt < 5; attempt++) {
    const target = uniqueRecoveryPath()
    try {
      await writeFileAsync(target, bytes, { flag: 'wx' })
      return target
    } catch (e: any) {
      if (e?.code !== 'EEXIST') {
        throw e
      }
    }
  }
  throw new Error('Could not allocate a unique recovery file for host.json')
}

/**
 * Note that recovery is required. While this marker exists `saveHostList` refuses to
 * replace `host.json`, so a later UI save cannot destroy data the user may still need.
 */
const requireRecovery = async (recoveryFile: string, reason: string): Promise<void> => {
  const marker = {
    createdAt: new Date().toISOString(),
    recoveryFile,
    reason
  }
  await writeFileAsync(markerFilePath(), JSON.stringify(marker), { flag: 'w' })
}

/** Temp file in the same directory, flushed and closed, then renamed over the target. */
const atomicWriteFile = async (target: string, data: string | Buffer): Promise<void> => {
  let handle: Awaited<ReturnType<typeof open>> | undefined
  const tmp = join(dirname(target), `.${process.pid}-${randomBytes(6).toString('hex')}.tmp`)
  try {
    handle = await open(tmp, 'w')
    await handle.writeFile(data)
    await handle.sync()
    await handle.close()
    handle = undefined
    await rename(tmp, target)
  } catch (e) {
    if (handle) {
      try {
        await handle.close()
      } catch {}
    }
    try {
      await unlink(tmp)
    } catch {}
    throw e
  }
}

const failSchema = (index: number, detail: string): never => {
  throw new HostStoreError(
    'HOST_STORE_SCHEMA',
    `Site record ${index + 1} is not a valid site definition: ${detail}`
  )
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v)

const asString = (v: unknown, field: string, index: number, fallback?: string): string => {
  if (v === undefined || v === null) {
    if (fallback === undefined) {
      return failSchema(index, `"${field}" is missing`)
    }
    return fallback
  }
  if (typeof v !== 'string') {
    return failSchema(index, `"${field}" must be a string`)
  }
  return v
}

const asOptionalString = (v: unknown, field: string, index: number): string | undefined =>
  v === undefined || v === null ? undefined : asString(v, field, index)

const asNumber = (v: unknown, field: string, index: number): number | undefined => {
  if (v === undefined || v === null) {
    return undefined
  }
  if (typeof v === 'number' && Number.isFinite(v)) {
    return v
  }
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) {
    return Number(v)
  }
  return failSchema(index, `"${field}" must be a finite number`)
}

const asBoolean = (v: unknown, field: string, index: number): boolean => {
  if (v === undefined || v === null) {
    return false
  }
  if (typeof v === 'boolean') {
    return v
  }
  return failSchema(index, `"${field}" must be a boolean`)
}

const normalizePorts = (v: unknown, index: number): AppHost['port'] => {
  const source = v === undefined || v === null ? {} : v
  if (!isPlainObject(source)) {
    return failSchema(index, '"port" must be an object')
  }
  const port = {} as AppHost['port']
  PORT_FIELDS.forEach((field) => {
    port[field] = asNumber(source[field], `port.${field}`, index) ?? 0
  })
  OPTIONAL_PORT_FIELDS.forEach((field) => {
    const value = asNumber(source[field], `port.${field}`, index)
    if (value !== undefined) {
      ;(port as any)[field] = value
    }
  })
  return port
}

const normalizeSSL = (v: unknown, index: number): AppHost['ssl'] => {
  if (v === undefined || v === null) {
    return { cert: '', key: '' }
  }
  if (!isPlainObject(v)) {
    return failSchema(index, '"ssl" must be an object')
  }
  return {
    cert: asString(v.cert, 'ssl.cert', index, ''),
    key: asString(v.key, 'ssl.key', index, '')
  }
}

const normalizeReverseProxy = (v: unknown, index: number): AppHost['reverseProxy'] => {
  if (v === undefined || v === null) {
    return undefined
  }
  if (!Array.isArray(v)) {
    return failSchema(index, '"reverseProxy" must be an array')
  }
  return v.map((item, i) => {
    if (!isPlainObject(item)) {
      return failSchema(index, `reverseProxy[${i}] must be an object`)
    }
    return {
      path: asString(item.path, `reverseProxy[${i}].path`, index, ''),
      url: asString(item.url, `reverseProxy[${i}].url`, index, '')
    }
  })
}

const normalizeCronJobs = (v: unknown, index: number): AppHost['cronJobs'] => {
  if (v === undefined || v === null) {
    return undefined
  }
  if (!Array.isArray(v)) {
    return failSchema(index, '"cronJobs" must be an array')
  }
  v.forEach((item, i) => {
    if (!isPlainObject(item)) {
      return failSchema(index, `cronJobs[${i}] must be an object`)
    }
  })
  return v as AppHost['cronJobs']
}

/**
 * Whitelist copy of one site record. Everything is untrusted input, whatever produced it,
 * so only known fields survive and every one has a checked type.
 */
export const normalizeHostRecord = (value: unknown, index: number): AppHost => {
  if (!isPlainObject(value)) {
    return failSchema(index, 'record must be an object')
  }
  const id = asNumber(value.id, 'id', index)
  if (id === undefined) {
    return failSchema(index, '"id" is missing')
  }
  const name = asString(value.name, 'name', index)
  if (name.trim() === '') {
    return failSchema(index, '"name" must not be empty')
  }
  const nginx = isPlainObject(value.nginx) ? value.nginx : {}
  const record: AppHost = {
    id,
    name,
    alias: asString(value.alias, 'alias', index, ''),
    type: asOptionalString(value.type, 'type', index) ?? 'php',
    envFile: asString(value.envFile, 'envFile', index, ''),
    useSSL: asBoolean(value.useSSL, 'useSSL', index),
    autoSSL: asBoolean(value.autoSSL, 'autoSSL', index),
    ssl: normalizeSSL(value.ssl, index),
    port: normalizePorts(value.port, index),
    nginx: { rewrite: asString(nginx.rewrite, 'nginx.rewrite', index, '') },
    url: asString(value.url, 'url', index, ''),
    root: asString(value.root, 'root', index, '')
  }
  const optionalStrings = [
    'projectName',
    'startCommand',
    'subType',
    'envVarType',
    'envVar',
    'jdkDir',
    'jarDir',
    'tomcatDir',
    'nodeDir',
    'pythonDir',
    'bin',
    'phpVersionFull',
    'mark',
    'bookmark'
  ]
  optionalStrings.forEach((field) => {
    const v = asOptionalString(value[field], field, index)
    if (v !== undefined) {
      ;(record as any)[field] = v
    }
  })
  ;['isTop', 'isSorting'].forEach((field) => {
    const v = value[field]
    if (v !== undefined && v !== null) {
      ;(record as any)[field] = asBoolean(v, field, index)
    }
  })
  const projectPort = asNumber(value.projectPort, 'projectPort', index)
  if (projectPort !== undefined) {
    record.projectPort = projectPort
  }
  const phpVersion = asNumber(value.phpVersion, 'phpVersion', index)
  if (phpVersion !== undefined) {
    record.phpVersion = phpVersion
  }
  const reverseProxy = normalizeReverseProxy(value.reverseProxy, index)
  if (reverseProxy !== undefined) {
    record.reverseProxy = reverseProxy
  }
  const cronJobs = normalizeCronJobs(value.cronJobs, index)
  if (cronJobs !== undefined) {
    record.cronJobs = cronJobs
  }
  return record
}

const normalizeHostList = (value: unknown): Array<AppHost> => {
  if (!Array.isArray(value)) {
    throw new HostStoreError('HOST_STORE_SCHEMA', 'The site list is not an array of records')
  }
  return value.map((item, index) => normalizeHostRecord(item, index))
}

/**
 * Decode a blob written by a build that shipped the retired private key.
 * `node-rsa` split the payload into 117-byte chunks, padded each one (PKCS#1 v1.5) and
 * raised it to the private exponent, so the file is a sequence of 128-byte blocks.
 * Reading it back is the public operation on each block; no secret is involved.
 */
const decodeLegacyBlob = (text: string): string => {
  const compact = text.replace(/\s+/g, '')
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) {
    throw new Error('not base64')
  }
  const raw = Buffer.from(compact, 'base64')
  if (raw.length === 0 || raw.length % LEGACY_BLOCK_BYTES !== 0) {
    throw new Error('unexpected ciphertext length')
  }
  const parts: Buffer[] = []
  for (let offset = 0; offset < raw.length; offset += LEGACY_BLOCK_BYTES) {
    parts.push(
      publicDecrypt(
        { key: LEGACY_PUBLIC_KEY, padding: constants.RSA_PKCS1_PADDING },
        raw.subarray(offset, offset + LEGACY_BLOCK_BYTES)
      )
    )
  }
  return Buffer.concat(parts).toString('utf8')
}

const envelopeFor = (hosts: Array<AppHost>): HostStoreEnvelope => ({
  version: HOST_STORE_VERSION,
  hosts,
  sha256: checksum(hosts)
})

const writeHosts = async (hosts: Array<AppHost>): Promise<void> => {
  await atomicWriteFile(hostFilePath(), JSON.stringify(envelopeFor(hosts)))
}

const unreadable = async (bytes: Buffer, reason: string): Promise<never> => {
  const recoveryFile = await preserveOriginal(bytes)
  await requireRecovery(recoveryFile, reason)
  throw new HostStoreError(
    'HOST_STORE_CORRUPT',
    `${reason} The original file was preserved as ${recoveryFile} and was not modified.`,
    recoveryFile
  )
}

export const fetchHostList = async (): Promise<Array<AppHost>> => {
  const hostfile = hostFilePath()
  if (!existsSync(hostfile)) {
    return []
  }
  const bytes = await readFileAsync(hostfile)
  if (bytes.length === 0) {
    return unreadable(bytes, 'host.json is empty, which means a previous write did not complete.')
  }
  const content = bytes.toString('utf8').replace(/^\uFEFF/, '').trim()
  if (content.length === 0) {
    return unreadable(bytes, 'host.json contains only whitespace.')
  }

  // Oldest format: a plain JSON array. Migrated to the current envelope after the
  // original bytes have been preserved.
  if (content.startsWith('[')) {
    let parsed: unknown
    try {
      parsed = JSON.parse(content)
    } catch (e: any) {
      return unreadable(bytes, `host.json is not valid JSON (${e?.message ?? e}).`)
    }
    let hosts: Array<AppHost>
    try {
      hosts = normalizeHostList(parsed)
    } catch (e: any) {
      // A schema failure is an unreadable file, not an empty site list: preserve the
      // original bytes and raise the recovery marker before anything may overwrite them.
      return unreadable(bytes, `The site list failed validation: ${e?.message ?? e}`)
    }
    await preserveOriginal(bytes)
    await writeHosts(hosts)
    return hosts
  }

  if (content.startsWith('{')) {
    let parsed: any
    try {
      parsed = JSON.parse(content)
    } catch (e: any) {
      return unreadable(bytes, `host.json is not valid JSON (${e?.message ?? e}).`)
    }
    if (!isPlainObject(parsed) || !Array.isArray(parsed.hosts)) {
      return unreadable(bytes, 'host.json has an unrecognised shape.')
    }
    if (parsed.version !== HOST_STORE_VERSION) {
      return unreadable(
        bytes,
        `host.json was written in store version ${String(parsed.version)}, which this build does not read.`
      )
    }
    if (checksum(parsed.hosts) !== parsed.sha256) {
      return unreadable(bytes, 'host.json failed its integrity check.')
    }
    try {
      return normalizeHostList(parsed.hosts)
    } catch (e: any) {
      // Same rule as the plain-array branch: an unreadable record set is preserved and
      // flagged, so a later save cannot replace data the user may still need.
      return unreadable(bytes, `The site list failed validation: ${e?.message ?? e}`)
    }
  }

  // Legacy encrypted store: decode with the public half, then treat it as untrusted input.
  let decoded: string
  try {
    decoded = decodeLegacyBlob(content)
  } catch (e: any) {
    return unreadable(
      bytes,
      `host.json is neither a JSON site list nor a legacy site list this build can decode (${e?.message ?? e}).`
    )
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(decoded)
  } catch (e: any) {
    return unreadable(bytes, `The legacy site list decoded to invalid JSON (${e?.message ?? e}).`)
  }
  let hosts: Array<AppHost>
  try {
    hosts = normalizeHostList(parsed)
  } catch (e: any) {
    return unreadable(bytes, `The legacy site list failed validation: ${e?.message ?? e}`)
  }
  const recoveryFile = await preserveOriginal(bytes)
  try {
    await writeHosts(hosts)
  } catch (e: any) {
    throw new HostStoreError(
      'HOST_STORE_CORRUPT',
      `The legacy site list decoded correctly (recovery copy: ${recoveryFile}) but could not be written in the current format: ${e?.message ?? e}`,
      recoveryFile
    )
  }
  return hosts
}

/**
 * A rollback may only restore a site list this session actually read. `undefined` means the
 * read failed, so writing it back would replace an unreadable store with an empty one.
 */
export const isRestorableHostList = (
  snapshot: Array<AppHost> | undefined | null
): snapshot is Array<AppHost> => Array.isArray(snapshot)

/**
 * The only sanctioned rollback. Callers pass whatever they captured before the mutation;
 * when the capture never happened the argument is `undefined` and nothing is written.
 * Returns whether the store was actually restored.
 */
export const restoreHostList = async (
  snapshot: Array<AppHost> | undefined | null
): Promise<boolean> => {
  if (!isRestorableHostList(snapshot)) {
    return false
  }
  await saveHostList(snapshot)
  return true
}

export const saveHostList = async (
  list: any,
  options: SaveHostListOptions = {}
): Promise<void> => {
  // Refuse a non-array outright. Coercing it to an empty list would silently erase every
  // site, which is far worse than failing the call that made the mistake.
  if (!Array.isArray(list)) {
    throw new HostStoreError(
      'HOST_STORE_SCHEMA',
      `Refusing to save a site list that is not an array (got ${list === null ? 'null' : typeof list}).`
    )
  }
  if (existsSync(markerFilePath())) {
    let recoveryFile: string | undefined
    try {
      recoveryFile = JSON.parse(await readFileAsync(markerFilePath(), 'utf8'))?.recoveryFile
    } catch {}
    if (!options.recoverUnreadable) {
      throw new HostStoreError(
        'HOST_STORE_RECOVERY_REQUIRED',
        `host.json could not be read earlier, so saving is refused to avoid destroying it.${
          recoveryFile ? ` The preserved copy is ${recoveryFile}.` : ''
        } Remove ${HOST_RECOVERY_MARKER} once the data is recovered to allow saving.`,
        recoveryFile
      )
    }
  }
  const records = normalizeHostList(list)
  await writeHosts(records)
  if (options.recoverUnreadable && existsSync(markerFilePath())) {
    await unlink(markerFilePath())
  }
}

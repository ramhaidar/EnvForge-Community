/**
 * Capture a payload manifest from an independent extraction of the produced Setup installer.
 *
 * The extractable-ZIP assembler refuses self-evidence: the payload manifest it trusts must
 * come from extracting the actual shipped archive, never from hashing the unpacked build
 * tree it is about to compare against itself. An NSIS Setup is a two-layer container: the
 * outer archive carries installer-only files plus the application payload packed as
 * `$PLUGINSDIR/app-64.7z`. This entry point therefore owns both layers:
 *
 *   1. When `--build-manifest` is given, the installer's digest must match that build
 *      output manifest, so the bytes extracted are the bytes the build produced.
 *   2. The outer archive is listed first and every member name must pass the archive-safety
 *      rules; unsafe names or link entries stop the run before extraction.
 *   3. Exactly one `$PLUGINSDIR/app-64.7z` member selects the nested layout: it is extracted
 *      alone, listed and safety-checked, then extracted into the payload root. Without it,
 *      only a genuinely complete flat payload (root `EnvHarbor.exe` plus
 *      `resources/app.asar`) is accepted; anything else is refused as ambiguous.
 *   4. The payload root must carry the executable, the asar and the packaged licence
 *      notices, and the per-file manifest is rendered from that root — never from the
 *      outer NSIS metadata and never from `win-unpacked`.
 *
 * Usage:
 *   tsx scripts/capture-payload-manifest.ts --installer <Setup.exe> --out-dir <fresh-dir>
 *     --manifest <file> [--sevenzip <path>] [--build-manifest <SHA256SUMS.txt>]
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { findUnsafeMemberNames } from './lib/archive-safety'
import { parseStrictManifest, renderTreeManifest } from './lib/payload-identity'

export interface CaptureOptions {
  installer: string
  outDir: string
  manifestPath: string
  sevenZip?: string
  buildManifest?: string
}

export interface CaptureResult {
  /** Per-file entries in the rendered manifest (the extracted payload, not a listing). */
  files: number
  payloadRoot: string
  layout: 'nested' | 'flat'
}

const sha256File = (file: string): string =>
  createHash('sha256').update(readFileSync(file)).digest('hex')

/** Member paths from `7z l -slt -ba` output (the `Path = ...` lines of each record). */
export const parseSevenZipListing = (text: string): string[] => {
  const paths: string[] = []
  for (const line of text.split(/\r?\n/)) {
    const match = /^Path = (.+)$/.exec(line)
    if (match) paths.push(match[1])
  }
  return paths
}

/** Symlink targets from `7z l -slt` records that carry a `Symbolic Link` field. */
export const parseSevenZipLinks = (text: string): string[] => {
  const links: string[] = []
  for (const line of text.split(/\r?\n/)) {
    const match = /^Symbolic Link = (.+)$/.exec(line)
    if (match) links.push(match[1])
  }
  return links
}

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Established 7-Zip selection: explicit flag, then `$SEVENZIP`, then the bundled
 * `7zip-bin` 7za (the tool family the qualification record used), then PATH `7z`.
 */
export const resolveSevenZip = (explicit?: string): string => {
  if (explicit) return explicit
  if (process.env.SEVENZIP) return process.env.SEVENZIP
  const bundled = join(repoRoot, 'node_modules', '7zip-bin', 'win', 'x64', '7za.exe')
  if (existsSync(bundled)) return bundled
  return '7z'
}

const runSevenZip = (sevenZip: string, args: string[]): string => {
  try {
    return execFileSync(sevenZip, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT') {
      throw new Error(
        `7-Zip executable not found: ${sevenZip}; install 7-Zip or pass --sevenzip <path>`
      )
    }
    throw error
  }
}

const listArchive = (sevenZip: string, archive: string, label: string): string[] => {
  const listing = runSevenZip(sevenZip, ['l', '-slt', '-ba', archive])
  const members = parseSevenZipListing(listing).filter((path) => path !== archive)
  const links = parseSevenZipLinks(listing)
  if (links.length > 0) {
    throw new Error(`${label} contains link entries; refusing to extract: ${links.slice(0, 5).join('; ')}`)
  }
  const unsafe = findUnsafeMemberNames(members)
  if (unsafe.length > 0) {
    throw new Error(
      `${label} contains unsafe member names; refusing to extract: ${unsafe.slice(0, 5).join('; ')}`
    )
  }
  return members
}

const isNestedPayloadMember = (member: string): boolean =>
  /(^|[\\/])\$PLUGINSDIR[\\/]app-64\.7z$/i.test(member)

const isAnyPayloadArchiveMember = (member: string): boolean =>
  /(^|[\\/])app-64\.7z$/i.test(member)

const hasFlatPayload = (members: string[]): boolean => {
  const normalized = new Set(members.map((member) => member.replace(/\\/g, '/').toLowerCase()))
  return normalized.has('envharbor.exe') && normalized.has('resources/app.asar')
}

const assertPayloadRoot = (root: string): void => {
  const required = [
    'EnvHarbor.exe',
    join('resources', 'app.asar'),
    join('resources', 'legal', 'LICENSE'),
    join('resources', 'legal', 'THIRD_PARTY_NOTICES.md')
  ]
  const missing = required.filter(
    (relative) => !existsSync(join(root, relative)) || statSync(join(root, relative)).size === 0
  )
  if (missing.length > 0) {
    throw new Error(
      `extracted payload root is incomplete; missing: ${missing.join('; ')}`
    )
  }
}

export const capturePayloadManifest = (options: CaptureOptions): CaptureResult => {
  const { installer, outDir, manifestPath, buildManifest } = options
  const sevenZip = resolveSevenZip(options.sevenZip)

  if (!existsSync(installer) || statSync(installer).size === 0) {
    throw new Error(`installer is missing or empty: ${installer}`)
  }
  if (existsSync(outDir)) {
    throw new Error(`extraction directory already exists; refusing to reuse it: ${outDir}`)
  }

  if (buildManifest) {
    const parsed = parseStrictManifest(readFileSync(buildManifest, 'utf8'), buildManifest)
    if (parsed.problems.length > 0) {
      throw new Error(`build manifest is not parseable: ${parsed.problems.join('; ')}`)
    }
    const name = basename(installer)
    const entry = parsed.entries.find((candidate) => candidate.name === name)
    if (!entry) {
      throw new Error(`build manifest does not list the installer: ${name}`)
    }
    const actual = sha256File(installer)
    if (actual !== entry.sha256) {
      throw new Error(
        `installer digest ${actual} does not match the build manifest for ${name}; refusing to capture from unverified bytes`
      )
    }
  }

  const members = listArchive(sevenZip, installer, 'the installer')
  if (members.length === 0) {
    throw new Error(`7-Zip listed no members in the installer: ${installer}`)
  }
  const candidates = members.filter(isNestedPayloadMember)
  const allPayloadArchives = members.filter(isAnyPayloadArchiveMember)
  if (allPayloadArchives.length > 0 && (candidates.length !== 1 || allPayloadArchives.length !== 1)) {
    throw new Error(
      `ambiguous installer payload: expected exactly one $PLUGINSDIR/app-64.7z, found: ${allPayloadArchives.join('; ')}`
    )
  }

  mkdirSync(outDir, { recursive: true })
  const payloadRoot = join(outDir, 'payload')
  let layout: CaptureResult['layout']

  if (candidates.length === 1) {
    const [candidate] = candidates
    const outerDir = join(outDir, 'outer')
    runSevenZip(sevenZip, ['x', '-y', installer, `-o${outerDir}`, candidate])
    const innerArchive = join(outerDir, ...candidate.split(/[\\/]/))
    if (!existsSync(innerArchive) || statSync(innerArchive).size === 0) {
      throw new Error(`nested payload archive missing after extraction: ${candidate}`)
    }
    const innerMembers = listArchive(sevenZip, innerArchive, 'the nested payload archive')
    if (innerMembers.length === 0) {
      throw new Error(`7-Zip listed no members in the nested payload archive: ${candidate}`)
    }
    runSevenZip(sevenZip, ['x', '-y', innerArchive, `-o${payloadRoot}`])
    layout = 'nested'
  } else if (hasFlatPayload(members)) {
    runSevenZip(sevenZip, ['x', '-y', installer, `-o${payloadRoot}`])
    layout = 'flat'
  } else {
    throw new Error(
      'no application payload in the installer: neither a $PLUGINSDIR/app-64.7z member nor a flat EnvHarbor.exe + resources/app.asar payload'
    )
  }

  assertPayloadRoot(payloadRoot)
  const manifest = renderTreeManifest(payloadRoot)
  mkdirSync(join(manifestPath, '..'), { recursive: true })
  writeFileSync(manifestPath, manifest, 'utf8')
  return {
    files: manifest.split('\n').filter((line) => line.length > 0).length,
    payloadRoot,
    layout
  }
}

const parseArgs = (argv: string[]): CaptureOptions => {
  const values = new Map<string, string>()
  const known = new Set(['--installer', '--out-dir', '--manifest', '--sevenzip', '--build-manifest'])
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    if (!known.has(token)) throw new Error(`unknown argument: ${token}`)
    if (values.has(token)) throw new Error(`argument given twice: ${token}`)
    const value = argv[index + 1]
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`argument needs a value: ${token}`)
    }
    values.set(token, value)
    index += 1
  }
  const installer = values.get('--installer')
  const outDir = values.get('--out-dir')
  const manifestPath = values.get('--manifest')
  if (!installer || !outDir || !manifestPath) {
    throw new Error('--installer, --out-dir and --manifest are required')
  }
  return {
    installer,
    outDir,
    manifestPath,
    sevenZip: values.get('--sevenzip'),
    buildManifest: values.get('--build-manifest')
  }
}

const main = (): void => {
  try {
    const result = capturePayloadManifest(parseArgs(process.argv.slice(2)))
    console.log(
      `captured payload manifest: ${result.files} files (${result.layout} layout) from ${result.payloadRoot}`
    )
  } catch (error) {
    console.error(`FAIL ${(error as Error).message}`)
    process.exit(1)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()

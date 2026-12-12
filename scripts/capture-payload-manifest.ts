/**
 * Capture a payload manifest from an independent extraction of a produced installer.
 *
 * The extractable-ZIP assembler refuses self-evidence: the payload manifest it trusts
 * must come from extracting the actual shipped archive, never from hashing the unpacked
 * build tree it is about to compare against itself. This entry point owns that capture:
 *
 *   1. When `--build-manifest` is given, the installer's digest must match that build
 *      output manifest, so the bytes extracted are the bytes the build produced.
 *   2. The archive is listed first and every member name must pass the archive-safety
 *      rules; an unsafe member stops the run before anything reaches the filesystem.
 *   3. Extraction happens only into a fresh directory, via 7-Zip with no shell.
 *   4. The per-file manifest is rendered from the extracted tree.
 *
 * Usage:
 *   tsx scripts/capture-payload-manifest.ts --installer <exe> --out-dir <fresh-dir>
 *     --manifest <file> [--sevenzip <path>] [--build-manifest <SHA256SUMS.txt>]
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { findUnsafeMemberNames } from './lib/archive-safety'
import { parseStrictManifest, renderTreeManifest } from './lib/payload-identity'

export interface CaptureOptions {
  installer: string
  outDir: string
  manifestPath: string
  sevenZip?: string
  buildManifest?: string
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
  // The first record repeats the archive path itself; callers compare against it.
  return paths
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

export const capturePayloadManifest = (options: CaptureOptions): { files: number } => {
  const { installer, outDir, manifestPath, buildManifest } = options
  const sevenZip = options.sevenZip ?? process.env.SEVENZIP ?? '7z'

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

  const listing = runSevenZip(sevenZip, ['l', '-slt', '-ba', installer])
  const members = parseSevenZipListing(listing).filter((path) => path !== installer)
  if (members.length === 0) {
    throw new Error(`7-Zip listed no members in the installer: ${installer}`)
  }
  const unsafe = findUnsafeMemberNames(members)
  if (unsafe.length > 0) {
    throw new Error(
      `installer contains unsafe member names; refusing to extract: ${unsafe.slice(0, 5).join('; ')}`
    )
  }

  mkdirSync(outDir, { recursive: true })
  runSevenZip(sevenZip, ['x', installer, `-o${outDir}`, '-y'])

  const manifest = renderTreeManifest(outDir)
  mkdirSync(join(manifestPath, '..'), { recursive: true })
  writeFileSync(manifestPath, manifest, 'utf8')
  return { files: members.length }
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
      `captured payload manifest with ${result.files} extracted entries`
    )
  } catch (error) {
    console.error(`FAIL ${(error as Error).message}`)
    process.exit(1)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()

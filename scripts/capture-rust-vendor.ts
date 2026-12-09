/**
 * Capture the librsvg Rust crate sources that correspond to the shipped DLL.
 *
 *   corepack yarn capture-rust-vendor [--cache=.native-source-cache]
 *
 * librsvg is a Rust crate workspace. Its source archive carries `Cargo.lock`, but the locked
 * crate sources live in the registry, so an archive alone is not corresponding source for the
 * library that was compiled. This produces the missing half:
 *
 *   <cache>/rust-vendor/          one directory per locked crate, byte-identical to the vendored
 *                                 bytes, plus the `.cargo/config.toml` source replacement
 *   <cache>/Cargo.lock            the lockfile the vendoring was resolved against (hashed and
 *                                 recorded, never regenerated)
 *   <cache>/rust-toolchain.txt    `rustc --version` at capture time
 *
 * `--locked` is deliberate: `cargo vendor` must not update the lockfile to make vending easier,
 * because the lockfile is the association between this source set and the binary that shipped.
 *
 * Only the provisioning cache is written. Nothing here touches a preserved candidate directory
 * or the repository tree.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { NATIVE_COMPONENTS, trustedSourcePin } from './native-compliance'
import { extractTarArchive } from './lib/archive-tool'
import { DEFAULT_NATIVE_SOURCE_CACHE } from './lib/native-source-provision'

export interface CaptureRustVendorOptions {
  cacheDir?: string
  /** Override the cargo executable (tests, or a non-PATH toolchain). */
  cargo?: string
}

export interface CaptureRustVendorResult {
  vendorDir: string
  lockfilePath: string
  toolchainPath: string
  toolchain: string
  lockfileSha256: string
  crateCount: number
}

const sha256File = (path: string): string =>
  createHash('sha256').update(readFileSync(path)).digest('hex')

/** Extract the pinned librsvg archive and return the source root inside it. */
const extractLibrsvg = (cacheDir: string): { root: string; cleanup: () => void } => {
  const component = NATIVE_COMPONENTS.find((entry) => entry.id === 'rsvg')
  if (!component) throw new Error('librsvg is not in the component inventory')
  const archive = join(cacheDir, component.sourceFile)
  if (!existsSync(archive) || statSync(archive).size === 0) {
    throw new Error(
      `librsvg source is not provisioned: ${archive} is missing. Run \`yarn provision:native-source --cache=${cacheDir}\` first.`
    )
  }
  const pin = trustedSourcePin(component)
  if (!pin || sha256File(archive) !== pin) {
    throw new Error(`librsvg source archive does not match its trusted pin: ${archive}`)
  }
  const extractDir = mkdtempSync(join(tmpdir(), 'envforge-librsvg-'))
  const cleanup = () => rmSync(extractDir, { recursive: true, force: true })
  try {
    extractTarArchive(archive, extractDir)
    const roots = readdirSync(extractDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
    const root = roots.find((name) => existsSync(join(extractDir, name, 'Cargo.lock')))
    if (!root) throw new Error(`no directory containing Cargo.lock was found in ${component.sourceFile}`)
    return { root: join(extractDir, root), cleanup }
  } catch (error) {
    cleanup()
    throw error
  }
}

export const captureRustVendor = (options: CaptureRustVendorOptions = {}): CaptureRustVendorResult => {
  const cacheDir = resolve(options.cacheDir ?? DEFAULT_NATIVE_SOURCE_CACHE)
  const cargo = options.cargo ?? 'cargo'
  mkdirSync(cacheDir, { recursive: true })

  const vendorDir = join(cacheDir, 'rust-vendor')
  const lockfilePath = join(cacheDir, 'Cargo.lock')
  const toolchainPath = join(cacheDir, 'rust-toolchain.txt')
  // A canonical build uses a fresh cache. Never recursively delete an operator's existing
  // capture or mix a partial capture with a previously valid payload.
  for (const target of [vendorDir, lockfilePath, toolchainPath]) {
    if (existsSync(target)) throw new Error(`Rust capture output already exists: ${target}; use a fresh cache`)
  }
  const { root, cleanup } = extractLibrsvg(cacheDir)
  try {
    const component = NATIVE_COMPONENTS.find((entry) => entry.id === 'rsvg')!
    const sourceLock = join(root, 'Cargo.lock')
    const lockHash = sha256File(sourceLock)
    if (lockHash !== component.rustLockSha256) throw new Error('librsvg Cargo.lock does not match the reviewed digest')
    const cargoVersion = execFileSync(cargo, ['--version'], { encoding: 'utf8' }).trim()
    const toolchain = execFileSync('rustc', ['--version'], { encoding: 'utf8' }).trim()
    // Capture in the disposable extraction, not into the operator's cache. Cargo emits
    // source replacement TOML on stdout; save it instead of only printing it.
    const stageName = 'envforge-captured-vendor'
    const stage = join(root, stageName)
    if (existsSync(stage)) throw new Error('unexpected vendor staging directory in librsvg source')
    const config = execFileSync(
      cargo,
      ['vendor', '--locked', '--manifest-path', join(root, 'Cargo.toml'), stageName],
      { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1024 * 1024 }
    )
    if (sha256File(sourceLock) !== lockHash) throw new Error('cargo vendor changed the pinned Cargo.lock')
    const crates = readdirSync(stage, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== '.cargo')
      .map((entry) => entry.name)
      .sort()
    if (crates.length !== component.rustCrateCount) {
      throw new Error(`cargo vendor produced ${crates.length} crate directories, expected ${component.rustCrateCount}`)
    }
    // Cargo resolves this path relative to the project containing .cargo/config.toml.
    // The reader copies this config to the extracted librsvg project and places rust-vendor
    // next to Cargo.toml. Preserve other source replacement sections emitted by Cargo.
    const directoryPattern = /^directory\s*=\s*"envforge-captured-vendor"\s*$/m
    if (!directoryPattern.test(config)) throw new Error('cargo vendor did not emit the expected source replacement config')
    mkdirSync(join(stage, '.cargo'), { recursive: true })
    writeFileSync(join(stage, '.cargo', 'config.toml'), config.replace(directoryPattern, 'directory = "rust-vendor"'), { flag: 'wx' })
    cpSync(stage, vendorDir, { recursive: true, force: false, errorOnExist: true })
    copyFileSync(sourceLock, lockfilePath)
    writeFileSync(toolchainPath, `${toolchain}\ncargo ${cargoVersion.replace(/^cargo /, '')}\n`, { encoding: 'utf8', flag: 'wx' })

    return {
      vendorDir,
      lockfilePath,
      toolchainPath,
      toolchain,
      lockfileSha256: sha256File(lockfilePath),
      crateCount: crates.length
    }
  } finally {
    cleanup()
  }
}

const isEntrypoint = (): boolean =>
  Boolean(process.argv[1]) && resolve(process.argv[1]) === resolve(import.meta.filename)

if (isEntrypoint()) {
  const argValue = (prefix: string): string | undefined => {
    const found = process.argv.find((argument) => argument.startsWith(prefix))
    return found ? found.slice(prefix.length) : undefined
  }
  try {
    const result = captureRustVendor({ cacheDir: argValue('--cache=') ?? DEFAULT_NATIVE_SOURCE_CACHE })
    console.log(`captured ${result.crateCount} crates into ${result.vendorDir}`)
    console.log(`lockfile ${result.lockfilePath} sha256=${result.lockfileSha256}`)
    console.log(`toolchain: ${result.toolchain}`)
  } catch (error) {
    console.error(`FAIL ${(error as Error).message}`)
    process.exit(1)
  }
}

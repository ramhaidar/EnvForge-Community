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

import { createArchive, extractTarArchive, listArchiveEntries, listArchiveEntriesVerbose } from './lib/archive-tool'
import { findLinkedArchiveMembers, findUnsafeMemberNames } from './lib/archive-safety'
import { NATIVE_COMPONENTS, type NativeComponent, trustedSourcePin } from './native-compliance'

export const LIBVIPS_SOURCE_BUNDLE_NAME = 'EnvHarbor-Community-libvips-8.18.7-source.tar.gz'

export interface SourceComponentSpec {
  id: string
  name: string
  version: string
  ref: string
  originUrl: string
  filename: string
  license: string
  expectedSha256: string
}

export const LIBVIPS_SOURCE_COMPONENTS: SourceComponentSpec[] = [
  {
    id: 'libvips',
    name: 'libvips',
    version: '8.18.7',
    ref: 'refs/tags/v8.18.7 (24ad4d042940e6bf99a68871ba886ca8847c9c82)',
    originUrl: 'https://github.com/libvips/libvips/archive/refs/tags/v8.18.7.tar.gz',
    filename: 'libvips-8.18.7.tar.gz',
    license: 'LGPL-2.1-or-later',
    expectedSha256: '5024b4b36f20e722c267f4a9bfbdbbafb3b37d48d7125cf425c55bbf76cc9286'
  },
  {
    id: 'sharp-libvips',
    name: 'sharp-libvips',
    version: '1.3.4',
    ref: 'refs/tags/v1.3.4',
    originUrl: 'https://github.com/lovell/sharp-libvips/archive/refs/tags/v1.3.4.tar.gz',
    filename: 'sharp-libvips-1.3.4.tar.gz',
    license: 'Apache-2.0',
    expectedSha256: 'a8e96acb479c9bc1a5b7950f8f25aa6c8e1ef3a19755b45cf2f00d506aeaccc0'
  },
  {
    id: 'build-win64-mxe',
    name: 'build-win64-mxe',
    version: '8.18.7',
    ref: 'refs/tags/v8.18.7',
    originUrl: 'https://github.com/libvips/build-win64-mxe/archive/refs/tags/v8.18.7.tar.gz',
    filename: 'build-win64-mxe-8.18.7.tar.gz',
    license: 'LGPL-2.1-or-later / MIT',
    expectedSha256: '6e3c03a6af46f06f15495d72d116ceeb0c91faa2bdd7a8f31ffb811a74458fbd'
  }
]

export function sha256File(filePath: string): string {
  const hash = createHash('sha256')
  hash.update(readFileSync(filePath))
  return hash.digest('hex')
}

async function downloadToFile(url: string, destPath: string): Promise<void> {
  const response = await fetch(url, { redirect: 'follow' })
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${response.status} ${response.statusText}`)
  }
  const arrayBuffer = await response.arrayBuffer()
  writeFileSync(destPath, Buffer.from(arrayBuffer))
}

export async function assembleLibvipsSourceBundle(options?: {
  releaseDir?: string
  cacheDir?: string
}): Promise<{ bundlePath: string; bundleSha256: string; manifest: Record<string, unknown> }> {
  const releaseDir = resolve(options?.releaseDir ?? 'release-community')
  const cacheDir = resolve(options?.cacheDir ?? 'node_modules/.cache/libvips-source')
  mkdirSync(releaseDir, { recursive: true })
  mkdirSync(cacheDir, { recursive: true })

  const stageDir = mkdtempSync(join(tmpdir(), 'envforge-libvips-src-'))
  try {
    const componentsOut: Array<Record<string, unknown>> = []
    for (const spec of LIBVIPS_SOURCE_COMPONENTS) {
      const cachedFile = join(cacheDir, spec.filename)
      if (!existsSync(cachedFile) || statSync(cachedFile).size === 0 || sha256File(cachedFile) !== spec.expectedSha256) {
        console.log(`Downloading ${spec.originUrl}...`)
        await downloadToFile(spec.originUrl, cachedFile)
      }
      const stagedFile = join(stageDir, spec.filename)
      copyFileSync(cachedFile, stagedFile)
      const size = statSync(stagedFile).size
      const sha256 = sha256File(stagedFile)
      if (sha256 !== spec.expectedSha256) {
        throw new Error(
          `SHA-256 mismatch for ${spec.filename}: expected ${spec.expectedSha256}, got ${sha256}`
        )
      }
      componentsOut.push({
        ...spec,
        bytes: size,
        sha256
      })
    }

    const versionsPath = resolve('node_modules/@img/sharp-win32-x64/versions.json')
    const lgplPath = resolve('build/legal/LGPL-2.1.txt')
    const apachePath = resolve('build/legal/Apache-2.0-sharp-win32-x64.txt')
    for (const req of [versionsPath, lgplPath, apachePath]) {
      if (!existsSync(req)) {
        throw new Error(`Missing required source-bundle metadata/license file: ${req}`)
      }
    }

    copyFileSync(versionsPath, join(stageDir, 'sharp-win32-x64-versions.json'))
    copyFileSync(lgplPath, join(stageDir, 'LGPL-2.1.txt'))
    copyFileSync(apachePath, join(stageDir, 'Apache-2.0-sharp-win32-x64.txt'))

    const manifest = {
      schema: 'envforge-libvips-corresponding-source/v1',
      sharpVersion: '0.35.5',
      libvipsVersion: '8.18.7',
      sharpLibvipsRecipe: 'v1.3.4',
      buildWin64MxeTag: 'v8.18.7',
      incorporatedVersions: JSON.parse(readFileSync(versionsPath, 'utf8')),
      components: componentsOut,
      notices: ['LGPL-2.1.txt', 'Apache-2.0-sharp-win32-x64.txt']
    }

    writeFileSync(join(stageDir, 'SOURCE-MANIFEST.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

    const bundlePath = join(releaseDir, LIBVIPS_SOURCE_BUNDLE_NAME)
    createArchive(bundlePath, stageDir)
    const bundleSha256 = sha256File(bundlePath)
    return { bundlePath, bundleSha256, manifest }
  } finally {
    rmSync(stageDir, { recursive: true, force: true })
  }
}

const isEntrypoint = process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)
if (isEntrypoint) {
  const { bundlePath, bundleSha256, manifest } = await assembleLibvipsSourceBundle()
  console.log(`Assembled ${bundlePath} (sha256=${bundleSha256})`)
  console.log(JSON.stringify(manifest, null, 2))
}

export const NATIVE_SOURCE_BUNDLE_NAME = 'EnvHarbor-Community-native-source-8.18.7.tar.gz'

export interface NativeSourceResult {
  bundlePath: string
  bundleSha256: string
  members: string[]
  components: Array<{ id: string; archive: string; sha256: string; license: string }>
}

/**
 * Corresponding source for the LGPL/MPL components that are linked into `libvips-42.dll`.
 *
 * The libvips bundle covers libvips itself, the sharp-libvips recipe and the MXE build
 * recipes; those recipes name URLs rather than carrying third-party source. An LGPL reader
 * needs the source, not a URL, so this bundle carries the pinned archives themselves.
 *
 * Output goes wherever the caller says. It is deliberately not wired into the preserved
 * `release-community/` directory: that directory is the frozen fifteenth build and its
 * `SHA256SUMS.txt` must keep verifying.
 */
export interface RustVendorInput {
  /** Directory produced by `cargo vendor --locked` (one directory per crate). */
  vendorDir: string
  /** The exact `Cargo.lock` the vendoring was resolved against. */
  lockfilePath: string
  /** `rustc --version` used for the capture, recorded for the reader. */
  toolchain: string
}

export interface NativeSourceOptions {
  outDir?: string
  cacheDir?: string
  components?: NativeComponent[]
  /**
   * Vendored Rust crate sources for librsvg. Required whenever a selected component embeds a
   * second package graph (`requiresRustVendor`); a prose promise is not corresponding source.
   */
  rustVendor?: RustVendorInput
}

/** Crate directories actually present under a vendor directory, sorted. */
const vendorCrateInventory = (vendorDir: string): string[] =>
  readdirSync(vendorDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== '.cargo')
    .map((entry) => entry.name)
    .sort()

export async function assembleNativeSourceBundle(options: NativeSourceOptions = {}): Promise<NativeSourceResult> {
  const outDir = resolve(options.outDir ?? 'release-community-next')
  const cacheDir = resolve(options.cacheDir ?? 'node_modules/.cache/native-compliance')
  const components =
    options.components ?? NATIVE_COMPONENTS.filter((component) => component.needsCorrespondingSource)
  if (components.length === 0) {
    throw new Error('no LGPL/MPL components selected for the corresponding-source bundle')
  }

  mkdirSync(outDir, { recursive: true })
  mkdirSync(cacheDir, { recursive: true })
  const stageDir = mkdtempSync(join(tmpdir(), 'envforge-native-src-'))
  try {
    const recorded: NativeSourceResult['components'] = []
    const missing: string[] = []
    for (const component of components) {
      const cached = join(cacheDir, component.sourceFile)
      if (!existsSync(cached) || statSync(cached).size === 0) {
        missing.push(
          `${component.id}: ${component.sourceFile} is not in ${cacheDir} (pinned at ${component.sourceUrl})`
        )
        continue
      }
      const sha256 = sha256File(cached)
      const pin = trustedSourcePin(component)
      if (pin === '') {
        missing.push(
          `${component.id}: no trusted pin recorded (neither a recipe checksum nor a reviewed archive-byte pin)`
        )
        continue
      }
      const unstable = sha256 !== pin
      if (unstable && component.upstreamChecksumUnstable === undefined) {
        missing.push(
          `${component.id}: archive hash ${sha256} does not match the trusted pin ${pin}`
        )
        continue
      }
      copyFileSync(cached, join(stageDir, component.sourceFile))
      recorded.push({ id: component.id, archive: component.sourceFile, sha256, license: component.license })
    }

    if (missing.length > 0) {
      throw new Error(
        [
          'corresponding source is incomplete; refusing to assemble a partial bundle:',
          ...missing.map((entry) => `  ${entry}`)
        ].join('\n')
      )
    }

    // License texts travel inside the source bundle too, so the bundle is self-describing.
    const legalDir = resolve('build/legal')
    for (const text of ['LGPL-2.1.txt', 'LGPL-3.0.txt', 'GPL-3.0.txt', 'MPL-1.1.txt']) {
      const source = join(legalDir, text)
      if (!existsSync(source)) {
        throw new Error(`missing licence text for the source bundle: ${source}`)
      }
      copyFileSync(source, join(stageDir, text))
    }

    // Librsvg's source embeds a Rust crate graph. Corresponding source for it means the
    // crate bytes that were actually compiled, not a pointer to a registry: the tuple of
    // Cargo.lock and the vendored tree is what makes the shipped DLL rebuildable offline.
    const needsRustVendor = components.some((component) => component.requiresRustVendor === true)
    let rustVendorRecord: Record<string, unknown>
    if (needsRustVendor) {
      const input = options.rustVendor
      if (!input) {
        throw new Error(
          'librsvg Rust crate sources are required: pass rustVendor { vendorDir, lockfilePath, toolchain }. ' +
            'A prose note in the manifest is not corresponding source.'
        )
      }
      for (const required of [input.vendorDir, input.lockfilePath]) {
        if (!existsSync(required)) {
          throw new Error(`missing Rust vendor input: ${required}`)
        }
      }
      const inventory = vendorCrateInventory(input.vendorDir)
      if (inventory.length === 0) {
        throw new Error(`Rust vendor directory ${input.vendorDir} contains no crate directories`)
      }
      const lockfileSha256 = sha256File(input.lockfilePath)
      const rustComponent = components.find((component) => component.requiresRustVendor)
      if (rustComponent?.rustLockSha256 && rustComponent.rustLockSha256 !== lockfileSha256) {
        throw new Error('Rust vendor Cargo.lock does not match the reviewed source lockfile digest')
      }
      if (rustComponent?.rustCrateCount !== undefined && inventory.length !== rustComponent.rustCrateCount) {
        throw new Error(`Rust vendor crate count ${inventory.length} does not match reviewed count ${rustComponent.rustCrateCount}`)
      }
      copyFileSync(input.lockfilePath, join(stageDir, 'Cargo.lock'))
      cpSync(input.vendorDir, join(stageDir, 'rust-vendor'), { recursive: true, dereference: false })
      const vendorManifest = {
        schema: 'envforge-rust-vendor/v1',
        component: 'rsvg',
        crate: 'librsvg',
        version: components.find((component) => component.id === 'rsvg')?.version ?? '',
        toolchain: input.toolchain,
        lockfile: 'Cargo.lock',
        lockfileSha256,
        crateCount: inventory.length,
        crates: inventory
      }
      writeFileSync(
        join(stageDir, 'RUST-VENDOR-MANIFEST.json'),
        `${JSON.stringify(vendorManifest, null, 2)}\n`,
        'utf8'
      )
      rustVendorRecord = {
        status: 'included',
        manifest: 'RUST-VENDOR-MANIFEST.json',
        lockfile: 'Cargo.lock',
        lockfileSha256,
        crateCount: inventory.length,
        toolchain: input.toolchain
      }
    } else {
      rustVendorRecord = {
        status: 'not-required',
        reason: 'no selected component embeds a second package graph'
      }
    }

    const manifest = {
      schema: 'envforge-native-corresponding-source/v1',
      binary: 'libvips-42.dll (sharp-win32-x64 0.35.5, libvips 8.18.7)',
      note: 'Each archive below is the pinned upstream source for a component linked into libvips-42.dll. Archives were verified against the checksum published in the pinned build-win64-mxe v8.18.7 recipe, except where the manifest records that the host regenerated the archive and only a computed hash can be re-verified.',
      components: recorded.map((entry) => {
        const spec = components.find((component) => component.id === entry.id)
        return {
          ...entry,
          url: spec?.sourceUrl ?? '',
          upstreamSha256: spec?.sourceSha256 ?? '',
          upstreamChecksumUnstable: spec?.upstreamChecksumUnstable ?? null
        }
      }),
      licenceTexts: ['LGPL-2.1.txt', 'LGPL-3.0.txt', 'GPL-3.0.txt', 'MPL-1.1.txt'],
      buildInstructions:
        'Rebuild with libvips/build-win64-mxe v8.18.7 (target vips-web). The recipe pins every dependency URL and checksum. Replace libvips-42.dll and libvips-cpp-8.18.7.dll in the unpacked application with the rebuilt libraries; both are shipped as standalone files for that purpose.',
      rustCrateSource: rustVendorRecord
    }
    writeFileSync(join(stageDir, 'SOURCE-MANIFEST.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

    const bundlePath = join(outDir, NATIVE_SOURCE_BUNDLE_NAME)
    createArchive(bundlePath, stageDir)
    const members = listArchiveEntries(bundlePath).map((entry) =>
      entry.replace(/[\\/]+/g, '/').replace(/^\.\//, '')
    )
    return { bundlePath, bundleSha256: sha256File(bundlePath), members, components: recorded }
  } finally {
    rmSync(stageDir, { recursive: true, force: true })
  }
}

/** Files every native corresponding-source bundle must carry at its root. */
export const REQUIRED_NATIVE_BUNDLE_FILES = [
  'SOURCE-MANIFEST.json',
  'LGPL-2.1.txt',
  'LGPL-3.0.txt',
  'GPL-3.0.txt',
  'MPL-1.1.txt'
]

export interface ValidateNativeSourceOptions {
  /** Reject unless the bundle can be fully verified. Defaults to true. */
  strict?: boolean
  /**
   * Validate a preserved historical candidate. The sixteenth build predates the Rust crate
   * vendor payload, so requiring it would make a correct historical artifact look broken — but
   * a historical pass may never be used to satisfy a current release.
   */
  historical?: boolean
}

const normalizeMember = (entry: string): string => entry.replace(/[\\/]+/g, '/').replace(/^\.\//, '')

/**
 * Verify the vendored Rust crate payload for librsvg against its own manifest and lockfile.
 *
 * The check is a bijection between the manifest inventory and the crate directories actually
 * present, plus the lockfile association. A vendor tree that grew an unlisted crate, or a
 * manifest that lists crates the tree does not contain, describes a different dependency graph
 * than the one that was locked and is therefore not corresponding source for this build.
 */
const validateRustVendor = (extracted: string, members: string[], component?: NativeComponent): string[] => {
  const problems: string[] = []
  const manifestName = 'RUST-VENDOR-MANIFEST.json'
  const lockName = 'Cargo.lock'
  if (!members.includes(manifestName)) {
    problems.push(`native source bundle is missing ${manifestName} (librsvg Rust crate sources)`)
  }
  if (!members.includes(lockName)) {
    problems.push(`native source bundle is missing ${lockName}`)
  }

  const manifestPath = join(extracted, manifestName)
  const lockPath = join(extracted, lockName)
  const vendorRoot = join(extracted, 'rust-vendor')
  const vendorPresent = existsSync(vendorRoot)
  if (!vendorPresent) {
    problems.push('native source bundle is missing the rust-vendor directory')
  }
  if (!existsSync(manifestPath) || !existsSync(lockPath)) {
    return problems
  }

  let manifest: {
    schema?: unknown
    lockfileSha256?: unknown
    crateCount?: unknown
    crates?: unknown
  }
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  } catch (error) {
    return [...problems, `${manifestName} is not valid JSON: ${(error as Error).message}`]
  }

  if (manifest.schema !== 'envforge-rust-vendor/v1') {
    problems.push(`${manifestName} schema is unexpected: ${String(manifest.schema)}`)
  }

  const lockSha256 = sha256File(lockPath)
  if (component?.rustLockSha256 && lockSha256 !== component.rustLockSha256) {
    problems.push('bundled Cargo.lock does not match the reviewed source lockfile digest')
  }
  if (manifest.lockfileSha256 !== lockSha256) {
    problems.push(
      `bundled ${lockName} hashes to ${lockSha256}, not the recorded ${String(manifest.lockfileSha256)}; the vendor inventory is associated with a different dependency graph`
    )
  }

  const listed = Array.isArray(manifest.crates)
    ? (manifest.crates as unknown[]).filter((entry): entry is string => typeof entry === 'string')
    : []
  if (listed.length === 0) {
    problems.push(`${manifestName} lists no crates`)
  }
  if (typeof manifest.crateCount === 'number' && manifest.crateCount !== listed.length) {
    problems.push(
      `${manifestName} crateCount ${manifest.crateCount} disagrees with the ${listed.length} crates it lists`
    )
  }

  if (!vendorPresent) {
    return problems
  }
  const present = readdirSync(vendorRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== '.cargo')
    .map((entry) => entry.name)
    .sort()
  if (component?.rustCrateCount !== undefined && present.length !== component.rustCrateCount) {
    problems.push(`Rust vendor crate count ${present.length} does not match reviewed count ${component.rustCrateCount}`)
  }
  for (const crate of [...listed].sort()) {
    if (!present.includes(crate)) {
      problems.push(`vendored crate listed in ${manifestName} is absent from rust-vendor/: ${crate}`)
    }
  }
  for (const crate of present) {
    if (!listed.includes(crate)) {
      problems.push(`rust-vendor/ contains a crate ${manifestName} does not list: ${crate}`)
    }
  }

  return problems
}

/**
 * A corresponding-source bundle is only useful if its members are real and self-consistent.
 * Checking that a filename appears in `tar -t` is not enough: each selected component's
 * archive must be present, its actual bytes must hash to the record in the bundle manifest,
 * and that hash must agree with the trusted pin independent of the (rewritable) manifest.
 * The archive is inspected by listing and extracting into a bounded temporary directory;
 * unsafe members (traversal, absolute paths, symlinks, hard links) fail closed before any
 * extraction takes place.
 */
export const validateNativeSourceBundle = (
  bundlePath: string,
  expectedComponents: NativeComponent[],
  options: ValidateNativeSourceOptions = {}
): string[] => {
  const problems: string[] = []
  if (!existsSync(bundlePath)) {
    return [`native source bundle is missing: ${bundlePath}`]
  }
  if (statSync(bundlePath).size === 0) {
    return [`native source bundle is empty: ${bundlePath}`]
  }

  let members: string[]
  let verbose: string[]
  try {
    verbose = listArchiveEntriesVerbose(bundlePath)
    members = listArchiveEntries(bundlePath)
      .map(normalizeMember)
      // `tar -C dir .` emits a `./` root entry that normalizes to ''; it is the
      // archive root, not an unsafe member.
      .filter((member) => member !== '')
  } catch (error) {
    return [`native source bundle is unreadable: ${(error as Error).message}`]
  }

  const unsafeNames = findUnsafeMemberNames(members)
  const linkedMembers = findLinkedArchiveMembers(verbose)
  if (unsafeNames.length > 0 || linkedMembers.length > 0) {
    for (const name of unsafeNames) {
      problems.push(`native source bundle contains an unsafe archive member: ${name}`)
    }
    for (const line of linkedMembers) {
      problems.push(`native source bundle contains a symlink or hard link: ${line.trim()}`)
    }
    // Fail closed: never extract a bundle with unsafe members.
    return problems
  }

  for (const required of REQUIRED_NATIVE_BUNDLE_FILES) {
    if (!members.includes(required)) {
      problems.push(`native source bundle is missing ${required}`)
    }
  }

  const extracted = mkdtempSync(join(tmpdir(), 'envforge-native-verify-'))
  try {
    try {
      extractTarArchive(bundlePath, extracted)
    } catch (error) {
      problems.push(`native source bundle could not be extracted: ${(error as Error).message}`)
      return problems
    }

    const manifestPath = join(extracted, 'SOURCE-MANIFEST.json')
    if (!existsSync(manifestPath)) {
      problems.push('native source bundle is missing SOURCE-MANIFEST.json')
      return problems
    }

    let manifest: {
      schema?: unknown
      components?: unknown
      licenceTexts?: unknown
    }
    try {
      manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    } catch (error) {
      return [...problems, `native source bundle manifest is not valid JSON: ${(error as Error).message}`]
    }

    if (manifest.schema !== 'envforge-native-corresponding-source/v1') {
      problems.push(`native source bundle manifest schema is unexpected: ${String(manifest.schema)}`)
    }
    if (!Array.isArray(manifest.components)) {
      return [...problems, 'native source bundle manifest has no components array']
    }

    const seen = new Set<string>()
    const byId = new Map<string, Record<string, unknown>>()
    for (const entry of manifest.components as Array<Record<string, unknown>>) {
      const id = entry?.id
      if (typeof id !== 'string') {
        problems.push('native source bundle manifest has a component without an id')
        continue
      }
      if (seen.has(id)) {
        problems.push(`native source bundle manifest lists ${id} more than once`)
      }
      seen.add(id)
      byId.set(id, entry)
    }

    for (const component of expectedComponents) {
      const entry = byId.get(component.id)
      if (!entry) {
        problems.push(`native source bundle is missing ${component.id} source (${component.sourceFile})`)
        continue
      }
      if (entry.archive !== component.sourceFile) {
        problems.push(
          `native source bundle manifest names ${component.id} archive ${String(entry.archive)} but expected ${component.sourceFile}`
        )
        continue
      }
      const extractedArchive = join(extracted, component.sourceFile)
      if (!existsSync(extractedArchive)) {
        problems.push(`native source bundle is missing ${component.id} source (${component.sourceFile})`)
        continue
      }
      const actual = sha256File(extractedArchive)
      if (typeof entry.sha256 !== 'string' || entry.sha256 !== actual) {
        problems.push(
          `native source bundle ${component.id} archive hash does not match its manifest record (manifest ${String(entry.sha256)}, actual ${actual})`
        )
      }
      if (component.upstreamChecksumUnstable === undefined) {
        const pin = trustedSourcePin(component)
        if (pin === '') {
          // A manifest and an archive that agree with each other are both attacker-controlled.
          // Without an independent pin there is nothing to verify against, so this fails.
          problems.push(
            `native source bundle ${component.id} has no trusted pin; a self-consistent archive and manifest are not evidence`
          )
        } else if (actual !== pin) {
          problems.push(
            `native source bundle ${component.id} archive hash ${actual} does not match the trusted pin ${pin}`
          )
        }
      }
    }

    if (Array.isArray(manifest.licenceTexts)) {
      for (const text of manifest.licenceTexts) {
        if (typeof text !== 'string') {
          problems.push('native source bundle manifest lists a non-string licence text')
          continue
        }
        const licencePath = join(extracted, text)
        if (!existsSync(licencePath) || statSync(licencePath).size === 0) {
          problems.push(`native source bundle is missing declared licence text ${text}`)
        }
      }
    }

    if (options.strict === false) {
      // Historical mode still validates whatever is supplied; it does not relax the
      // byte and manifest checks above, only the caller's decision about requirement.
    }

    // Rust crate sources. Only required when a selected component embeds a second package
    // graph, and never in historical mode, where the preserved bundle genuinely predates it.
    const needsRustVendor = expectedComponents.some(
      (component) => component.requiresRustVendor === true
    )
    if (needsRustVendor && options.historical !== true) {
      problems.push(...validateRustVendor(extracted, members, expectedComponents.find((component) => component.requiresRustVendor)))
    }
  } finally {
    rmSync(extracted, { recursive: true, force: true })
  }

  return problems
}

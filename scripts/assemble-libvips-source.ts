import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { createArchive, extractTarArchive, listArchiveEntries, listArchiveEntriesVerbose } from './lib/archive-tool'
import { findLinkedArchiveMembers, findUnsafeMemberNames } from './lib/archive-safety'
import { NATIVE_COMPONENTS, type NativeComponent } from './native-compliance'

export const LIBVIPS_SOURCE_BUNDLE_NAME = 'EnvForge-Community-libvips-8.18.7-source.tar.gz'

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

export const NATIVE_SOURCE_BUNDLE_NAME = 'EnvForge-Community-native-source-8.18.7.tar.gz'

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
export async function assembleNativeSourceBundle(options: {
  outDir?: string
  cacheDir?: string
  components?: NativeComponent[]
} = {}): Promise<NativeSourceResult> {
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
      const unstable = component.sourceSha256 !== '' && sha256 !== component.sourceSha256
      if (unstable && component.upstreamChecksumUnstable === undefined) {
        missing.push(
          `${component.id}: archive hash ${sha256} does not match the recipe checksum ${component.sourceSha256}`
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
      rustCrateSource:
        'librsvg embeds Rust crates. The librsvg source archive carries its Cargo.lock; the vendored crate sources must be captured at build time with `cargo vendor` for the exact lockfile and added to this bundle before public distribution. This is recorded as an outstanding item, not as satisfied.'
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
}

const normalizeMember = (entry: string): string => entry.replace(/[\\/]+/g, '/').replace(/^\.\//, '')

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
      if (
        component.sourceSha256 !== '' &&
        component.upstreamChecksumUnstable === undefined &&
        actual !== component.sourceSha256
      ) {
        problems.push(
          `native source bundle ${component.id} archive hash ${actual} does not match the trusted pin ${component.sourceSha256}`
        )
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
  } finally {
    rmSync(extracted, { recursive: true, force: true })
  }

  return problems
}

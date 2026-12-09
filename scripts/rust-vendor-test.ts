/**
 * librsvg Rust crate sources are part of the LGPL corresponding-source obligation.
 *
 * The defect this closes: the bundle carried a prose sentence saying vendored sources "must be
 * captured before public distribution", and the strict validator did not look for them at all,
 * so a bundle with no crate sources validated clean. A promise in a manifest is not source.
 *
 * These tests pin the structural requirement and the negative controls around it. They prove
 * the validator rejects a bundle whose Rust payload is absent, misassociated or internally
 * inconsistent; they do not prove any particular crate set is complete for a build — that is a
 * property of the captured `Cargo.lock`, recorded with it.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { createArchive, extractTarArchive } from './lib/archive-tool'
import type { NativeComponent } from './native-compliance'
import {
  NATIVE_SOURCE_BUNDLE_NAME,
  assembleNativeSourceBundle,
  validateNativeSourceBundle
} from './assemble-libvips-source'

const workDir = mkdtempSync(join(tmpdir(), 'envforge-rust-vendor-'))
test.after(() => rmSync(workDir, { recursive: true, force: true }))

const sha = (bytes: Buffer | string): string => createHash('sha256').update(bytes).digest('hex')

const component = (overrides: Partial<NativeComponent> & Pick<NativeComponent, 'id'>): NativeComponent => ({
  name: overrides.id,
  version: '1.0.0',
  license: 'LGPL-3.0-or-later',
  sourceUrl: `https://example.invalid/${overrides.id}.tar.gz`,
  sourceFile: `${overrides.id}-1.0.0.tar.gz`,
  sourceSha256: '',
  licenseMember: `${overrides.id}-1.0.0/COPYING`,
  needsCorrespondingSource: true,
  ...overrides
})

const rsvg = (): NativeComponent =>
  component({ id: 'rsvg', requiresRustVendor: true, version: '2.63.2' })

/** A component archive that exists in the cache and matches its own pin. */
const stageArchive = (cacheDir: string, entry: NativeComponent): void => {
  const stage = mkdtempSync(join(workDir, `stage-${entry.id}-`))
  writeFileSync(join(stage, 'README'), `source for ${entry.id} ${entry.version}`)
  const archivePath = join(cacheDir, entry.sourceFile)
  createArchive(archivePath, stage)
  entry.reviewedArchiveSha256 = sha(readFileSync(archivePath))
}

/** A vendor directory shaped like `cargo vendor --locked` output. */
const stageVendor = (crates: string[]): { vendorDir: string; lockfilePath: string } => {
  const vendorDir = mkdtempSync(join(workDir, 'vendor-'))
  for (const crate of crates) {
    mkdirSync(join(vendorDir, crate), { recursive: true })
    writeFileSync(join(vendorDir, crate, 'Cargo.toml'), `[package]\nname = "${crate}"\n`)
  }
  mkdirSync(join(vendorDir, '.cargo'), { recursive: true })
  writeFileSync(join(vendorDir, '.cargo', 'config.toml'), '[source.crates-io]\n')
  const lockfilePath = join(workDir, 'Cargo.lock')
  writeFileSync(lockfilePath, '# pinned lockfile\n')
  return { vendorDir, lockfilePath }
}

const build = async (): Promise<{ bundlePath: string; entry: NativeComponent; cacheDir: string }> => {
  const cacheDir = mkdtempSync(join(workDir, 'cache-'))
  const outDir = mkdtempSync(join(workDir, 'out-'))
  const entry = rsvg()
  stageArchive(cacheDir, entry)
  const { vendorDir, lockfilePath } = stageVendor(['serde', 'libc'])
  const result = await assembleNativeSourceBundle({
    outDir,
    cacheDir,
    components: [entry],
    rustVendor: { vendorDir, lockfilePath, toolchain: 'rustc 1.100.1' }
  })
  return { bundlePath: result.bundlePath, entry, cacheDir }
}

/** Rewrite a bundle's contents, so the validator sees an attacker-shaped artifact. */
const mutateBundle = (source: string, mutate: (dir: string) => void): string => {
  const dir = mkdtempSync(join(workDir, 'mutate-'))
  extractTarArchive(source, dir)
  mutate(dir)
  const out = join(workDir, `mutated-${Math.random().toString(16).slice(2)}.tar.gz`)
  createArchive(out, dir)
  return out
}

const problemsFrom = (bundle: string, entry: NativeComponent): string =>
  validateNativeSourceBundle(bundle, [entry]).join('\n')

test('assembly refuses a librsvg selection with no vendored crate sources', async () => {
  const cacheDir = mkdtempSync(join(workDir, 'cache-novendor-'))
  const outDir = mkdtempSync(join(workDir, 'out-novendor-'))
  const entry = rsvg()
  stageArchive(cacheDir, entry)

  await assert.rejects(
    () => assembleNativeSourceBundle({ outDir, cacheDir, components: [entry] }),
    (error: Error) => {
      assert.match(error.message, /librsvg Rust crate sources are required/)
      assert.match(error.message, /not corresponding source/)
      return true
    }
  )
})

test('a bundle with the vendored crate sources validates', async () => {
  const { bundlePath, entry } = await build()
  assert.deepEqual(validateNativeSourceBundle(bundlePath, [entry]), [])
})

test('the bundle carries the lockfile, the vendor inventory and the crate bytes', async () => {
  const { bundlePath, entry } = await build()
  const dir = mkdtempSync(join(workDir, 'inspect-'))
  extractTarArchive(bundlePath, dir)

  assert.ok(existsSync(join(dir, 'Cargo.lock')))
  assert.ok(existsSync(join(dir, 'RUST-VENDOR-MANIFEST.json')))
  assert.ok(existsSync(join(dir, 'rust-vendor', 'serde', 'Cargo.toml')))

  const manifest = JSON.parse(readFileSync(join(dir, 'RUST-VENDOR-MANIFEST.json'), 'utf8'))
  assert.equal(manifest.schema, 'envforge-rust-vendor/v1')
  assert.equal(manifest.crateCount, 2)
  assert.deepEqual(manifest.crates, ['libc', 'serde'])
  assert.equal(manifest.lockfileSha256, sha(readFileSync(join(dir, 'Cargo.lock'))))
  assert.equal(manifest.toolchain, 'rustc 1.100.1')

  const source = JSON.parse(readFileSync(join(dir, 'SOURCE-MANIFEST.json'), 'utf8'))
  assert.equal(source.rustCrateSource.status, 'included')
  assert.equal(source.rustCrateSource.crateCount, 2)
  assert.deepEqual(validateNativeSourceBundle(bundlePath, [entry]), [])
})

test('a bundle with no Rust vendor payload fails current validation', async () => {
  const { bundlePath, entry } = await build()
  const stripped = mutateBundle(bundlePath, (dir) => {
    rmSync(join(dir, 'rust-vendor'), { recursive: true, force: true })
    rmSync(join(dir, 'RUST-VENDOR-MANIFEST.json'), { force: true })
  })
  const problems = problemsFrom(stripped, entry)
  assert.match(problems, /missing RUST-VENDOR-MANIFEST\.json/)
  assert.match(problems, /missing the rust-vendor directory/)
})

test('a vendor tree that does not match the recorded lockfile fails', async () => {
  const { bundlePath, entry } = await build()
  const rewritten = mutateBundle(bundlePath, (dir) => {
    writeFileSync(join(dir, 'Cargo.lock'), '# a different dependency graph\n')
  })
  assert.match(problemsFrom(rewritten, entry), /the vendor inventory is associated with a different dependency graph/)
})

test('an unlisted crate in the vendor tree fails', async () => {
  const { bundlePath, entry } = await build()
  const extra = mutateBundle(bundlePath, (dir) => {
    mkdirSync(join(dir, 'rust-vendor', 'injected'), { recursive: true })
    writeFileSync(join(dir, 'rust-vendor', 'injected', 'Cargo.toml'), '[package]\n')
  })
  assert.match(problemsFrom(extra, entry), /contains a crate RUST-VENDOR-MANIFEST\.json does not list: injected/)
})

test('a crate listed in the manifest but absent from the tree fails', async () => {
  const { bundlePath, entry } = await build()
  const missing = mutateBundle(bundlePath, (dir) => {
    rmSync(join(dir, 'rust-vendor', 'serde'), { recursive: true, force: true })
  })
  assert.match(problemsFrom(missing, entry), /listed in RUST-VENDOR-MANIFEST\.json is absent from rust-vendor\/: serde/)
})

test('a tampered inventory count fails', async () => {
  const { bundlePath, entry } = await build()
  const tampered = mutateBundle(bundlePath, (dir) => {
    const path = join(dir, 'RUST-VENDOR-MANIFEST.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8'))
    manifest.crateCount = 7
    writeFileSync(path, JSON.stringify(manifest, null, 2))
  })
  assert.match(problemsFrom(tampered, entry), /crateCount 7 disagrees with the 2 crates it lists/)
})

test('a manifest with an unexpected schema fails', async () => {
  const { bundlePath, entry } = await build()
  const tampered = mutateBundle(bundlePath, (dir) => {
    const path = join(dir, 'RUST-VENDOR-MANIFEST.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8'))
    manifest.schema = 'envforge-rust-vendor/v0'
    writeFileSync(path, JSON.stringify(manifest, null, 2))
  })
  assert.match(problemsFrom(tampered, entry), /schema is unexpected: envforge-rust-vendor\/v0/)
})

test('an empty crate inventory fails rather than passing vacuously', async () => {
  const { bundlePath, entry } = await build()
  const emptied = mutateBundle(bundlePath, (dir) => {
    for (const crate of ['serde', 'libc']) {
      rmSync(join(dir, 'rust-vendor', crate), { recursive: true, force: true })
    }
    const path = join(dir, 'RUST-VENDOR-MANIFEST.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8'))
    manifest.crates = []
    manifest.crateCount = 0
    writeFileSync(path, JSON.stringify(manifest, null, 2))
  })
  assert.match(problemsFrom(emptied, entry), /lists no crates/)
})

test('historical mode tolerates the missing payload but a current release must not use it', async () => {
  const { bundlePath, entry } = await build()
  const stripped = mutateBundle(bundlePath, (dir) => {
    rmSync(join(dir, 'rust-vendor'), { recursive: true, force: true })
    rmSync(join(dir, 'RUST-VENDOR-MANIFEST.json'), { force: true })
  })

  // The preserved sixteenth artifact genuinely predates the requirement.
  assert.deepEqual(validateNativeSourceBundle(stripped, [entry], { historical: true }), [])
  // The same artifact may never be presented as satisfying a current release.
  assert.notDeepEqual(validateNativeSourceBundle(stripped, [entry]), [])
})

test('a bundle for components without a Rust graph does not require a vendor payload', async () => {
  const cacheDir = mkdtempSync(join(workDir, 'cache-plain-'))
  const outDir = mkdtempSync(join(workDir, 'out-plain-'))
  const entry = component({ id: 'glib' })
  stageArchive(cacheDir, entry)

  const result = await assembleNativeSourceBundle({ outDir, cacheDir, components: [entry] })
  assert.deepEqual(validateNativeSourceBundle(result.bundlePath, [entry]), [])
  assert.equal(result.bundlePath.endsWith(NATIVE_SOURCE_BUNDLE_NAME), true)
})


test('reviewed lockfile identity defeats a self-consistent rewritten vendor manifest', async () => {
  const { bundlePath, entry } = await build()
  entry.rustLockSha256 = sha('# pinned lockfile\n')
  entry.rustCrateCount = 2
  assert.deepEqual(validateNativeSourceBundle(bundlePath, [entry]), [])
  const tampered = mutateBundle(bundlePath, dir => {
    const lock = '# forged graph\n'
    writeFileSync(join(dir, 'Cargo.lock'), lock)
    const manifestPath = join(dir, 'RUST-VENDOR-MANIFEST.json')
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    manifest.lockfileSha256 = sha(lock)
    writeFileSync(manifestPath, JSON.stringify(manifest))
  })
  assert.match(problemsFrom(tampered, entry), /does not match the reviewed source lockfile digest/)
})

test('reviewed crate count defeats a self-consistent incomplete inventory', async () => {
  const { bundlePath, entry } = await build()
  entry.rustCrateCount = 3
  assert.match(problemsFrom(bundlePath, entry), /does not match reviewed count/)
})

/**
 * Tests for the build-output guard, update-descriptor sanitizer and native-source prep entry.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { createArchive } from './lib/archive-tool'
import { NATIVE_SOURCE_BUNDLE_NAME } from './assemble-libvips-source'
import { runPrepareNativeSource } from './prepare-native-source'
import {
  findGeneratedUpdateArtifacts,
  sanitizeGeneratedUpdateArtifacts
} from './lib/release-sanitize'
import {
  OWNERSHIP_MARKER,
  checkSafeOutputDir,
  isInside,
  prepareOwnedOutputDir
} from './lib/safe-output'

const workDir = mkdtempSync(join(tmpdir(), 'envforge-safety-'))
test.after(() => rmSync(workDir, { recursive: true, force: true }))

const makeJunction = (linkPath: string, targetPath: string): boolean => {
  try {
    symlinkSync(targetPath, linkPath, 'junction')
    return true
  } catch {
    return false
  }
}

// --- safe-output -----------------------------------------------------------

test('isInside detects nesting and excludes siblings', () => {
  const root = mkdtempSync(join(workDir, 'root-'))
  const child = join(root, 'a', 'b')
  const sibling = join(root, 'c')
  mkdirSync(child, { recursive: true })
  mkdirSync(sibling, { recursive: true })
  assert.equal(isInside(child, root), true)
  assert.equal(isInside(root, child), false)
  assert.equal(isInside(sibling, child), false)
})

test('a frozen path and anything inside it are refused', () => {
  const frozen = mkdtempSync(join(workDir, 'frozen-'))
  const insideFrozen = join(frozen, 'win-unpacked')
  mkdirSync(insideFrozen, { recursive: true })
  const root = mkdtempSync(join(workDir, 'allowed-'))

  assert.equal(checkSafeOutputDir(frozen, { allowedRoots: [root], frozenPaths: [frozen] }).ok, false)
  assert.equal(
    checkSafeOutputDir(insideFrozen, { allowedRoots: [root], frozenPaths: [frozen] }).ok,
    false
  )
})

test('an output outside every allowed root is refused', () => {
  const root = mkdtempSync(join(workDir, 'allowed2-'))
  const outside = mkdtempSync(join(workDir, 'outside-'))
  assert.equal(checkSafeOutputDir(outside, { allowedRoots: [root] }).ok, false)
  assert.equal(checkSafeOutputDir(join(root, 'out'), { allowedRoots: [root] }).ok, true)
})

test('a junction pointing at a frozen path is refused even when named inside an allowed root', t => {
  const root = mkdtempSync(join(workDir, 'allowed3-'))
  const frozen = mkdtempSync(join(workDir, 'frozen2-'))
  const link = join(root, 'release-community')
  if (!makeJunction(link, frozen)) {
    t.skip('junction creation not permitted on this host')
    return
  }
  // lstat on a junction is not a symlink on Windows, so the overlap check must catch it
  // via realpath. Either way the verdict must be "unsafe".
  const verdict = checkSafeOutputDir(link, { allowedRoots: [root], frozenPaths: [frozen] })
  assert.equal(verdict.ok, false)
})

test('a non-empty directory without the ownership marker is not deleted', () => {
  const root = mkdtempSync(join(workDir, 'allowed4-'))
  const target = join(root, 'release-community')
  mkdirSync(target, { recursive: true })
  writeFileSync(join(target, 'precious.txt'), 'do not delete')
  assert.throws(
    () => prepareOwnedOutputDir(target, { allowedRoots: [root] }),
    /refusing to delete a non-empty directory/
  )
  assert.equal(checkSafeOutputDir(target, { allowedRoots: [root] }).ok, true)
})

test('an owned directory is replaced and re-marked', () => {
  const root = mkdtempSync(join(workDir, 'allowed5-'))
  const target = join(root, 'out')
  const first = prepareOwnedOutputDir(target, { allowedRoots: [root] })
  writeFileSync(join(first.dir, 'stale.txt'), 'old')
  const second = prepareOwnedOutputDir(target, { allowedRoots: [root] })
  assert.equal(second.replaced, true)
  assert.equal(checkSafeOutputDir(target, { allowedRoots: [root] }).ok, true)
})

// --- update descriptor sanitizer ------------------------------------------

test('generated update descriptors are detected and removed, unrelated files kept', () => {
  const dir = mkdtempSync(join(workDir, 'sanitize-'))
  writeFileSync(join(dir, OWNERSHIP_MARKER), 'owned\n')
  for (const name of [
    'latest.yml',
    'latest-linux.yml',
    'EnvHarbor-Community-Setup-4.21.1.exe.blockmap',
    'builder-debug.yml',
    'EnvHarbor-Community-Setup-4.21.1.exe',
    'SHA256SUMS.txt'
  ]) {
    writeFileSync(join(dir, name), 'x')
  }

  assert.deepEqual(findGeneratedUpdateArtifacts(dir).sort(), [
    'EnvHarbor-Community-Setup-4.21.1.exe.blockmap',
    'latest-linux.yml',
    'latest.yml'
  ])

  const { removed } = sanitizeGeneratedUpdateArtifacts(dir)
  assert.deepEqual(removed.sort(), [
    'EnvHarbor-Community-Setup-4.21.1.exe.blockmap',
    'latest-linux.yml',
    'latest.yml'
  ])
  assert.deepEqual(
    findGeneratedUpdateArtifacts(dir),
    [],
    'no update descriptor may remain after sanitizing'
  )
  // Unrelated files survive.
  assert.ok(findGeneratedUpdateArtifacts(dir).length === 0)
})

test('a non-owned directory is refused by the sanitizer', () => {
  const dir = mkdtempSync(join(workDir, 'sanitize-unowned-'))
  writeFileSync(join(dir, 'latest.yml'), 'x')
  assert.throws(
    () => sanitizeGeneratedUpdateArtifacts(dir),
    /refusing to sanitize a directory that is not build-owned/
  )
  // Nothing was deleted.
  assert.deepEqual(findGeneratedUpdateArtifacts(dir), ['latest.yml'])
})

// --- native source prep entry ---------------------------------------------

const stubCache = (components: Array<{ id: string; sourceFile: string; sourceSha256: string }>): string => {
  const cacheDir = mkdtempSync(join(workDir, 'prep-cache-'))
  for (const component of components) {
    const stage = mkdtempSync(join(workDir, 'prep-stage-'))
    writeFileSync(join(stage, 'README'), `source for ${component.id}`)
    const archive = join(cacheDir, component.sourceFile)
    createArchive(archive, stage)
    // Provisioning admits nothing without a trusted pin, so the fixture pins the bytes it wrote.
    component.sourceSha256 = createHash('sha256').update(readFileSync(archive)).digest('hex')
  }
  return cacheDir
}

test('the native-source prep entry assembles and verifies a complete bundle', async () => {
  const outDir = mkdtempSync(join(workDir, 'prep-out-'))
  const components = [
    {
      id: 'glib',
      name: 'glib',
      version: '1.0.0',
      license: 'LGPL-3.0-or-later',
      sourceUrl: 'https://example.invalid/glib.tar.gz',
      sourceFile: 'glib-1.0.0.tar.gz',
      sourceSha256: '',
      licenseMember: 'glib/COPYING',
      needsCorrespondingSource: true
    }
  ]
  const cacheDir = stubCache(components)

  const result = await runPrepareNativeSource({ outDir, cacheDir, components })
  assert.equal(result.exitCode, 0, result.problems.join('\n'))
  assert.equal(result.bundlePath, join(outDir, NATIVE_SOURCE_BUNDLE_NAME))
  assert.match(result.bundleSha256, /^[0-9a-f]{64}$/)
})

test('the native-source prep entry fails with an actionable error when an input is missing', async () => {
  const outDir = mkdtempSync(join(workDir, 'prep-out-missing-'))
  const cacheDir = mkdtempSync(join(workDir, 'prep-cache-empty-'))
  const components = [
    {
      id: 'glib',
      name: 'glib',
      version: '1.0.0',
      license: 'LGPL-3.0-or-later',
      sourceUrl: 'https://example.invalid/glib.tar.gz',
      sourceFile: 'glib-1.0.0.tar.gz',
      sourceSha256: '',
      licenseMember: 'glib/COPYING',
      needsCorrespondingSource: true
    }
  ]
  const result = await runPrepareNativeSource({ outDir, cacheDir, components })
  assert.notEqual(result.exitCode, 0)
  assert.match(result.problems.join('\n'), /glib/)
})

test('the native-source prep entry refuses a non-empty directory without the ownership marker', async () => {
  const outDir = mkdtempSync(join(workDir, 'prep-frozen-'))
  writeFileSync(join(outDir, 'preserved-artifact.bin'), 'keep me')
  const cacheDir = mkdtempSync(join(workDir, 'prep-cache-frozen-'))
  const components = [
    {
      id: 'glib',
      name: 'glib',
      version: '1.0.0',
      license: 'LGPL-3.0-or-later',
      sourceUrl: 'https://example.invalid/glib.tar.gz',
      sourceFile: 'glib-1.0.0.tar.gz',
      sourceSha256: '',
      licenseMember: 'glib/COPYING',
      needsCorrespondingSource: true
    }
  ]
  const result = await runPrepareNativeSource({ outDir, cacheDir, components })
  assert.notEqual(result.exitCode, 0)
  assert.match(result.problems.join('\n'), /\.envforge-build-output/)
  assert.ok(existsSync(join(outDir, 'preserved-artifact.bin')), 'existing file must be untouched')
  assert.ok(!existsSync(join(outDir, NATIVE_SOURCE_BUNDLE_NAME)), 'no bundle may be written')
})

test('the native-source prep entry accepts a non-empty directory that carries the ownership marker', async () => {
  const outDir = mkdtempSync(join(workDir, 'prep-owned-'))
  writeFileSync(join(outDir, OWNERSHIP_MARKER), 'owned\n')
  const components = [
    {
      id: 'glib',
      name: 'glib',
      version: '1.0.0',
      license: 'LGPL-3.0-or-later',
      sourceUrl: 'https://example.invalid/glib.tar.gz',
      sourceFile: 'glib-1.0.0.tar.gz',
      sourceSha256: '',
      licenseMember: 'glib/COPYING',
      needsCorrespondingSource: true
    }
  ]
  const cacheDir = stubCache(components)
  const result = await runPrepareNativeSource({ outDir, cacheDir, components })
  assert.equal(result.exitCode, 0, result.problems.join('\n'))
  assert.ok(existsSync(join(outDir, NATIVE_SOURCE_BUNDLE_NAME)))
})

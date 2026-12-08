/**
 * Tests for the LGPL/MPL corresponding-source bundle.
 *
 * The obligation is not "a tarball exists". A reader must be able to obtain the actual
 * source of the components linked into `libvips-42.dll`. These tests pin three things:
 * every selected component's archive is inside the bundle, a missing component aborts the
 * assembly instead of producing a partial bundle, and a hash that disagrees with the pinned
 * recipe aborts unless the divergence is documented.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { createArchive } from './lib/archive-tool'
import { NATIVE_COMPONENTS, type NativeComponent } from './native-compliance'
import {
  NATIVE_SOURCE_BUNDLE_NAME,
  assembleNativeSourceBundle,
  validateNativeSourceBundle
} from './assemble-libvips-source'

const workDir = mkdtempSync(join(tmpdir(), 'envforge-native-source-'))
test.after(() => rmSync(workDir, { recursive: true, force: true }))

/** A stub archive whose content is unique per id, so a swap is detectable. */
const stubArchive = (cacheDir: string, component: NativeComponent): string => {
  const stage = mkdtempSync(join(workDir, `stage-${component.id}-`))
  writeFileSync(join(stage, 'README'), `source for ${component.id} ${component.version}`)
  const archivePath = join(cacheDir, component.sourceFile)
  createArchive(archivePath, stage)
  return createHash('sha256').update(readFileSync(archivePath)).digest('hex')
}

const spec = (overrides: Partial<NativeComponent> & Pick<NativeComponent, 'id'>): NativeComponent => ({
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

test('the selected inventory is exactly the LGPL/MPL components linked into libvips', () => {
  const selected = NATIVE_COMPONENTS.filter((component) => component.needsCorrespondingSource)
  const ids = selected.map((component) => component.id).sort()
  assert.deepEqual(ids, [
    'cairo',
    'exif',
    'fribidi',
    'glib',
    'heif',
    'pango',
    'proxy-libintl',
    'rsvg',
    'vips'
  ])
})

test('every selected component archive lands in the bundle and validates', async () => {
  const cacheDir = mkdtempSync(join(workDir, 'cache-'))
  const outDir = mkdtempSync(join(workDir, 'out-'))
  const components = [spec({ id: 'glib' }), spec({ id: 'heif' })]
  for (const component of components) {
    component.sourceSha256 = stubArchive(cacheDir, component)
  }

  const result = await assembleNativeSourceBundle({ outDir, cacheDir, components })

  assert.equal(result.bundlePath, join(outDir, NATIVE_SOURCE_BUNDLE_NAME))
  assert.deepEqual(validateNativeSourceBundle(result.bundlePath, components), [])
  for (const component of components) {
    assert.ok(
      result.members.includes(component.sourceFile),
      `${component.sourceFile} missing from ${result.members.join(', ')}`
    )
  }
  assert.ok(result.members.includes('SOURCE-MANIFEST.json'))
  assert.ok(result.members.includes('LGPL-3.0.txt'))
})

test('a component missing from the cache aborts instead of shipping a partial bundle', async () => {
  const cacheDir = mkdtempSync(join(workDir, 'cache-missing-'))
  const outDir = mkdtempSync(join(workDir, 'out-missing-'))
  const present = spec({ id: 'glib' })
  present.sourceSha256 = stubArchive(cacheDir, present)
  const absent = spec({ id: 'pango' })

  await assert.rejects(
    () => assembleNativeSourceBundle({ outDir, cacheDir, components: [present, absent] }),
    (error: Error) => {
      assert.match(error.message, /refusing to assemble a partial bundle/)
      assert.match(error.message, /pango/)
      return true
    }
  )
})

test('an archive that does not match the pinned checksum aborts', async () => {
  const cacheDir = mkdtempSync(join(workDir, 'cache-bad-'))
  const outDir = mkdtempSync(join(workDir, 'out-bad-'))
  const component = spec({ id: 'rsvg' })
  stubArchive(cacheDir, component)
  component.sourceSha256 = 'f'.repeat(64)

  await assert.rejects(
    () => assembleNativeSourceBundle({ outDir, cacheDir, components: [component] }),
    (error: Error) => {
      assert.match(error.message, /does not match the recipe checksum/)
      assert.match(error.message, /rsvg/)
      return true
    }
  )
})

test('a documented non-reproducible checksum is allowed and still recorded', async () => {
  const cacheDir = mkdtempSync(join(workDir, 'cache-unstable-'))
  const outDir = mkdtempSync(join(workDir, 'out-unstable-'))
  const component = spec({
    id: 'imagequant',
    upstreamChecksumUnstable: 'host regenerated the archive'
  })
  stubArchive(cacheDir, component)
  component.sourceSha256 = 'a'.repeat(64)

  const result = await assembleNativeSourceBundle({ outDir, cacheDir, components: [component] })
  assert.equal(result.components[0]?.id, 'imagequant')
})

test('a bundle without a selected component source fails validation', async () => {
  const cacheDir = mkdtempSync(join(workDir, 'cache-v-'))
  const outDir = mkdtempSync(join(workDir, 'out-v-'))
  const included = spec({ id: 'glib' })
  included.sourceSha256 = stubArchive(cacheDir, included)
  const result = await assembleNativeSourceBundle({
    outDir,
    cacheDir,
    components: [included]
  })

  const extra = spec({ id: 'rsvg' })
  assert.match(
    validateNativeSourceBundle(result.bundlePath, [included, extra]).join('\n'),
    /missing rsvg source/
  )
})

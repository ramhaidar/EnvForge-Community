/**
 * Hardened validation for the native corresponding-source bundle.
 *
 * The assembled bundle is only evidence if its own manifest, its archive bytes and the
 * trusted component pins all agree. A filename appearing in `tar -t` output proves
 * nothing: an archive can contain the right names and the wrong bytes, or a manifest
 * that was rewritten to match forged bytes. These tests pin the negative cases.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'

import { createArchive } from './lib/archive-tool'
import {
  findLinkedArchiveMembers,
  findUnsafeMemberNames
} from './lib/archive-safety'
import { NATIVE_COMPONENTS, type NativeComponent } from './native-compliance'
import {
  NATIVE_SOURCE_BUNDLE_NAME,
  validateNativeSourceBundle
} from './assemble-libvips-source'

const workDir = mkdtempSync(join(tmpdir(), 'envforge-native-validate-'))
test.after(() => rmSync(workDir, { recursive: true, force: true }))

const spec = (overrides: Partial<NativeComponent> & Pick<NativeComponent, 'id'>): NativeComponent => ({
  name: overrides.id,
  version: '1.0.0',
  license: 'LGPL-3.0-or-later',
  sourceUrl: `https://example.invalid/${overrides.id}.tar.gz`,
  sourceFile: `${overrides.id}-1.0.0.tar.gz`,
  sourceSha256: sha(payloadFor(overrides.id)),
  licenseMember: `${overrides.id}-1.0.0/COPYING`,
  needsCorrespondingSource: true,
  ...overrides
})

const sha = (bytes: Buffer | string): string => createHash('sha256').update(bytes).digest('hex')

/** The payload buildBundle writes for a component; the default pin matches those bytes. */
const payloadFor = (id: string): Buffer => Buffer.from(`nested source for ${id}`)

interface BundleOptions {
  omit?: string[]
  tamper?: Record<string, Buffer>
  schema?: string
  duplicate?: string
  dropComponent?: string
  addUnsafeMember?: boolean
}

/**
 * Build a bundle directly (bypassing the assembler's own guards) so a forged or damaged
 * bundle can be handed to the validator. This is the attacker's view: the manifest and the
 * bytes are both under the caller's control.
 */
const buildBundle = (
  components: NativeComponent[],
  options: BundleOptions = {}
): string => {
  const stage = mkdtempSync(join(workDir, 'stage-'))
  const bytes: Record<string, Buffer> = {}
  const manifestComponents = components
    .filter((component) => component.id !== options.dropComponent)
    .map((component) => {
      const payload = payloadFor(component.id)
      bytes[component.sourceFile] = payload
      return {
        id: component.id,
        archive: component.sourceFile,
        sha256: sha(payload),
        license: component.license,
        url: component.sourceUrl,
        upstreamSha256: component.sourceSha256,
        upstreamChecksumUnstable: component.upstreamChecksumUnstable ?? null
      }
    })
  if (options.duplicate) {
    const first = manifestComponents[0]
    if (first) manifestComponents.push({ ...first, id: options.duplicate })
  }
  if (options.tamper) {
    for (const [name, payload] of Object.entries(options.tamper)) {
      bytes[name] = payload
    }
  }
  for (const [name, payload] of Object.entries(bytes)) {
    if (options.omit?.includes(name)) continue
    const target = join(stage, name)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, payload)
  }
  const manifest = {
    schema: options.schema ?? 'envforge-native-corresponding-source/v1',
    components: manifestComponents,
    licenceTexts: ['LGPL-2.1.txt', 'LGPL-3.0.txt', 'GPL-3.0.txt', 'MPL-1.1.txt']
  }
  writeFileSync(join(stage, 'SOURCE-MANIFEST.json'), JSON.stringify(manifest, null, 2))
  for (const text of ['LGPL-2.1.txt', 'LGPL-3.0.txt', 'GPL-3.0.txt', 'MPL-1.1.txt']) {
    if (options.omit?.includes(text)) continue
    writeFileSync(join(stage, text), `licence text ${text}`)
  }
  if (options.addUnsafeMember) {
    // A member name that escapes the bundle root.
    writeFileSync(join(stage, '..%2fescape.txt'), 'x')
  }
  const bundlePath = join(workDir, `${NATIVE_SOURCE_BUNDLE_NAME}-${Math.random().toString(16).slice(2)}`)
  createArchive(bundlePath, stage)
  return bundlePath
}

// --- pure safety helpers ---------------------------------------------------

test('unsafe member names are rejected: absolute, drive-letter and traversal', () => {
  assert.deepEqual(findUnsafeMemberNames(['good.txt', './ok/a.txt']), [])
  assert.deepEqual(findUnsafeMemberNames(['../escape.txt']), ['../escape.txt'])
  assert.deepEqual(findUnsafeMemberNames(['a/../../escape.txt']), ['a/../../escape.txt'])
  assert.deepEqual(findUnsafeMemberNames(['/etc/passwd']), ['/etc/passwd'])
  assert.deepEqual(findUnsafeMemberNames(['C:/Windows/x']), ['C:/Windows/x'])
})

test('symlink and hardlink members are detected from a verbose listing', () => {
  const lines = [
    '-rw-r--r--  0 u g  10 Jan 1 2020 good.txt',
    'lrwxrwxrwx  0 u g   4 Jan 1 2020 link.txt -> /etc/passwd',
    'hrw-r--r--  0 u g  10 Jan 1 2020 hard.txt'
  ]
  assert.deepEqual(findLinkedArchiveMembers(lines), [
    'lrwxrwxrwx  0 u g   4 Jan 1 2020 link.txt -> /etc/passwd',
    'hrw-r--r--  0 u g  10 Jan 1 2020 hard.txt'
  ])
})

// --- validator negative controls -------------------------------------------

test('a valid bundle passes hardened validation', () => {
  const glib = spec({ id: 'glib' })
  const heif = spec({ id: 'heif' })
  const bundlePath = buildBundle([glib, heif])
  assert.deepEqual(validateNativeSourceBundle(bundlePath, [glib, heif]), [])
})

test('an omitted LGPL-2.1 licence text fails validation', () => {
  const glib = spec({ id: 'glib' })
  const bundlePath = buildBundle([glib], { omit: ['LGPL-2.1.txt'] })
  assert.match(validateNativeSourceBundle(bundlePath, [glib]).join('\n'), /missing LGPL-2.1\.txt/)
})

test('a nested archive whose bytes disagree with its manifest hash fails', () => {
  const glib = spec({ id: 'glib' })
  const bundlePath = buildBundle([glib], { tamper: { [glib.sourceFile]: Buffer.from('tampered') } })
  assert.match(
    validateNativeSourceBundle(bundlePath, [glib]).join('\n'),
    /glib archive hash does not match its manifest record/
  )
})

test('a forged manifest that hides tampering is caught by the trusted pin', () => {
  const glib = spec({ id: 'glib', sourceSha256: 'b'.repeat(64) })
  const bundlePath = buildBundle([glib], { tamper: { [glib.sourceFile]: Buffer.from('forged bytes') } })
  const problems = validateNativeSourceBundle(bundlePath, [glib]).join('\n')
  assert.match(problems, /does not match the trusted pin/)
})

test('a self-consistent bundle for a component with no trusted pin fails', () => {
  // The cheapest attack: write any bytes you like plus a manifest that agrees with them, since
  // both are attacker-controlled. Only an independent pin distinguishes that from a genuine
  // archive, so a missing pin must be a hard failure rather than a skipped check.
  const unpinned = spec({ id: 'glib', sourceSha256: '', reviewedArchiveSha256: undefined })
  const problems = validateNativeSourceBundle(buildBundle([unpinned]), [unpinned]).join('\n')
  assert.match(problems, /has no trusted pin/)
  assert.match(problems, /not evidence/)
})

test('a reviewed archive-byte pin is accepted where the recipe publishes no checksum', () => {
  const reviewed = spec({
    id: 'pango',
    sourceSha256: '',
    reviewedArchiveSha256: sha(payloadFor('pango'))
  })
  assert.deepEqual(validateNativeSourceBundle(buildBundle([reviewed]), [reviewed]), [])
})

test('a reviewed archive-byte pin that disagrees with the bytes fails', () => {
  const reviewed = spec({
    id: 'pango',
    sourceSha256: '',
    reviewedArchiveSha256: 'c'.repeat(64)
  })
  assert.match(
    validateNativeSourceBundle(buildBundle([reviewed]), [reviewed]).join('\n'),
    /does not match the trusted pin cccc/
  )
})

test('a manifest that drops a required component fails validation', () => {
  const glib = spec({ id: 'glib' })
  const heif = spec({ id: 'heif' })
  const bundlePath = buildBundle([glib, heif], { dropComponent: 'heif' })
  assert.match(validateNativeSourceBundle(bundlePath, [glib, heif]).join('\n'), /missing heif source/)
})

test('a manifest that lists a component twice fails validation', () => {
  const glib = spec({ id: 'glib' })
  const bundlePath = buildBundle([glib], { duplicate: 'glib' })
  assert.match(validateNativeSourceBundle(bundlePath, [glib]).join('\n'), /lists glib more than once/)
})

test('an unexpected manifest schema fails validation', () => {
  const glib = spec({ id: 'glib' })
  const bundlePath = buildBundle([glib], { schema: 'something-else/v9' })
  assert.match(validateNativeSourceBundle(bundlePath, [glib]).join('\n'), /schema is unexpected/)
})

test('a missing bundle fails validation with an actionable message', () => {
  const bundlePath = join(workDir, 'does-not-exist.tar.gz')
  assert.match(
    validateNativeSourceBundle(bundlePath, [spec({ id: 'glib' })]).join('\n'),
    /native source bundle is missing/
  )
})

test('a zero-byte bundle fails validation', () => {
  const bundlePath = join(workDir, 'empty.tar.gz')
  writeFileSync(bundlePath, '')
  assert.match(
    validateNativeSourceBundle(bundlePath, [spec({ id: 'glib' })]).join('\n'),
    /empty/
  )
})

test('the real pinned component set is what validation expects', () => {
  const selected = NATIVE_COMPONENTS.filter((component) => component.needsCorrespondingSource)
  assert.equal(selected.length, 9)
})

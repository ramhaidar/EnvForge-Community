/**
 * Fixtures for the independent payload-manifest capture.
 *
 * The manifest is only trustworthy when it comes from extracting the shipped Setup: these
 * cases model the NSIS two-layer shape (outer installer files plus a nested
 * `$PLUGINSDIR/app-64.7z`), prove the capture selects exactly that nested payload, renders
 * from its root, and refuses ambiguous, missing or unverified inputs. Archive cases need a
 * real 7-Zip and skip without one; the digest and reuse refusals run before any listing.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync,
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

import {
  capturePayloadManifest,
  parseSevenZipLinks,
  parseSevenZipListing
} from './capture-payload-manifest'
import { payloadManifestProblems } from './lib/payload-identity'

const sha256 = (bytes: Buffer | string): string => createHash('sha256').update(bytes).digest('hex')

const probeSevenZip = (): string | undefined => {
  const candidates = [
    join(process.cwd(), 'node_modules', '7zip-bin', 'win', 'x64', '7za.exe'),
    '7z',
    join(process.env.ProgramFiles ?? 'C:\\Program Files', '7-Zip', '7z.exe')
  ]
  for (const candidate of candidates) {
    const probe = spawnSync(candidate, ['i'], { encoding: 'utf8' })
    if (probe.status === 0) return candidate
  }
  return undefined
}

const write = (file: string, content: string): void => {
  mkdirSync(join(file, '..'), { recursive: true })
  writeFileSync(file, content, 'utf8')
}

const makePayloadTree = (root: string): string => {
  write(join(root, 'EnvHarbor.exe'), 'exe-bytes')
  write(join(root, 'resources/app.asar'), 'asar-bytes')
  write(join(root, 'resources/legal/LICENSE'), 'BSD 3-Clause licence text')
  write(join(root, 'resources/legal/THIRD_PARTY_NOTICES.md'), 'notices text')
  write(join(root, 'resources/legal/license-inventory.md'), 'inventory text')
  write(join(root, 'resources/legal/licenses/LGPL-2.1.txt'), 'lgpl text')
  return root
}

const PAYLOAD_COUNT = 6

/** Outer NSIS-shaped zip: installer-only files plus `$PLUGINSDIR/app-64.7z` (or variants). */
const makeInstaller = (
  root: string,
  sevenZip: string,
  options: { nestedCandidates?: number; flat?: boolean; nothing?: boolean } = {}
): string => {
  const installer = join(root, 'EnvHarbor-Community-Setup-4.21.2.exe')
  const staging = join(root, 'outer-staging')
  mkdirSync(staging, { recursive: true })
  if (options.nothing === true) {
    write(join(staging, 'Uninstall EnvHarbor Community.exe'), 'uninstaller')
    write(join(staging, '$PLUGINSDIR/system.dll'), 'plugin')
  } else if (options.flat === true) {
    makePayloadTree(staging)
  } else {
    const innerTree = makePayloadTree(join(root, 'inner-src'))
    const innerArchive = join(root, 'app-64.7z')
    const created = spawnSync(sevenZip, ['a', '-t7z', innerArchive, '.'], {
      cwd: innerTree,
      encoding: 'utf8'
    })
    assert.equal(created.status, 0, created.stderr)
    const candidates = options.nestedCandidates ?? 1
    for (let index = 0; index < candidates; index += 1) {
      const dir =
        index === 0 ? join(staging, '$PLUGINSDIR') : join(staging, `extra${index}`)
      mkdirSync(dir, { recursive: true })
      cpSync(innerArchive, join(dir, 'app-64.7z'))
    }
    write(join(staging, '$PLUGINSDIR/system.dll'), 'plugin')
    write(join(staging, 'Uninstall EnvHarbor Community.exe'), 'uninstaller')
  }
  const packed = spawnSync(sevenZip, ['a', '-tzip', installer, '.'], {
    cwd: staging,
    encoding: 'utf8'
  })
  assert.equal(packed.status, 0, packed.stderr)
  return installer
}

const buildManifestFor = (root: string, installer: string): string => {
  const manifest = join(root, 'SHA256SUMS.txt')
  writeFileSync(
    manifest,
    `${sha256(readFileSync(installer))}  EnvHarbor-Community-Setup-4.21.2.exe\n`
  )
  return manifest
}

test('listing and link parsers read 7z -slt records', () => {
  const text = [
    'Path = C:\\build\\EnvHarbor-Community-Setup-4.21.2.exe',
    'Type = 7z',
    '',
    'Path = $PLUGINSDIR\\app-64.7z',
    'Size = 123',
    '',
    'Path = resources\\app.asar',
    'Symbolic Link = ..\\escape',
    ''
  ].join('\n')
  assert.deepEqual(parseSevenZipListing(text), [
    'C:\\build\\EnvHarbor-Community-Setup-4.21.2.exe',
    '$PLUGINSDIR\\app-64.7z',
    'resources\\app.asar'
  ])
  assert.deepEqual(parseSevenZipLinks(text), ['..\\escape'])
})

test('capture refuses installer bytes that do not match the build manifest', () => {
  const root = mkdtempSync(join(tmpdir(), 'capture-mismatch-'))
  try {
    const installer = join(root, 'EnvHarbor-Community-Setup-4.21.2.exe')
    writeFileSync(installer, 'setup-bytes')
    const buildManifest = join(root, 'SHA256SUMS.txt')
    writeFileSync(buildManifest, `${'0'.repeat(64)}  EnvHarbor-Community-Setup-4.21.2.exe\n`)
    assert.throws(
      () =>
        capturePayloadManifest({
          installer,
          outDir: join(root, 'payload'),
          manifestPath: join(root, 'payload.manifest.txt'),
          buildManifest
        }),
      /does not match the build manifest/
    )
    assert.equal(existsSync(join(root, 'payload')), false, 'nothing is extracted from unverified bytes')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('capture refuses a reused extraction directory', () => {
  const root = mkdtempSync(join(tmpdir(), 'capture-reuse-'))
  try {
    const installer = join(root, 'installer.exe')
    writeFileSync(installer, 'bytes')
    const outDir = join(root, 'payload')
    mkdirSync(outDir)
    assert.throws(
      () =>
        capturePayloadManifest({
          installer,
          outDir,
          manifestPath: join(root, 'payload.manifest.txt')
        }),
      /already exists; refusing to reuse/
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('two-layer NSIS capture renders from the inner payload and catches a changed payload', (t) => {
  const sevenZip = probeSevenZip()
  if (!sevenZip) {
    t.skip('7-Zip unavailable on this host')
    return
  }
  const root = mkdtempSync(join(tmpdir(), 'capture-nested-'))
  try {
    const installer = makeInstaller(root, sevenZip)
    const buildManifest = buildManifestFor(root, installer)
    const manifestPath = join(root, 'payload.manifest.txt')
    const captured = capturePayloadManifest({
      installer,
      outDir: join(root, 'capture'),
      manifestPath,
      sevenZip,
      buildManifest
    })
    assert.equal(captured.layout, 'nested')
    assert.equal(captured.files, PAYLOAD_COUNT)
    assert.deepEqual(payloadManifestProblems(join(root, 'inner-src'), manifestPath), [])

    // A deliberately different payload must not compare clean.
    const innerTree = join(root, 'inner-src')
    write(join(innerTree, 'resources/app.asar'), 'tampered-bytes')
    write(join(innerTree, 'resources/extra.dll'), 'extra')
    const problems = payloadManifestProblems(innerTree, manifestPath)
    assert.ok(problems.some((p) => p.includes('differs from the verified payload')), problems.join(' | '))
    assert.ok(problems.some((p) => p.includes('does not list')), problems.join(' | '))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('an ambiguous or missing nested payload is refused', (t) => {
  const sevenZip = probeSevenZip()
  if (!sevenZip) {
    t.skip('7-Zip unavailable on this host')
    return
  }
  const ambiguous = mkdtempSync(join(tmpdir(), 'capture-ambiguous-'))
  try {
    const installer = makeInstaller(ambiguous, sevenZip, { nestedCandidates: 2 })
    assert.throws(
      () =>
        capturePayloadManifest({
          installer,
          outDir: join(ambiguous, 'capture'),
          manifestPath: join(ambiguous, 'payload.manifest.txt'),
          sevenZip
        }),
      /ambiguous installer payload/
    )
  } finally {
    rmSync(ambiguous, { recursive: true, force: true })
  }

  const missing = mkdtempSync(join(tmpdir(), 'capture-missing-'))
  try {
    const installer = makeInstaller(missing, sevenZip, { nothing: true })
    assert.throws(
      () =>
        capturePayloadManifest({
          installer,
          outDir: join(missing, 'capture'),
          manifestPath: join(missing, 'payload.manifest.txt'),
          sevenZip
        }),
      /no application payload/
    )
  } finally {
    rmSync(missing, { recursive: true, force: true })
  }
})

test('a genuinely complete flat payload is accepted after the same checks', (t) => {
  const sevenZip = probeSevenZip()
  if (!sevenZip) {
    t.skip('7-Zip unavailable on this host')
    return
  }
  const root = mkdtempSync(join(tmpdir(), 'capture-flat-'))
  try {
    const installer = makeInstaller(root, sevenZip, { flat: true })
    const manifestPath = join(root, 'payload.manifest.txt')
    const captured = capturePayloadManifest({
      installer,
      outDir: join(root, 'capture'),
      manifestPath,
      sevenZip,
      buildManifest: buildManifestFor(root, installer)
    })
    assert.equal(captured.layout, 'flat')
    assert.equal(captured.files, PAYLOAD_COUNT)
    assert.deepEqual(
      payloadManifestProblems(join(root, 'outer-staging'), manifestPath),
      []
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('the CLI captures through the actual entry point', (t) => {
  const sevenZip = probeSevenZip()
  if (!sevenZip) {
    t.skip('7-Zip unavailable on this host')
    return
  }
  const root = mkdtempSync(join(tmpdir(), 'capture-cli-'))
  try {
    const installer = makeInstaller(root, sevenZip)
    const manifestPath = join(root, 'payload.manifest.txt')
    const run = spawnSync(
      process.execPath,
      [
        'node_modules/tsx/dist/cli.mjs',
        'scripts/capture-payload-manifest.ts',
        '--installer',
        installer,
        '--out-dir',
        join(root, 'capture'),
        '--manifest',
        manifestPath,
        '--sevenzip',
        sevenZip,
        '--build-manifest',
        buildManifestFor(root, installer)
      ],
      { encoding: 'utf8' }
    )
    assert.equal(run.status, 0, run.stderr)
    assert.match(run.stdout, /nested layout/)
    assert.ok(existsSync(manifestPath))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

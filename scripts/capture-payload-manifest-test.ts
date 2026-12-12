/**
 * Fixtures for the independent payload-manifest capture.
 *
 * The manifest is only trustworthy when it comes from extracting the shipped archive:
 * these cases prove the capture refuses unverified bytes and reused directories, that a
 * matching extraction compares clean against the source tree, and that a deliberately
 * different payload is caught. Archive cases need a real 7-Zip and skip without one.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { capturePayloadManifest, parseSevenZipListing } from './capture-payload-manifest'
import { payloadManifestProblems } from './lib/payload-identity'

const sha256 = (bytes: Buffer | string): string => createHash('sha256').update(bytes).digest('hex')

const probeSevenZip = (): string | undefined => {
  const candidates = ['7z', 'D:\\Program Files\\7-Zip\\7z.exe', 'C:\\Program Files\\7-Zip\\7z.exe']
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

test('listing parser keeps member paths and the archive record', () => {
  const text = [
    'Path = C:\\build\\EnvHarbor-Community-Portable-4.21.2.exe',
    'Type = 7z',
    '',
    'Path = EnvHarbor.exe',
    'Size = 123',
    '',
    'Path = resources\\app.asar',
    'Size = 456',
    ''
  ].join('\n')
  assert.deepEqual(parseSevenZipListing(text), [
    'C:\\build\\EnvHarbor-Community-Portable-4.21.2.exe',
    'EnvHarbor.exe',
    'resources\\app.asar'
  ])
})

test('capture refuses installer bytes that do not match the build manifest', () => {
  const root = mkdtempSync(join(tmpdir(), 'capture-mismatch-'))
  try {
    const installer = join(root, 'EnvHarbor-Community-Portable-4.21.2.exe')
    writeFileSync(installer, 'portable-bytes')
    const buildManifest = join(root, 'SHA256SUMS.txt')
    writeFileSync(buildManifest, `${'0'.repeat(64)}  EnvHarbor-Community-Portable-4.21.2.exe\n`)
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

test('capture from a matching archive compares clean, and a different payload is refused', (t) => {
  const sevenZip = probeSevenZip()
  if (!sevenZip) {
    t.skip('7-Zip unavailable on this host')
    return
  }
  const root = mkdtempSync(join(tmpdir(), 'capture-positive-'))
  try {
    const payload = join(root, 'payload-src')
    write(join(payload, 'EnvHarbor.exe'), 'exe-bytes')
    write(join(payload, 'resources/app.asar'), 'asar-bytes')
    const installer = join(root, 'EnvHarbor-Community-Portable-4.21.2.exe')
    const created = spawnSync(sevenZip, ['a', '-tzip', installer, '.'], {
      cwd: payload,
      encoding: 'utf8'
    })
    assert.equal(created.status, 0, created.stderr)

    const buildManifest = join(root, 'SHA256SUMS.txt')
    writeFileSync(buildManifest, `${sha256(readFileSync(installer))}  EnvHarbor-Community-Portable-4.21.2.exe\n`)

    const manifestPath = join(root, 'payload.manifest.txt')
    const captured = capturePayloadManifest({
      installer,
      outDir: join(root, 'extracted'),
      manifestPath,
      sevenZip,
      buildManifest
    })
    assert.ok(captured.files >= 2)
    assert.deepEqual(payloadManifestProblems(payload, manifestPath), [])

    // A deliberately different payload must not compare clean.
    write(join(payload, 'resources/app.asar'), 'tampered-bytes')
    write(join(payload, 'resources/extra.dll'), 'extra')
    const problems = payloadManifestProblems(payload, manifestPath)
    assert.ok(problems.some((p) => p.includes('differs from the verified payload')), problems.join(' | '))
    assert.ok(problems.some((p) => p.includes('does not list')), problems.join(' | '))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

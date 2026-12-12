import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'

import {
  EVIDENCE_ASSETS,
  LIBVIPS_SOURCE,
  NATIVE_SOURCE,
  distributionChecksumAssets,
  inspectStage,
  retainedAssetNames
} from './release-format-policy.mjs'
import { stageCandidate } from './release-candidate-stage.mjs'

const VERSION = '4.21.2'
const SETUP = `EnvHarbor-Community-Setup-${VERSION}.exe`
const PORTABLE = `EnvHarbor-Community-Portable-${VERSION}.exe`
const ZIP = `EnvHarbor-Community-${VERSION}-win64-portable.zip`
const MAC_ARM64_DMG = `EnvHarbor-Community-${VERSION}-mac-arm64.dmg`
const MAC_ARM64_ZIP = `EnvHarbor-Community-${VERSION}-mac-arm64.zip`
const MAC_X64_DMG = `EnvHarbor-Community-${VERSION}-mac-x64.dmg`
const MAC_X64_ZIP = `EnvHarbor-Community-${VERSION}-mac-x64.zip`
const DEB = `EnvHarbor-Community-${VERSION}-linux-x64.deb`
const RPM = `EnvHarbor-Community-${VERSION}-linux-x64.rpm`
const APPIMAGE = `EnvHarbor-Community-${VERSION}-linux-x64.AppImage`
const sha256 = (buffer: Buffer) => createHash('sha256').update(buffer).digest('hex')

type Fixture = {
  root: string
  build: string
  cleanup: () => void
}

const evidenceBytes = (name: string) => Buffer.from(`evidence:${name}`)

/** A directory shaped exactly like the real build output, including the files the builder needs. */
const makeBuild = (mutate?: (files: Map<string, Buffer>) => void): Fixture => {
  const root = mkdtempSync(join(tmpdir(), 'envharbor-stage-'))
  const build = join(root, 'release-community')
  mkdirSync(join(build, 'win-unpacked', 'resources'), { recursive: true })
  const files = new Map<string, Buffer>([
    ['.envforge-build-output', Buffer.from('owned by run-community-release.mjs\n')],
    [join('win-unpacked', 'resources', 'app.asar'), Buffer.from('packed-application')],
    ['win-unpacked/EnvHarbor.exe', Buffer.from('packed-binary')],
    [SETUP, Buffer.from('setup-bytes')],
    [PORTABLE, Buffer.from('portable-bytes')],
    [ZIP, Buffer.from('portable-zip-bytes')],
    [MAC_ARM64_DMG, Buffer.from('mac-arm64-dmg-bytes')],
    [MAC_ARM64_ZIP, Buffer.from('mac-arm64-zip-bytes')],
    [MAC_X64_DMG, Buffer.from('mac-x64-dmg-bytes')],
    [MAC_X64_ZIP, Buffer.from('mac-x64-zip-bytes')],
    [DEB, Buffer.from('deb-bytes')],
    [RPM, Buffer.from('rpm-bytes')],
    [APPIMAGE, Buffer.from('appimage-bytes')],
    [LIBVIPS_SOURCE, Buffer.from('libvips-source-bytes')],
    [NATIVE_SOURCE, Buffer.from('native-source-bytes')],
    ...EVIDENCE_ASSETS.filter((name) => name !== 'SHA256SUMS.txt').map((name) => [name, evidenceBytes(name)] as [string, Buffer])
  ])
  // The internal complete checksum list covers the held portable too: it is build evidence.
  files.set('SHA256SUMS.txt', Buffer.from(`${sha256(Buffer.from('setup-bytes'))} *${SETUP}\n${sha256(Buffer.from('portable-bytes'))} *${PORTABLE}\n`))
  mutate?.(files)
  for (const [name, bytes] of files) {
    const target = join(build, name)
    mkdirSync(join(target, '..'), { recursive: true })
    writeFileSync(target, bytes)
  }
  return { root, build, cleanup: () => rmSync(root, { recursive: true, force: true }) }
}

const treeManifest = (dir: string) => {
  const entries: string[] = []
  const walk = (current: string) => {
    for (const name of readdirSync(current)) {
      const path = join(current, name)
      const stat = statSync(path)
      if (stat.isDirectory()) walk(path)
      else entries.push(`${sha256(readFileSync(path))} ${path.slice(dir.length + 1).split('\\').join('/')}`)
    }
  }
  walk(dir)
  entries.sort()
  return entries
}

const stage = (fixture: Fixture, stageDir = join(fixture.root, 'release-stage'), evidenceDir = join(fixture.root, 'release-stage-evidence')) =>
  stageCandidate({ version: VERSION, sourceDir: fixture.build, stageDir, evidenceDir })

test('stages exactly the retained set and leaves the build directory untouched', () => {
  const fixture = makeBuild()
  try {
    const before = treeManifest(fixture.build)
    const stageDir = join(fixture.root, 'release-stage')
    const evidenceDir = join(fixture.root, 'release-stage-evidence')
    const result = stage(fixture, stageDir, evidenceDir)
    assert.deepEqual(result.problems, [])
    assert.equal(result.ok, true)
    assert.deepEqual(treeManifest(fixture.build), before, 'the raw build output must not change')

    assert.deepEqual(readdirSync(stageDir).sort(), [...retainedAssetNames(VERSION)].sort())
    assert.equal(readdirSync(stageDir).includes(PORTABLE), false, 'the held self-extracting portable stays out')
    assert.equal(readdirSync(stageDir).includes(APPIMAGE), false, 'the held AppImage stays out')
    assert.equal(readdirSync(stageDir).includes(ZIP), true, 'the extractable ZIP is the qualified standalone form')
    assert.equal(readdirSync(stageDir).includes('.envforge-build-output'), false)
    assert.equal(readdirSync(stageDir).includes('win-unpacked'), false)
    // Evidence records are never release attachments under the compact asset contract.
    for (const name of EVIDENCE_ASSETS) {
      if (name === 'SHA256SUMS.txt') continue
      assert.equal(readdirSync(stageDir).includes(name), false, `${name} must not be staged as an attachment`)
    }

    // The distribution checksum list covers the publishable binaries and sources only.
    const sums = readFileSync(join(stageDir, 'SHA256SUMS.txt'), 'utf8').trim().split('\n')
    const listed = sums.map((line) => line.replace(/^[0-9a-f]{64} \*/, ''))
    assert.deepEqual(listed.sort(), [...distributionChecksumAssets(VERSION)].sort())
    assert.equal(listed.includes(PORTABLE), false)
    assert.equal(listed.includes(APPIMAGE), false)
    assert.equal(listed.includes('SHA256SUMS.txt'), false)
    assert.equal(sums.find((line) => line.endsWith(`*${SETUP}`)), `${sha256(Buffer.from('setup-bytes'))} *${SETUP}`)
    assert.equal(inspectStage(stageDir, VERSION).ok, true)

    assert.deepEqual(readdirSync(evidenceDir).sort(), [...EVIDENCE_ASSETS].sort())
    for (const name of readdirSync(evidenceDir)) {
      assert.equal(name.endsWith('.exe') || name.endsWith('.zip') || name.endsWith('.tar.gz') || name.endsWith('.dmg') || name.endsWith('.deb') || name.endsWith('.rpm'), false, `${name} is not text evidence`)
    }
    assert.equal(readFileSync(join(evidenceDir, 'SHA256SUMS.txt'), 'utf8'), readFileSync(join(stageDir, 'SHA256SUMS.txt'), 'utf8'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a build output that is missing a retained asset', () => {
  const fixture = makeBuild((files) => files.delete(LIBVIPS_SOURCE))
  try {
    const result = stage(fixture)
    assert.equal(result.ok, false)
    assert.ok(result.problems.includes(`source_asset_missing:${LIBVIPS_SOURCE}`))
  } finally {
    fixture.cleanup()
  }
})

test('refuses an empty retained asset', () => {
  const fixture = makeBuild((files) => files.set(SETUP, Buffer.alloc(0)))
  try {
    const result = stage(fixture)
    assert.equal(result.ok, false)
    assert.ok(result.problems.includes(`source_asset_empty:${SETUP}`))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a symbolic link instead of following it', (t) => {
  const fixture = makeBuild()
  try {
    const target = join(fixture.root, 'outside-evidence.md')
    writeFileSync(target, 'outside')
    try {
      rmSync(join(fixture.build, 'LICENSE'))
      symlinkSync(target, join(fixture.build, 'LICENSE'))
    } catch {
      t.skip('this platform does not allow creating symbolic links without elevation')
      return
    }
    const result = stage(fixture)
    assert.equal(result.ok, false)
    assert.ok(result.problems.includes('source_asset_is_link:LICENSE'))
  } finally {
    fixture.cleanup()
  }
})

test('refuses to stage into a non-empty directory', () => {
  const fixture = makeBuild()
  try {
    const stageDir = join(fixture.root, 'release-stage')
    mkdirSync(stageDir)
    writeFileSync(join(stageDir, 'stale.exe'), 'stale')
    const result = stage(fixture)
    assert.equal(result.ok, false)
    assert.ok(result.problems.some((problem: string) => problem.startsWith('stage_not_empty:')))
  } finally {
    fixture.cleanup()
  }
})

test('the stage check rejects extra, missing and unlisted assets', () => {
  const fixture = makeBuild()
  try {
    const stageDir = join(fixture.root, 'release-stage')
    assert.equal(stage(fixture, stageDir, join(fixture.root, 'release-stage-evidence')).ok, true)

    writeFileSync(join(stageDir, 'notes-extra.txt'), 'extra')
    assert.ok(inspectStage(stageDir, VERSION).problems.includes('stage_asset_unexpected:notes-extra.txt'))
    rmSync(join(stageDir, 'notes-extra.txt'))

    rmSync(join(stageDir, SETUP))
    assert.ok(inspectStage(stageDir, VERSION).problems.includes(`stage_asset_missing:${SETUP}`))
  } finally {
    fixture.cleanup()
  }
})

test('the stage check rejects held formats, stale checksums and self-listing', () => {
  const fixture = makeBuild()
  try {
    const stageDir = join(fixture.root, 'release-stage')
    assert.equal(stage(fixture, stageDir, join(fixture.root, 'release-stage-evidence')).ok, true)

    writeFileSync(join(stageDir, PORTABLE), 'portable')
    assert.ok(inspectStage(stageDir, VERSION).problems.includes('stage_format_not_retained:win-portable-exe'))
    rmSync(join(stageDir, PORTABLE))

    writeFileSync(join(stageDir, APPIMAGE), 'appimage')
    assert.ok(inspectStage(stageDir, VERSION).problems.includes('stage_format_not_retained:linux-x64-appimage'))
    rmSync(join(stageDir, APPIMAGE))

    const original = readFileSync(join(stageDir, 'SHA256SUMS.txt'), 'utf8')
    writeFileSync(join(stageDir, 'SHA256SUMS.txt'), `${original}${sha256(Buffer.from('x'))} *${PORTABLE}\n`)
    const stale = inspectStage(stageDir, VERSION).problems
    assert.ok(stale.includes(`stage_checksum_not_released:${PORTABLE}`))

    writeFileSync(join(stageDir, 'SHA256SUMS.txt'), `${original}${'0'.repeat(64)} *SHA256SUMS.txt\n`)
    assert.ok(inspectStage(stageDir, VERSION).problems.includes('stage_checksum_lists_itself'))

    writeFileSync(join(stageDir, 'SHA256SUMS.txt'), original.replace(/^[0-9a-f]{64}/, '0'.repeat(64)))
    assert.ok(inspectStage(stageDir, VERSION).problems.some((problem: string) => problem.startsWith('stage_checksum_mismatch:')))
  } finally {
    fixture.cleanup()
  }
})

test('the stage check rejects a duplicated checksum line and tampered bytes', () => {
  const fixture = makeBuild()
  try {
    const stageDir = join(fixture.root, 'release-stage')
    assert.equal(stage(fixture, stageDir, join(fixture.root, 'release-stage-evidence')).ok, true)

    const original = readFileSync(join(stageDir, 'SHA256SUMS.txt'), 'utf8')
    const firstLine = original.split('\n')[0]
    writeFileSync(join(stageDir, 'SHA256SUMS.txt'), `${original}${firstLine}\n`)
    assert.ok(
      inspectStage(stageDir, VERSION).problems.some((problem: string) => problem.startsWith('stage_checksum_duplicate:')),
      'a checksum listed twice must be refused'
    )
    writeFileSync(join(stageDir, 'SHA256SUMS.txt'), original)

    writeFileSync(join(stageDir, SETUP), Buffer.from('tampered-setup'))
    assert.ok(inspectStage(stageDir, VERSION).problems.includes(`stage_checksum_mismatch:${SETUP}`))
  } finally {
    fixture.cleanup()
  }
})

const splitPlatformDirs = (fixture: Fixture) => {
  const groups: Record<string, string[]> = {
    windows: [SETUP, ZIP, LIBVIPS_SOURCE, NATIVE_SOURCE, ...EVIDENCE_ASSETS.filter((name) => name !== 'SHA256SUMS.txt')],
    'macos-arm64': [MAC_ARM64_DMG, MAC_ARM64_ZIP],
    'macos-x64': [MAC_X64_DMG, MAC_X64_ZIP],
    linux: [DEB, RPM]
  }
  const dirs: Record<string, string> = {}
  for (const [platform, names] of Object.entries(groups)) {
    const dir = join(fixture.root, `artifact-${platform}`)
    mkdirSync(dir, { recursive: true })
    for (const name of names) writeFileSync(join(dir, name), readFileSync(join(fixture.build, name)))
    dirs[platform] = dir
  }
  return dirs
}

test('assembles the stage from four per-platform source directories', () => {
  const fixture = makeBuild()
  try {
    const dirs = splitPlatformDirs(fixture)
    const result = stageCandidate({
      version: VERSION,
      sourceDirs: Object.values(dirs),
      stageDir: join(fixture.root, 'release-stage'),
      evidenceDir: join(fixture.root, 'release-stage-evidence')
    })
    assert.equal(result.ok, true, result.problems.join(', '))
    assert.deepEqual(result.staged.sort(), [...retainedAssetNames(VERSION)].sort())
  } finally {
    fixture.cleanup()
  }
})

test('refuses a missing platform and an asset duplicated across sources', () => {
  const fixture = makeBuild()
  try {
    const dirs = splitPlatformDirs(fixture)
    rmSync(join(dirs.linux, RPM))
    const missing = stageCandidate({
      version: VERSION,
      sourceDirs: Object.values(dirs),
      stageDir: join(fixture.root, 'release-stage'),
      evidenceDir: join(fixture.root, 'release-stage-evidence')
    })
    assert.equal(missing.ok, false)
    assert.ok(missing.problems.includes(`source_asset_missing:${RPM}`), 'a missing platform asset must refuse the stage')

    writeFileSync(join(dirs.linux, RPM), Buffer.from('rpm-bytes'))
    writeFileSync(join(dirs['macos-arm64'], SETUP), Buffer.from('setup-bytes'))
    const duplicated = stageCandidate({
      version: VERSION,
      sourceDirs: Object.values(dirs),
      stageDir: join(fixture.root, 'release-stage-2'),
      evidenceDir: join(fixture.root, 'release-stage-evidence-2')
    })
    assert.equal(duplicated.ok, false)
    assert.ok(duplicated.problems.includes(`source_asset_duplicate:${SETUP}`))
  } finally {
    fixture.cleanup()
  }
})

test('refuses a missing macOS platform source', () => {
  const fixture = makeBuild()
  try {
    const dirs = splitPlatformDirs(fixture)
    rmSync(join(dirs['macos-x64'], MAC_X64_DMG))
    const missing = stageCandidate({
      version: VERSION,
      sourceDirs: Object.values(dirs),
      stageDir: join(fixture.root, 'release-stage'),
      evidenceDir: join(fixture.root, 'release-stage-evidence')
    })
    assert.equal(missing.ok, false)
    assert.ok(missing.problems.includes(`source_asset_missing:${MAC_X64_DMG}`), 'a missing macOS asset must refuse the stage')
  } finally {
    fixture.cleanup()
  }
})

test('the staging CLI assembles a multi-source stage and refuses a broken one', () => {
  const fixture = makeBuild()
  try {
    const dirs = splitPlatformDirs(fixture)
    const cli = resolve('scripts/release-candidate-stage.mjs')
    const args = [
      cli,
      '--version', VERSION,
      '--source', dirs.windows,
      '--source', dirs['macos-arm64'],
      '--source', dirs['macos-x64'],
      '--source', dirs.linux,
      '--stage', join(fixture.root, 'release-stage'),
      '--evidence-stage', join(fixture.root, 'release-stage-evidence')
    ]
    const ok = spawnSync(process.execPath, args, { encoding: 'utf8' })
    assert.equal(ok.status, 0, ok.stderr)
    assert.ok(ok.stdout.includes(`staged ${SETUP}`))
    assert.ok(ok.stdout.includes(`staged ${DEB}`))
    assert.equal(inspectStage(join(fixture.root, 'release-stage'), VERSION).ok, true)

    rmSync(join(dirs.linux, DEB))
    const badArgs = args.map((arg) => arg.replace('release-stage-evidence', 'release-stage-evidence-bad').replace(/release-stage$/, 'release-stage-bad'))
    const bad = spawnSync(process.execPath, badArgs, { encoding: 'utf8' })
    assert.equal(bad.status, 1)
    assert.match(bad.stderr, new RegExp(`source_asset_missing:${DEB.replace(/\./g, '\\.')}`))
  } finally {
    fixture.cleanup()
  }
})

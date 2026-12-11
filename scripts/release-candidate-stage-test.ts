import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
    assert.equal(readdirSync(stageDir).includes(PORTABLE), false)
    assert.equal(readdirSync(stageDir).includes(ZIP), false)
    assert.equal(readdirSync(stageDir).includes('.envforge-build-output'), false)
    assert.equal(readdirSync(stageDir).includes('win-unpacked'), false)

    // The distribution checksum list covers the retained binaries and sources only.
    const sums = readFileSync(join(stageDir, 'SHA256SUMS.txt'), 'utf8').trim().split('\n')
    const listed = sums.map((line) => line.replace(/^[0-9a-f]{64} \*/, ''))
    assert.deepEqual(listed.sort(), [...distributionChecksumAssets(VERSION)].sort())
    assert.equal(listed.includes(PORTABLE), false)
    assert.equal(listed.includes('SHA256SUMS.txt'), false)
    assert.equal(sums.find((line) => line.endsWith(`*${SETUP}`)), `${sha256(Buffer.from('setup-bytes'))} *${SETUP}`)
    assert.equal(inspectStage(stageDir, VERSION).ok, true)

    assert.deepEqual(readdirSync(evidenceDir).sort(), [...EVIDENCE_ASSETS].sort())
    for (const name of readdirSync(evidenceDir)) {
      assert.equal(name.endsWith('.exe') || name.endsWith('.zip') || name.endsWith('.tar.gz'), false, `${name} is not text evidence`)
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

    rmSync(join(stageDir, LICENSE_NAME))
    assert.ok(inspectStage(stageDir, VERSION).problems.includes(`stage_asset_missing:${LICENSE_NAME}`))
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
    assert.ok(inspectStage(stageDir, VERSION).problems.includes('stage_format_not_retained:portable-exe'))
    rmSync(join(stageDir, PORTABLE))

    writeFileSync(join(stageDir, ZIP), 'zip')
    assert.ok(inspectStage(stageDir, VERSION).problems.includes('stage_format_not_retained:zip'))
    rmSync(join(stageDir, ZIP))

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

const LICENSE_NAME = 'LICENSE'

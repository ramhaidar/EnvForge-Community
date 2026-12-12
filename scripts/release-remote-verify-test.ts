/**
 * Fixtures for the writer's remote-asset verification.
 *
 * The checksum file is not listed inside itself, so it must be verified from its own
 * staged bytes; every other asset must match manifest, staged bytes and remote digest.
 * These cases are the executable form of that contract, including the modified-sums
 * and wrong-binary-digest failures.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'

import { CHECKSUM_FILE, publicAssetNames } from './release-format-policy.mjs'
import { verifyRemoteAssets } from './release-remote-verify.mjs'

const VERSION = '4.21.2'
const SETUP = `EnvHarbor-Community-Setup-${VERSION}.exe`
const DEB = `EnvHarbor-Community-${VERSION}-linux-x64.deb`
const RPM = `EnvHarbor-Community-${VERSION}-linux-x64.rpm`
const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

type Fixture = {
  stageDir: string
  remote: { name: string; size: number; digest: string }[]
  cleanup: () => void
}

const makeStage = (): Fixture => {
  const root = mkdtempSync(join(tmpdir(), 'envharbor-remote-verify-'))
  const stageDir = join(root, 'stage')
  mkdirSync(stageDir, { recursive: true })
  const names = publicAssetNames(VERSION).filter((name) => name !== CHECKSUM_FILE)
  const manifestLines: string[] = []
  const remote: Fixture['remote'] = []
  for (const name of names) {
    const bytes = Buffer.from(`TEST ONLY bytes ${name}`)
    writeFileSync(join(stageDir, name), bytes)
    const digest = sha256(bytes)
    manifestLines.push(`${digest} *${name}`)
    remote.push({ name, size: bytes.length, digest: `sha256:${digest}` })
  }
  const sums = Buffer.from(`${manifestLines.join('\n')}\n`)
  writeFileSync(join(stageDir, CHECKSUM_FILE), sums)
  remote.push({ name: CHECKSUM_FILE, size: sums.length, digest: `sha256:${sha256(sums)}` })
  return { stageDir, remote, cleanup: () => rmSync(root, { recursive: true, force: true }) }
}

const verify = (fixture: Fixture, remote = fixture.remote) =>
  verifyRemoteAssets({ stageDir: fixture.stageDir, version: VERSION, remoteAssets: remote })

test('the exact remote set verifies, including the checksum file against its own bytes', () => {
  const fixture = makeStage()
  try {
    const result = verify(fixture)
    assert.equal(result.ok, true, result.problems.join(', '))
  } finally {
    fixture.cleanup()
  }
})

test('a modified checksum file fails even though every listed digest still matches', () => {
  const fixture = makeStage()
  try {
    const sumsPath = join(fixture.stageDir, CHECKSUM_FILE)
    writeFileSync(sumsPath, Buffer.concat([readFileSync(sumsPath), Buffer.from('\n')]))
    const result = verify(fixture)
    assert.equal(result.ok, false)
    assert.ok(result.problems.includes(`remote_asset_digest_mismatch:${CHECKSUM_FILE}`))
  } finally {
    fixture.cleanup()
  }
})

test('a wrong binary digest is refused', () => {
  const fixture = makeStage()
  try {
    const remote = fixture.remote.map((asset) =>
      asset.name === SETUP ? { ...asset, digest: `sha256:${'0'.repeat(64)}` } : asset
    )
    const result = verify(fixture, remote)
    assert.equal(result.ok, false)
    assert.ok(result.problems.includes(`remote_asset_digest_mismatch:${SETUP}`))
  } finally {
    fixture.cleanup()
  }
})

test('a missing remote asset is refused', () => {
  const fixture = makeStage()
  try {
    const result = verify(fixture, fixture.remote.filter((asset) => asset.name !== RPM))
    assert.equal(result.ok, false)
    assert.ok(result.problems.includes(`remote_asset_missing:${RPM}`))
  } finally {
    fixture.cleanup()
  }
})

test('an extra remote asset is refused', () => {
  const fixture = makeStage()
  try {
    const extra = { name: 'LICENSE', size: 4, digest: `sha256:${sha256(Buffer.from('x'))}` }
    const result = verify(fixture, [...fixture.remote, extra])
    assert.equal(result.ok, false)
    assert.ok(result.problems.includes('remote_asset_unexpected:LICENSE'))
  } finally {
    fixture.cleanup()
  }
})

test('a duplicated remote asset is refused', () => {
  const fixture = makeStage()
  try {
    const deb = fixture.remote.find((asset) => asset.name === DEB)!
    const result = verify(fixture, [...fixture.remote, deb])
    assert.equal(result.ok, false)
    assert.ok(result.problems.includes(`remote_asset_duplicate:${DEB}`))
  } finally {
    fixture.cleanup()
  }
})

test('a manifest that lists itself is refused', () => {
  const fixture = makeStage()
  try {
    const sumsPath = join(fixture.stageDir, CHECKSUM_FILE)
    const original = readFileSync(sumsPath, 'utf8')
    writeFileSync(sumsPath, `${original}${'0'.repeat(64)} *${CHECKSUM_FILE}\n`)
    const result = verify(fixture)
    assert.equal(result.ok, false)
    assert.ok(result.problems.includes('manifest_lists_itself'))
  } finally {
    fixture.cleanup()
  }
})

test('tampered staged bytes are refused even when the remote matches the manifest', () => {
  const fixture = makeStage()
  try {
    writeFileSync(join(fixture.stageDir, SETUP), Buffer.from('tampered'))
    const result = verify(fixture)
    assert.equal(result.ok, false)
    assert.ok(result.problems.includes(`staged_digest_mismatch:${SETUP}`))
  } finally {
    fixture.cleanup()
  }
})

test('the CLI exits 0 for a matching set and 1 for a mismatched one', () => {
  const fixture = makeStage()
  try {
    const cli = resolve('scripts/release-remote-verify.mjs')
    const remotePath = join(fixture.stageDir, '..', 'remote.json')
    writeFileSync(remotePath, JSON.stringify(fixture.remote))
    const run = (remoteFile: string) =>
      spawnSync(process.execPath, [cli, '--stage', fixture.stageDir, '--version', VERSION, '--remote-assets', remoteFile], {
        encoding: 'utf8'
      })
    const ok = run(remotePath)
    assert.equal(ok.status, 0, ok.stderr)
    assert.match(ok.stdout, /remote asset set verified \(11 assets\)/)

    const broken = fixture.remote.map((asset) =>
      asset.name === DEB ? { ...asset, size: asset.size + 1 } : asset
    )
    writeFileSync(remotePath, JSON.stringify(broken))
    const bad = run(remotePath)
    assert.equal(bad.status, 1)
    assert.match(bad.stderr, new RegExp(`remote_asset_size_mismatch:${DEB.replace(/\./g, '\\.')}`))
  } finally {
    fixture.cleanup()
  }
})

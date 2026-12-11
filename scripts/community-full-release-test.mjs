import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { runFullRelease, RUST_CAPTURE_TOOLCHAIN } from './run-community-release.mjs'

const bundleName = 'EnvHarbor-Community-native-source-8.18.7.tar.gz'
function fixture(t, failAt = '', options = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'envforge-release-sequence-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const calls = []
  const execute = (command, args, opts) => {
    const script = args.find(a => a.startsWith('scripts/'))?.replace('scripts/', '') ?? command
    calls.push({ script, args, env: opts.env })
    if (script === failAt) return { status: 1 }
    const cache = args.find(a => a.startsWith('--cache='))?.slice('--cache='.length)
    if (script === 'capture-rust-vendor.ts') {
      mkdirSync(path.join(cache, 'rust-vendor'))
      writeFileSync(path.join(cache, 'Cargo.lock'), 'fixture only')
      writeFileSync(path.join(cache, 'rust-toolchain.txt'), `rustc ${options.wrongToolchain ? '0.0.0' : RUST_CAPTURE_TOOLCHAIN} (fixture)\n`)
    }
    if (script === 'prepare-native-source.ts') {
      const out = args.find(a => a.startsWith('--out=')).slice('--out='.length)
      mkdirSync(out)
      if (!options.missingBundle) writeFileSync(path.join(out, bundleName), 'fixture bundle')
    }
    if (script === 'run-community-build.mjs') {
      const out = path.join(root, 'release-community')
      mkdirSync(out)
      writeFileSync(path.join(out, '.envforge-build-output'), 'fixture marker')
      if (options.existingBundle) writeFileSync(path.join(out, bundleName), 'do not replace')
    }
    return { status: 0 }
  }
  return { root, calls, execute }
}
const names = f => f.calls.map(c => c.script)

test('full release runs the same ordered source capture, packaging and strict validation sequence', t => {
  const f = fixture(t)
  const result = runFullRelease(f)
  assert.deepEqual(names(f), ['prepare-release-output.ts', 'provision-native-source.ts', 'provision-native-source.ts', 'rustup', 'capture-rust-vendor.ts', 'prepare-native-source.ts', 'run-community-build.mjs', 'community-release-artifacts.ts'])
  assert.ok(f.calls[0].args.includes('--require-empty'))
  assert.ok(f.calls[1].args.some(a => a.startsWith('--cache=')))
  assert.ok(f.calls[2].args.includes('--offline'))
  assert.equal(f.calls[4].env.RUSTUP_TOOLCHAIN, RUST_CAPTURE_TOOLCHAIN)
  assert.ok(f.calls[5].args.includes('--no-provision'))
  assert.ok(f.calls[5].args.some(a => a.startsWith('--cargo-lock=')))
  assert.equal(readFileSync(result.bundle, 'utf8'), 'fixture bundle')
  assert.equal(f.calls[6].env.CSC_IDENTITY_AUTO_DISCOVERY, 'false')
})

test('prepare-only captures and validates sources without any binary build or release-output mutation', t => {
  const f = fixture(t)
  const result = runFullRelease({ ...f, prepareOnly: true })
  assert.ok(existsSync(result.bundle))
  assert.ok(!existsSync(path.join(f.root, 'release-community')))
  assert.ok(!names(f).includes('run-community-build.mjs'))
  assert.ok(!names(f).includes('community-release-artifacts.ts'))
})

for (const stage of ['prepare-release-output.ts', 'provision-native-source.ts', 'rustup', 'capture-rust-vendor.ts', 'prepare-native-source.ts']) {
  test(`failure at ${stage} stops before packaging`, t => {
    const f = fixture(t, stage)
    assert.throws(() => runFullRelease(f), /failed/)
    assert.ok(!names(f).includes('run-community-build.mjs'))
    assert.ok(!names(f).includes('community-release-artifacts.ts'))
    assert.ok(!existsSync(path.join(f.root, 'release-community')))
  })
}
test('wrong capture toolchain fails before packaging', t => {
  const f = fixture(t, '', { wrongToolchain: true })
  assert.throws(() => runFullRelease(f), /Unexpected capture toolchain/)
  assert.ok(!names(f).includes('run-community-build.mjs'))
})
test('missing prepared source bundle fails before packaging', t => {
  const f = fixture(t, '', { missingBundle: true })
  assert.throws(() => runFullRelease(f), /did not produce/)
  assert.ok(!names(f).includes('run-community-build.mjs'))
})
test('a pre-existing destination bundle is not silently overwritten', t => {
  const f = fixture(t, '', { existingBundle: true })
  assert.throws(() => runFullRelease(f), /EEXIST/)
  assert.equal(readFileSync(path.join(f.root, 'release-community', bundleName), 'utf8'), 'do not replace')
  assert.ok(!names(f).includes('community-release-artifacts.ts'))
})
test('strict validation failure is propagated', t => {
  const f = fixture(t, 'community-release-artifacts.ts')
  assert.throws(() => runFullRelease(f), /community-release-artifacts\.ts.*failed/)
})

/**
 * Regression tests for the local site list (`host.json`) after the RSA scheme was
 * removed. The old code encrypted the file with a private key that shipped in the
 * client; the new code stores plain JSON with a SHA-256 checksum and must never lose
 * a user's data when it meets a file it cannot read.
 */
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const workDir = mkdtempSync(join(tmpdir(), 'envforge-host-store-'))
;(globalThis as any).Server = { BaseDir: workDir }

const hostPath = join(workDir, 'host.json')
const backupPath = join(workDir, 'host.back.json')

const store = await import('../src/fork/module/Host/HostFile')

const sampleHosts = [
  { name: 'demo.local', root: 'D:/sites/demo', port: 80, ssl: false },
  { name: 'api.local', root: 'D:/sites/api', port: 8080, ssl: true, type: 'node' }
]

test.after(() => {
  rmSync(workDir, { recursive: true, force: true })
})

test('saveHostList writes a versioned envelope with a 64-hex checksum', async () => {
  rmSync(hostPath, { force: true })
  await store.saveHostList(JSON.parse(JSON.stringify(sampleHosts)))
  const raw = readFileSync(hostPath, 'utf8')
  const envelope = JSON.parse(raw)
  assert.equal(envelope.version, store.HOST_STORE_VERSION)
  assert.equal(envelope.version, 2)
  assert.match(envelope.sha256, /^[0-9a-f]{64}$/)
  assert.equal(envelope.hosts.length, 2)
  assert.equal(envelope.hosts[0].type, 'php', 'missing type defaults to php')
  assert.equal(envelope.hosts[1].type, 'node', 'explicit type is preserved')
})

test('fetchHostList returns exactly what was saved', async () => {
  const loaded = await store.fetchHostList()
  assert.equal(loaded.length, 2)
  assert.deepEqual(
    loaded.map((h: any) => h.name),
    ['demo.local', 'api.local']
  )
  assert.equal(loaded[1].port, 8080)
})

test('a plain JSON array from an older build is still readable', async () => {
  writeFileSync(hostPath, JSON.stringify(sampleHosts))
  const loaded = await store.fetchHostList()
  assert.equal(loaded.length, 2)
  assert.equal(loaded[0].name, 'demo.local')
})

test('a tampered host list is rejected and preserved as host.back.json', async () => {
  await store.saveHostList(JSON.parse(JSON.stringify(sampleHosts)))
  const envelope = JSON.parse(readFileSync(hostPath, 'utf8'))
  envelope.hosts[0].root = 'D:/somewhere/else'
  writeFileSync(hostPath, JSON.stringify(envelope))
  rmSync(backupPath, { force: true })

  await assert.rejects(() => store.fetchHostList(), /integrity check/)
  assert.ok(existsSync(backupPath), 'the tampered file must be preserved')
  assert.match(readFileSync(backupPath, 'utf8'), /somewhere\/else|somewhere.else/)
})

test('an encrypted file from a build that shipped the key is preserved, not lost', async () => {
  const legacyBlob = 'Zm9vYmFyLWxlZ2FjeS1lbmNyeXB0ZWQtaG9zdC1saXN0'
  writeFileSync(hostPath, legacyBlob)
  rmSync(backupPath, { force: true })

  await assert.rejects(() => store.fetchHostList(), /was preserved as host\.back\.json/)
  assert.equal(readFileSync(backupPath, 'utf8'), legacyBlob)
})

test('an unrecognised JSON document is preserved, not guessed at', async () => {
  writeFileSync(hostPath, JSON.stringify({ version: 99, hosts: [] }))
  rmSync(backupPath, { force: true })
  await assert.rejects(() => store.fetchHostList(), /Unrecognised host\.json format/)
  assert.ok(existsSync(backupPath))
})

test('an empty or missing file yields an empty list', async () => {
  rmSync(hostPath, { force: true })
  assert.deepEqual(await store.fetchHostList(), [])
  writeFileSync(hostPath, '   ')
  assert.deepEqual(await store.fetchHostList(), [])
})

test('no RSA key material remains in the host store source', () => {
  const source = readFileSync(join('src/fork/module/Host/HostFile.ts'), 'utf8')
  assert.doesNotMatch(source, /BEGIN (RSA )?PRIVATE KEY/)
  assert.doesNotMatch(source, /BEGIN PUBLIC KEY/)
  assert.doesNotMatch(source, /require\(['"]node-rsa['"]\)/)
  assert.doesNotMatch(source, /from ['"]node-rsa['"]/)
  assert.doesNotMatch(source, /MIICXQIBAAKBgQ/)
})

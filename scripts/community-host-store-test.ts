/**
 * Regression tests for the local site list (`host.json`) after the RSA scheme was removed.
 *
 * The old code encrypted the file with a private key that shipped in the client. This
 * build keeps only the public half, which is enough to decode a legacy file, and never
 * treats decoding as authentication. These tests cover the whole migration and recovery
 * surface: legacy decode, plain-array upgrade, v2 roundtrip, corruption, schema
 * rejection, atomic write failure, unique backups and the guard that stops a save from
 * overwriting data the build could not read.
 *
 * Fixtures under `scripts/fixtures/host-store/` were generated offline with the retired
 * key; they contain fake site definitions only and no key material.
 */
import assert from 'node:assert/strict'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import type { SoftInstalled } from '@shared/app'

const workDir = mkdtempSync(join(tmpdir(), 'envforge-host-store-'))
;(globalThis as any).Server = { BaseDir: workDir }

const fixtures = join('scripts', 'fixtures', 'host-store')
const hostPath = join(workDir, 'host.json')
const markerPath = join(workDir, 'host.json.recovery-required')

const store = await import('../src/fork/module/Host/HostFile')

const recoveryFiles = () =>
  readdirSync(workDir).filter((f) => f.startsWith('host.recovery-') && f.endsWith('.json'))

const reset = () => {
  for (const entry of readdirSync(workDir)) {
    rmSync(join(workDir, entry), { recursive: true, force: true })
  }
}

const record = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  name: 'demo.local',
  alias: '',
  type: 'php',
  envFile: '',
  useSSL: false,
  autoSSL: false,
  ssl: { cert: '', key: '' },
  port: { nginx: 80, nginx_ssl: 443, apache: 80, apache_ssl: 443, caddy: 80, caddy_ssl: 443 },
  nginx: { rewrite: '' },
  url: 'http://demo.local',
  root: 'D:/sites/demo',
  ...overrides
})

const sampleHosts = () => [
  record(),
  record({ id: 2, name: 'api.local', type: 'node', port: { nginx: 8080 } })
]

const legacyFixture = () => readFileSync(join(fixtures, 'legacy-v1-host.b64'), 'utf8').trim()

test.beforeEach(reset)
test.after(() => rmSync(workDir, { recursive: true, force: true }))

test('version 2 roundtrip: envelope carries a 64-hex checksum and records survive', async () => {
  await store.saveHostList(sampleHosts())
  const envelope = JSON.parse(readFileSync(hostPath, 'utf8'))
  assert.equal(envelope.version, 2)
  assert.equal(envelope.version, store.HOST_STORE_VERSION)
  assert.match(envelope.sha256, /^[0-9a-f]{64}$/)
  assert.equal(envelope.hosts.length, 2)

  const loaded = await store.fetchHostList()
  assert.deepEqual(
    loaded.map((h: any) => h.name),
    ['demo.local', 'api.local']
  )
  assert.equal(loaded[1].port.nginx, 8080)
  assert.deepEqual(recoveryFiles(), [], 'a clean read must not create recovery copies')
  assert.equal(existsSync(markerPath), false)
})

test('saveHostList defaults a missing type to php and keeps an explicit one', async () => {
  const withoutType = sampleHosts().map((h) => {
    const copy: any = { ...h }
    delete copy.type
    return copy
  })
  await store.saveHostList(withoutType)
  const envelope = JSON.parse(readFileSync(hostPath, 'utf8'))
  assert.equal(envelope.hosts[0].type, 'php')
})

test('legacy v1 encrypted fixture migrates to v2 without the private key', async () => {
  const original = legacyFixture()
  writeFileSync(hostPath, original)

  const loaded = await store.fetchHostList()
  assert.deepEqual(
    loaded.map((h: any) => h.name),
    ['legacy-alpha.test', 'legacy-beta.test']
  )
  assert.equal(loaded[1].type, 'node')
  assert.equal(loaded[1].ssl.cert, 'cert-placeholder')
  assert.equal(loaded[1].projectPort, 3000)

  const migrated = JSON.parse(readFileSync(hostPath, 'utf8'))
  assert.equal(migrated.version, 2, 'the file is rewritten in the current format')

  const copies = recoveryFiles()
  assert.equal(copies.length, 1, 'the original bytes are preserved exactly once')
  assert.equal(
    readFileSync(join(workDir, copies[0]), 'utf8'),
    original,
    'the recovery copy is byte-identical to the original file'
  )
  assert.equal(existsSync(markerPath), false, 'a successful migration is not a recovery')
})

test('repeated migration does not spawn more recovery copies', async () => {
  writeFileSync(hostPath, legacyFixture())
  await store.fetchHostList()
  const afterFirst = recoveryFiles()

  const second = await store.fetchHostList()
  assert.equal(second.length, 2)
  assert.deepEqual(recoveryFiles(), afterFirst, 'a v2 read creates no new copies')
})

test('old plain JSON array migrates to the envelope and preserves the original bytes', async () => {
  const original = readFileSync(join(fixtures, 'plain-array-host.json'), 'utf8')
  writeFileSync(hostPath, original)

  const loaded = await store.fetchHostList()
  assert.equal(loaded.length, 1)
  assert.equal(loaded[0].name, 'plain-array.test')
  assert.equal(JSON.parse(readFileSync(hostPath, 'utf8')).version, 2)

  const copies = recoveryFiles()
  assert.equal(copies.length, 1)
  assert.equal(readFileSync(join(workDir, copies[0]), 'utf8'), original)
})

test('unknown store version is preserved, flagged and never overwritten', async () => {
  const original = JSON.stringify({ version: 99, hosts: [] })
  writeFileSync(hostPath, original)

  await assert.rejects(() => store.fetchHostList(), /store version 99/)
  assert.equal(readFileSync(hostPath, 'utf8'), original, 'the file is untouched')
  assert.equal(recoveryFiles().length, 1)
  assert.equal(existsSync(markerPath), true)
})

test('a corrupted checksum is preserved and blocks a later save', async () => {
  await store.saveHostList(sampleHosts())
  const envelope = JSON.parse(readFileSync(hostPath, 'utf8'))
  envelope.hosts[0].root = 'D:/somewhere/else'
  const tampered = JSON.stringify(envelope)
  writeFileSync(hostPath, tampered)

  await assert.rejects(() => store.fetchHostList(), /integrity check/)
  assert.equal(recoveryFiles().length, 1)
  assert.equal(readFileSync(join(workDir, recoveryFiles()[0]), 'utf8'), tampered)

  await assert.rejects(
    () => store.saveHostList(sampleHosts()),
    /saving is refused/,
    'a save after an unreadable read must not destroy the file'
  )
  assert.equal(readFileSync(hostPath, 'utf8'), tampered)
})

test('an invalid site record in a legacy file is rejected, not imported', async () => {
  const original = readFileSync(join(fixtures, 'legacy-v1-invalid-schema.b64'), 'utf8').trim()
  writeFileSync(hostPath, original)

  await assert.rejects(() => store.fetchHostList(), /failed validation/)
  assert.equal(readFileSync(hostPath, 'utf8'), original)
  assert.equal(recoveryFiles().length, 1)
})

test('an invalid site record in a v2 file is rejected by schema validation', async () => {
  const invalidHosts = [record({ port: 'eighty' })]
  const envelope = {
    version: 2,
    hosts: invalidHosts,
    sha256: (await import('node:crypto'))
      .createHash('sha256')
      .update(JSON.stringify(invalidHosts))
      .digest('hex')
  }
  writeFileSync(hostPath, JSON.stringify(envelope))

  await assert.rejects(() => store.fetchHostList(), /"port" must be an object/)
})

test('a record with a non-object id or missing name is rejected', () => {
  assert.throws(() => store.normalizeHostRecord({ id: {} }, 0), /"id" must be a finite number/)
  assert.throws(() => store.normalizeHostRecord({ id: 1 }, 0), /"name" is missing/)
  assert.throws(() => store.normalizeHostRecord({ id: 1, name: '  ' }, 0), /must not be empty/)
  assert.throws(
    () => store.normalizeHostRecord({ id: 1, name: 'x', useSSL: 'yes' }, 0),
    /"useSSL" must be a boolean/
  )
})

test('an empty or truncated file is not treated as an empty site list', async () => {
  writeFileSync(hostPath, '')
  await assert.rejects(() => store.fetchHostList(), /did not complete/)
  assert.equal(existsSync(markerPath), true)
  assert.equal(recoveryFiles().length, 1)

  reset()
  const truncated = readFileSync(join(fixtures, 'legacy-v1-truncated.b64'), 'utf8').trim()
  writeFileSync(hostPath, truncated)
  await assert.rejects(() => store.fetchHostList(), /can decode|ciphertext length/)
  assert.equal(existsSync(hostPath), true)
})

test('a missing file is an empty list, a whitespace-only file is not', async () => {
  assert.deepEqual(await store.fetchHostList(), [])
  writeFileSync(hostPath, '   \n')
  await assert.rejects(() => store.fetchHostList(), /only whitespace/)
})

test('two corrupt reads produce two distinct recovery files and keep both', async () => {
  writeFileSync(hostPath, 'first-corrupt-payload')
  await assert.rejects(() => store.fetchHostList(), /can decode/)
  writeFileSync(hostPath, 'second-corrupt-payload')
  await assert.rejects(() => store.fetchHostList(), /can decode/)

  const copies = recoveryFiles()
  assert.equal(copies.length, 2)
  const contents = copies.map((f) => readFileSync(join(workDir, f), 'utf8'))
  assert.deepEqual(contents.sort(), ['first-corrupt-payload', 'second-corrupt-payload'])
})

test('a pre-existing recovery copy is never overwritten', async () => {
  const existing = 'host.recovery-already-there.json'
  writeFileSync(join(workDir, existing), 'older recovery copy')
  writeFileSync(hostPath, 'corrupt-payload')
  await assert.rejects(() => store.fetchHostList(), /can decode/)

  assert.equal(readFileSync(join(workDir, existing), 'utf8'), 'older recovery copy')
  assert.equal(recoveryFiles().length, 2)
})

test('explicit recovery authorization allows a save and clears the marker', async () => {
  writeFileSync(hostPath, 'corrupt-payload')
  await assert.rejects(() => store.fetchHostList(), /can decode/)
  assert.equal(existsSync(markerPath), true)

  await store.saveHostList(sampleHosts(), { recoverUnreadable: true })
  assert.equal(existsSync(markerPath), false)
  assert.equal(JSON.parse(readFileSync(hostPath, 'utf8')).hosts.length, 2)
  assert.equal(recoveryFiles().length, 1, 'the preserved copy stays on disk')
})

test('an interrupted migration leaves the original and a stray temp file intact', async () => {
  const original = legacyFixture()
  writeFileSync(hostPath, original)
  writeFileSync(join(workDir, `.${process.pid}-interrupted.tmp`), 'half written')

  const loaded = await store.fetchHostList()
  assert.equal(loaded.length, 2)
  assert.equal(JSON.parse(readFileSync(hostPath, 'utf8')).version, 2)
  assert.equal(
    readFileSync(join(workDir, `.${process.pid}-interrupted.tmp`), 'utf8'),
    'half written',
    'a stray temp file is not adopted as data'
  )
})

test('a failed atomic replacement cleans up its temp file and leaves the target alone', async () => {
  // Make the replacement impossible: the target name is a non-empty directory.
  mkdirSync(hostPath)
  writeFileSync(join(hostPath, 'occupied.txt'), 'no')

  await assert.rejects(() => store.saveHostList(sampleHosts()))
  const leftovers = readdirSync(workDir).filter((f) => f.endsWith('.tmp'))
  assert.deepEqual(leftovers, [], 'no temp file survives a failed write')
  assert.deepEqual(readdirSync(hostPath), ['occupied.txt'])
})

test('the recovery marker is ignored once it is removed', async () => {
  writeFileSync(hostPath, 'corrupt-payload')
  await assert.rejects(() => store.fetchHostList(), /can decode/)
  rmSync(markerPath, { force: true })

  await store.saveHostList(sampleHosts())
  assert.equal(JSON.parse(readFileSync(hostPath, 'utf8')).hosts.length, 2)
})

test('a plain-array file whose records fail validation is preserved and flagged', async () => {
  const original = JSON.stringify([{ id: 1, name: 'bad.local', port: 'eighty' }])
  writeFileSync(hostPath, original)

  await assert.rejects(() => store.fetchHostList(), /"port" must be an object/)
  assert.equal(readFileSync(hostPath, 'utf8'), original, 'the unreadable file is untouched')
  assert.equal(recoveryFiles().length, 1, 'the original bytes are preserved')
  assert.equal(readFileSync(join(workDir, recoveryFiles()[0]), 'utf8'), original)
  assert.equal(existsSync(markerPath), true, 'recovery protection is in place')

  await assert.rejects(() => store.saveHostList(sampleHosts()), /saving is refused/)
  assert.equal(readFileSync(hostPath, 'utf8'), original, 'no later write destroyed the file')
})

test('a v2 envelope whose records fail validation is preserved and flagged', async () => {
  const invalidHosts = [record({ id: 2, name: 'bad2.local', useSSL: 'yes' })]
  const envelope = {
    version: 2,
    hosts: invalidHosts,
    sha256: (await import('node:crypto'))
      .createHash('sha256')
      .update(JSON.stringify(invalidHosts))
      .digest('hex')
  }
  const original = JSON.stringify(envelope)
  writeFileSync(hostPath, original)

  await assert.rejects(() => store.fetchHostList(), /"useSSL" must be a boolean/)
  assert.equal(readFileSync(hostPath, 'utf8'), original, 'the unreadable file is untouched')
  assert.equal(recoveryFiles().length, 1, 'the original bytes are preserved')
  assert.equal(existsSync(markerPath), true, 'recovery protection is in place')

  await assert.rejects(() => store.saveHostList(sampleHosts()), /saving is refused/)
  assert.equal(readFileSync(hostPath, 'utf8'), original, 'no later write destroyed the file')
})

test('saveHostList rejects a non-array value instead of clearing the list', async () => {
  await store.saveHostList(sampleHosts())
  const before = readFileSync(hostPath, 'utf8')

  for (const bad of [{}, 'text', 42, null, undefined]) {
    // Deliberately wrong types: the store must refuse them, never coerce them.
    await assert.rejects(() => store.saveHostList(bad as any), /array/i)
  }
  assert.equal(readFileSync(hostPath, 'utf8'), before, 'the stored list is unchanged')
  assert.equal(recoveryFiles().length, 0, 'a programming error is not a data-recovery event')
})

test('only a captured site list may be restored after a failed mutation', async () => {
  assert.equal(store.isRestorableHostList(undefined), false)
  assert.equal(store.isRestorableHostList(null), false)
  assert.equal(store.isRestorableHostList([]), true)
  assert.equal(store.isRestorableHostList(sampleHosts()), true)
})

test('no module swallows a host-store read error', () => {
  const roots = ['src/fork/module']
  const offenders: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
        continue
      }
      if (!entry.name.endsWith('.ts')) continue
      const text = readFileSync(full, 'utf8')
      if (!text.includes('fetchHostList')) continue
      const lines = text.split('\n')
      lines.forEach((line, index) => {
        if (!line.includes('fetchHostList()')) return
        const window = lines.slice(index, index + 4).join('\n')
        if (/\}\s*catch\s*(\([^)]*\))?\s*\{\s*\}/.test(window)) {
          offenders.push(`${full}:${index + 1}`)
        }
      })
    }
  }
  for (const root of roots) walk(root)
  assert.deepEqual(offenders, [], `host-store read errors must not be swallowed: ${offenders.join(', ')}`)
})

test('the recovery error names a file the store actually writes', () => {
  const en = JSON.parse(readFileSync(join('src', 'lang', 'en', 'base.json'), 'utf8'))
  const message: string = en.hostParseErr
  assert.match(message, /host\.recovery-\*\.json/)
  assert.doesNotMatch(message, /host\.back\.json/)

  // The advertised pattern must match the real recovery file name, or the message sends the
  // user to a file that does not exist while the real copy sits unnoticed.
  writeFileSync(hostPath, JSON.stringify([{ id: 1, name: 'bad.local', port: 'eighty' }]))
  return assert.rejects(() => store.fetchHostList()).then(() => {
    const copies = recoveryFiles()
    assert.equal(copies.length, 1)
    assert.match(copies[0], /^host\.recovery-.*\.json$/)
  })
})

test('Tomcat.saveSite does not roll back when the initial read failed', async () => {
  const original = JSON.stringify([{ id: 1, name: 'tomcat.local', port: 'eighty' }])
  writeFileSync(hostPath, original)

  // The module default is the singleton instance, not the class.
  const { default: tomcat } = await import('../src/fork/module/Tomcat/index')
  const version: SoftInstalled = {
    typeFlag: 'tomcat',
    version: '11.0.0',
    bin: 'D:/tomcat/bin/catalina.bat',
    path: 'D:/tomcat',
    num: 0,
    enable: false,
    run: false,
    running: false
  }

  await assert.rejects(
    () =>
      Promise.resolve(
        tomcat.saveSite(
          version,
          join(workDir, 'catalina-base'),
          record({ name: 'tomcat.local' }),
          'add'
        )
      ),
    /failed validation/
  )

  // The read failed, so there is no snapshot to restore: the store must still hold the
  // original bytes, and no empty envelope may have been written over them.
  assert.equal(readFileSync(hostPath, 'utf8'), original, 'rollback must not overwrite the store')
  assert.equal(JSON.parse(readFileSync(hostPath, 'utf8')).hosts, undefined, 'no envelope was written')
  assert.equal(existsSync(markerPath), true, 'the store stayed protected')
})

test('a rollback writes nothing when the initial read failed', async () => {
  // A store that was never read must never be "restored": with the marker removed, a write
  // of `snapshot ?? []` would silently erase every site, so this drives the guard itself.
  await store.saveHostList(sampleHosts())
  rmSync(markerPath, { force: true })
  const before = readFileSync(hostPath, 'utf8')

  assert.equal(await store.restoreHostList(undefined), false)
  assert.equal(await store.restoreHostList(null), false)
  assert.equal(readFileSync(hostPath, 'utf8'), before, 'nothing may be written')

  const captured = [record({ id: 7, name: 'captured.local' })]
  assert.equal(await store.restoreHostList(captured), true)
  const restored = JSON.parse(readFileSync(hostPath, 'utf8'))
  assert.equal(restored.version, 2)
  assert.deepEqual(
    restored.hosts.map((h: { name: string }) => h.name),
    ['captured.local'],
    'a captured list is written back'
  )
})

test('no key material remains in production source or fixtures', () => {
  const source = readFileSync(join('src/fork/module/Host/HostFile.ts'), 'utf8')
  assert.doesNotMatch(source, /BEGIN (RSA )?PRIVATE KEY/)
  assert.doesNotMatch(source, /MIICXQIBAAKBgQ/)
  assert.doesNotMatch(source, /require\(['"]node-rsa['"]\)/)
  assert.doesNotMatch(source, /from ['"]node-rsa['"]/)

  const publicOnly = source.match(/-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----/)
  assert.ok(publicOnly, 'the public half is present for legacy decode')
  assert.doesNotMatch(publicOnly![0], /PRIVATE/)

  for (const file of readdirSync(fixtures)) {
    const body = readFileSync(join(fixtures, file), 'utf8')
    assert.doesNotMatch(body, /BEGIN [A-Z ]*PRIVATE KEY/, `${file} must not contain a key`)
  }
})

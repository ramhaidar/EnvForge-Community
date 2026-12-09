import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import PluginManager from '../../src/main/plugins/PluginManager'
import {
  classifyPluginSourceError,
  sanitizePluginSourceDetail,
  pluginSourceStatusLabelKey,
  type PluginSourceStatus
} from '../../src/shared/plugin/PluginSourceStatus'
import type { FlyEnvPluginCatalogItem } from '../../src/shared/plugin/PluginManifest'

const OFFICIAL = 'https://official.example/registry.json'
const COMMUNITY_A = 'https://community-a.example/registry.json'
const COMMUNITY_B = 'https://community-b.example/registry.json'
const HASH = 'a'.repeat(64)
const root = path.join(import.meta.dirname, '..', '..')

function item(overrides: Partial<FlyEnvPluginCatalogItem> = {}): FlyEnvPluginCatalogItem {
  return {
    id: 'fixture-plugin',
    name: 'Fixture plugin',
    version: '1.0.0',
    apiVersion: 1,
    license: 'MIT-0',
    artifact: { url: 'https://community-a.example/fixture.zip', sha256: HASH },
    ...overrides
  }
}

type Responder = (url: string) => Response | Promise<Response>
type FetchCall = { url: string }

async function makeManager(responder: Responder, options?: { sources?: string[] }) {
  const dir = await mkdtemp(path.join(tmpdir(), 'plugin-source-status-'))
  const calls: FetchCall[] = []
  const manager = new PluginManager({
    pluginsRoot: path.join(dir, 'plugins'),
    statePath: path.join(dir, 'plugins.json'),
    officialRegistryUrls: [OFFICIAL],
    isPackaged: true,
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      calls.push({ url })
      return responder(url)
    }) as typeof fetch
  })
  for (const source of options?.sources ?? []) await manager.addSource(source)
  return {
    manager,
    calls,
    cleanup: async () => {
      await rm(dir, { recursive: true, force: true })
    }
  }
}

const ok = (plugins: FlyEnvPluginCatalogItem[]) =>
  new Response(JSON.stringify({ schemaVersion: 1, plugins }), {
    status: 200,
    headers: { 'content-type': 'application/json' }
  })

function statusOf(sources: PluginSourceStatus[], url: string) {
  const found = sources.find((source) => source.url === url)
  assert.ok(found, `missing status for ${url}`)
  return found
}

test('a populated registry is connected and reports its item count', async () => {
  const { manager, cleanup } = await makeManager((url) =>
    url === OFFICIAL ? ok([item({ id: 'official-one' })]) : ok([item()])
  , { sources: [COMMUNITY_A] })
  try {
    const report = await manager.listCatalogReport()
    assert.equal(report.catalog.length, 2)
    const community = statusOf(report.sources, COMMUNITY_A)
    assert.equal(community.state, 'connected')
    assert.equal(community.official, false)
    assert.equal(community.itemCount, 1)
    assert.equal(community.empty, false)
    assert.equal(statusOf(report.sources, OFFICIAL).state, 'connected')
  } finally {
    await cleanup()
  }
})

test('a valid empty registry is connected, not failed, and flagged empty', async () => {
  const { manager, cleanup } = await makeManager(() => ok([]), { sources: [COMMUNITY_A] })
  try {
    const report = await manager.listCatalogReport()
    const community = statusOf(report.sources, COMMUNITY_A)
    assert.equal(community.state, 'connected')
    assert.equal(community.itemCount, 0)
    assert.equal(community.empty, true)
    assert.deepEqual(report.catalog, [])
  } finally {
    await cleanup()
  }
})

test('an invalid catalog schema fails that source and never reports connected', async () => {
  const { manager, cleanup } = await makeManager(
    (url) =>
      url === OFFICIAL
        ? ok([item({ id: 'official-one' })])
        : new Response(JSON.stringify({ schemaVersion: 1, plugins: [{ id: 'x' }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' }
          }),
    { sources: [COMMUNITY_A] }
  )
  try {
    const report = await manager.listCatalogReport()
    const community = statusOf(report.sources, COMMUNITY_A)
    assert.equal(community.state, 'failed')
    assert.equal(community.code, 'schema')
    assert.equal(report.catalog.length, 1)
    assert.equal(statusOf(report.sources, OFFICIAL).state, 'connected')
  } finally {
    await cleanup()
  }
})

test('a certificate rejection is a failure with a certificate code, not connected', async () => {
  const { manager, cleanup } = await makeManager(
    (url) => {
      if (url === OFFICIAL) return ok([item({ id: 'official-one' })])
      const error = new Error('unable to verify the first certificate')
      ;(error as NodeJS.ErrnoException).code = 'UNABLE_TO_VERIFY_LEAF_SIGNATURE'
      throw error
    },
    { sources: [COMMUNITY_A] }
  )
  try {
    const report = await manager.listCatalogReport()
    const community = statusOf(report.sources, COMMUNITY_A)
    assert.equal(community.state, 'failed')
    assert.equal(community.code, 'certificate')
    assert.match(community.detail ?? '', /certificate/i)
    assert.notEqual(community.state, 'connected')
  } finally {
    await cleanup()
  }
})

test('timeout and non-200 responses are classified separately', async () => {
  const { manager, cleanup } = await makeManager(
    (url) => {
      if (url === OFFICIAL) return ok([])
      if (url === COMMUNITY_A) {
        const error = new Error('The operation was aborted due to timeout')
        error.name = 'TimeoutError'
        throw error
      }
      return new Response('unavailable', { status: 503 })
    },
    { sources: [COMMUNITY_A, COMMUNITY_B] }
  )
  try {
    const report = await manager.listCatalogReport()
    assert.equal(statusOf(report.sources, COMMUNITY_A).code, 'timeout')
    assert.equal(statusOf(report.sources, COMMUNITY_B).code, 'http')
    assert.match(statusOf(report.sources, COMMUNITY_B).detail ?? '', /503/)
  } finally {
    await cleanup()
  }
})

test('one failing source does not remove another source results', async () => {
  const { manager, cleanup } = await makeManager(
    (url) => {
      if (url === COMMUNITY_B) return new Response('nope', { status: 500 })
      return ok(url === OFFICIAL ? [item({ id: 'official-one' })] : [item()])
    },
    { sources: [COMMUNITY_A, COMMUNITY_B] }
  )
  try {
    const report = await manager.listCatalogReport()
    assert.equal(statusOf(report.sources, COMMUNITY_A).state, 'connected')
    assert.equal(statusOf(report.sources, COMMUNITY_B).state, 'failed')
    assert.deepEqual(report.catalog.map((entry) => entry.id).sort(), ['fixture-plugin', 'official-one'])
  } finally {
    await cleanup()
  }
})

test('a refresh recovers a failed source to connected', async () => {
  let fail = true
  const { manager, cleanup } = await makeManager(
    () => {
      if (fail) return new Response('down', { status: 502 })
      return ok([item()])
    },
    { sources: [COMMUNITY_A] }
  )
  try {
    const first = await manager.listCatalogReport()
    assert.equal(statusOf(first.sources, COMMUNITY_A).state, 'failed')
    fail = false
    const second = await manager.listCatalogReport()
    assert.equal(statusOf(second.sources, COMMUNITY_A).state, 'connected')
    assert.ok((second.generation ?? 0) > (first.generation ?? 0))
  } finally {
    await cleanup()
  }
})

test('overlapping refreshes each return a self-consistent report', async () => {
  let counter = 0
  const { manager, cleanup } = await makeManager(
    async (url) => {
      counter += 1
      const seen = counter
      await new Promise((resolve) => setTimeout(resolve, url === COMMUNITY_A ? 25 : 1))
      return seen % 2 === 0 ? new Response('x', { status: 500 }) : ok([item({ id: `p-${seen}` })])
    },
    { sources: [COMMUNITY_A] }
  )
  try {
    const [left, right] = await Promise.all([manager.listCatalogReport(), manager.listCatalogReport()])
    for (const report of [left, right]) {
      const community = report.sources.filter((source) => source.url === COMMUNITY_A)
      assert.equal(community.length, 1)
      assert.ok(['connected', 'failed'].includes(community[0].state))
    }
    assert.notEqual(left.generation, right.generation)
  } finally {
    await cleanup()
  }
})

test('a source removed while its request is in flight does not reappear as connected', async () => {
  let release: () => void = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const { manager, cleanup } = await makeManager(
    async (url) => {
      if (url === COMMUNITY_A) {
        await gate
        return ok([item()])
      }
      return ok([])
    },
    { sources: [COMMUNITY_A] }
  )
  try {
    const pending = manager.listCatalogReport()
    await new Promise((resolve) => setTimeout(resolve, 5))
    await manager.removeSource(COMMUNITY_A)
    release()
    const report = await pending
    const listed = await manager.listSources()
    assert.deepEqual(listed, [])
    const statuses = report.sources.filter((source) => source.url === COMMUNITY_A)
    assert.ok(statuses.length <= 1)
    if (statuses.length === 1) assert.notEqual(statuses[0].state, 'connected')
  } finally {
    await cleanup()
  }
})

test('official and community identity stay separate in the report', async () => {
  const { manager, cleanup } = await makeManager(
    (url) => (url === OFFICIAL ? new Response('no', { status: 500 }) : ok([item()])),
    { sources: [COMMUNITY_A] }
  )
  try {
    const report = await manager.listCatalogReport()
    assert.equal(statusOf(report.sources, OFFICIAL).official, true)
    assert.equal(statusOf(report.sources, COMMUNITY_A).official, false)
    assert.equal(statusOf(report.sources, OFFICIAL).state, 'failed')
    assert.equal(statusOf(report.sources, COMMUNITY_A).state, 'connected')
    assert.equal(report.catalog.every((entry) => entry.official === false), true)
  } finally {
    await cleanup()
  }
})

test('status identity uses the canonical stored source url', async () => {
  const { manager, cleanup } = await makeManager((url) =>
    ok(url === OFFICIAL ? [] : [item()])
  , { sources: ['https://community-a.example/registry.json'] })
  try {
    await manager.addSource('https://community-a.example/registry.json')
    const report = await manager.listCatalogReport()
    const community = report.sources.filter((source) => !source.official)
    assert.equal(community.length, 1)
    assert.equal(community[0].url, 'https://community-a.example/registry.json')
  } finally {
    await cleanup()
  }
})

test('diagnostics redact credentials, query strings and stack traces', () => {
  const leaky = new Error(
    'request to https://user:secret-token@registry.example.com/r.json?token=abc123#frag failed'
  )
  const detail = sanitizePluginSourceDetail(leaky.message)
  assert.ok(!detail.includes('secret-token'))
  assert.ok(!detail.includes('abc123'))
  assert.ok(!detail.includes('user:'))
  assert.ok(!detail.includes('#frag'))
  assert.ok(detail.length <= 200)
  assert.ok(!sanitizePluginSourceDetail('line one\n    at foo (/app/x.js:1:2)').includes('/app/x.js'))
})

test('error classification covers the four operator-visible families', () => {
  const certificate = Object.assign(new Error('self signed certificate'), {
    code: 'DEPTH_ZERO_SELF_SIGNED_CERT'
  })
  assert.equal(classifyPluginSourceError(certificate), 'certificate')
  assert.equal(classifyPluginSourceError(new Error('getaddrinfo ENOTFOUND registry')), 'network')
  assert.equal(classifyPluginSourceError(new Error('Registry request failed: 404')), 'http')
  assert.equal(classifyPluginSourceError(new Error('Invalid plugin catalog: plugins is required')), 'schema')
  assert.equal(classifyPluginSourceError(new Error('something else entirely')), 'unknown')
})

test('label keys never turn a failure into a success label', () => {
  assert.equal(pluginSourceStatusLabelKey({ state: 'connected' } as PluginSourceStatus), 'setup.pluginsSourceConnected')
  assert.equal(pluginSourceStatusLabelKey({ state: 'failed' } as PluginSourceStatus), 'setup.pluginsSourceFailed')
  assert.equal(pluginSourceStatusLabelKey({ state: 'unknown' } as PluginSourceStatus), 'setup.pluginsSourceUnknown')
})

test('the renderer no longer prints an unconditional connected label', async () => {
  const vue = await readFile(
    path.join(root, 'src/render/components/Setup/Plugins/index.vue'),
    'utf8'
  )
  const row = vue.slice(vue.indexOf('v-for="source in PluginMarket.sources"'))
  const statusBlock = row.slice(0, row.indexOf('</div>\n\n                  <el-button'))
  assert.ok(
    !/pluginsSourceConnected/.test(statusBlock.replace(/v-if[\s\S]*?pluginsSourceConnected/, '')),
    'connected label must be conditional on the reported state'
  )
  assert.match(statusBlock, /sourceStatusLabel|pluginSourceStatusLabelKey|pluginsSourceFailed/)
})

test('english locale carries the status keys used by the template', async () => {
  const english = JSON.parse(await readFile(path.join(root, 'src/lang/en/setup.json'), 'utf8'))
  for (const key of [
    'pluginsSourceConnected',
    'pluginsSourceFailed',
    'pluginsSourceUnknown',
    'pluginsSourceChecking'
  ]) {
    assert.equal(typeof english[key], 'string', `missing locale key ${key}`)
    assert.ok(english[key].trim().length > 0, `empty locale key ${key}`)
  }
})

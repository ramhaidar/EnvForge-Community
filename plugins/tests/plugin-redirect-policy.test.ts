import assert from 'node:assert/strict'
import { test } from 'node:test'
import axios from 'axios'
import { Readable } from 'node:stream'
import { createProxiedPluginFetch } from '../../src/main/plugins/PluginManager'

const responders = new Map<string, (url: string) => { status: number; location?: string; body?: string }>()
const pluginFetch = createProxiedPluginFetch(false, (async (config) => {
  const url = config.url!
  const result = responders.get(new URL(url).origin)?.(url)
  if (!result) throw new Error('Unexpected fixture URL')
  return {
    status: result.status,
    statusText: 'fixture',
    headers: { location: result.location, toJSON: () => ({ location: result.location }) },
    data: Readable.from([Buffer.from(result.body ?? '')]),
    config,
    request: {}
  }
}) as typeof axios)

for (const [name, location] of [
  ['HTTP downgrade', 'http://example.invalid/registry'],
  ['file scheme', 'file:///tmp/registry'],
  ['unsupported scheme', 'ftp://example.invalid/registry'],
  ['embedded credentials', 'https://user:password@example.invalid/registry']
] as const) {
  test(`rejects ${name} registry redirects`, async () => {
    const origin = 'https://registry.example'
    responders.set(origin, () => ({ status: 302, location }))
    try { await assert.rejects(pluginFetch(`${origin}/registry`), /redirect|HTTPS|credentials|URL/i) }
    finally { responders.delete(origin) }
  })
}

test('rejects registry redirect loops and more than five hops', async () => {
  for (const next of [
    (requestUrl: URL) => requestUrl.pathname + requestUrl.search,
    (requestUrl: URL) => `/hop/${Number(requestUrl.pathname.split('/').pop()) + 1}`
  ]) {
    const origin = 'https://registry.example'
    responders.set(origin, (url) => ({ status: 302, location: next(new URL(url)) }))
    try { await assert.rejects(pluginFetch(`${origin}/registry`), /redirect/i) }
    finally { responders.delete(origin) }
  }
})

test('permits cross-origin HTTPS redirects and resolves relative locations', async () => {
  const first = 'https://registry.example'
  const second = 'https://cdn.example'
  responders.set(first, () => ({ status: 302, location: 'https://cdn.example/catalog' }))
  responders.set(second, () => ({ status: 200, body: 'catalog' }))
  try {
    const response = await pluginFetch(`${first}/registry`)
    assert.equal(await response.text(), 'catalog')
  } finally {
    responders.delete(first)
    responders.delete(second)
  }
})

test('rejects artifact redirects to HTTP', async () => {
  const origin = 'https://artifact.example'
  responders.set(origin, () => ({ status: 302, location: 'http://example.invalid/archive' }))
  try { await assert.rejects(pluginFetch(`${origin}/plugin.zip`), /redirect|HTTPS/i) }
  finally { responders.delete(origin) }
})

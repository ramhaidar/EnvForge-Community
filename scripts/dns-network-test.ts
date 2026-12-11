import assert from 'node:assert/strict'
import { createSocket, type Socket } from 'node:dgram'
import { createServer as createNetServer } from 'node:net'
import os from 'node:os'
import test from 'node:test'

import DNS2 from 'dns2'

import {
  LOOPBACK_ADDRESSES,
  createDnsHandler,
  isLoopbackAddress,
  resolveDnsBind,
  startDnsServers
} from '../src/fork/module/DNS/dns-server'

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createNetServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close(() => resolve(port))
    })
  })

const udpClient = (port: number) =>
  new DNS2({ nameServers: ['127.0.0.1'], port, resolverProtocol: 'UDP', timeout: 2000, retries: 0 })
const tcpClient = (port: number) =>
  new DNS2({ nameServers: ['127.0.0.1'], port, resolverProtocol: 'TCP', timeout: 2000, retries: 0 })

const localHandler = (overrides: Record<string, unknown> = {}) =>
  createDnsHandler({
    getHosts: () => ({ 'app.test': '127.0.0.1', 'db.test': '10.0.0.5' }),
    getWildcard: (name: string) => (name.endsWith('.foo.test') ? '127.0.0.1' : undefined),
    forward: async () => [],
    ...overrides
  })

const answerAddresses = (packet: any): string[] =>
  (packet?.answers ?? []).map((answer: any) => answer.address).filter(Boolean)

test('the default plan never exposes a wildcard listener', () => {
  const plan = resolveDnsBind({})
  assert.deepEqual(plan.addresses, LOOPBACK_ADDRESSES)
  assert.equal(plan.lan, false)
  assert.equal(plan.warning, null)
})

test('a legacy wildcard bind falls back to loopback with a warning', () => {
  for (const bind of ['0.0.0.0', '::', '*', '[::]']) {
    const plan = resolveDnsBind({ bind })
    assert.deepEqual(plan.addresses, LOOPBACK_ADDRESSES, `bind ${bind}`)
    assert.equal(plan.lan, false)
    assert.match(String(plan.warning), /loopback/)
  }
})

test('LAN mode is an explicit opt-in and is reported as such', () => {
  const plan = resolveDnsBind({ bind: '0.0.0.0', allowLan: true })
  assert.deepEqual(plan.addresses, ['0.0.0.0', '::'])
  assert.equal(plan.lan, true)
  assert.match(String(plan.warning), /network/)
})

test('a specific non-loopback address is honoured but warned about', () => {
  const plan = resolveDnsBind({ bind: '192.168.1.20' })
  assert.deepEqual(plan.addresses, ['192.168.1.20'])
  assert.equal(plan.lan, true)
  assert.match(String(plan.warning), /non-loopback/)
})

test('loopback and unparseable values stay local', () => {
  assert.deepEqual(resolveDnsBind({ bind: '127.0.0.1' }).addresses, LOOPBACK_ADDRESSES)
  assert.deepEqual(resolveDnsBind({ bind: '::1' }).addresses, LOOPBACK_ADDRESSES)
  const invalid = resolveDnsBind({ bind: 'not-an-ip' })
  assert.deepEqual(invalid.addresses, LOOPBACK_ADDRESSES)
  assert.match(String(invalid.warning), /not an IP address/)
})

test('loopback detection covers v4 and v6', () => {
  assert.equal(isLoopbackAddress('127.0.0.1'), true)
  assert.equal(isLoopbackAddress('127.5.6.7'), true)
  assert.equal(isLoopbackAddress('::1'), true)
  assert.equal(isLoopbackAddress('0.0.0.0'), false)
  assert.equal(isLoopbackAddress('10.0.0.5'), false)
})

test('a real listener answers local names over UDP and TCP', async () => {
  const port = await freePort()
  const listeners = await startDnsServers({ handler: localHandler(), addresses: ['127.0.0.1'], port })
  try {
    assert.deepEqual(listeners.addresses, ['127.0.0.1'])
    const udp = await udpClient(port).resolve('app.test', 'A')
    assert.deepEqual(answerAddresses(udp), ['127.0.0.1'])
    const tcp = await tcpClient(port).resolve('db.test', 'A')
    assert.deepEqual(answerAddresses(tcp), ['10.0.0.5'])
  } finally {
    await listeners.stop()
  }
})

test('a wildcard host entry still resolves', async () => {
  const port = await freePort()
  const listeners = await startDnsServers({ handler: localHandler(), addresses: ['127.0.0.1'], port })
  try {
    const packet = await udpClient(port).resolve('anything.foo.test', 'A')
    assert.deepEqual(answerAddresses(packet), ['127.0.0.1'])
  } finally {
    await listeners.stop()
  }
})

test('unknown names are forwarded to the configured upstream fixture', async () => {
  const port = await freePort()
  const asked: string[] = []
  const handler = localHandler({
    forward: async (name: string, type: string) => {
      asked.push(`${name}/${type}`)
      return [{ address: '203.0.113.9', ttl: 30 }]
    }
  })
  const listeners = await startDnsServers({ handler, addresses: ['127.0.0.1'], port })
  try {
    const packet = await udpClient(port).resolve('external.example', 'A')
    assert.deepEqual(answerAddresses(packet), ['203.0.113.9'])
    assert.deepEqual(asked, ['external.example/A'])
  } finally {
    await listeners.stop()
  }
})

test('a failing upstream yields an empty answer and the resolver keeps serving', async () => {
  const port = await freePort()
  const handler = localHandler({
    forward: async () => {
      throw new Error('upstream fixture failure')
    }
  })
  const listeners = await startDnsServers({ handler, addresses: ['127.0.0.1'], port })
  try {
    const failed = await udpClient(port).resolve('broken.example', 'A')
    assert.deepEqual(answerAddresses(failed), [])
    const local = await udpClient(port).resolve('app.test', 'A')
    assert.deepEqual(answerAddresses(local), ['127.0.0.1'])
  } finally {
    await listeners.stop()
  }
})

test('non-address query types are not forwarded', async () => {
  const port = await freePort()
  let forwarded = 0
  const handler = localHandler({
    forward: async () => {
      forwarded += 1
      return []
    }
  })
  const listeners = await startDnsServers({ handler, addresses: ['127.0.0.1'], port })
  try {
    await udpClient(port).resolve('external.example', 'TXT')
    assert.equal(forwarded, 0)
  } finally {
    await listeners.stop()
  }
})

test('a malformed packet does not take the listener down', async () => {
  const port = await freePort()
  const listeners = await startDnsServers({ handler: localHandler(), addresses: ['127.0.0.1'], port })
  const socket: Socket = createSocket('udp4')
  try {
    await new Promise<void>((resolve) => {
      socket.send(Buffer.from([0, 1, 2, 3]), port, '127.0.0.1', () => resolve())
    })
    const packet = await udpClient(port).resolve('app.test', 'A')
    assert.deepEqual(answerAddresses(packet), ['127.0.0.1'])
  } finally {
    socket.close()
    await listeners.stop()
  }
})

test('a bind failure rejects and leaves nothing listening', async () => {
  const port = await freePort()
  const blocker = createNetServer()
  await new Promise<void>((resolve) => blocker.listen(port, '127.0.0.1', () => resolve()))
  try {
    await assert.rejects(startDnsServers({ handler: localHandler(), addresses: ['127.0.0.1'], port }))
  } finally {
    await new Promise<void>((resolve) => blocker.close(() => resolve()))
  }
  const listeners = await startDnsServers({ handler: localHandler(), addresses: ['127.0.0.1'], port })
  try {
    const packet = await udpClient(port).resolve('app.test', 'A')
    assert.deepEqual(answerAddresses(packet), ['127.0.0.1'])
  } finally {
    await listeners.stop()
  }
})

test('stop and restart on the same port works', async () => {
  const port = await freePort()
  const first = await startDnsServers({ handler: localHandler(), addresses: ['127.0.0.1'], port })
  await first.stop()
  await first.stop()
  const second = await startDnsServers({ handler: localHandler(), addresses: ['127.0.0.1'], port })
  try {
    const packet = await udpClient(port).resolve('app.test', 'A')
    assert.deepEqual(answerAddresses(packet), ['127.0.0.1'])
  } finally {
    await second.stop()
  }
})

test('queries from a non-loopback client are refused when LAN mode is off', async () => {
  const lanAddress = Object.values(os.networkInterfaces())
    .flat()
    .find((entry) => entry && entry.family === 'IPv4' && !entry.internal)?.address
  if (!lanAddress) return

  const port = await freePort()
  let forwarded = 0
  const handler = localHandler({
    forward: async () => {
      forwarded += 1
      return [{ address: '203.0.113.9', ttl: 30 }]
    }
  })
  // Bound to 0.0.0.0 only so a real non-loopback source address can be produced; the
  // handler itself still refuses that client, which is what this case asserts.
  const listeners = await startDnsServers({ handler, addresses: ['0.0.0.0'], port })
  try {
    const client = new DNS2({ nameServers: [lanAddress], port, resolverProtocol: 'UDP', timeout: 2000, retries: 0 })
    const packet = await client.resolve('external.example', 'A')
    assert.deepEqual(answerAddresses(packet), [])
    assert.equal(forwarded, 0)
  } finally {
    await listeners.stop()
  }
})

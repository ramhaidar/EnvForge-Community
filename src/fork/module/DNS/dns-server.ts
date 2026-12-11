import DNS2 from 'dns2'

const { createServer, Packet } = DNS2

/** Addresses a local-development resolver binds when no LAN mode is requested. */
export const LOOPBACK_ADDRESSES = ['127.0.0.1', '::1']

const WILDCARD = new Set(['0.0.0.0', '::', '::0', '[::]', '*'])
const LOOPBACK = new Set(['127.0.0.1', '::1', 'localhost'])

export type DnsBindPlan = {
  addresses: string[]
  lan: boolean
  warning: string | null
}

export const isLoopbackAddress = (address: string): boolean => {
  const value = String(address ?? '').trim().toLowerCase()
  return value === '::1' || value === 'localhost' || value.startsWith('127.')
}

/**
 * Decide where the resolver listens. A wildcard bind is the historical default and exposes
 * the resolver to the whole LAN, so it is only honoured when the configuration opts in with
 * `allowLan: true`. Loopback is not a full mitigation against hostile local processes; it
 * removes the network surface.
 */
export const resolveDnsBind = (config: { bind?: unknown; allowLan?: unknown }): DnsBindPlan => {
  const raw = typeof config?.bind === 'string' ? config.bind.trim() : ''
  const allowLan = config?.allowLan === true
  const bind = raw.toLowerCase()

  if (allowLan) {
    if (bind === '' || WILDCARD.has(bind)) {
      return {
        addresses: ['0.0.0.0', '::'],
        lan: true,
        warning: 'allowLan is enabled: the resolver accepts TCP and UDP queries from the network'
      }
    }
    return { addresses: [bind], lan: !isLoopbackAddress(bind), warning: null }
  }

  if (bind === '' || WILDCARD.has(bind)) {
    return {
      addresses: [...LOOPBACK_ADDRESSES],
      lan: false,
      warning: bind === ''
        ? null
        : `bind "${raw}" would expose the resolver to the network; listening on loopback instead (set allowLan: true to keep LAN mode)`
    }
  }
  if (LOOPBACK.has(bind)) return { addresses: [...LOOPBACK_ADDRESSES], lan: false, warning: null }
  if (/^[0-9a-f:.%[\]]+$/i.test(bind)) {
    return {
      addresses: [bind],
      lan: !isLoopbackAddress(bind),
      warning: isLoopbackAddress(bind)
        ? null
        : `bind "${raw}" is a specific non-loopback address; clients that can reach it may query this resolver`
    }
  }
  return {
    addresses: [...LOOPBACK_ADDRESSES],
    lan: false,
    warning: `bind "${raw}" is not an IP address; listening on loopback instead`
  }
}

type ForwardedRecord = { address: string; ttl: number }

export type DnsHandlerDeps = {
  getHosts: () => Record<string, string>
  getWildcard: (name: string) => string | undefined
  forward: (name: string, type: string) => Promise<ForwardedRecord[]>
  notify?: (host: string, ip: string, ttl: number) => void
  timeoutMs?: number
  allowNonLoopbackClients?: boolean
  log?: (message: string) => void
}

const withTimeout = <T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> =>
  Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))])

/** Read a string field from a value of unknown shape without asserting a foreign type. */
const readStringField = (target: unknown, key: string): string => {
  if (!target || typeof target !== 'object') return ''
  const value = Reflect.get(target, key)
  return typeof value === 'string' ? value : ''
}

/**
 * The request handler used by every listener. Only A and AAAA answers are produced or
 * forwarded; anything else gets an empty answer instead of a proxied query.
 */
export const createDnsHandler = (deps: DnsHandlerDeps): DNS2.DnsHandler => {
  const timeoutMs = deps.timeoutMs ?? 4000
  const log = deps.log ?? (() => {})

  return (request, send, clientInfo) => {
    const response = Packet.createResponseFromRequest(request)
    try {
      const question = request?.questions?.[0]
      const name = question?.name
      const type = question?.type
      if (!name) {
        send(response)
        return
      }
      // UDP passes a plain RemoteInfo; the TCP server passes a socket whose `address` is a
      // method, so only real strings are read as a client address.
      const clientAddress = readStringField(clientInfo, 'address') || readStringField(clientInfo, 'remoteAddress')
      if (clientAddress && !deps.allowNonLoopbackClients && !isLoopbackAddress(clientAddress)) {
        log(`refused query from non-loopback client ${clientAddress}`)
        send(response)
        return
      }
      const answer = (address: string, ttl: number) => {
        const answerRecord: Omit<DNS2.Packet.Resource, 'toBuffer'> = {
          name,
          type: Packet.TYPE.A,
          class: Packet.CLASS.IN,
          ttl,
          address
        }
        // dns2 declares Resource with a toBuffer the server writes itself; the wire fields
        // below are exactly the ones the serializer reads.
        response.answers.push(answerRecord as DNS2.Packet.Resource)
        deps.notify?.(name, address, ttl)
      }
      const hosts = deps.getHosts()
      const wildcard = deps.getWildcard(name)
      if (hosts?.[name] || wildcard) {
        answer(hosts?.[name] ?? wildcard, 60)
        send(response)
        return
      }
      if (type !== Packet.TYPE.A && type !== Packet.TYPE.AAAA) {
        send(response)
        return
      }
      withTimeout(deps.forward(name, type === Packet.TYPE.AAAA ? 'AAAA' : 'A'), timeoutMs, [])
        .then((records) => {
          if (Array.isArray(records)) {
            records.forEach((item) => {
              if (item?.address) answer(item.address, item.ttl ?? 60)
            })
          }
          send(response)
        })
        .catch((error) => {
          log(`forward failed for ${name}: ${String(error)}`)
          send(response)
        })
    } catch (error) {
      log(`request handling failed: ${String(error)}`)
      send(response)
    }
  }
}

export type DnsListenerSet = {
  servers: any[]
  addresses: string[]
  port: number
  warnings: string[]
  skipped: string[]
  stop: () => Promise<void>
}

const skippable = (error: any) =>
  error && (error.code === 'EADDRNOTAVAIL' || error.code === 'EAFNOSUPPORT' || error.code === 'EPROTONOSUPPORT')

/**
 * Listen on each planned address for both UDP and TCP. IPv6 loopback is skipped when the
 * node is not available there; any other failure closes what was started and rethrows, so a
 * partial resolver never looks healthy.
 */
export const startDnsServers = async (options: {
  handler: DNS2.DnsHandler
  addresses: string[]
  port: number
  log?: (message: string) => void
}): Promise<DnsListenerSet> => {
  const log = options.log ?? (() => {})
  const servers: any[] = []
  const started: string[] = []
  const skipped: string[] = []
  const stop = async () => {
    const closing = servers.splice(0, servers.length)
    for (const server of closing) {
      try {
        await server?.close?.()
      } catch (error) {
        log(`close failed: ${String(error)}`)
      }
    }
  }

  try {
    for (const address of options.addresses) {
      const server = createServer({ udp: true, tcp: true, handle: options.handler })
      server.on('requestError', (error: any) => log(`malformed request: ${String(error)}`))
      try {
        // dns2 resolves listen() on 'listening' and reports failures through 'error', so a
        // taken port would otherwise wait forever instead of rejecting.
        await new Promise<void>((resolve, reject) => {
          const onError = (error: unknown) => reject(error)
          server.once('error', onError)
          server
            .listen({ udp: { port: options.port, address }, tcp: { port: options.port, address } })
            .then(() => {
              server.off('error', onError)
              resolve()
            })
            .catch(reject)
        })
      } catch (error) {
        try {
          await server?.close?.()
        } catch (closeError) {
          log(`cleanup after failed listen also failed: ${String(closeError)}`)
        }
        if (address === '::1' && skippable(error)) {
          skipped.push(address)
          log(`IPv6 loopback unavailable; continuing without ${address}`)
          continue
        }
        await stop()
        throw error
      }
      servers.push(server)
      started.push(address)
    }
  } catch (error) {
    await stop()
    throw error
  }

  return {
    servers,
    addresses: started,
    port: options.port,
    warnings: [],
    skipped,
    stop
  }
}

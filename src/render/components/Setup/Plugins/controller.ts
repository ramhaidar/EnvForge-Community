import IPC from '@/util/IPC'
import { reactiveBind } from '@/util/Index'
import { syncRendererPluginModules } from '@/core/AppModules'
import { AppI18n } from '@lang/index'
import { isCommunityEdition } from '@shared/build-edition'
import {
  assertCommunityRegistryUrl,
  findPluginCatalogConflicts,
  isPluginApiSupported,
  pluginCatalogItemKey,
  requiresCommunityPluginAcknowledgement,
  resolvePluginI18nText,
  resolvePluginInstallRoute,
  type FlyEnvPluginCatalogItem,
  type FlyEnvPluginI18nText,
  type PluginCatalogConflict,
  type PluginInstallRoute
} from '@shared/plugin/PluginManifest'
import {
  pluginSourceStatusLabelKey,
  type PluginSourceStatus
} from '@shared/plugin/PluginSourceStatus'

export {
  pluginCatalogItemKey,
  requiresCommunityPluginAcknowledgement,
  resolvePluginInstallRoute,
  type PluginCatalogConflict,
  type PluginInstallRoute
}

export type PluginCatalogItem = FlyEnvPluginCatalogItem & {
  compatible?: boolean
  installed?: string | null
  enabled?: boolean
}

/**
 * Localized plugin description for the current UI language. Reads the
 * reactive vue-i18n locale, so templates re-render on language change.
 */
export function pluginDescription(item: { description?: FlyEnvPluginI18nText }): string {
  return resolvePluginI18nText(item.description, AppI18n().global.locale) ?? ''
}

export type PluginSource = { url: string; official: boolean }
export type PluginCatalogReport = {
  generation: number
  catalog: PluginCatalogItem[]
  sources: PluginSourceStatus[]
}

/** A freshly listed source has not been attempted yet in this generation. */
export function pendingSourceStatus(source: PluginSource): PluginSourceStatus {
  return { url: source.url, official: source.official, state: 'unknown' }
}

export { pluginSourceStatusLabelKey, type PluginSourceStatus }
export type LegacyPluginDiagnostic = { pluginId: string; reason: string }

export function comparePluginVersions(left: string, right: string) {
  const parse = (value: string) => {
    const match = value.match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/)
    if (!match) return [0, 0, 0, match?.[4] ?? ''] as const
    return [Number(match[1]), Number(match[2]), Number(match[3]), match[4] ?? ''] as const
  }
  const a = parse(left)
  const b = parse(right)
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] > b[index] ? 1 : -1
  }
  if (!a[3] && b[3]) return 1
  if (a[3] && !b[3]) return -1
  return a[3].localeCompare(b[3])
}

class PluginMarketControllerState {
  loading = false
  busyById: Record<string, boolean> = {}
  catalog: PluginCatalogItem[] = []
  installed: PluginCatalogItem[] = []
  sources: PluginSourceStatus[] = []
  conflicts: PluginCatalogConflict[] = []
  legacyDiagnostics: LegacyPluginDiagnostic[] = []
  legacyDiagnosticsDismissed = false
  error = ''
  restartRequired = false
  acknowledgedSources = new Set<string>()
  private readonly inFlight = new Map<string, Promise<unknown>>()
  private refreshSeq = 0

  private request<T>(command: string, ...args: unknown[]) {
    return new Promise<T>((resolve, reject) => {
      const call = IPC.send(command, ...args)
      let settled = false
      const timeout = [
        'application:plugin-install',
        'application:plugin-update',
        'application:plugin-toggle',
        'application:plugin-uninstall'
      ].includes(command)
        ? 10 * 60_000
        : 120_000
      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        IPC.off(call.key)
        reject(new Error(`${command} timed out`))
      }, timeout)
      call.then((key: string, response: any) => {
        if (settled || response?.code === 200) return
        settled = true
        clearTimeout(timer)
        IPC.off(key)
        if (response?.code === 0) resolve(response.data as T)
        else reject(new Error(response?.msg ?? `${command} failed`))
      })
    })
  }

  private shared<T>(key: string, operation: () => Promise<T>) {
    const existing = this.inFlight.get(key)
    if (existing) return existing as Promise<T>
    const task = operation().finally(() => {
      if (this.inFlight.get(key) === task) this.inFlight.delete(key)
    })
    this.inFlight.set(key, task)
    return task
  }

  async refresh(options?: { fresh?: boolean }) {
    const run = async () => {
      // Generation guard: a forced refresh after a mutation can overlap an
      // earlier in-flight refresh; the stale response must not win.
      const seq = ++this.refreshSeq
      this.loading = true
      this.error = ''
      try {
        const [report, installed, legacyDiagnostics] = await Promise.all([
          this.request<PluginCatalogReport>('application:plugin-market-report'),
          this.request<PluginCatalogItem[]>('application:plugin-installed'),
          this.request<LegacyPluginDiagnostic[]>('app-plugin:diagnostics')
        ])
        if (seq !== this.refreshSeq) return this.catalog
        // Catalog and per-source status come from one registry round, so a
        // green source can never describe a different attempt than the list.
        this.catalog = report?.catalog ?? []
        this.installed = installed ?? []
        this.sources = report?.sources ?? []
        this.legacyDiagnostics = legacyDiagnostics ?? []
        this.conflicts = findPluginCatalogConflicts(this.catalog)
        return this.catalog
      } catch (error) {
        if (seq === this.refreshSeq) {
          this.error = error instanceof Error ? error.message : String(error)
        }
        throw error
      } finally {
        if (seq === this.refreshSeq) this.loading = false
      }
    }
    if (options?.fresh) {
      const task = run().finally(() => {
        if (this.inFlight.get('refresh') === task) this.inFlight.delete('refresh')
      })
      this.inFlight.set('refresh', task)
      return task
    }
    return this.shared('refresh', run)
  }

  dismissLegacyDiagnostics() {
    this.legacyDiagnosticsDismissed = true
  }

  actionFor(item: PluginCatalogItem) {
    if (!item.installed) return 'install' as const
    return comparePluginVersions(item.version, item.installed) > 0 ? 'update' : 'reinstall'
  }

  async acknowledgeThirdParty(source?: string) {
    if (source) this.acknowledgedSources.add(source)
  }

  async install(item: PluginCatalogItem, acknowledged = false) {
    if (!isPluginApiSupported(item.apiVersion))
      throw new Error(
        isCommunityEdition()
          ? 'Update EnvHarbor Community to install this plugin'
          : 'Update FlyEnv to install this plugin'
      )
    if (!acknowledged && requiresCommunityPluginAcknowledgement(item, this.acknowledgedSources)) {
      throw new Error('Third-party plugin acknowledgement is required')
    }
    if (item.source) await this.acknowledgeThirdParty(item.source)
    return this.mutate(item.id, async () => {
      const result = await this.request('application:plugin-install', {
        id: item.id,
        version: item.version,
        apiVersion: item.apiVersion,
        url: item.artifact.url,
        sha256: item.artifact.sha256,
        source: item.source
      })
      await this.refresh({ fresh: true })
      await this.applyHotReload()
      return result
    })
  }

  update(item: PluginCatalogItem) {
    return this.install(item, true)
  }

  async toggle(item: PluginCatalogItem, enabled: boolean) {
    return this.mutate(item.id, async () => {
      const result = await this.request('application:plugin-toggle', item.id, enabled)
      await this.refresh({ fresh: true })
      await this.applyHotReload()
      return result
    })
  }

  async uninstall(item: PluginCatalogItem) {
    return this.mutate(item.id, async () => {
      const result = await this.request('application:plugin-uninstall', item.id)
      await this.refresh({ fresh: true })
      await this.applyHotReload()
      return result
    })
  }

  addSource(url: string, options?: { allowLoopbackHttp?: boolean }) {
    // Production community registries are HTTPS-only; loopback HTTP fixtures
    // stay usable in development/test builds.
    const registryUrl = assertCommunityRegistryUrl(url, options)
    return this.shared(`source:add:${registryUrl}`, async () => {
      const result = await this.request<PluginSource[]>(
        'application:plugin-source-add',
        registryUrl
      )
      this.sources = (result ?? []).map(pendingSourceStatus)
      await this.refresh({ fresh: true })
      return result
    })
  }

  private async applyHotReload() {
    try {
      // The main/fork sides already applied the change (IPC code 0). Hot-syncing
      // the renderer is best-effort: failure never rolls back the change, it only
      // falls back to the restart prompt.
      await syncRendererPluginModules()
      this.restartRequired = false
    } catch (error) {
      console.error('[Plugin] hot reload failed, restart required', error)
      this.restartRequired = true
    }
  }

  removeSource(url: string) {
    return this.shared(`source:remove:${url}`, async () => {
      const result = await this.request<PluginSource[]>('application:plugin-source-remove', url)
      this.sources = (result ?? []).map(pendingSourceStatus)
      await this.refresh({ fresh: true })
      return result
    })
  }

  private mutate<T>(id: string, operation: () => Promise<T>) {
    return this.shared(`plugin:${id}`, async () => {
      this.busyById[id] = true
      try {
        return await operation()
      } finally {
        delete this.busyById[id]
      }
    })
  }
}

export const PluginMarket = reactiveBind(new PluginMarketControllerState())
export type PluginMarketController = typeof PluginMarket

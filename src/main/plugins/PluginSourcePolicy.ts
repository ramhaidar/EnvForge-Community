import type { FlyEnvPluginCatalogItem } from '../../shared/plugin/PluginManifest'

export type PluginSourceKind = 'official' | 'community'

/**
 * Fixed allowlist of trusted FlyEnv registry endpoints. This list is the only
 * default basis for classifying a registry as official; environment variables
 * are deliberately not consulted, so an arbitrary env var cannot silently
 * reclassify a user-added community registry as official.
 *
 * Callers may pass an explicit allowlist (for example a localhost fixture in
 * tests). That override must stay explicit at the call site.
 */
export const OFFICIAL_PLUGIN_REGISTRY_URLS: readonly string[] = [
  'https://oss.macphpstudy.com/plugins/registry.json',
  'https://raw.githubusercontent.com/xpf0000/FlyEnv/master/plugins/registry.json'
]

const SHA256_PATTERN = /^[a-f0-9]{64}$/i

export function validatePluginLicenseUrl(value: unknown): string | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'string') throw new Error('Plugin license URL must be HTTPS')
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error('Plugin license URL must be HTTPS')
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || !parsed.hostname)
    throw new Error('Plugin license URL must be HTTPS')
  return parsed.href
}

export function normalizePluginSourceUrl(registryUrl: string): string | undefined {
  if (typeof registryUrl !== 'string') return undefined
  let parsed: URL
  try {
    parsed = new URL(registryUrl.trim())
  } catch {
    return undefined
  }
  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password)
    return undefined
  const pathname = parsed.pathname.replace(/\/+$/, '') || '/'
  const search = parsed.search
  // URL normalizes host casing and default ports. The fragment is never sent to
  // a registry and therefore is not part of its selected identity.
  return `${parsed.protocol}//${parsed.host.toLowerCase()}${pathname}${search}`
}

export function classifyPluginSource(
  registryUrl: string,
  officialRegistryUrls: readonly string[] = OFFICIAL_PLUGIN_REGISTRY_URLS
): PluginSourceKind {
  const normalized = normalizePluginSourceUrl(registryUrl)
  if (!normalized) return 'community'
  const parsed = new URL(normalized)
  for (const officialUrl of officialRegistryUrls) {
    const official = normalizePluginSourceUrl(officialUrl)
    if (!official) continue
    const officialParsed = new URL(official)
    if (officialParsed.origin === parsed.origin && officialParsed.pathname === parsed.pathname) return 'official'
  }
  return 'community'
}

export function canInstallFromPluginSource(
  sourceKind: PluginSourceKind,
  hasValidOfficialLicense: boolean
): boolean {
  switch (sourceKind) {
    case 'official':
      return hasValidOfficialLicense
    case 'community':
      return true
    default: {
      const _exhaustive: never = sourceKind
      return _exhaustive
    }
  }
}

function communityEntryIssues(item: FlyEnvPluginCatalogItem): string[] {
  const issues: string[] = []
  if (typeof item.license !== 'string' || item.license.trim() === '') {
    issues.push('Community plugin registry entry is missing license metadata')
  }
  if (item.licenseUrl !== undefined) {
    try {
      validatePluginLicenseUrl(item.licenseUrl)
    } catch {
      issues.push('Community plugin registry license URL must be HTTPS')
    }
  }
  const artifact = item.artifact ?? item.package
  if (!artifact?.url) {
    issues.push('Community plugin registry entry is missing an artifact URL')
  }
  if (!artifact?.sha256 || !SHA256_PATTERN.test(artifact.sha256)) {
    issues.push('Community plugin registry entry is missing a valid SHA-256 checksum')
  }
  return issues
}

export function isCommunityCatalogEntryInstallable(item: FlyEnvPluginCatalogItem): boolean {
  return communityEntryIssues(item).length === 0
}

export function assertCommunityCatalogEntryInstallable(item: FlyEnvPluginCatalogItem): void {
  const issues = communityEntryIssues(item)
  if (issues.length > 0) throw new Error(issues.join('; '))
}

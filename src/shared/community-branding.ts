import { isCommunityEdition } from './build-edition'

export const COMMUNITY_BRAND_NAME = 'EnvForge Community'
export const COMMUNITY_SHORT_NAME = 'EnvForge'

export function communityMcpServerLabel(community = isCommunityEdition()): string {
  return community ? `${COMMUNITY_SHORT_NAME} MCP Server` : 'FlyEnv MCP Server'
}

export function communityMcpAsidePrefix(community = isCommunityEdition()): string {
  return community ? COMMUNITY_SHORT_NAME : 'FlyEnv'
}

export function defaultTestHostPrefix(community = isCommunityEdition()): string {
  return community ? 'envforge' : 'flyenv'
}

function replaceBrandWord(value: string, replacement: string): string {
  return value.replace(/FlyEnv/g, replacement)
}

function replaceNestedString(
  obj: Record<string, any>,
  path: string[],
  transform: (value: string) => string
): void {
  let cursor: any = obj
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i]
    if (!cursor || typeof cursor[key] !== 'object' || cursor[key] === null) {
      return
    }
    cursor = cursor[key]
  }
  const leaf = path[path.length - 1]
  if (cursor && typeof cursor[leaf] === 'string') {
    cursor[leaf] = transform(cursor[leaf])
  }
}

const COMMUNITY_BRANDED_PATHS: Array<{ path: string[]; replacement: string }> = [
  { path: ['aside', 'appExit'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['menu', 'app'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['menu', 'hide'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['menu', 'quit'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['menu', 'front'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['menu', 'needInstallHelper'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['setup', 'pluginsUpdateFlyEnv'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['setup', 'pluginsDescription'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['setup', 'pluginsThirdPartyWarning'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['setup', 'pluginsRestartTip'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['setup', 'pluginsRestartConfirm'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['setup', 'autoHideTips'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['setup', 'autoLaunchTips'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['setup', 'langTips'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['setup', 'moduleOnboarding', 'description'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['mcp', 'addToClientTip'], replacement: COMMUNITY_SHORT_NAME },
  { path: ['feedback', 'about', 'thanks'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['feedback', 'about', 'starSponsor'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['update', 'update-available-message'], replacement: COMMUNITY_BRAND_NAME },
  { path: ['tools', 'systemProxyCheck'], replacement: COMMUNITY_BRAND_NAME }
]

/**
 * Apply community-specific branding overrides to user-visible i18n messages.
 * Official FlyEnv builds (community=false) receive the messages untouched.
 */
export function applyCommunityBrandingToMessages<T extends Record<string, any>>(
  messages: T,
  community = isCommunityEdition()
): T {
  if (!community || !messages || typeof messages !== 'object') {
    return messages
  }
  for (const entry of COMMUNITY_BRANDED_PATHS) {
    replaceNestedString(messages, entry.path, (value) =>
      replaceBrandWord(value, entry.replacement)
    )
  }
  return messages
}

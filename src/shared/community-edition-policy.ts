export const COMMUNITY_LOCAL_FEATURES = [
  'sites',
  'language-projects',
  'cron-jobs',
  'cloudflare-tunnels',
  'startup-groups',
  'custom-modules',
  'code-library',
  'ollama-chat',
  'image-compression',
  'screenshot'
] as const

export type CommunityLocalFeature = (typeof COMMUNITY_LOCAL_FEATURES)[number]

/**
 * Community build policy for local development features.
 * Local features are always enabled and never depend on official license state.
 */
export function isCommunityLocalFeatureEnabled(_feature: CommunityLocalFeature): true {
  return true
}

export const BUILD_EDITION = 'community' as const

export function isCommunityEdition(): boolean {
  return BUILD_EDITION === 'community'
}

export function shouldCheckForUpdates(_autoCheck?: boolean): boolean {
  return !isCommunityEdition()
}

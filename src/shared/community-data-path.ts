import { basename, join, resolve, win32 } from 'node:path'

/**
 * Community distribution data isolation.
 * The community build must never read or write the official FlyEnv data directories.
 */

export const OFFICIAL_PRODUCT_NAME = 'FlyEnv'
export const COMMUNITY_PRODUCT_NAME = 'EnvForge Community'
export const COMMUNITY_EXECUTABLE_NAME = 'EnvForge'

export const OFFICIAL_USER_DATA_DIR = 'FlyEnv'
export const COMMUNITY_USER_DATA_DIR = 'EnvForge-Community'

export const OFFICIAL_RUNTIME_DATA_DIR = 'FlyEnv-Data'
export const COMMUNITY_RUNTIME_DATA_DIR = 'EnvForge-Community-Data'

export const COMMUNITY_BUILD_ENV = 'FLYENV_COMMUNITY_BUILD'

/**
 * Detects the community build from the running executable name, or from an explicit flag.
 */
export function isCommunityBuild(
  executablePath: string,
  env: NodeJS.ProcessEnv = process.env
): boolean {
  if (env[COMMUNITY_BUILD_ENV] === '1' && (env.NODE_ENV === 'development' || env.NODE_ENV === 'test')) {
    return true
  }
  const name = basename(executablePath).replace(/\.(exe|app|bin)$/i, '')
  return name.toLowerCase() === COMMUNITY_EXECUTABLE_NAME.toLowerCase()
}

export function userDataDirectoryName(community: boolean): string {
  return community ? COMMUNITY_USER_DATA_DIR : OFFICIAL_USER_DATA_DIR
}

export function runtimeDataDirectoryName(community: boolean): string {
  return community ? COMMUNITY_RUNTIME_DATA_DIR : OFFICIAL_RUNTIME_DATA_DIR
}

/**
 * Resolves the Electron userData directory. No version segment: the path is stable across upgrades.
 */
export function resolveUserDataPath(appDataRoot: string, community: boolean): string {
  return join(appDataRoot, userDataDirectoryName(community))
}

/**
 * Resolves the runtime data root (runtime binaries, services, plugin data).
 */
export function resolveRuntimeDataRoot(baseDir: string, community: boolean): string {
  return join(baseDir, runtimeDataDirectoryName(community))
}

export interface RuntimeRootOptions {
  baseDir: string
  community: boolean
  packaged: boolean
  env?: NodeJS.ProcessEnv
}

export function resolveRuntimeRoot({ baseDir, community, packaged, env = process.env }: RuntimeRootOptions): string {
  const pathApi = baseDir.includes('\\') ? win32 : undefined
  const normalize = (value: string) => pathApi ? pathApi.resolve(value) : resolve(value)
  const officialRoot = normalize(join(baseDir, OFFICIAL_RUNTIME_DATA_DIR))
  const communityOverride = env.ENVFORGE_COMMUNITY_DATA_ROOT
  let selected: string

  if (community) {
    selected = packaged && communityOverride
      ? normalize(communityOverride)
      : normalize(resolveRuntimeDataRoot(baseDir, true))
    if (packaged && communityOverride && selected.toLowerCase() === officialRoot.toLowerCase()) {
      throw new Error('Community runtime data root must not resolve to the official runtime root.')
    }
    return selected
  }

  if (env.FLYENV_DATA_ROOT && (!packaged || env.NODE_ENV === 'development' || env.NODE_ENV === 'test')) {
    return normalize(env.FLYENV_DATA_ROOT)
  }
  return normalize(resolveRuntimeDataRoot(baseDir, false))
}

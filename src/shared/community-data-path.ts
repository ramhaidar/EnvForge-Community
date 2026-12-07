import { basename, isAbsolute, join, relative, resolve, win32, posix } from 'node:path'
import { existsSync, realpathSync, statSync } from 'node:fs'
import { admitsPluginRuntimeSmoke } from '../main/plugins/SmokeAdmissionPolicy'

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

function isWithin(pathApi: typeof import('node:path').win32 | undefined, candidate: string, parent: string): boolean {
  const rel = (pathApi ?? posix).relative(parent, candidate)
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${pathApi ? '\\\\' : '/'}`) && !(pathApi ? /^[A-Za-z]:/.test(rel) : rel.startsWith('/')))
}

function validateSmokeRoot(root: string, env: NodeJS.ProcessEnv, windows: boolean): string {
  const pathApi = windows ? win32 : undefined
  const normalize = (value: string) => pathApi ? pathApi.resolve(value) : resolve(value)
  const isAbsoluteForPlatform = (value: string) => pathApi ? pathApi.isAbsolute(value) : isAbsolute(value)
  const dataRoot = normalize(root)
  const fixtureRootValue = env.FLYENV_SMOKE_ROOT
  if (!fixtureRootValue || !isAbsoluteForPlatform(root) || !isAbsoluteForPlatform(fixtureRootValue)) throw new Error('Smoke data root must be an absolute path inside an owned fixture.')
  const fixtureRoot = normalize(fixtureRootValue)
  const marker = join(fixtureRoot, '.flyenv-smoke-root')
  if (!existsSync(marker) || !statSync(marker).isFile() || !isWithin(pathApi, normalize(realpathSync(marker)), normalize(realpathSync(fixtureRoot)))) throw new Error('Smoke fixture ownership marker is missing or redirected.')
  if (!isWithin(pathApi, dataRoot, fixtureRoot) || dataRoot === fixtureRoot) throw new Error('Smoke data root must be a child of its fixture root.')
  const realFixtureRoot = normalize(realpathSync(fixtureRoot))
  if (existsSync(dataRoot) && !isWithin(pathApi, normalize(realpathSync(dataRoot)), realFixtureRoot)) throw new Error('Smoke data root resolves outside the owned fixture.')
  const officialNames = new Set(['flyenv-data', 'phpwebstudy-data', 'flyenv', 'phpwebstudy'])
  if (officialNames.has((pathApi ? pathApi.basename(dataRoot) : basename(dataRoot)).toLowerCase())) throw new Error('Smoke data root collides with a protected official or legacy root.')
  const protectedRoots = [
    ...(env.FLYENV_OFFICIAL_DATA_ROOT ? [env.FLYENV_OFFICIAL_DATA_ROOT] : []),
    ...(env.PHPWEBSTUDY_DATA_ROOT ? [env.PHPWEBSTUDY_DATA_ROOT] : [])
  ].map(normalize)
  if (protectedRoots.some((protectedRoot) => isWithin(pathApi, dataRoot, protectedRoot) || isWithin(pathApi, protectedRoot, dataRoot))) {
    throw new Error('Smoke data root overlaps a protected official or legacy root.')
  }
  return dataRoot
}

export function resolveRuntimeRoot({ baseDir, community, packaged, env = process.env }: RuntimeRootOptions): string {
  const pathApi = baseDir.includes('\\') ? win32 : undefined
  const normalize = (value: string) => pathApi ? pathApi.resolve(value) : resolve(value)
  const officialRoot = normalize(join(baseDir, OFFICIAL_RUNTIME_DATA_DIR))
  const communityOverride = env.ENVFORGE_COMMUNITY_DATA_ROOT
  const smokeAdmitted = admitsPluginRuntimeSmoke({ isPackaged: packaged, smoke: env.FLYENV_PLUGIN_SMOKE })
  if (smokeAdmitted) {
    if (!env.FLYENV_DATA_ROOT) throw new Error('Smoke data root is empty.')
    return validateSmokeRoot(env.FLYENV_DATA_ROOT, env, Boolean(pathApi))
  }

  if (community) {
    const selected = packaged && communityOverride
      ? normalize(communityOverride)
      : normalize(resolveRuntimeDataRoot(baseDir, true))
    if (packaged && communityOverride && selected.toLowerCase() === officialRoot.toLowerCase()) {
      throw new Error('Community runtime data root must not resolve to the official runtime root.')
    }
    return selected
  }

  if (!packaged && env.FLYENV_DATA_ROOT) return normalize(env.FLYENV_DATA_ROOT)
  return normalize(resolveRuntimeDataRoot(baseDir, false))
}

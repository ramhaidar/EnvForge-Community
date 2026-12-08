/**
 * Removal of electron-builder auto-update debris from a fresh, build-owned output.
 *
 * electron-builder writes `latest.yml` (and `latest-*.yml` for other targets) plus a
 * `*.blockmap` beside the NSIS installer even when the packaged application has no updater.
 * Those files are a publication hazard: shipping them means shipping an update feed that
 * points at this build. The release validator already rejects them; this module removes
 * exactly those known generated descriptors from an owned output before validation, and
 * refuses to touch any directory this tooling did not create.
 */
import { existsSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

import { OWNERSHIP_MARKER } from './safe-output'

/** `latest.yml`, `latest.yaml`, `latest-<target>.yml` — the descriptor names electron-builder emits. */
export const GENERATED_UPDATE_DESCRIPTOR = /^latest(-.*)?\.ya?ml$/i
/** `<artifact>.blockmap` — the delta block map electron-builder writes beside the installer. */
export const GENERATED_BLOCKMAP = /\.blockmap$/i

export interface SanitizeResult {
  removed: string[]
}

const isGeneratedDescriptor = (name: string): boolean =>
  GENERATED_UPDATE_DESCRIPTOR.test(name) || GENERATED_BLOCKMAP.test(name)

/** Names of generated update descriptors currently present at the top level of `dir`. */
export const findGeneratedUpdateArtifacts = (dir: string): string[] => {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(isGeneratedDescriptor)
}

/**
 * Delete the generated update descriptors from `dir`. Only top-level entries whose name
 * matches the exact generated patterns are removed; everything else is left untouched.
 */
export const sanitizeGeneratedUpdateArtifacts = (
  dir: string,
  options: { requireOwnership?: boolean } = {}
): SanitizeResult => {
  const removed: string[] = []
  if (!existsSync(dir)) return { removed }

  const requireOwnership = options.requireOwnership !== false
  if (requireOwnership && !existsSync(join(dir, OWNERSHIP_MARKER))) {
    throw new Error(`refusing to sanitize a directory that is not build-owned: ${dir}`)
  }

  for (const name of readdirSync(dir)) {
    if (!isGeneratedDescriptor(name)) continue
    rmSync(join(dir, name), { force: true })
    removed.push(name)
  }
  return { removed }
}

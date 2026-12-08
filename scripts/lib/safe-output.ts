/**
 * Guarded, marker-owned build output directories.
 *
 * The community build runner deletes its output directory recursively before rebuilding.
 * That is safe only while the directory is the one this tooling created. A mis-pointed
 * output path, a junction into a preserved candidate, or a shared directory would let the
 * `rm -Recurse` destroy evidence that must stay byte-identical. These helpers fail closed:
 * a target is deleted only when it resolves inside an allowed root, is not a frozen path or
 * an alias of one, is not a link, and carries the ownership marker this tooling writes.
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'

/** Written into every directory this tooling owns before it will delete it again. */
export const OWNERSHIP_MARKER = '.envforge-build-output'

export interface SafeOutputOptions {
  /** Directory trees a build output may live under. Relative entries resolve from cwd. */
  allowedRoots: string[]
  /** Paths that must never be deleted, including anything that contains them. */
  frozenPaths?: string[]
}

const realpathOrResolve = (target: string): string => {
  try {
    return realpathSync(target)
  } catch {
    return resolve(target)
  }
}

/** True when `child` is the same as, or nested under, `parent` (after realpath). */
export const isInside = (child: string, parent: string): boolean => {
  const from = realpathOrResolve(parent)
  const to = realpathOrResolve(child)
  if (from === to) return true
  const rel = relative(from, to)
  return rel !== '' && !rel.startsWith(`..${sep}`) && rel !== '..' && !isAbsolute(rel)
}

export interface SafeOutputVerdict {
  ok: boolean
  resolved: string
  reason?: string
}

/**
 * Decide whether `target` may be used as a disposable build output. Pure with respect to
 * the filesystem apart from read-only stat/realpath calls; it never deletes anything.
 */
export const checkSafeOutputDir = (target: string, options: SafeOutputOptions): SafeOutputVerdict => {
  const resolved = realpathOrResolve(target)

  for (const frozen of options.frozenPaths ?? []) {
    const frozenResolved = realpathOrResolve(frozen)
    if (isInside(resolved, frozenResolved) || isInside(frozenResolved, resolved)) {
      return {
        ok: false,
        resolved,
        reason: `output path ${resolved} overlaps a frozen candidate ${frozenResolved}`
      }
    }
  }

  if (existsSync(target) && lstatSync(target).isSymbolicLink()) {
    return { ok: false, resolved, reason: `output path ${resolved} is a symlink or junction` }
  }

  if (options.allowedRoots.length > 0) {
    const insideAny = options.allowedRoots.some((root) => isInside(resolved, root))
    if (!insideAny) {
      return {
        ok: false,
        resolved,
        reason: `output path ${resolved} is outside the allowed roots ${options.allowedRoots
          .map((root) => realpathOrResolve(root))
          .join(', ')}`
      }
    }
  }

  return { ok: true, resolved }
}

/**
 * Return a validated, marker-owned build output directory, creating or replacing it.
 * Throws instead of deleting when the target is unsafe, when it is a non-empty directory
 * that does not carry the ownership marker, or when it is a link.
 */
export const prepareOwnedOutputDir = (
  target: string,
  options: SafeOutputOptions
): { dir: string; replaced: boolean } => {
  const verdict = checkSafeOutputDir(target, options)
  if (!verdict.ok) {
    throw new Error(`refusing to use build output: ${verdict.reason}`)
  }
  const dir = verdict.resolved

  let replaced = false
  if (existsSync(dir)) {
    const entries = readdirSync(dir)
    if (entries.length > 0) {
      if (!entries.includes(OWNERSHIP_MARKER)) {
        throw new Error(
          `refusing to delete a non-empty directory without the ${OWNERSHIP_MARKER} marker: ${dir}`
        )
      }
      rmSync(dir, { recursive: true, force: true })
      replaced = true
    }
  }

  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, OWNERSHIP_MARKER), `${new Date().toISOString()}\n`)
  return { dir, replaced }
}

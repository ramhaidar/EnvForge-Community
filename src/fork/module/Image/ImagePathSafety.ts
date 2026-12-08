import { existsSync, realpathSync, statSync } from 'node:fs'
import { basename, dirname, extname, isAbsolute, join, normalize, relative } from 'node:path'

export interface BatchOutputPathParams {
  sourcePath: string
  commonPath: string
  saveDir: string
  backupDir: string
  format: string
}

export interface BatchOutputPaths {
  outputPath: string
  backupPath: string
}

export type BatchConflictPolicy = 'unique' | 'error'

export interface BatchPlanOptions {
  sourcePaths: string[]
  commonPath: string
  saveDir: string
  backupDir: string
  format: string
  conflictPolicy?: BatchConflictPolicy
  allowOverwriteExisting?: boolean
  pathExists?: (candidatePath: string) => boolean
  resolveCanonical?: (targetPath: string) => string
}

export interface PlannedBatchItem {
  sourcePath: string
  outputPath: string
  backupPath: string
}

function replaceTrailingExtension(filePath: string, format: string): string {
  if (!format || format === 'none') {
    return filePath
  }
  const currentExt = extname(filePath)
  if (!currentExt) {
    return `${filePath}.${format}`
  }
  return `${filePath.slice(0, -currentExt.length)}.${format}`
}

function defaultResolveCanonical(targetPath: string): string {
  const norm = normalize(targetPath)
  const nativeRealpath = (p: string) =>
    typeof realpathSync.native === 'function' ? realpathSync.native(p) : realpathSync(p)

  if (existsSync(norm)) {
    try {
      return normalize(nativeRealpath(norm))
    } catch {
      return norm
    }
  }

  // Walk up to the nearest existing ancestor so symlinked/aliased parent directories
  // resolve to the same canonical prefix even before the target file is created.
  const trailingSegments: string[] = []
  let cursor = norm
  while (true) {
    const parent = dirname(cursor)
    if (parent === cursor) {
      return norm
    }
    trailingSegments.unshift(basename(cursor))
    cursor = parent
    if (existsSync(cursor)) {
      try {
        return normalize(join(nativeRealpath(cursor), ...trailingSegments))
      } catch {
        return norm
      }
    }
  }
}

export function canonicalPathKey(
  targetPath: string,
  resolveCanonical: (p: string) => string = defaultResolveCanonical
): string {
  const resolved = normalize(resolveCanonical(targetPath))
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

/**
 * Formats an exact `(dev, ino)` filesystem identity. Device and inode numbers are passed as
 * BigInt so ids above 2^53-1 are never rounded; a zero inode means the platform cannot supply
 * a usable identity. Distinct ids therefore never collapse to one key.
 */
export function formatFileIdentity(dev: bigint, ino: bigint): string | undefined {
  if (ino !== 0n) {
    return `inode:${dev.toString()}:${ino.toString()}`
  }
  return undefined
}

/**
 * Returns a filesystem-level `(dev, ino)` identity key for an existing file so
 * hard-link aliases (including Windows NTFS hard links) are detected even when
 * their directory paths differ. Uses BigInt stat to keep ids exact above 2^53-1.
 * Returns `undefined` if the file does not exist, is not a regular file, or the
 * platform reports a zero inode; any stat error is treated as an unknown identity.
 */
export function fileIdentityKey(targetPath: string): string | undefined {
  try {
    if (!existsSync(targetPath)) {
      return undefined
    }
    const st = statSync(targetPath, { bigint: true })
    if (!st.isFile()) {
      return undefined
    }
    return formatFileIdentity(st.dev, st.ino)
  } catch {
    return undefined
  }
}

function pathsEqual(
  a: string,
  b: string,
  resolveCanonical: (p: string) => string = defaultResolveCanonical
): boolean {
  return canonicalPathKey(a, resolveCanonical) === canonicalPathKey(b, resolveCanonical)
}

function computeRelativeName(sourceNorm: string, commonPath: string): string {
  if (commonPath) {
    const rel = relative(normalize(commonPath), sourceNorm)
    if (rel && !rel.startsWith('..') && !isAbsolute(rel)) {
      return rel
    }
  }
  return basename(sourceNorm)
}

function withNumericSuffix(filePath: string, index: number): string {
  const ext = extname(filePath)
  const stem = ext ? filePath.slice(0, -ext.length) : filePath
  return `${stem}-${index}${ext}`
}

/**
 * Computes safe output and backup paths for a single batch image compression task,
 * preserving the original extension for backups and refusing accidental source overwrite.
 */
export function resolveBatchOutputPaths(params: BatchOutputPathParams): BatchOutputPaths {
  const sourceNorm = normalize(params.sourcePath)
  const relName = computeRelativeName(sourceNorm, params.commonPath)

  const rawOutput = params.saveDir ? normalize(join(params.saveDir, relName)) : sourceNorm
  const outputPath = normalize(replaceTrailingExtension(rawOutput, params.format))
  // Backups store an exact copy of the original source image, so keep the original extension.
  const backupPath = params.backupDir ? normalize(join(params.backupDir, relName)) : ''

  if (!params.backupDir && pathsEqual(outputPath, sourceNorm)) {
    throw new Error(
      `Refusing to overwrite original image "${sourceNorm}" when overwrite mode is disabled`
    )
  }

  return { outputPath, backupPath }
}

/**
 * Validates and plans every output and backup path for a batch before any task writes to disk.
 * Detects duplicate outputs, duplicate backups, source overlaps, existing files, and Windows
 * case-insensitive / filesystem-alias collisions.
 */
export function planBatchCompressionTasks(options: BatchPlanOptions): PlannedBatchItem[] {
  const policy: BatchConflictPolicy = options.conflictPolicy ?? 'unique'
  const pathExists = options.pathExists ?? existsSync
  const resolveCanonical = options.resolveCanonical ?? defaultResolveCanonical
  const allowOverwriteExisting = options.allowOverwriteExisting === true

  validateBatchCompressionInputs({
    rewrite: Boolean(options.backupDir),
    saveDir: options.saveDir,
    backupDir: options.backupDir,
    fileCount: options.sourcePaths.length
  })

  const allSourceKeys = new Set<string>()
  const allSourceIdentities = new Set<string>()
  const normalizedSources = options.sourcePaths.map((p) => {
    const norm = normalize(p)
    const key = canonicalPathKey(norm, resolveCanonical)
    if (allSourceKeys.has(key)) {
      throw new Error(`Duplicate source image in batch: "${norm}"`)
    }
    const identity = fileIdentityKey(norm)
    if (identity && allSourceIdentities.has(identity)) {
      throw new Error(`Duplicate source image in batch (hard-link alias): "${norm}"`)
    }
    allSourceKeys.add(key)
    if (identity) {
      allSourceIdentities.add(identity)
    }
    return { norm, key, identity }
  })

  const usedOutputKeys = new Set<string>()
  const usedBackupKeys = new Set<string>()
  const planned: PlannedBatchItem[] = []

  for (const source of normalizedSources) {
    const relName = computeRelativeName(source.norm, options.commonPath)

    // 1. Plan backup path (only in overwrite mode; always preserves original extension).
    let backupPath = ''
    if (options.backupDir) {
      const baseBackup = normalize(join(options.backupDir, relName))
      const isBackupConflicting = (candidate: string): string | null => {
        const key = canonicalPathKey(candidate, resolveCanonical)
        if (allSourceKeys.has(key)) {
          return `Backup path "${candidate}" overlaps a selected source image`
        }
        const candidateIdentity = pathExists(candidate) ? fileIdentityKey(candidate) : undefined
        if (candidateIdentity && allSourceIdentities.has(candidateIdentity)) {
          return `Backup path "${candidate}" shares filesystem identity with a selected source image`
        }
        if (usedBackupKeys.has(key)) {
          return `Duplicate backup destination "${candidate}"`
        }
        if (usedOutputKeys.has(key)) {
          return `Backup path "${candidate}" collides with another output destination`
        }
        if (pathExists(candidate)) {
          return `Existing backup file would be overwritten: "${candidate}"`
        }
        return null
      }

      let candidate = baseBackup
      let conflict = isBackupConflicting(candidate)
      if (conflict) {
        if (policy === 'error') {
          throw new Error(conflict)
        }
        let suffix = 1
        while (conflict) {
          candidate = withNumericSuffix(baseBackup, suffix++)
          conflict = isBackupConflicting(candidate)
        }
      }
      backupPath = candidate
      usedBackupKeys.add(canonicalPathKey(backupPath, resolveCanonical))
    }

    // 2. Plan output path.
    const rawOutput = options.saveDir ? normalize(join(options.saveDir, relName)) : source.norm
    const baseOutput = normalize(replaceTrailingExtension(rawOutput, options.format))

    const isOutputConflicting = (candidate: string): string | null => {
      const key = canonicalPathKey(candidate, resolveCanonical)
      const isOwnSource = key === source.key
      const candidateIdentity = pathExists(candidate) ? fileIdentityKey(candidate) : undefined
      const isSameIdentityAsOwnSource =
        Boolean(candidateIdentity && source.identity && candidateIdentity === source.identity)
      if (!options.backupDir && allSourceKeys.has(key)) {
        return `Output path "${candidate}" overlaps a selected source image when overwrite mode is disabled`
      }
      if (!options.backupDir && candidateIdentity && allSourceIdentities.has(candidateIdentity)) {
        return `Output path "${candidate}" shares filesystem identity with a selected source image when overwrite mode is disabled`
      }
      if (options.backupDir && allSourceKeys.has(key) && !isOwnSource) {
        return `Output path "${candidate}" overlaps another selected source image "${candidate}"`
      }
      if (
        options.backupDir &&
        candidateIdentity &&
        allSourceIdentities.has(candidateIdentity) &&
        !isSameIdentityAsOwnSource
      ) {
        return `Output path "${candidate}" shares filesystem identity with another selected source image "${candidate}"`
      }
      if (usedOutputKeys.has(key)) {
        return `Duplicate output destination "${candidate}"`
      }
      if (usedBackupKeys.has(key)) {
        return `Output path "${candidate}" collides with a planned backup destination`
      }
      if (!isOwnSource && !isSameIdentityAsOwnSource && !allowOverwriteExisting && pathExists(candidate)) {
        return `Existing destination file would be overwritten: "${candidate}"`
      }
      return null
    }

    let outputCandidate = baseOutput
    let outConflict = isOutputConflicting(outputCandidate)
    if (outConflict) {
      if (policy === 'error') {
        throw new Error(outConflict)
      }
      let suffix = 1
      while (outConflict) {
        outputCandidate = withNumericSuffix(baseOutput, suffix++)
        outConflict = isOutputConflicting(outputCandidate)
      }
    }

    usedOutputKeys.add(canonicalPathKey(outputCandidate, resolveCanonical))
    planned.push({
      sourcePath: source.norm,
      outputPath: outputCandidate,
      backupPath
    })
  }

  return planned
}

/**
 * Validates batch compression prerequisites before dispatching tasks to Sharp.
 */
export function validateBatchCompressionInputs(params: {
  rewrite: boolean
  saveDir: string
  backupDir: string
  fileCount: number
}): void {
  if (!params.fileCount || params.fileCount <= 0) {
    throw new Error('No images selected for compression')
  }
  if (params.rewrite) {
    if (!params.backupDir || !params.backupDir.trim()) {
      throw new Error('Backup directory is required when overwrite source files is enabled')
    }
  } else if (!params.saveDir || !params.saveDir.trim()) {
    throw new Error('Save location is required before starting compression')
  }
}

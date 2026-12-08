import { basename, extname, isAbsolute, join, normalize, relative } from 'node:path'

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

function pathsEqual(a: string, b: string): boolean {
  const normA = normalize(a)
  const normB = normalize(b)
  if (process.platform === 'win32') {
    return normA.toLowerCase() === normB.toLowerCase()
  }
  return normA === normB
}

/**
 * Computes safe output and backup paths for a batch image compression task,
 * preventing accidental overwrite of the source image when rewrite mode is off.
 */
export function resolveBatchOutputPaths(params: BatchOutputPathParams): BatchOutputPaths {
  const sourceNorm = normalize(params.sourcePath)
  let relName = basename(sourceNorm)
  if (params.commonPath) {
    const rel = relative(normalize(params.commonPath), sourceNorm)
    if (rel && !rel.startsWith('..') && !isAbsolute(rel)) {
      relName = rel
    }
  }

  let outputPath = params.saveDir ? normalize(join(params.saveDir, relName)) : sourceNorm
  let backupPath = params.backupDir ? normalize(join(params.backupDir, relName)) : ''

  outputPath = normalize(replaceTrailingExtension(outputPath, params.format))
  if (backupPath) {
    backupPath = normalize(replaceTrailingExtension(backupPath, params.format))
  }

  if (!params.backupDir && pathsEqual(outputPath, sourceNorm)) {
    throw new Error(
      `Refusing to overwrite original image "${sourceNorm}" when overwrite mode is disabled`
    )
  }

  return { outputPath, backupPath }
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

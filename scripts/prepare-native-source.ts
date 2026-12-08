/**
 * Prepare the native corresponding-source bundle for a current release candidate.
 *
 * The standard community build assembles the libvips source bundle but historically did not
 * assemble the native-source bundle, so a clean runner could validate a directory that has
 * no native corresponding source at all. This entry point makes preparation explicit:
 *
 *   corepack yarn prepare:native-source --out=<dir> --cache=<dir> [--frozen=<path> ...]
 *
 * It refuses an output path that overlaps a frozen candidate, assembles from the controlled
 * cache (never trust-on-first-use of arbitrary archives), and runs the hardened validator,
 * exiting non-zero if the bundle is missing, partial, or does not verify. A missing input is
 * reported with the component id and the pinned URL so the next action is obvious.
 */
import { existsSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { NATIVE_COMPONENTS, type NativeComponent } from './native-compliance'
import {
  NATIVE_SOURCE_BUNDLE_NAME,
  assembleNativeSourceBundle,
  validateNativeSourceBundle
} from './assemble-libvips-source'
import { OWNERSHIP_MARKER, checkSafeOutputDir } from './lib/safe-output'

export interface PrepareNativeSourceOptions {
  outDir: string
  cacheDir: string
  components?: NativeComponent[]
  /** Paths that must not be written into or under. */
  frozenPaths?: string[]
}

export interface PrepareNativeSourceResult {
  exitCode: number
  bundlePath: string
  bundleSha256: string
  problems: string[]
}

export const runPrepareNativeSource = async (
  options: PrepareNativeSourceOptions
): Promise<PrepareNativeSourceResult> => {
  const outDir = resolve(options.outDir)
  const cacheDir = resolve(options.cacheDir)
  const components =
    options.components ?? NATIVE_COMPONENTS.filter((component) => component.needsCorrespondingSource)
  const bundlePath = join(outDir, NATIVE_SOURCE_BUNDLE_NAME)

  // Containment cannot be a meaningful guard here: the caller names the output directory, so an
  // `allowedRoots: [outDir]` check would be trivially true. Real protection is (a) refusing a
  // symlinked/junction output directory (handled by checkSafeOutputDir) and (b) refusing overlap
  // with any preserved candidate the caller supplies via --frozen. Pass --frozen to protect one.
  const verdict = checkSafeOutputDir(outDir, {
    allowedRoots: [],
    frozenPaths: options.frozenPaths ?? []
  })
  if (!verdict.ok) {
    return { exitCode: 1, bundlePath, bundleSha256: '', problems: [verdict.reason ?? 'unsafe output path'] }
  }

  // Refuse to add a bundle to a non-empty directory this tooling does not own. A fresh build output
  // carries OWNERSHIP_MARKER; the frozen fifteenth `release-community/` does not, so the shipped
  // `--out=release-community` command cannot silently add a file to a preserved candidate. An empty
  // or non-existent directory is allowed (it will be created).
  if (existsSync(outDir)) {
    const entries = readdirSync(outDir)
    if (entries.length > 0 && !entries.includes(OWNERSHIP_MARKER)) {
      return {
        exitCode: 1,
        bundlePath,
        bundleSha256: '',
        problems: [
          `refusing to write into a non-empty directory without the ${OWNERSHIP_MARKER} marker: ${outDir}`
        ]
      }
    }
  }

  try {
    const assembled = await assembleNativeSourceBundle({ outDir, cacheDir, components })
    const problems = validateNativeSourceBundle(assembled.bundlePath, components)
    return {
      exitCode: problems.length > 0 ? 1 : 0,
      bundlePath: assembled.bundlePath,
      bundleSha256: assembled.bundleSha256,
      problems
    }
  } catch (error) {
    return {
      exitCode: 1,
      bundlePath,
      bundleSha256: '',
      problems: [(error as Error).message]
    }
  }
}

const isEntrypoint = (): boolean =>
  Boolean(process.argv[1]) && resolve(process.argv[1]) === resolve(import.meta.filename)

if (isEntrypoint()) {
  const argValue = (prefix: string): string | undefined => {
    const found = process.argv.find((argument) => argument.startsWith(prefix))
    return found ? found.slice(prefix.length) : undefined
  }
  const outDir = argValue('--out=') ?? 'release-community-next'
  const cacheDir = argValue('--cache=') ?? 'node_modules/.cache/native-compliance'
  const frozenPaths = process.argv
    .filter((argument) => argument.startsWith('--frozen='))
    .map((argument) => argument.slice('--frozen='.length))

  const result = await runPrepareNativeSource({ outDir, cacheDir, frozenPaths })
  if (result.bundleSha256 !== '') {
    console.log(`assembled ${result.bundlePath} (sha256=${result.bundleSha256})`)
  }
  for (const problem of result.problems) {
    console.error(`FAIL ${problem}`)
  }
  if (result.exitCode === 0) {
    console.log('native corresponding-source bundle verified')
  }
  process.exit(result.exitCode)
}

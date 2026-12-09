/** Guard release output before any destructive operation. --check-only is read-only. */
import { existsSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { checkSafeOutputDir, OWNERSHIP_MARKER, prepareOwnedOutputDir } from './lib/safe-output'

const root = process.cwd()
try {
  const target = join(root, 'release-community')
  const options = { allowedRoots: [root] }
  const verdict = checkSafeOutputDir(target, options)
  if (!verdict.ok) throw new Error(verdict.reason)
  const entries = existsSync(target) ? readdirSync(target) : []
  if (entries.length && (process.argv.includes('--require-empty') || !entries.includes(OWNERSHIP_MARKER))) {
    throw new Error(`refusing to use non-empty release output: ${target}; use a fresh isolated checkout`)
  }
  if (process.argv.includes('--check-only')) {
    console.log(`release output preflight passed: ${target}`)
  } else {
    const { dir, replaced } = prepareOwnedOutputDir(target, options)
    for (const transient of ['dist', join('node_modules', 'node-pty', 'build')]) {
      rmSync(join(root, transient), { recursive: true, force: true })
    }
    console.log(`release output ready: ${dir}${replaced ? ' (replaced previously owned output)' : ''}`)
  }
} catch (error) {
  console.error(`FAIL ${(error as Error).message}`)
  console.error('Build in an isolated checkout; do not overwrite a preserved candidate.')
  process.exit(1)
}

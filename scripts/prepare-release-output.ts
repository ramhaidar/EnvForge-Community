/**
 * Prepare the community release output directory before electron-builder runs.
 *
 * Removes the transient `dist` and `node-pty/build` trees unconditionally (they live inside
 * the checkout and are rebuilt every time), then prepares `release-community` through the
 * marker-owned guard. A directory that already holds a preserved candidate is missing the
 * ownership marker, so this script refuses to delete it and tells the operator to build in
 * an isolated checkout instead of destroying evidence.
 */
import { rmSync } from 'node:fs'
import { join } from 'node:path'

import { prepareOwnedOutputDir } from './lib/safe-output'

const root = process.cwd()
for (const transient of ['dist', join('node_modules', 'node-pty', 'build')]) {
  rmSync(join(root, transient), { recursive: true, force: true })
}

try {
  const { dir, replaced } = prepareOwnedOutputDir(join(root, 'release-community'), {
    allowedRoots: [root]
  })
  console.log(`release output ready: ${dir}${replaced ? ' (replaced previously owned output)' : ''}`)
} catch (error) {
  console.error(`FAIL ${(error as Error).message}`)
  console.error(
    'Build in an isolated checkout, or move the existing frozen candidate out of release-community and rerun.'
  )
  process.exit(1)
}

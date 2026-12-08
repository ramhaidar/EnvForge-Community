/**
 * Remove electron-builder's generated auto-update descriptors from the fresh output.
 *
 * Runs after electron-builder and before release validation. Only the exact generated
 * descriptors (`latest*.yml`/`latest*.yaml` and `*.blockmap`) are deleted, and only from a
 * directory that carries the ownership marker this tooling wrote. The release validator's
 * own rejection stays in place as a second line of defence.
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { sanitizeGeneratedUpdateArtifacts } from './lib/release-sanitize'

const dir = join(process.cwd(), 'release-community')
if (!existsSync(dir)) {
  console.warn(`release output ${dir} does not exist; nothing to sanitize`)
  process.exit(0)
}

try {
  const { removed } = sanitizeGeneratedUpdateArtifacts(dir)
  if (removed.length > 0) {
    console.log(`removed generated update descriptors: ${removed.join(', ')}`)
  } else {
    console.log('no generated update descriptors present')
  }
} catch (error) {
  console.error(`FAIL ${(error as Error).message}`)
  process.exit(1)
}

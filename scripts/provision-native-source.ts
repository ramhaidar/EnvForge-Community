/**
 * Provision the reviewed native corresponding-source inputs into a controlled cache.
 *
 *   corepack yarn provision:native-source --cache=<dir> [--offline] [--only=id,id]
 *
 * This is the step that was missing from the release pipeline: the workflow assembled the
 * source bundle from a cache nothing ever filled, so a clean runner could only fail closed.
 * The cache is written here, from the pinned origins, and every byte is verified against its
 * trusted pin before it is admitted.
 *
 * `--offline` verifies a cache that was seeded earlier and names every missing component id;
 * it never touches the network, so a missing prerequisite cannot be hidden behind a no-op.
 */
import { resolve } from 'node:path'

import {
  DEFAULT_NATIVE_SOURCE_CACHE,
  formatProvisionOutcome,
  provisionNativeSource
} from './lib/native-source-provision'

const isEntrypoint = (): boolean =>
  Boolean(process.argv[1]) && resolve(process.argv[1]) === resolve(import.meta.filename)

if (isEntrypoint()) {
  const argValue = (prefix: string): string | undefined => {
    const found = process.argv.find((argument) => argument.startsWith(prefix))
    return found ? found.slice(prefix.length) : undefined
  }

  const cacheDir = argValue('--cache=') ?? DEFAULT_NATIVE_SOURCE_CACHE
  const offline = process.argv.includes('--offline')
  const onlyArg = argValue('--only=')
  const only = onlyArg ? onlyArg.split(',').map((id) => id.trim()).filter(Boolean) : undefined

  const outcome = await provisionNativeSource({ cacheDir, offline, only })
  console.log(formatProvisionOutcome(outcome))
  process.exit(outcome.ok ? 0 : 1)
}

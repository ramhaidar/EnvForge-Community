#!/usr/bin/env node
/**
 * Release version preflight.
 *
 * Runs before any dependency installation or packaging. The requested version must be
 * exactly the version declared in package.json: the installer name, the portable name,
 * the executable metadata and the release title are all derived from that single number,
 * so a run with a different value would publish files whose names disagree with their own
 * version resource.
 *
 * Plain Node, no dependencies, so it can run before `yarn install`.
 *
 * Usage: node scripts/release-version-preflight.mjs --version 4.21.1
 * Output: version=4.21.1 / tag=v4.21.1 (also appended to GITHUB_OUTPUT when set).
 */
import { readFileSync } from 'node:fs'
import { appendFileSync } from 'node:fs'
import { resolve } from 'node:path'

const SUPPORTED = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/

const fail = (message) => {
  console.error(`::error::${message}`)
  process.exitCode = 1
}

const emit = (key, value) => {
  console.log(`${key}=${value}`)
  const output = process.env.GITHUB_OUTPUT
  if (output) {
    appendFileSync(output, `${key}=${value}\n`)
  }
}

const args = process.argv.slice(2)
const flag = args.indexOf('--version')
if (flag === -1 || flag === args.length - 1) {
  fail('release-version-preflight: --version is required')
} else {
  const requested = args[flag + 1]
  const packageFile = process.env.PACKAGE_JSON ?? resolve('package.json')
  let declared
  try {
    declared = JSON.parse(readFileSync(packageFile, 'utf8')).version
  } catch (e) {
    fail(`release-version-preflight: cannot read ${packageFile} (${e.message})`)
  }

  if (!process.exitCode) {
    if (!SUPPORTED.test(requested)) {
      fail(
        `release-version-preflight: "${requested}" is not X.Y.Z without pre-release or build metadata`
      )
    } else if (requested !== declared) {
      fail(
        `release-version-preflight: requested version ${requested} does not match package.json version ${declared}; ` +
          'update package.json or dispatch the version it declares'
      )
    } else {
      emit('version', requested)
      emit('tag', `v${requested}`)
    }
  }
}

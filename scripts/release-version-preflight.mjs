#!/usr/bin/env node
/**
 * Release version preflight.
 *
 * Runs before any dependency installation or packaging. The requested version must be
 * exactly the version declared in package.json: the installer name, the portable name,
 * the executable metadata and the release title are all derived from that single number,
 * so a run with a different value would publish files whose names disagree with their own
 * version resource. Every builder config's buildVersion (and electronVersion, when the
 * config declares one) must agree with the same two numbers: community configs inherit
 * the official ones, so a stale base config would otherwise ship a mismatched version
 * resource under correct file names.
 *
 * Plain Node, no dependencies, so it can run before `yarn install`.
 *
 * Usage: node scripts/release-version-preflight.mjs --version 4.21.1
 * Output: version=4.21.1 / tag=v4.21.1 (also appended to GITHUB_OUTPUT when set).
 */
import { existsSync, readFileSync } from 'node:fs'
import { appendFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const SUPPORTED_VERSION = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/

/** Builder configs whose declared buildVersion/electronVersion must match package.json. */
export const BUILDER_CONFIG_FILES = [
  'configs/electron-builder.ts',
  'configs/electron-builder.linux.ts',
  'configs/electron-builder.win.ts',
  'configs/electron-builder.win.community.ts',
  'configs/electron-builder.mac.community.ts',
  'configs/electron-builder.linux.community.ts',
  'configs/electron-builder.mac.local.ts',
  'configs/electron-builder.win.local.ts'
]

const declaredValues = (text, key) => {
  const values = []
  const pattern = new RegExp(`${key}:\\s*'([^']+)'`, 'g')
  for (const match of text.matchAll(pattern)) values.push(match[1])
  return values
}

/**
 * Problems for every builder config under rootDir whose buildVersion disagrees with version
 * or whose electronVersion disagrees with electronVersion (when either is provided).
 * A listed config that does not exist is itself a problem: the cross-platform manifest
 * needs every platform's entrypoint present before a dispatch.
 */
export const findBuilderVersionMismatches = (rootDir, version, electronVersion) => {
  const problems = []
  for (const file of BUILDER_CONFIG_FILES) {
    const path = join(rootDir, file)
    if (!existsSync(path)) {
      problems.push(`builder_config_missing:${file}`)
      continue
    }
    const text = readFileSync(path, 'utf8')
    if (version) {
      for (const value of declaredValues(text, 'buildVersion')) {
        if (value !== version) problems.push(`builder_config_version_mismatch:${file}:buildVersion=${value}`)
      }
    }
    if (electronVersion) {
      for (const value of declaredValues(text, 'electronVersion')) {
        if (value !== electronVersion) problems.push(`builder_config_electron_mismatch:${file}:electronVersion=${value}`)
      }
    }
  }
  return problems
}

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

const main = () => {
  const args = process.argv.slice(2)
  const flag = args.indexOf('--version')
  if (flag === -1 || flag === args.length - 1) {
    fail('release-version-preflight: --version is required')
    return
  }
  const requested = args[flag + 1]
  const packageFile = process.env.PACKAGE_JSON ?? resolve('package.json')
  let declared
  let electron
  try {
    const pkg = JSON.parse(readFileSync(packageFile, 'utf8'))
    declared = pkg.version
    electron = String(pkg.devDependencies?.electron ?? '').replace(/^[^0-9]*/, '') || undefined
  } catch (e) {
    fail(`release-version-preflight: cannot read ${packageFile} (${e.message})`)
    return
  }

  if (!SUPPORTED_VERSION.test(requested)) {
    fail(`release-version-preflight: "${requested}" is not X.Y.Z without pre-release or build metadata`)
    return
  }
  if (requested !== declared) {
    fail(
      `release-version-preflight: requested version ${requested} does not match package.json version ${declared}; ` +
        'update package.json or dispatch the version it declares'
    )
    return
  }
  const rootDir = resolve(packageFile, '..')
  for (const problem of findBuilderVersionMismatches(rootDir, declared, electron)) {
    fail(`release-version-preflight: ${problem} (declared version ${declared}${electron ? `, electron ${electron}` : ''})`)
  }
  if (!process.exitCode) {
    emit('version', requested)
    emit('tag', `v${requested}`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
}

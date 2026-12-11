/** Canonical local/CI release preparation. No network upload or publication. */
import { spawnSync } from 'node:child_process'
import { constants, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const RUST_CAPTURE_TOOLCHAIN = '1.100.1' // measured capture in qualification FINAL-REPORT §0.5
const bundleName = 'EnvHarbor-Community-native-source-8.18.7.tar.gz'

export function runFullRelease({ root = projectRoot, prepareOnly = false, execute = spawnSync } = {}) {
  const env = { ...process.env, PATH: `${path.join(root, 'node_modules', '.bin')}${path.delimiter}${process.env.PATH ?? ''}` }
  function run(command, args, overrides = {}) {
    const result = execute(command, args, { cwd: root, stdio: 'inherit', env: { ...env, ...overrides } })
    if (result.error) throw result.error
    if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed (exit ${result.status ?? 'unknown'})`)
  }
  const tsx = (script, args = [], overrides = {}) => run(process.execPath, ['node_modules/tsx/dist/cli.mjs', `scripts/${script}`, ...args], overrides)
  // This check cannot delete or modify an earlier candidate, even if it has an ownership marker.
  if (!prepareOnly) tsx('prepare-release-output.ts', ['--check-only', '--require-empty'])
  const cacheRoot = path.join(root, '.native-source-cache')
  mkdirSync(cacheRoot, { recursive: true })
  // Fresh per-run cache: do not trust or delete a manually seeded Rust vendor tree.
  const cache = mkdtempSync(path.join(cacheRoot, 'release-'))
  const cacheArg = `--cache=${cache}`
  const prepared = path.join(cache, 'prepared')
  console.log(`Native source workspace: ${cache}`)
  tsx('provision-native-source.ts', [cacheArg])
  tsx('provision-native-source.ts', [cacheArg, '--offline'])
  run('rustup', ['toolchain', 'install', RUST_CAPTURE_TOOLCHAIN, '--profile', 'minimal'])
  tsx('capture-rust-vendor.ts', [cacheArg], { RUSTUP_TOOLCHAIN: RUST_CAPTURE_TOOLCHAIN })
  const toolchain = readFileSync(path.join(cache, 'rust-toolchain.txt'), 'utf8').trim()
  if (!toolchain.startsWith(`rustc ${RUST_CAPTURE_TOOLCHAIN} `)) throw new Error(`Unexpected capture toolchain: ${toolchain}`)
  tsx('prepare-native-source.ts', [`--out=${prepared}`, cacheArg, '--no-provision',
    `--rust-vendor=${path.join(cache, 'rust-vendor')}`, `--cargo-lock=${path.join(cache, 'Cargo.lock')}`, `--toolchain=${toolchain}`])
  const bundle = path.join(prepared, bundleName)
  if (!existsSync(bundle)) throw new Error('Native source preparation did not produce the verified bundle')
  if (prepareOnly) {
    console.log(`Preparation only; no binary build: ${bundle}`)
    return { cache, bundle }
  }
  // Keep the binary entrypoints useful for private development. The canonical release path
  // requires both binary targets and both corresponding-source bundles.
  run(process.execPath, ['scripts/run-community-build.mjs'], { NODE_ENV: 'production', CSC_IDENTITY_AUTO_DISCOVERY: 'false' })
  const output = path.join(root, 'release-community')
  if (!existsSync(path.join(output, '.envforge-build-output'))) throw new Error('Missing build-output ownership marker')
  copyFileSync(bundle, path.join(output, bundleName), constants.COPYFILE_EXCL)
  tsx('community-release-artifacts.ts')
  return { cache, bundle: path.join(output, bundleName) }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2)
    if (args.some(arg => arg !== '--prepare-only')) throw new Error('Usage: yarn build:win:community:release [--prepare-only]')
    if (!args.includes('--prepare-only') && (process.platform !== 'win32' || process.arch !== 'x64')) throw new Error('Full release packaging requires Windows x64')
    if (!existsSync(path.join(projectRoot, 'node_modules', 'tsx', 'dist', 'cli.mjs'))) {
      throw new Error('Dependencies are not installed. Run: corepack yarn deps:install (it supplies the WindowsApp.lib linker input the native addons need).')
    }
    runFullRelease({ prepareOnly: args.includes('--prepare-only') })
  } catch (error) {
    console.error(`FAIL ${error.message}`)
    process.exitCode = 1
  }
}

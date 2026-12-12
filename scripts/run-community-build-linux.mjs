import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { build as esbuild } from 'esbuild'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const binDirectory = path.join(root, 'node_modules', '.bin')
const onLinuxX64 = process.platform === 'linux' && process.arch === 'x64'

function run(command, args, cwd = root, env = process.env) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: { ...env, PATH: `${binDirectory}${path.delimiter}${env.PATH ?? ''}` }
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed with exit code ${result.status ?? 1}`)
}

if (!onLinuxX64) {
  throw new Error('build:linux:community can only be used on Linux x64 (the manifest publishes linux-x64 only)')
}

// Reject unsafe output before regenerating the Go helper or removing transient files.
run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/prepare-release-output.ts', '--check-only'])

// The Go helper must be the production build from this tree (canonical helper script).
{
  const probe = spawnSync('go', ['version'], { encoding: 'utf8' })
  if (probe.error || probe.status !== 0) {
    throw new Error('Go is required to build the Linux helper. Install Go (see .github/workflows/community-release.yml GO_VERSION), ensure go is on PATH, then rerun yarn build:linux:community.')
  }
  const helperDir = path.join(root, 'src/helper-go')
  run('bash', ['build-os.sh'], helperDir)
  if (!existsSync(path.join(helperDir, 'dist', 'flyenv-helper-linux-amd64-v1'))) {
    throw new Error('Linux helper build did not produce src/helper-go/dist/flyenv-helper-linux-amd64-v1. Verify Go is installed.')
  }
}

// Guarded, marker-owned output preparation (see run-community-build.mjs).
run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/prepare-release-output.ts'])

await esbuild({
  entryPoints: [path.join(root, 'scripts/app-builder-linux-community.ts')],
  bundle: true,
  packages: 'external',
  inject: [path.join(root, 'scripts/shim-dynamic-require.mjs')],
  format: 'esm',
  platform: 'node',
  outfile: path.join(root, 'electron/app-builder-linux-community.mjs')
})

run(process.execPath, ['electron/app-builder-linux-community.mjs', ...process.argv.slice(2)])
// Strip electron-builder's generated auto-update descriptors from the fresh owned output
// before anything validates or publishes the directory.
run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/sanitize-release-output.ts'])

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { build as esbuild } from 'esbuild'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const binDirectory = path.join(root, 'node_modules', '.bin')
const onMac = process.platform === 'darwin'

function run(command, args, cwd = root, env = process.env) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: { ...env, PATH: `${binDirectory}${path.delimiter}${env.PATH ?? ''}` }
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed with exit code ${result.status ?? 1}`)
}

if (!onMac) {
  throw new Error('build:mac:community can only be used on macOS')
}

// Reject unsafe output before regenerating the Go helper or removing transient files.
run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/prepare-release-output.ts', '--check-only'])

// The Go helper carries a sealed-installation protocol check; it must be the production
// build from this tree (CGO + macOS SDK via the canonical helper script), never a stray copy.
{
  const probe = spawnSync('go', ['version'], { encoding: 'utf8' })
  if (probe.error || probe.status !== 0) {
    throw new Error('Go is required to build the macOS helper. Install Go (see .github/workflows/community-release.yml GO_VERSION), ensure go is on PATH, then rerun yarn build:mac:community.')
  }
  const helperDir = path.join(root, 'src/helper-go')
  run('bash', ['build.sh'], helperDir)
  const expected = process.arch === 'arm64' ? 'flyenv-helper-darwin-arm64' : 'flyenv-helper-darwin-amd64'
  if (!existsSync(path.join(helperDir, 'dist', expected))) {
    throw new Error(`macOS helper build did not produce src/helper-go/dist/${expected}. Verify Go, clang and the macOS SDK.`)
  }
}

// Guarded, marker-owned output preparation (see run-community-build.mjs).
run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/prepare-release-output.ts'])

await esbuild({
  entryPoints: [path.join(root, 'scripts/app-builder-mac-community.ts')],
  bundle: true,
  packages: 'external',
  inject: [path.join(root, 'scripts/shim-dynamic-require.mjs')],
  format: 'esm',
  platform: 'node',
  outfile: path.join(root, 'electron/app-builder-mac-community.mjs')
})

// The renderer build is the heap peak (it exhausted the ~2 GiB default on CI runners). Size
// the child's heap from host RAM, preserving any NODE_OPTIONS the caller already set.
const totalMiB = Math.floor(
  Number(spawnSync('sysctl', ['-n', 'hw.memsize'], { encoding: 'utf8' }).stdout?.trim()) / 1048576
) || 0
const heapMiB = totalMiB >= 16384 ? 8192 : totalMiB >= 12288 ? 6144 : 4096
const existingNodeOptions = process.env.NODE_OPTIONS ?? ''
const childEnv = /--max-old-space-size=/.test(existingNodeOptions)
  ? process.env
  : { ...process.env, NODE_OPTIONS: `${existingNodeOptions} --max-old-space-size=${heapMiB}`.trim() }
const heapProbe = spawnSync(
  process.execPath,
  ['-p', "require('v8').getHeapStatistics().heap_size_limit"],
  { encoding: 'utf8', env: childEnv }
)
console.log(
  `macOS build host RAM: ${totalMiB} MiB; effective V8 heap limit for the build child: ${heapProbe.stdout?.trim() || 'unknown'} bytes`
)
run(process.execPath, ['electron/app-builder-mac-community.mjs', ...process.argv.slice(2)], root, childEnv)
// Strip electron-builder's generated auto-update descriptors from the fresh owned output
// before anything validates or publishes the directory.
run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/sanitize-release-output.ts'])

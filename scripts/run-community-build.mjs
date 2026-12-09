import { spawnSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { build as esbuild } from 'esbuild'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const binDirectory = path.join(root, 'node_modules', '.bin')
const helperRelativePath = 'src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe'
const helperPath = path.join(root, helperRelativePath)
const onWindowsX64 = process.platform === 'win32' && process.arch === 'x64'

function run(command, args, cwd = root, env = process.env) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: { ...env, PATH: `${binDirectory}${path.delimiter}${env.PATH ?? ''}` }
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed with exit code ${result.status ?? 1}`)
}

// Reject unsafe output before regenerating the Go helper or removing transient files.
run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/prepare-release-output.ts', '--check-only'])

if (onWindowsX64) {
  const goCandidates = (process.env.PATH ?? '').split(path.delimiter)
    .map((directory) => path.join(directory, 'go.exe'))
    .filter((candidate) => existsSync(candidate))
  const goCommand = goCandidates.find((candidate) => {
    const probe = spawnSync(candidate, ['version'], { cwd: root, encoding: 'utf8' })
    return !probe.error && probe.status === 0 && /go1\.24\.5|go1\.2[5-9]\.|go1\.[3-9]\d\./.test(probe.stdout)
  })
  if (!goCommand) {
    throw new Error('Go 1.24.5+ is required to build the Windows helper. Install a supported Go version from https://go.dev/dl/, ensure its go.exe precedes older Go versions on PATH, then rerun yarn build:win:community.')
  }
  if (!existsSync(path.join(root, 'src/helper-go/go.mod')) || !existsSync(path.join(root, 'src/helper-go/build-win.ps1'))) {
    throw new Error('Go helper build prerequisites are missing. Restore src/helper-go/go.mod and src/helper-go/build-win.ps1 before building.')
  }
  rmSync(helperPath, { force: true })
  const helperDir = path.join(root, 'src/helper-go')
  const goEnv = {
    ...process.env,
    PATH: `${path.dirname(goCommand)}${path.delimiter}${process.env.PATH ?? ''}`,
    GOROOT: path.dirname(path.dirname(goCommand)),
    GOCACHE: path.join(root, 'node_modules', '.cache', 'flyenv-go-build')
  }
  run(goCommand, ['mod', 'download'], helperDir, goEnv)
  run(goCommand, ['run', 'github.com/tc-hib/go-winres@v0.3.1', 'make'], helperDir, goEnv)
  run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'build-win.ps1'], helperDir, goEnv)
  run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/helper-version-sync-test.ts'])
  if (!existsSync(helperPath)) {
    throw new Error(`Go helper build did not produce ${helperRelativePath}. Verify Go 1.24.5+, PowerShell, go-winres and Windows x64 build prerequisites.`)
  }
}

// Guarded, marker-owned output preparation. This refuses to delete a non-empty
// `release-community/` that this tooling did not create (for example a preserved
// candidate) and tells the operator to build in an isolated checkout.
run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/prepare-release-output.ts'])

await esbuild({
  entryPoints: [path.join(root, 'scripts/app-builder-win-community.ts')],
  bundle: true,
  packages: 'external',
  inject: [path.join(root, 'scripts/shim-dynamic-require.mjs')],
  format: 'esm',
  platform: 'node',
  outfile: path.join(root, 'electron/app-builder-win-community.mjs')
})

if (onWindowsX64 && !existsSync(helperPath)) {
  throw new Error(`Required Windows Go helper is missing before Electron Builder: ${helperRelativePath}`)
}
run(process.execPath, ['electron/app-builder-win-community.mjs', ...process.argv.slice(2)])
// Strip electron-builder's generated auto-update descriptors from the fresh owned output
// before anything validates or publishes the directory.
run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/sanitize-release-output.ts'])
run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/assemble-libvips-source.ts'])

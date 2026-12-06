import { spawnSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { build as esbuild } from 'esbuild'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const binDirectory = path.join(root, 'node_modules', '.bin')

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, PATH: `${binDirectory}${path.delimiter}${process.env.PATH ?? ''}` }
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exitCode = result.status ?? 1
  return result.status === 0
}

for (const output of ['dist', 'release-community', 'node_modules/node-pty/build']) {
  rmSync(path.join(root, output), { recursive: true, force: true })
}

await esbuild({
  entryPoints: [path.join(root, 'scripts/app-builder-win-community.ts')],
  bundle: true,
  packages: 'external',
  inject: [path.join(root, 'scripts/shim-dynamic-require.mjs')],
  format: 'esm',
  platform: 'node',
  outfile: path.join(root, 'electron/app-builder-win-community.mjs')
})

run(process.execPath, ['electron/app-builder-win-community.mjs'])

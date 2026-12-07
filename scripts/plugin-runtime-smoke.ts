import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { delimiter } from 'node:path'
import { mkdtemp, mkdir, readFile, rm, writeFile, rename } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getLocalElectronExecutable, stopOwnedChild, waitForSmokeResult } from './smoke-runner-lifecycle'

const require = createRequire(import.meta.url)
const sevenZip = require('7zip-min-electron') as {
  pack(source: string, target: string, callback: (error?: Error | null) => void): void
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const smokeRoot = await mkdtemp(path.join(tmpdir(), 'flyenv-plugin-runtime-smoke-'))
const markerPath = path.join(smokeRoot, '.flyenv-smoke-root')
await writeFile(markerPath, JSON.stringify({ owner: 'plugin-runtime-smoke', createdAt: new Date().toISOString() }), { flag: 'wx' })
const resultPath = path.join(smokeRoot, 'result.json')
const dataRoot = path.join(smokeRoot, 'data')
let runner: ReturnType<typeof spawn> | undefined
const fixtureCatalogPath = path.join(smokeRoot, 'community-fixture-catalog.json')
const storagePaths = {
  BaseDir: dataRoot,
  pluginsRoot: path.join(smokeRoot, 'plugins'),
  pluginsJson: path.join(smokeRoot, 'plugins.json'),
  installSecret: path.join(smokeRoot, '.plugin-install-secret'),
  pluginData: path.join(dataRoot, 'plugins-data', 'runtime-smoke-plugin')
}

function packageManagerCommand() {
  const envPath = process.env.npm_execpath ?? process.env.YARN_CLI_PATH
  if (process.platform === 'win32') {
    const pathDirs = (process.env.PATH ?? '').split(delimiter)
    const yarnCmd = pathDirs.map((dir) => path.join(dir, 'yarn.cmd'))
      .concat(envPath && path.extname(envPath).toLowerCase() === '.cmd' ? [envPath] : [])
      .find((file) => {
        try { return require('node:fs').existsSync(file) } catch { return false }
      })
    if (yarnCmd) return { command: process.env.ComSpec ?? 'cmd.exe', args: ['/d', '/s', '/c', `""${yarnCmd}" run build-dev-runner"`], complete: true }
  }
  if (envPath && path.isAbsolute(envPath) && path.extname(envPath).toLowerCase() === '.js') {
    return { command: process.execPath, args: [envPath, 'run', 'build-dev-runner'], complete: true }
  }
  return { command: process.env.npm_config_user_agent?.startsWith('yarn/') ? 'yarn' : 'corepack', args: ['yarn', 'run', 'build-dev-runner'] }
}

const pack = (source: string, target: string) =>
  new Promise<void>((resolve, reject) =>
    sevenZip.pack(source, target, (error) => (error ? reject(error) : resolve()))
  )

const createPackage = async (version: string) => {
  const packageRoot = path.join(smokeRoot, `runtime-smoke-${version}`)
  await mkdir(path.join(packageRoot, 'render'), { recursive: true })
  await mkdir(path.join(packageRoot, 'fork'), { recursive: true })
  await writeFile(
    path.join(packageRoot, 'plugin.json'),
    JSON.stringify({
      apiVersion: 1,
      id: 'runtime-smoke-plugin',
      name: 'Runtime Smoke Plugin',
      version,
      module: {
        typeFlag: 'runtime-smoke-plugin',
        moduleType: 'other',
        label: 'Runtime Smoke',
        isService: true
      },
      entry: { render: 'render/index.mjs', fork: 'fork/index.mjs' }
    })
  )
  await writeFile(
    path.join(packageRoot, 'render/index.mjs'),
    `const Smoke = { template: '<div data-runtime-smoke="ready">runtime-smoke</div>' }
export default { typeFlag: 'runtime-smoke-plugin', label: 'Runtime Smoke', asideIndex: 999, index: Smoke, aside: Smoke, version: ${JSON.stringify(version)} }`
  )
  await writeFile(
    path.join(packageRoot, 'fork/index.mjs'),
    `
// Matches the ForkPromise contract of real fork modules: exec(...).on().then()
// resolves with the RAW data; BaseManager wraps it via ProcessSendSuccess.
const response = (data) => ({
  on() { return this },
  then(resolve) { return Promise.resolve(data).then(resolve) }
})
export default {
  init() {},
  exec(name, item) {
    if (name === 'allInstalledVersions') return response([{ version: ${JSON.stringify(version)}, bin: 'runtime-smoke', enable: true }])
    if (name === 'fetchAllOnlineVersion') return response([{ version: ${JSON.stringify(version)}, mVersion: ${JSON.stringify(version)}, url: 'http://127.0.0.1/runtime-smoke.zip', zip: '/flyenv-smoke/runtime-smoke.zip', bin: '/flyenv-smoke/runtime-smoke', appDir: '/flyenv-smoke', name: 'RuntimeSmoke', downloaded: false, installed: false }])
    if (name === 'startService') return response({ started: true, version: item?.version })
    if (name === 'stopService') return response({ stopped: true, version: item?.version })
    return response(true)
  }
}
`
  )
  const archivePath = path.join(smokeRoot, `runtime-smoke-${version}.flyenv-plugin`)
  await pack(packageRoot, archivePath)
  const bytes = await readFile(archivePath)
  return { bytes, sha256: createHash('sha256').update(bytes).digest('hex') }
}

const writeResult = async (value: unknown) => {
  const temporary = `${resultPath}.${process.pid}.tmp`
  await writeFile(temporary, JSON.stringify(value), { flag: 'w' })
  await rename(temporary, resultPath)
}

const stopRunner = async () => {
  if (runner) await stopOwnedChild(runner)
}

const v1 = await createPackage('1.0.0')
const v2 = await createPackage('2.0.0')
let phase = 1
const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1')
  if (url.pathname === '/registry.json') {
    const version = phase === 1 ? '1.0.0' : '2.0.0'
    const artifact = phase === 1 ? v1 : v2
    response.setHeader('content-type', 'application/json')
    response.end(
      JSON.stringify({
        schemaVersion: 1,
        plugins: [
          {
            id: 'runtime-smoke-plugin',
            name: 'Runtime Smoke Plugin',
            version,
            apiVersion: 1,
            license: 'MIT',
            licenseUrl: 'https://opensource.org/licenses/MIT',
            artifact: {
              url: `http://127.0.0.1:${(server.address() as any).port}/runtime-smoke-${version}.flyenv-plugin`,
              sha256: artifact.sha256
            }
          }
        ]
      })
    )
    return
  }
  if (url.pathname === '/runtime-smoke-1.0.0.flyenv-plugin') {
    phase = 2
    response.end(v1.bytes)
    return
  }
  if (url.pathname === '/runtime-smoke-2.0.0.flyenv-plugin') {
    response.end(v2.bytes)
    return
  }
  response.statusCode = 404
  response.end('not found')
})

try {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const port = (server.address() as any).port
  const registryUrl = `http://127.0.0.1:${port}/registry.json`
  process.env.FLYENV_PLUGIN_REGISTRY_URL = registryUrl
  await writeFile(fixtureCatalogPath, JSON.stringify({ schemaVersion: 1, plugins: [{ id: 'runtime-smoke-plugin', name: 'Runtime Smoke Plugin', version: '1.0.0', apiVersion: 1, license: 'MIT', licenseUrl: 'https://opensource.org/licenses/MIT', artifact: { url: `http://127.0.0.1:${port}/runtime-smoke-1.0.0.flyenv-plugin`, sha256: v1.sha256 } }] }))
  await getLocalElectronExecutable(require)
  await new Promise<void>((resolve, reject) => {
    const manager = packageManagerCommand()
    const build = spawn(manager.command, manager.args, {
      cwd: root,
      stdio: 'inherit',
      windowsVerbatimArguments: process.platform === 'win32' && (manager.command === (process.env.ComSpec ?? 'cmd.exe') || manager.command === 'corepack')
    })
    build.once('error', reject)
    build.once('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`build-dev-runner exited ${code}`))
    )
  })

  const launchPhase = async (smokePhase: 'install' | 'verify') => {
    await rm(resultPath, { force: true })
    let output = ''
    runner = spawn(process.execPath, ['electron/dev-runner.mjs'], {
      cwd: root,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        NODE_ENV: 'development',
        FLYENV_DATA_ROOT: dataRoot,
        FLYENV_SMOKE_ROOT: smokeRoot,
        FLYENV_PLUGIN_REGISTRY_URL: registryUrl,
        FLYENV_PLUGIN_SMOKE: '1',
        FLYENV_PLUGIN_SMOKE_PHASE: smokePhase,
        FLYENV_PLUGIN_SMOKE_RESULT: resultPath
      }
    })
    const collect = (chunk: Buffer) => {
      output = `${output}${chunk.toString()}`.slice(-100_000)
    }
    runner.stdout?.on('data', collect)
    runner.stderr?.on('data', collect)
    const result = await waitForSmokeResult({ child: runner!, resultPath, timeoutMs: 90_000 }).catch((error) => {
      throw new Error(`${error instanceof Error ? error.message : String(error)}\n${output}`)
    })
    const emittedPaths = output.match(/SMOKE_STORAGE_PATHS\s+(\{[^\r\n]+\})/)
    assert.ok(emittedPaths, 'Electron must report actual plugin storage paths')
    const actualPaths = JSON.parse(emittedPaths[1]) as Record<string, string>
    const underFixture = (value: string) => path.resolve(value).toLowerCase().startsWith(`${path.resolve(smokeRoot)}${path.sep}`.toLowerCase())
    for (const [name, value] of Object.entries(actualPaths)) assert.ok(underFixture(value), `${name} escaped fixture: ${value}`)
    assert.ok(underFixture(storagePaths.pluginData), 'plugin runtime data must be under fixture')
    await stopRunner()
    return result
  }

  const installed = await launchPhase('install')
  assert.equal(installed.ok, true, installed.error)
  assert.deepEqual(installed.checkpoints, ['install'])
  const result = await launchPhase('verify')
  assert.equal(result.ok, true, result.error)
  const expected = [
    'install',
    'relaunch',
    'renderer-route',
    'fork-version-scan',
    'start-stop',
    'version-list',
    'update',
    'hot-fork-update',
    'disable',
    'hot-disable',
    'poison-brew-module',
    're-enable',
    'hot-reenable',
    'hot-reenable-version-list',
    'hot-reenable-installed-list',
    'uninstall',
    'hot-uninstall',
    'pending-cleanup',
    'runtime-data-preserved'
  ]
  assert.deepEqual(result.checkpoints, expected)
  console.log(`plugin runtime smoke passed: ${result.checkpoints.join(', ')}`)
} finally {
  await stopRunner()
  await new Promise<void>((resolve) => server.close(() => resolve()))
  await rm(smokeRoot, { recursive: true, force: true })
}

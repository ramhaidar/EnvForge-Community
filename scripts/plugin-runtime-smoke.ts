import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { delimiter } from 'node:path'
import { mkdtemp, mkdir, readFile, rm, writeFile, rename, copyFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  getLocalElectronExecutable,
  stopOwnedChild,
  verifyElectronBinaryVersion,
  waitForSmokeResult
} from './smoke-runner-lifecycle'
import { REQUIRED_SMOKE_STORAGE_KEYS, type SmokeStoragePaths } from '../src/shared/plugin-smoke-result'

const require = createRequire(import.meta.url)
const sevenZip = require('7zip-min-electron') as {
  pack(source: string, target: string, callback: (error?: Error | null) => void): void
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const smokeRoot = await mkdtemp(path.join(tmpdir(), 'flyenv-plugin-runtime-smoke-'))
const smokeNonce = randomUUID()
const markerPath = path.join(smokeRoot, '.flyenv-smoke-root')
await writeFile(markerPath, JSON.stringify({ owner: 'plugin-runtime-smoke', nonce: smokeNonce, createdAt: new Date().toISOString() }), { flag: 'wx' })
const resultPath = path.join(smokeRoot, 'result.json')
const dataRoot = path.join(smokeRoot, 'data')
let runner: ReturnType<typeof spawn> | undefined
const fixtureCatalogPath = path.join(smokeRoot, 'community-fixture-catalog.json')
const storagePaths = {
  BaseDir: dataRoot,
  pluginsRoot: path.join(smokeRoot, 'plugins'),
  pluginsJson: path.join(smokeRoot, 'plugins.json'),
  installSecret: path.join(smokeRoot, '.plugin-install-secret'),
  pluginData: path.join(dataRoot, 'plugin-data', 'runtime-smoke-dedicated-plugin')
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

const createDedicatedPackage = async (version: string) => {
  const packageRoot = path.join(smokeRoot, `runtime-smoke-dedicated-${version}`)
  await mkdir(path.join(packageRoot, 'render'), { recursive: true })
  await mkdir(path.join(packageRoot, 'fork'), { recursive: true })
  await writeFile(
    path.join(packageRoot, 'plugin.json'),
    JSON.stringify({
      apiVersion: 2,
      id: 'runtime-smoke-dedicated-plugin',
      name: 'Runtime Smoke Dedicated Plugin',
      version,
      module: {
        typeFlag: 'runtime-smoke-dedicated-plugin',
        moduleType: 'other',
        label: 'Runtime Smoke Dedicated',
        isService: false
      },
      entry: { render: 'render/index.mjs', fork: 'fork/index.mjs' },
      runtime: { mode: 'dedicated', dataAccess: 'exclusive' }
    })
  )
  await writeFile(
    path.join(packageRoot, 'render/index.mjs'),
    `const Smoke = { template: '<div data-runtime-smoke-dedicated="ready">runtime-smoke-dedicated</div>' }
export default { typeFlag: 'runtime-smoke-dedicated-plugin', label: 'Runtime Smoke Dedicated', asideIndex: 998, index: Smoke, aside: Smoke, version: ${JSON.stringify(version)} }`
  )
  await writeFile(
    path.join(packageRoot, 'fork/index.mjs'),
    `import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

class DedicatedSmokeWorker {
  constructor() {
    this.file = ''
    this.dataRoot = ''
  }
  async initialize(descriptor) {
    this.dataRoot = descriptor.dataRoot
    this.file = join(descriptor.dataRoot, 'dedicated-state.json')
  }
  async exec(method, input = {}) {
    if (method === 'write') {
      const payload = { token: input.token, version: ${JSON.stringify(version)} }
      await writeFile(this.file, JSON.stringify(payload), 'utf8')
      return { outcome: 'success', data: { ...payload, dataRoot: this.dataRoot } }
    }
    if (method === 'read') {
      const raw = JSON.parse(await readFile(this.file, 'utf8'))
      return { outcome: 'success', data: { ...raw, version: ${JSON.stringify(version)}, dataRoot: this.dataRoot } }
    }
    throw new Error('invalid_method:' + method)
  }
  async close() {}
}
export default new DedicatedSmokeWorker()
`
  )
  const archivePath = path.join(smokeRoot, `runtime-smoke-dedicated-${version}.flyenv-plugin`)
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
const dv1 = await createDedicatedPackage('1.0.0')
const dv2 = await createDedicatedPackage('2.0.0')
let phase = 1
let dedicatedPhase = 1
const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1')
  if (url.pathname === '/registry.json') {
    const version = phase === 1 ? '1.0.0' : '2.0.0'
    const artifact = phase === 1 ? v1 : v2
    const dVersion = dedicatedPhase === 1 ? '1.0.0' : '2.0.0'
    const dArtifact = dedicatedPhase === 1 ? dv1 : dv2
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
          },
          {
            id: 'runtime-smoke-dedicated-plugin',
            name: 'Runtime Smoke Dedicated Plugin',
            version: dVersion,
            apiVersion: 2,
            license: 'MIT',
            licenseUrl: 'https://opensource.org/licenses/MIT',
            artifact: {
              url: `http://127.0.0.1:${(server.address() as any).port}/runtime-smoke-dedicated-${dVersion}.flyenv-plugin`,
              sha256: dArtifact.sha256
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
  if (url.pathname === '/runtime-smoke-dedicated-1.0.0.flyenv-plugin') {
    dedicatedPhase = 2
    response.end(dv1.bytes)
    return
  }
  if (url.pathname === '/runtime-smoke-dedicated-2.0.0.flyenv-plugin') {
    response.end(dv2.bytes)
    return
  }
  response.statusCode = 404
  response.end('not found')
})

let primaryError: Error | undefined
const phaseLogFiles: string[] = []
try {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const port = (server.address() as any).port
  const registryUrl = `http://127.0.0.1:${port}/registry.json`
  process.env.FLYENV_PLUGIN_REGISTRY_URL = registryUrl
  await writeFile(fixtureCatalogPath, JSON.stringify({ schemaVersion: 1, plugins: [{ id: 'runtime-smoke-plugin', name: 'Runtime Smoke Plugin', version: '1.0.0', apiVersion: 1, license: 'MIT', licenseUrl: 'https://opensource.org/licenses/MIT', artifact: { url: `http://127.0.0.1:${port}/runtime-smoke-1.0.0.flyenv-plugin`, sha256: v1.sha256 } }] }))
  const electronExe = await getLocalElectronExecutable(require)
  await verifyElectronBinaryVersion(electronExe)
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

  const isStrictDescendant = (candidate: string, parent: string) => {
    const resolvedCandidate = path.resolve(candidate)
    const resolvedParent = path.resolve(parent)
    const rel = path.relative(resolvedParent, resolvedCandidate)
    return Boolean(rel) && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel)
  }

  const assertStoragePathsLayout = (actualPaths: SmokeStoragePaths) => {
    for (const key of REQUIRED_SMOKE_STORAGE_KEYS) {
      assert.ok(actualPaths[key], `missing storagePaths.${key}`)
      assert.ok(isStrictDescendant(actualPaths[key], smokeRoot), `${key} escaped fixture: ${actualPaths[key]}`)
    }
    assert.equal(path.resolve(actualPaths.runtimeRoot), path.resolve(dataRoot))
    assert.equal(path.resolve(actualPaths.BaseDir), path.resolve(dataRoot, 'server'))
    assert.equal(path.resolve(actualPaths.pluginsRoot), path.resolve(dataRoot, 'plugins'))
    assert.equal(path.resolve(actualPaths.pluginsJson), path.resolve(dataRoot, 'plugins.json'))
    assert.equal(path.resolve(actualPaths.installSecret), path.resolve(dataRoot, '.plugin-install-secret'))
    assert.ok(actualPaths.pluginData, 'missing storagePaths.pluginData for dedicated fixture')
    assert.ok(isStrictDescendant(actualPaths.pluginData, smokeRoot), `pluginData escaped fixture: ${actualPaths.pluginData}`)
    assert.equal(path.resolve(actualPaths.pluginData), path.resolve(storagePaths.pluginData))
  }

  const launchPhase = async (smokePhase: 'install' | 'verify') => {
    await rm(resultPath, { force: true })
    const runId = randomUUID()
    let stdoutLog = ''
    let stderrLog = ''
    runner = spawn(process.execPath, ['electron/dev-runner.mjs'], {
      cwd: root,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        NODE_ENV: 'development',
        FLYENV_DATA_ROOT: dataRoot,
        FLYENV_SMOKE_ROOT: smokeRoot,
        FLYENV_SMOKE_NONCE: smokeNonce,
        FLYENV_PLUGIN_REGISTRY_URL: registryUrl,
        FLYENV_PLUGIN_SMOKE: '1',
        FLYENV_PLUGIN_SMOKE_PHASE: smokePhase,
        FLYENV_PLUGIN_SMOKE_RUN_ID: runId,
        FLYENV_PLUGIN_SMOKE_RESULT: resultPath
      }
    })
    runner.stdout?.on('data', (chunk: Buffer) => {
      stdoutLog = `${stdoutLog}${chunk.toString()}`.slice(-100_000)
    })
    runner.stderr?.on('data', (chunk: Buffer) => {
      stderrLog = `${stderrLog}${chunk.toString()}`.slice(-100_000)
    })
    let result
    try {
      result = await waitForSmokeResult({
        child: runner!,
        resultPath,
        timeoutMs: 90_000,
        expectedRunId: runId,
        expectedPhase: smokePhase
      })
    } catch (error) {
      throw new Error(`${error instanceof Error ? error.message : String(error)}\n${stdoutLog}\n${stderrLog}`)
    } finally {
      const stdoutFile = path.join(smokeRoot, `${smokePhase}.stdout.log`)
      const stderrFile = path.join(smokeRoot, `${smokePhase}.stderr.log`)
      await writeFile(stdoutFile, stdoutLog).catch(() => {})
      await writeFile(stderrFile, stderrLog).catch(() => {})
      phaseLogFiles.push(stdoutFile, stderrFile)
      await stopRunner()
    }
    assert.equal(result.ok, true, result.ok ? undefined : result.error ?? `Smoke phase ${smokePhase} failed`)
    assertStoragePathsLayout(result.storagePaths)
    return result
  }

  const installed = await launchPhase('install')
  assert.deepEqual(installed.checkpoints, ['install'])
  const result = await launchPhase('verify')
  for (const key of REQUIRED_SMOKE_STORAGE_KEYS) {
    assert.equal(
      path.resolve(result.storagePaths[key]),
      path.resolve(installed.storagePaths[key]),
      `storagePaths.${key} differed between install and verify`
    )
  }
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
    'runtime-data-preserved',
    'dedicated-write',
    'dedicated-update',
    'dedicated-disable-reenable',
    'dedicated-uninstall-data-preserved'
  ]
  assert.deepEqual(result.checkpoints, expected)
  const dedicatedStateFile = path.join(storagePaths.pluginData, 'dedicated-state.json')
  assert.equal(existsSync(dedicatedStateFile), true, 'dedicated plugin data must survive uninstall on disk')
  const dedicatedDisk = JSON.parse(await readFile(dedicatedStateFile, 'utf8'))
  assert.match(String(dedicatedDisk.token), /^dedicated-/)
  assert.equal(existsSync(path.join(dataRoot, 'server', 'plugins-data', 'runtime-smoke-dedicated-plugin')), false, 'dedicated plugin data must not be written to server/plugins-data')
  console.log(`plugin runtime smoke passed: ${result.checkpoints.join(', ')}`)
} catch (error) {
  primaryError = error instanceof Error ? error : new Error(String(error))
} finally {
  const cleanupErrors: string[] = []
  try {
    await stopRunner()
  } catch (err) {
    cleanupErrors.push(`stopRunner: ${err instanceof Error ? err.message : String(err)}`)
  }
  try {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  } catch (err) {
    cleanupErrors.push(`server.close: ${err instanceof Error ? err.message : String(err)}`)
  }
  if (primaryError) {
    try {
      const evidenceDir = await mkdtemp(path.join(tmpdir(), 'flyenv-smoke-evidence-'))
      for (const file of [...phaseLogFiles, resultPath]) {
        if (existsSync(file)) {
          await copyFile(file, path.join(evidenceDir, path.basename(file)))
        }
      }
      console.error(`Smoke failed; diagnostic logs preserved (without secrets) at: ${evidenceDir}`)
    } catch (err) {
      cleanupErrors.push(`preserve-evidence: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  try {
    await rm(smokeRoot, { recursive: true, force: true })
  } catch (err) {
    cleanupErrors.push(`rm(smokeRoot): ${err instanceof Error ? err.message : String(err)}`)
  }
  if (primaryError) {
    if (cleanupErrors.length) {
      primaryError.message = `${primaryError.message}\n[Cleanup errors]: ${cleanupErrors.join('; ')}`
    }
    throw primaryError
  }
  if (cleanupErrors.length) {
    throw new Error(`Smoke cleanup failed: ${cleanupErrors.join('; ')}`)
  }
}

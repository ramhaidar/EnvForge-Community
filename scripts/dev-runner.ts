import { createServer } from 'vite'
import { spawn, ChildProcess } from 'child_process'
import { build } from 'esbuild'
import _fs from 'fs-extra'
import _path from 'path'
import _md5 from 'md5'

import viteConfig from '../configs/vite.config'
import { DoFix } from './fix'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { createRequire } from 'node:module'
import { ElectronKill } from './electron-process-kill'
import { isLinux, isMacOS, isWindows } from '../src/shared/utils'
import { buildLanguageAssets } from './build-language-assets'
import { getLocalElectronExecutable } from './smoke-runner-lifecycle'
import { validateSmokeFixtureLayout } from '../src/shared/community-data-path'

const require = createRequire(import.meta.url)

global.require = require

const __dirname = dirname(fileURLToPath(import.meta.url))

const { copySync } = _fs

const smokeMode = process.env.FLYENV_PLUGIN_SMOKE === '1'
let restart = false
let electronProcess: ChildProcess | null = null
const viteServers: Awaited<ReturnType<typeof createServer>>[] = []
const watchers: ReturnType<typeof _fs.watch>[] = []

async function launchViteDevServer(openInBrowser = false) {
  const config = openInBrowser ? viteConfig.serveConfig : viteConfig.serverConfig
  const server = await createServer({
    ...config,
    configFile: false
  })
  await server.listen()
  viteServers.push(server)
}

let building = false
const buildCallback: any = []

function buildMainProcess() {
  return new Promise(async (resolve, reject) => {
    if (building) {
      buildCallback.push({
        resolve,
        reject
      })
      return
    }
    building = true
    try {
      await DoFix()
      await buildLanguageAssets({
        sourceRoot: _path.resolve(__dirname, '../src/lang'),
        outputRoot: _path.resolve(__dirname, '../dist/electron/static/lang')
      })
    } catch (error) {
      building = false
      for (const callback of buildCallback.splice(0)) callback.reject(error)
      reject(error)
      return
    }
    let promise: Promise<any> | undefined
    if (isMacOS() || isLinux()) {
      console.log('isMacOS || isLinux !!!')
      const config = (await import('../configs/esbuild.config')).default
      promise = Promise.all([
        build(config.dev),
        build(config.devFork),
        ElectronKill(electronProcess)
      ])
    } else if (isWindows()) {
      console.log('isWindows !!!')
      const config = (await import('../configs/esbuild.config.win')).default
      promise = Promise.all([build(config.dev), build(config.devFork), ElectronKill(electronProcess)])
    }
    if (!promise) {
      building = false
      buildCallback.forEach((b: any) => {
        b.reject(new Error('No PLATFORM provided'))
      })
      buildCallback.splice(0)
      reject(new Error('No PLATFORM provided'))
      return
    }
    promise
      .then(() => {
        building = false
        buildCallback.forEach((b: any) => {
          b.resolve(true)
        })
        buildCallback.splice(0)
        resolve(true)
      })
      .catch((e) => {
        console.log('buildMainProcess error', e)
        building = false
        buildCallback.forEach((b: any) => {
          b.reject(e)
        })
        buildCallback.splice(0)
        reject(e)
      })
  })
}

function logPrinter(data: string[]) {
  let log = '\n'

  data = data.toString().split(/\r?\n/)
  data.forEach((line) => {
    log += `  ${line}\n`
  })

  if (log.includes('EGL Driver message (Error) eglQueryDeviceAttribEXT: Bad attribute.')) {
    return
  }

  if (/[0-9A-z]+/.test(log)) {
    console.log(log)
  }
}

async function runElectronApp() {
  const executable = await getLocalElectronExecutable(require)
  const smokeUserDataDir = smokeMode
    ? validateSmokeFixtureLayout({
        fixtureRoot: process.env.FLYENV_SMOKE_ROOT ?? '',
        dataRoot: process.env.FLYENV_DATA_ROOT ?? '',
        resultPath: process.env.FLYENV_PLUGIN_SMOKE_RESULT,
        env: process.env,
        platform: process.platform
      }).userData
    : process.env.FLYENV_DATA_ROOT
      ? _path.resolve(process.env.FLYENV_DATA_ROOT, 'electron-user-data')
      : undefined
  const args = [
    ...(smokeMode ? [] : ['--inspect=5858']),
    ...(smokeUserDataDir ? [`--user-data-dir=${smokeUserDataDir}`] : []),
    'dist/electron/main.mjs'
  ]
  electronProcess = spawn(executable, args, {
    stdio: 'pipe',
    shell: false
  })
  electronProcess?.stderr?.on('data', (data) => {
    // console.log('electronProcess error', data.toString())
    logPrinter(data)
  })

  electronProcess?.stdout?.on('data', (data) => {
    logPrinter(data)
  })

  electronProcess.on('error', (err) => {
    console.error('electronProcess error: ')
    console.error(err)
    if (smokeMode) void shutdown(err)
  })

  electronProcess.on('close', (code, signal) => {
    console.log('electronProcess close !!!')
    if (smokeMode) {
      void shutdown(code === 0 ? undefined : new Error(`Electron exited ${code ?? signal ?? 'unknown'}`))
      return
    }
    if (restart) {
      restart = false
      void runElectronApp()
    }
  })
}

async function shutdown(error?: Error) {
  for (const watcher of watchers.splice(0)) watcher.close()
  await Promise.allSettled(viteServers.splice(0).map((server) => server.close()))
  if (smokeMode && electronProcess && electronProcess.exitCode === null && electronProcess.signalCode === null) {
    try {
      await ElectronKill(electronProcess)
    } catch (killErr) {
      console.error('Failed to stop owned Electron process:', killErr)
    }
  }
  if (error) {
    console.error(error)
    process.exitCode = 1
  }
}

if (smokeMode) {
  process.once('SIGINT', () => void shutdown())
  process.once('SIGTERM', () => void shutdown())
}

Promise.all([launchViteDevServer(), buildMainProcess()])
  .then(() => runElectronApp())
  .catch((err) => {
    console.log('vite or build error: ')
    console.error(err)
    void shutdown(err instanceof Error ? err : new Error(String(err)))
  })

// Smoke runs own their Electron process and never watch/restart it.
if (!smokeMode) {
let preveMd5 = ''
let fsWait = false
const next = (base: string, file?: string | null) => {
  if (file) {
    if (fsWait) return
    const fullPath = _path.join(base, file)
    try {
      if (!_fs.statSync(fullPath).isFile()) return
    } catch {
      return
    }
    const currentMd5 = _md5(_fs.readFileSync(fullPath)) as string
    if (currentMd5 == preveMd5) {
      return
    }
    fsWait = true
    preveMd5 = currentMd5
    console.log(`${file} file has been updated`)
    restart = true
    buildMainProcess()
      .then()
      .catch((err) => {
        console.error(err)
      })
    setTimeout(() => {
      fsWait = false
    }, 500)
  }
}
const mainPath = _path.resolve(__dirname, '../src/main/')
watchers.push(_fs.watch(
  mainPath,
  {
    recursive: true
  },
  (event, filename) => {
    next(mainPath, filename)
  }
))

const forkPath = _path.resolve(__dirname, '../src/fork/')
watchers.push(_fs.watch(
  forkPath,
  {
    recursive: true
  },
  (event, filename) => {
    next(forkPath, filename)
  }
))

const langPath = _path.resolve(__dirname, '../src/lang/')
watchers.push(_fs.watch(langPath, { recursive: true }, (event, filename) => {
  next(langPath, filename)
}))

const staticPath = _path.resolve(__dirname, '../static/')
watchers.push(_fs.watch(
  staticPath,
  {
    recursive: true
  },
  (event, filename) => {
    if (filename) {
      if (fsWait) return
      const from = _path.join(staticPath, filename)
      try {
        if (!_fs.statSync(from).isFile()) return
      } catch {
        return
      }
      const currentMd5 = _md5(_fs.readFileSync(from)) as string
      if (currentMd5 == preveMd5) {
        return
      }
      fsWait = true
      preveMd5 = currentMd5
      const to = _path.resolve(__dirname, '../dist/electron/static/', filename)
      console.log(`${filename} file has been updated`)
      console.log('Copying file: ', from, to)
      copySync(from, to)
      setTimeout(() => {
        fsWait = false
      }, 500)
    }
  }
))
}

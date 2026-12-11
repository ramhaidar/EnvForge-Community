import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
import electron from 'electron'

const root = resolve(import.meta.dirname, '..')

// Captured verbatim from the packaged build-20 application log while an unrelated
// listener held 6379: this is the string the renderer receives for a real collision.
const COLLISION_6379 = `[REDIS_PORT_COLLISION:PORT=6379] Redis failed to start because port 6379 is already in use by another process. Open Redis Configuration to choose another port.\nCould not create server TCP listening socket *:6379: bind: Address already in use`
const PERMISSION_DENIED = `Redis failed to start\nCould not create server TCP listening socket *:6379: bind: Permission denied`
const BIND_PERMISSION_CLASSIFIED = `[REDIS_BIND_ERROR:PERMISSION] Redis could not bind port 6379: the operating system denied access. This is not a port conflict.`

const temporary = await mkdtemp(join(tmpdir(), 'flyenv-redis-notice-ui-'))
try {
  // Two bundles: the notice module alone, and the real ServiceManager composable with only
  // its non-UI dependencies stubbed, so serviceDo itself is exercised end to end.
  const stubSources: Record<string, string> = {
    '@/store/app': `const config = { server: {} }
export const AppStore = () => ({ config, UPDATE_SERVER_CURRENT() {}, saveConfig: async () => {} })`,
    '@/store/brew': `export const BrewStore = () => ({ module: () => ({ installed: [], isOnlyRunOne: true, starting: false, installedFetched: true, fetchInstalled: async () => {}, fetchInstalleding: false }) })`,
    '@/components/ServiceManager/EXT/store': `export const ServiceActionStore = { isInEnv: () => false, isInAppEnv: () => false, fetchPath() {}, updatePath() {} }`,
    '@/core/Module': `export const AppModuleTab = { redis: 0 }`,
    '@/components/Mysql/mysql': `export const MysqlStore = () => ({ groupStart: async () => {}, groupStop: async () => {} })`,
    '@/util/AsyncComponent': `export const AsyncComponentShow = async () => false`,
    '@/util/NodeFn': `export const shell = { openPath() {} }`,
    '@/core/Module/ModuleInstalledItem': `export class ModuleInstalledItem {}`,
    '@/util/InstalledVersionNote': `export const installedVersionNote = () => ''\nexport const installedVersionNoteKey = () => ''\nexport const setInstalledVersionNote = async () => {}`,
    '@/util/Element': `import { ElMessage } from 'element-plus'
export const MessageError = (msg: string) => ElMessage({ message: msg, type: 'error', customClass: 'app-el-message', showClose: true, duration: 0 })`
  }
  await build({
    stdin: {
      contents: `import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import {
  classifyRedisStartResult,
  showRedisStartNotice,
  resetRedisStartNoticeHistory
} from '@/components/ServiceManager/redisStartNotice'
import { Setup } from '@/components/ServiceManager/setup'
import { AppModuleTab } from '@/core/Module'
window.notice = {
  classifyRedisStartResult,
  showRedisStartNotice,
  resetRedisStartNoticeHistory,
  AppModuleTab,
  setup: Setup,
  opened: [],
  mount: () => {}
}
window.notice.mount = async () => {
  const { createApp } = await import('vue')
  document.body.innerHTML = '<div id="app"></div>'
  createApp({ template: '<div>notice harness</div>' }).use(ElementPlus).mount('#app')
  window.fixtureItem = { version: '7.4.11', path: 'C:/EnvHarbor/app/redis-7.4.11', running: false, result: undefined }
  window.fixtureItem.start = () => Promise.resolve(window.fixtureItem.result)
  window.fixtureItem.stop = () => Promise.resolve(true)
  window.fixtureItem.restart = () => Promise.resolve(true)
}
window.noticeReady = true`,
      resolveDir: root,
      loader: 'ts'
    },
    bundle: true,
    platform: 'browser',
    format: 'iife',
    outfile: join(temporary, 'renderer.js'),
    logLevel: 'silent',
    plugins: [
      {
        name: 'isolated-redis-start-notice',
        setup(builder) {
          builder.onResolve({ filter: /^@lang\// }, () => ({
            path: 'lang-stub',
            namespace: 'stub'
          }))
          builder.onResolve({ filter: /.*/, namespace: 'stub' }, () => ({
            path: 'lang-stub',
            namespace: 'stub'
          }))
          builder.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
            contents: `export const I18nT = (key: string) => (key === 'base.cancel' ? 'Cancel' : key)`,
            loader: 'ts'
          }))
          builder.onResolve({ filter: /^@shared\// }, (args) => ({
            path: resolve(root, 'src/shared', args.path.replace(/^@shared\//, '')) + '.ts'
          }))
          builder.onResolve({ filter: /^@\// }, (args) => {
            const stub = stubSources[args.path]
            if (stub !== undefined) {
              return { path: args.path, namespace: 'stub-source' }
            }
            return { path: resolve(root, 'src/render', args.path.replace(/^@\//, '')) + '.ts' }
          })
          builder.onLoad({ filter: /\.vue$/ }, () => ({
            contents: `export default {}`,
            loader: 'js'
          }))
          builder.onLoad({ filter: /.*/, namespace: 'stub-source' }, (args) => ({
            contents: stubSources[args.path],
            loader: 'ts',
            resolveDir: root
          }))
        }
      }
    ]
  })
  await writeFile(
    join(temporary, 'index.html'),
    '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="renderer.css"></head><body><script src="renderer.js"></script></body></html>'
  )

  const checks = String.raw`(async () => {
      const ensure = (value, message) => {
        if (!value) throw new Error(message)
      }
      const waitFor = async (predicate, label) => {
        for (let i = 0; i < 400; i++) {
          if (predicate()) return
          await new Promise((resolve) => setTimeout(resolve, 10))
        }
        throw new Error('UI wait timed out: ' + label)
      }
      const tick = () => new Promise((resolve) => setTimeout(resolve, 60))
      await waitFor(() => window.noticeReady, 'fixture')
      const notice = window.notice
      await notice.mount()
      await tick()
      const dialogs = () =>
        [...document.querySelectorAll('.el-message-box')].filter(
          (element) => element.getClientRects().length
        )
      const messages = () =>
        [...document.querySelectorAll('.el-message')].filter((element) =>
          element.getClientRects().length
        )
      const buttons = (dialog) => [...dialog.querySelectorAll('button')]
      const button = (label) =>
        buttons(dialogs().at(-1)).find((element) => element.textContent.trim() === label)
      const open = () => {
        notice.opened.push('clicked')
      }
      let checks = 0

      // 1. The exact packaged collision string opens the collision dialog.
      notice.resetRedisStartNoticeHistory()
      const classification = notice.classifyRedisStartResult('redis', ${JSON.stringify(COLLISION_6379)})
      ensure(classification.kind === 'collision', 'captured collision text must classify as a collision')
      ensure(classification.port === 6379, 'classification must carry the conflicting port')
      const collisionRun = notice.showRedisStartNotice(classification, { openConfiguration: open })
      await waitFor(() => dialogs().length === 1, 'collision dialog')
      const dialog = dialogs()[0]
      ensure(dialog.textContent.includes('Redis Port 6379 In Use'), 'dialog title must name the port')
      ensure(
        dialog.textContent.includes('port 6379 is already in use by another process'),
        'dialog body must name the port and the cause'
      )
      ensure(button('Open Redis Configuration'), 'dialog must offer Open Redis Configuration')
      ensure(button('Cancel'), 'dialog must offer Cancel')
      checks += 5

      // 2. Confirming navigates exactly once and resolves as opened.
      button('Open Redis Configuration').click()
      const confirmOutcome = await collisionRun
      ensure(confirmOutcome === 'opened', 'confirm must resolve as opened, got ' + confirmOutcome)
      ensure(notice.opened.length === 1, 'confirm must navigate exactly once')
      await waitFor(() => dialogs().length === 0, 'dialog closes after confirm')
      checks += 3

      // 3. Cancelling never navigates.
      notice.resetRedisStartNoticeHistory()
      const cancelRun = notice.showRedisStartNotice(
        notice.classifyRedisStartResult('redis', ${JSON.stringify(COLLISION_6379)}),
        { openConfiguration: open }
      )
      await waitFor(() => dialogs().length === 1, 'second collision dialog')
      button('Cancel').click()
      const cancelOutcome = await cancelRun
      ensure(cancelOutcome === 'dismissed', 'cancel must resolve as dismissed')
      ensure(notice.opened.length === 1, 'cancel must not navigate')
      await waitFor(() => dialogs().length === 0, 'dialog closes after cancel')
      checks += 2

      // 4. A different port is named, not the previous one.
      notice.resetRedisStartNoticeHistory()
      const otherPort = notice.showRedisStartNotice(
        notice.classifyRedisStartResult(
          'redis',
          '[REDIS_PORT_COLLISION:PORT=6399] Redis failed to start because port 6399 is already in use by another process.'
        ),
        { openConfiguration: open }
      )
      await waitFor(() => dialogs().length === 1, '6399 dialog')
      ensure(dialogs()[0].textContent.includes('Redis Port 6399 In Use'), 'dialog must name 6399')
      button('Cancel').click()
      await otherPort
      await waitFor(() => dialogs().length === 0, '6399 dialog closes')
      checks += 1

      // 5. A prefixed marker is still a collision (main-process wrappers).
      notice.resetRedisStartNoticeHistory()
      const prefixed = notice.classifyRedisStartResult(
        'redis',
        'Error: [REDIS_PORT_COLLISION:PORT=6379] Redis failed to start because port 6379 is already in use by another process.'
      )
      ensure(prefixed.kind === 'collision', 'Error:-prefixed marker must stay a collision')
      ensure(prefixed.port === 6379, 'prefixed marker must keep its port')
      checks += 2

      // 6. A successful start is silent.
      ensure(notice.classifyRedisStartResult('redis', true).kind === 'none', 'true must be silent')
      ensure(notice.classifyRedisStartResult('redis', false).kind === 'none', 'false must be silent')
      ensure(notice.classifyRedisStartResult('redis', undefined).kind === 'none', 'undefined must be silent')
      ensure(notice.classifyRedisStartResult('redis', '').kind === 'none', 'empty string must be silent')
      checks += 4

      // 7. Unrelated failures are not collisions and keep the error message path.
      notice.resetRedisStartNoticeHistory()
      const denied = notice.classifyRedisStartResult('redis', ${JSON.stringify(PERMISSION_DENIED)})
      ensure(denied.kind === 'error', 'permission failure must not be a collision')
      const classifiedDenied = notice.classifyRedisStartResult('redis', ${JSON.stringify(BIND_PERMISSION_CLASSIFIED)})
      ensure(classifiedDenied.kind === 'error', 'classified bind error must not be a collision')
      const deniedOutcome = await notice.showRedisStartNotice(denied, { openConfiguration: open })
      ensure(deniedOutcome === 'message', 'unrelated failure must use the message path')
      await waitFor(() => messages().length === 1, 'error message toast')
      ensure(dialogs().length === 0, 'unrelated failure must not open the collision dialog')
      ensure(notice.opened.length === 1, 'unrelated failure must not navigate')
      checks += 5

      // 8. Duplicates inside the window are suppressed.
      notice.resetRedisStartNoticeHistory()
      const duplicateNotice = notice.classifyRedisStartResult('redis', ${JSON.stringify(COLLISION_6379)})
      const first = notice.showRedisStartNotice(duplicateNotice, { openConfiguration: open })
      const second = notice.showRedisStartNotice(duplicateNotice, { openConfiguration: open })
      const secondOutcome = await second
      ensure(secondOutcome === 'duplicate', 'repeat inside the window must be suppressed')
      await waitFor(() => dialogs().length === 1, 'exactly one dialog for a duplicate')
      ensure(dialogs().length === 1, 'duplicates must not stack dialogs')
      button('Cancel').click()
      await first
      await waitFor(() => dialogs().length === 0, 'duplicate dialog closes')
      checks += 2

      // 9. A non-Redis module never gets the Redis dialog.
      const otherModule = notice.classifyRedisStartResult('mysql', ${JSON.stringify(COLLISION_6379)})
      ensure(otherModule.kind === 'error', 'non-Redis modules must not open the Redis dialog')
      checks += 1

      // 10. The real ServiceManager composable, fed the transport-shaped failure that
      // ProcessSendError actually sends (Error.toString() prefixes the marker), opens the
      // dialog and navigates to the Redis configuration tab on confirm.
      const setup = notice.setup('redis')
      notice.resetRedisStartNoticeHistory()
      notice.AppModuleTab.redis = 0
      window.fixtureItem.result = 'Error: ' + ${JSON.stringify(COLLISION_6379)}
      setup.serviceDo('start', window.fixtureItem)
      await waitFor(() => dialogs().length === 1, 'serviceDo collision dialog')
      ensure(
        dialogs()[0].textContent.includes('Redis Port 6379 In Use'),
        'serviceDo must name the conflicting port for the transport-shaped message'
      )
      button('Open Redis Configuration').click()
      await waitFor(() => notice.AppModuleTab.redis === 2, 'configuration tab navigation')
      ensure(notice.AppModuleTab.redis === 2, 'confirm must open the Redis configuration tab')
      await waitFor(() => dialogs().length === 0, 'serviceDo dialog closes')
      checks += 3

      // 11. A successful start through the same composable stays silent.
      notice.resetRedisStartNoticeHistory()
      notice.AppModuleTab.redis = 0
      window.fixtureItem.result = true
      setup.serviceDo('start', window.fixtureItem)
      await tick()
      ensure(dialogs().length === 0, 'successful start must not open the collision dialog')
      ensure(notice.AppModuleTab.redis === 0, 'successful start must not navigate')
      checks += 2

      // 12. An unrelated failure through the same composable uses the message path only.
      notice.resetRedisStartNoticeHistory()
      window.fixtureItem.result = ${JSON.stringify(PERMISSION_DENIED)}
      setup.serviceDo('start', window.fixtureItem)
      await waitFor(() => messages().length === 1, 'serviceDo error message')
      ensure(dialogs().length === 0, 'unrelated failure must not open the collision dialog')
      ensure(notice.AppModuleTab.redis === 0, 'unrelated failure must not navigate')
      checks += 3

      return { checks, opened: notice.opened.length }
    })()`
  const screenshot = join(tmpdir(), 'flyenv-redis-start-notice.png')
  await writeFile(
    join(temporary, 'main.cjs'),
    `const { app, BrowserWindow } = require('electron')
const fs = require('node:fs/promises')
app.setPath('userData', ${JSON.stringify(join(temporary, 'profile'))})
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1000, height: 850, webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false } })
  await win.loadFile(${JSON.stringify(join(temporary, 'index.html'))})
  try {
    const result = await win.webContents.executeJavaScript(${JSON.stringify(checks)})
    await fs.writeFile(${JSON.stringify(screenshot)}, (await win.webContents.capturePage()).toPNG())
    console.log('REDIS_START_NOTICE_UI_RESULT=' + JSON.stringify(result))
    app.exit(0)
  } catch (error) { console.error(error); app.exit(1) }
})
setTimeout(() => app.exit(2), 30000)`
  )
  const result = await new Promise<{ code: number | null; output: string }>(
    (resolveResult, reject) => {
      const child = spawn(String(electron), [join(temporary, 'main.cjs')], {
        env: (() => {
          const env = { ...process.env }
          delete env.ELECTRON_RUN_AS_NODE
          env.NODE_PATH = join(root, 'node_modules')
          return env
        })(),
        stdio: ['ignore', 'pipe', 'pipe']
      })
      let output = ''
      child.stdout.on('data', (chunk) => {
        output += chunk
      })
      child.stderr.on('data', (chunk) => {
        output += chunk
      })
      child.on('error', reject)
      child.on('close', (code) => resolveResult({ code, output }))
    }
  )
  assert.equal(result.code, 0, result.output)
  const line = result.output
    .split('\n')
    .filter((entry) => entry.includes('REDIS_START_NOTICE_UI_RESULT='))
    .join('\n')
  assert.ok(line, 'the harness must report its result')
  const parsed = JSON.parse(line.split('REDIS_START_NOTICE_UI_RESULT=')[1]) as {
    checks: number
    opened: number
  }
  assert.equal(parsed.opened, 1, 'exactly one navigation in the whole run')
  console.log(`Behavioral checks passed: ${parsed.checks}`)
  console.log(`Dialog screenshot: ${screenshot}`)
} finally {
  await rm(temporary, { recursive: true, force: true })
}

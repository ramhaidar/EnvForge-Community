import { join } from 'path'
import { existsSync, openSync, readSync, closeSync, statSync } from 'fs'
import { Base } from '../Base'
import { I18nT } from '@lang/runtime'
import type { OnlineVersionItem, SoftInstalled } from '@shared/app'
import {
  AppLog,
  brewInfoJson,
  brewSearch,
  portSearch,
  serviceStartExec,
  versionBinVersion,
  versionFilterSame,
  versionFixed,
  versionLocalFetch,
  versionSort,
  readFile,
  writeFile,
  mkdirp,
  chmod,
  copyFile,
  waitTime
} from '../../Fn'
import { serviceStartSpawn } from '../../util/ServiceStart'
import { ForkPromise } from '@shared/ForkPromise'
import TaskQueue from '../../TaskQueue'
import { isWindows, pathFixedToUnix } from '@shared/utils'
import { ProcessListFetch, fetchLoopbackListeningPids } from '@shared/Process'
import { RedisCommanderRuntime, type RedisCommanderOpenResult } from './RedisCommander'
import {
  isWindowsRedisOwnedProcess,
  readRedisLaunchRecord,
  redisRunTarget,
  removeRedisLaunchRecord,
  writeRedisLaunchRecord,
  type RedisRunTarget
} from './RedisProcessOwnership'
import {
  buildRedisManagedPathsMetadata,
  readRedisManagedPathsMetadata,
  reconcileRelocatedRedisConfig,
  writeRedisManagedPathsMetadata
} from './RedisConfigRelocation'
import {
  collectRedisStartDiagnostics,
  detectRedisBindFailure,
  detectRedisConfigUnreadable,
  detectRedisPortCollision,
  formatRedisBindFailureMessage,
  formatRedisConfigUnreadableMessage,
  formatRedisPortCollisionMessage,
  parseRedisConfiguredPort
} from './RedisStartError'
import { startWindowsRedisService } from './RedisWindowsStart'

class Redis extends Base {
  private _redisCommanderRuntime?: RedisCommanderRuntime

  constructor() {
    super()
    this.type = 'redis'
  }

  private get redisCommanderRuntime() {
    if (!this._redisCommanderRuntime) {
      this._redisCommanderRuntime = new RedisCommanderRuntime(global.Server.BaseDir!)
    }
    return this._redisCommanderRuntime
  }

  init() {
    this.pidPath = join(global.Server.RedisDir!, 'redis.pid')
  }

  getConfigFiles(version?: SoftInstalled) {
    const v = version?.version?.split('.')?.[0] ?? ''
    if (!v) return []
    return [{ name: 'main', path: join(global.Server.RedisDir!, `redis-${v}.conf`) }]
  }

  getLogFiles(version?: SoftInstalled) {
    const v = version?.version?.split('.')?.[0] ?? ''
    if (!v) return []
    const redisCommander = this.redisCommanderRuntime.paths
    return [
      { name: 'log', path: join(global.Server.RedisDir!, `redis-${v}.log`) },
      { name: 'redis-commander-start-out', path: redisCommander.startOut },
      { name: 'redis-commander-start-error', path: redisCommander.startError }
    ]
  }

  openRedisCommander(
    node: SoftInstalled,
    redis: SoftInstalled
  ): ForkPromise<RedisCommanderOpenResult> {
    return new ForkPromise((resolve, reject, on) => {
      this.redisCommanderRuntime.open(node, redis, on).then(resolve).catch(reject)
    })
  }

  initConf(version: SoftInstalled): ForkPromise<string> {
    return new ForkPromise((resolve, reject) => {
      if (!existsSync(version?.bin)) {
        reject(new Error(I18nT('fork.binNotFound')))
        return
      }
      if (!version?.version) {
        reject(new Error(I18nT('fork.versionNotFound')))
        return
      }
      this._initConf(version).then(resolve)
    })
  }
  _initConf(version: SoftInstalled): ForkPromise<string> {
    return new ForkPromise(async (resolve, reject, on) => {
      const v = version?.version?.split('.')?.[0] ?? ''
      const confFile = join(global.Server.RedisDir!, `redis-${v}.conf`)
      const dbDir = join(global.Server.RedisDir!, `db-${v}`)
      if (!existsSync(confFile)) {
        on({
          'APP-On-Log': AppLog('info', I18nT('appLog.confInit'))
        })
        const tmplFile = join(global.Server.Static!, 'tmpl/redis.conf')
        await mkdirp(dbDir)
        try {
          await chmod(dbDir, '0755')
        } catch {}
        let content = await readFile(tmplFile, 'utf-8')
        content = content
          .replace(/#PID_PATH#/g, pathFixedToUnix(join(global.Server.RedisDir!, 'redis.pid')))
          .replace(/#LOG_PATH#/g, pathFixedToUnix(join(global.Server.RedisDir!, `redis-${v}.log`)))
          .replace(/#DB_PATH#/g, pathFixedToUnix(dbDir))
        await writeFile(confFile, content)
        const defaultFile = join(global.Server.RedisDir!, `redis-${v}-default.conf`)
        await writeFile(defaultFile, content)
        await writeRedisManagedPathsMetadata(
          global.Server.RedisDir!,
          v,
          buildRedisManagedPathsMetadata(global.Server.RedisDir!, v)
        )
        on({
          'APP-On-Log': AppLog('info', I18nT('appLog.confInitSuccess', { file: confFile }))
        })
      } else {
        const existing = await readFile(confFile, 'utf-8')
        const defaultFile = join(global.Server.RedisDir!, `redis-${v}-default.conf`)
        const previousMetadata = readRedisManagedPathsMetadata(global.Server.RedisDir!, v)
        const legacyDefaultContent =
          !previousMetadata && existsSync(defaultFile)
            ? await readFile(defaultFile, 'utf-8')
            : undefined
        const reconciled = reconcileRelocatedRedisConfig(existing, {
          redisDir: global.Server.RedisDir!,
          major: v,
          previousMetadata,
          legacyDefaultContent
        })
        if (reconciled.changed) {
          await mkdirp(dbDir)
          await writeFile(confFile, reconciled.content)
        }
        if (reconciled.changed || !previousMetadata) {
          await writeRedisManagedPathsMetadata(global.Server.RedisDir!, v, reconciled.metadata)
        }
      }
      resolve(confFile)
    })
  }

  /** Commander 独立登记时只回收面板，不能用其 Node bin 去停止 Redis。 */
  companionStopArgs(command: string, pid: string, args: any[]): any[] | undefined {
    if (command === 'openRedisCommander') return [{ ...args[0], pid }, { commanderOnly: true }]
  }

  _stopServer(
    version: SoftInstalled,
    options?: { commanderOnly?: boolean }
  ): ForkPromise<{ 'APP-Service-Stop-PID': string[] }> {
    return new ForkPromise(async (resolve, reject, on) => {
      // companion 失败必须随模块停止返回失败；退出与界面不能各自吞掉这项清理。
      const redisCommanderPids = await this.redisCommanderRuntime.stop()
      if (options?.commanderOnly) {
        resolve({ 'APP-Service-Stop-PID': redisCommanderPids })
        return
      }
      const mergePids = (result: { 'APP-Service-Stop-PID'?: Array<string | number> }) => {
        result['APP-Service-Stop-PID'] = Array.from(
          new Set([...(result['APP-Service-Stop-PID'] ?? []), ...redisCommanderPids])
        )
        resolve(result as { 'APP-Service-Stop-PID': string[] })
      }

      if (!isWindows()) {
        super._stopServer(version).on(on).then(mergePids).catch(reject)
        return
      }

      on({
        'APP-On-Log': AppLog('info', I18nT('appLog.stopServiceBegin', { service: this.type }))
      })
      // 与 Base/PHP 共用权限树停止；相对配置路径的根由实际可执行路径确认。
      // 不再通过 PATH 拼 taskkill 或吞取消/执行失败，确认真实退出才报告成功。
      const modulePidBefore = existsSync(this.pidPath) ? await this.readPidFromFile() : ''
      const runTarget = redisRunTarget(
        version,
        Boolean((global.Server as any).isCommunity),
        global.Server.RedisDir!
      )
      const record = await readRedisLaunchRecord(global.Server.RedisDir!, runTarget.runConfName)
      const canonicalRunConf = runTarget.canonicalRunConf
      const targets = await this.windowsServiceTargets(
        version,
        [canonicalRunConf, runTarget.runConfName],
        (item) => isWindowsRedisOwnedProcess(item, { ...runTarget, launchRecord: record })
      )
      const arr = targets.pids
      // 原树退出确认和文件清理复用共享的最终列表，避免同一停止再开 CIM。
      const finalList = await this.stopWindowsServiceProcesses(arr, targets.list)
      await this.cleanupStoppedServicePidFiles(
        [...arr, ...targets.candidates, modulePidBefore],
        finalList
      )
      await removeRedisLaunchRecord(global.Server.RedisDir!, runTarget.runConfName)
      on({
        'APP-On-Log': AppLog('info', I18nT('appLog.stopServiceEnd', { service: this.type }))
      })
      mergePids({
        'APP-Service-Stop-PID': arr
      })
    })
  }

  /** Reads this invocation's tail of a log file without reading the whole history. */
  private readStartDiagnostics(path: string, offset: number, maxBytes = 65536): string {
    if (!existsSync(path)) return ''
    try {
      const size = statSync(path).size
      if (size <= offset) return ''
      const start = Math.max(offset, size - maxBytes)
      const length = Math.min(maxBytes, size - start)
      if (length <= 0) return ''
      const fd = openSync(path, 'r')
      try {
        const buf = Buffer.alloc(length)
        readSync(fd, buf, 0, length, start)
        return buf.toString('utf8')
      } finally {
        closeSync(fd)
      }
    } catch (error) {
      console.log('redis start diagnostics unreadable: ', path, error)
      return ''
    }
  }

  private async isPortOccupied(port: number): Promise<boolean> {
    try {
      return (await fetchLoopbackListeningPids(`${port}`)).length > 0
    } catch (error) {
      console.log('redis port occupancy query failed: ', port, error)
      return false
    }
  }

  private async buildStartFailureError(
    logPath: string,
    logStartOffset: number,
    confPath: string,
    error: unknown,
    extraDiagPaths: string[] = []
  ): Promise<Error> {
    const errMsg = error instanceof Error ? error.message : String(error)
    // A daemonizing launcher exits before its server writes the fatal line, and the
    // line is not always in the default log. Collect this attempt's bytes from every
    // log the launcher or the server may have written, bounded, before classifying.
    const logDelta = await collectRedisStartDiagnostics({
      read: async () =>
        [this.readStartDiagnostics(logPath, logStartOffset)]
          .concat(extraDiagPaths.map((path) => this.readStartDiagnostics(path, 0)))
          .filter(Boolean)
          .join('\n'),
      sleep: async (ms) => {
        await waitTime(ms)
      }
    })
    let configuredPort: number | undefined
    try {
      if (existsSync(confPath)) {
        configuredPort = parseRedisConfiguredPort(await readFile(confPath, 'utf-8'))
      }
    } catch (error) {
      console.log('redis configuration port unreadable: ', confPath, error)
    }
    const bind = detectRedisBindFailure(logDelta, errMsg, configuredPort)
    // A runtime that loses the socket error leaves a generic bind failure. Only an
    // observed listener on the configured port corroborates a collision then; the
    // port being occupied cannot explain an unrelated startup failure.
    const configuredPortOccupied =
      bind.isBindFailure && bind.kind === 'unknown' && configuredPort !== undefined
        ? await this.isPortOccupied(configuredPort)
        : false
    const collision = detectRedisPortCollision(logDelta, errMsg, configuredPort, {
      configuredPortOccupied
    })
    if (collision.isPortCollision) {
      return new Error(formatRedisPortCollisionMessage(collision.port, collision.detail))
    }
    if (bind.isBindFailure) {
      return new Error(
        formatRedisBindFailureMessage(
          bind.kind ?? 'unknown',
          bind.port ?? configuredPort,
          bind.detail
        )
      )
    }
    // An unreadable configuration never reached a TCP bind: report it as itself,
    // never as a port collision and never as a bare exit code.
    const unreadable = detectRedisConfigUnreadable(logDelta, errMsg)
    if (unreadable.isConfigUnreadable) {
      return new Error(
        formatRedisConfigUnreadableMessage(unreadable.path ?? confPath, unreadable.detail)
      )
    }
    return error instanceof Error ? error : new Error(errMsg)
  }

  /**
   * Binds the started process to this managed root so a later stop can prove
   * ownership even after a PID is reused. Advisory only: a failure to record it
   * must not turn a successful start into a failure.
   */
  private async recordWindowsRedisLaunch(
    baseDir: string,
    target: RedisRunTarget,
    pid: string | undefined
  ): Promise<void> {
    const numeric = Number(pid)
    if (!Number.isSafeInteger(numeric) || numeric <= 4) return
    try {
      const { ProcessIdentityListByPidsStrict } = await import('@shared/Process.win')
      const [identity] = await ProcessIdentityListByPidsStrict([numeric])
      if (!identity) return
      await writeRedisLaunchRecord(baseDir, {
        runConfName: target.runConfName,
        canonicalRoot: target.canonicalRoot,
        canonicalBinary: target.canonicalBinary,
        pid: String(identity.pid),
        created: identity.created
      })
    } catch (e) {
      console.log('redis launch record skipped: ', e)
    }
  }

  _startServer(version: SoftInstalled) {
    return new ForkPromise(async (resolve, reject, on) => {
      on({
        'APP-On-Log': AppLog(
          'info',
          I18nT('appLog.startServiceBegin', { service: `${this.type}-${version.version}` })
        )
      })
      const confFile = await this._initConf(version)
      const v = version?.version?.split('.')?.[0] ?? ''
      const logPath = join(global.Server.RedisDir!, `redis-${v}.log`)
      const logStartOffset = existsSync(logPath) ? statSync(logPath).size : 0

      const bin = version.bin
      const baseDir = global.Server.RedisDir!
      await mkdirp(baseDir)
      const execEnv = ''

      if (isWindows()) {
        const confName = `redis-${v}.conf`
        const conf = join(global.Server.RedisDir!, confName)
        const target = redisRunTarget(
          version,
          Boolean((global.Server as any).isCommunity),
          global.Server.RedisDir!
        )
        const runConf = target.canonicalRunConf
        await copyFile(conf, runConf)

        // MSYS2 builds treat a `D:/...` argv as relative and prepend their cwd,
        // so they cannot open an absolute Windows configuration path. Launch with
        // the bare per-root configuration name (unique per managed root) and cwd
        // set to the root; ownership then needs that name, the executable path
        // and, when present, the launch record.
        const execArgs = [target.runConfName]
        let configuredPort: number | undefined
        try {
          configuredPort = parseRedisConfiguredPort(await readFile(runConf, 'utf-8'))
        } catch (error) {
          // An unreadable run configuration leaves the port unknown. The coordinator
          // then requires two stable sightings instead of a port match, and the
          // classifier reports the configuration problem if the start fails.
          console.log('redis configured port unavailable: ', error)
        }

        // daemonize yes makes the launcher exit before the server is listening, so
        // the launcher's exit is an outcome, not the verdict. The coordinator proves
        // ownership (this root, this binary, created by this attempt) and readiness
        // (this PID owns the configured port) before it emits the single terminal
        // result; anything unproven fails closed.
        const outcome = await startWindowsRedisService({
          target,
          port: configuredPort,
          launch: () =>
            serviceStartSpawn({
              version,
              pidPath: this.pidPath,
              baseDir,
              cwd: baseDir,
              bin,
              execArgs,
              on,
              deferExitOutcome: true
            }),
          listProcesses: () => ProcessListFetch(),
          loopbackListeningPids: async (port) => {
            try {
              return await fetchLoopbackListeningPids(port)
            } catch {
              // A transient listener query is not evidence either way; keep polling
              // inside the same bounded window instead of declaring readiness.
              return []
            }
          },
          clearLaunchRecord: () => removeRedisLaunchRecord(baseDir, target.runConfName),
          recordLaunch: (pid) => this.recordWindowsRedisLaunch(baseDir, target, pid),
          sleep: async (ms) => {
            await waitTime(ms)
          },
          now: () => Date.now(),
          log: (level, message) => {
            on({ 'APP-On-Log': AppLog(level, message) })
          },
          successMessage: (pid) => I18nT('appLog.startServiceSuccess', { pid }),
          classifyFailure: (launcherError) =>
            this.buildStartFailureError(logPath, logStartOffset, runConf, launcherError, [
              join(
                baseDir,
                `${version.typeFlag}-${version.version}-start-out.log`.split(' ').join('')
              ),
              join(
                baseDir,
                `${version.typeFlag}-${version.version}-start-error.log`.split(' ').join('')
              )
            ])
        })
        if (outcome.started) {
          resolve({ 'APP-Service-Start-PID': outcome.pid })
          return
        }
        reject(outcome.error)
        return
      } else {
        const execArgs = `"${confFile}"`
        try {
          const res = await serviceStartExec({
            version,
            pidPath: this.pidPath,
            baseDir,
            bin,
            execArgs,
            execEnv,
            on
          })
          resolve(res)
        } catch (e: any) {
          console.log('-k start err: ', e)
          reject(await this.buildStartFailureError(logPath, logStartOffset, confFile, e))
          return
        }
      }
    })
  }

  fetchAllOnlineVersion() {
    return new ForkPromise(async (resolve) => {
      try {
        const all: OnlineVersionItem[] = await this._fetchOnlineVersion('redis')
        all.forEach((a: any) => {
          const dir = join(
            global.Server.AppDir!,
            `redis-${a.version}`,
            `Redis-${a.version}-Windows-x64-msys2`,
            'redis-server.exe'
          )
          const zip = join(global.Server.Cache!, `redis-${a.version}.zip`)
          a.appDir = join(global.Server.AppDir!, `redis-${a.version}`)
          a.zip = zip
          a.bin = dir
          a.downloaded = existsSync(zip)
          a.installed = existsSync(dir)
          a.name = `Redis-${a.version}`
        })
        resolve(all)
      } catch {
        resolve([])
      }
    })
  }

  allInstalledVersions(setup: any) {
    return new ForkPromise((resolve) => {
      let versions: SoftInstalled[] = []
      let all: Promise<SoftInstalled[]>[] = []
      if (isWindows()) {
        all = [versionLocalFetch(setup?.redis?.dirs ?? [], 'redis-server.exe')]
      } else {
        all = [versionLocalFetch(setup?.redis?.dirs ?? [], 'redis-server', 'redis')]
      }
      Promise.all(all)
        .then(async (list) => {
          versions = list.flat()
          versions = versionFilterSame(versions)
          const all = versions.map((item) => {
            const command = `"${item.bin}" -v`
            const reg = /([=\s])(\d+(\.\d+){1,4})(.*?)/g
            return TaskQueue.run(versionBinVersion, item.bin, command, reg)
          })
          return Promise.all(all)
        })
        .then(async (list) => {
          list.forEach((v, i) => {
            const { error, version } = v
            const num = version
              ? Number(versionFixed(version).split('.').slice(0, 2).join(''))
              : null
            Object.assign(versions[i], {
              version: version,
              num,
              enable: version !== null,
              error
            })
          })
          resolve(versionSort(versions))
        })
        .catch(() => {
          resolve([])
        })
    })
  }

  brewinfo() {
    return new ForkPromise(async (resolve, reject) => {
      try {
        let all: Array<string> = ['redis']
        const command = 'brew search -q --formula "/^redis@[\\d\\.]+$/"'
        all = await brewSearch(all, command)
        const info = await brewInfoJson(all)
        resolve(info)
      } catch (e) {
        reject(e)
        return
      }
    })
  }

  portinfo() {
    return new ForkPromise(async (resolve) => {
      const Info: { [k: string]: any } = await portSearch(
        `"^redis\\d*$"`,
        (f) => {
          return f.includes('Redis is an open source, advanced key-value store.')
        },
        (name) => {
          return existsSync(join('/opt/local/bin', `${name}-server`))
        }
      )
      resolve(Info)
    })
  }
}
export default new Redis()

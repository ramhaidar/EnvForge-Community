import { Base } from '../Base'
import { ForkPromise } from '@shared/ForkPromise'
import { withServiceStopContext, type ServiceStopContext } from '@shared/ServiceStopContext'
import { createDnsHandler, resolveDnsBind, startDnsServers } from './dns-server'
import { createRequire } from 'node:module'
import { isLinux, isMacOS, isWindows } from '@shared/utils'
import type { SoftInstalled } from '@shared/app'
import { mkdirp, existsSync, writeFile, readFile, readFileByRoot } from '../../Fn'
import { dirname, join } from 'node:path'
import { HostsFileLinux, HostsFileMacOS } from '@shared/PlatFormConst'
import { windowsSystemDirectory } from '@shared/WindowsSystemPaths'
import { getPrimaryLocalIPAddress } from '@shared/network'

const require = createRequire(import.meta.url)
const Tangerine = require('tangerine')

const tangerine = new Tangerine()

class Manager extends Base {
  server: any
  listeners: any
  lastTime: number
  hosts: any
  ipcCommand: string
  ipcCommandKey: string
  appHosts: Record<string, string> = {}
  localIP: string = ''

  constructor() {
    super()
    this.server = undefined
    this.listeners = undefined
    this.lastTime = 0
    this.hosts = {}
    this.ipcCommand = 'App_DNS_Log'
    this.ipcCommandKey = 'App_DNS_Log'
  }

  initConfig() {
    return new ForkPromise(async (resolve) => {
      const file = join(global.Server.BaseDir!, 'dns/dns.json')
      await mkdirp(dirname(file))
      if (existsSync(file)) {
        resolve(file)
        return
      }
      let json: any = {}
      if (global.Server.Lang === 'zh') {
        json = {
          resolveServer: ['223.5.5.5', '119.29.29.29', '180.76.76.76', '114.114.114.119'],
          resolveIP: {
            'phpmyadmin.test': '127.0.0.1'
          },
          bind: '127.0.0.1',
          allowLan: false
        }
      } else {
        json = {
          resolveServer: ['1.1.1.1', '1.0.0.1', '8.8.8.8', '8.8.4.4'],
          resolveIP: {
            'phpmyadmin.test': '127.0.0.1'
          },
          bind: '127.0.0.1',
          allowLan: false
        }
      }
      const defaultFile = join(global.Server.BaseDir!, 'dns/dns.default.json')
      await writeFile(file, JSON.stringify(json, null, 2))
      await writeFile(defaultFile, JSON.stringify(json, null, 2))
      resolve(file)
    })
  }

  initAppHosts(appHosts: string[]) {
    return new ForkPromise((resolve) => {
      this.appHosts = {}
      appHosts.forEach((h) => {
        this.appHosts[h] = this.localIP
      })
      resolve(true)
    })
  }

  async initHosts(LOCAL_IP: string) {
    let hostFile = ''
    if (isWindows()) {
      // DNS 读取与 Host/UAC 写入共用系统目录规则，兼容非 C 盘 Windows。
      hostFile = join(windowsSystemDirectory(), 'drivers', 'etc', 'hosts')
    } else if (isLinux()) {
      hostFile = HostsFileLinux
    } else if (isMacOS()) {
      hostFile = HostsFileMacOS
    }
    const time = new Date().getTime()
    if (time - this.lastTime > 60000) {
      this.lastTime = time
      try {
        let hosts = ''
        hosts = (await readFileByRoot(hostFile)) as string
        const arrs = hosts.split('\n').filter((s) => s.trim().indexOf('#') !== 0)
        arrs.forEach((s) => {
          const items = s
            .split(' ')
            .filter((a) => !!a.trim())
            .map((a) => a.trim())
          const ip = items?.shift()?.toLowerCase()
          if (ip) {
            items.filter(Boolean).forEach((i) => {
              this.hosts[i] =
                ip === '::1' || ip === '127.0.0.1' || ip === 'localhost' ? LOCAL_IP : ip
            })
          }
        })
      } catch {}
    }
  }

  checkWildcardDomainMatch(domain: string) {
    const arr = domain.split('.')
    /**
     * *.www.xxx.test
     * *.xxx.test
     * *.test
     */
    const domains: string[] = [['*', ...arr].join('.')]
    while (arr.length > 1) {
      arr.shift()
      domains.push(`${['*', ...arr].join('.')}`)
    }
    return domains.find((f) => this.hosts?.[f])
  }

  start() {
    return new ForkPromise(async (resolve, reject) => {
      const file = join(global.Server.BaseDir!, 'dns/dns.json')
      let json: any = {}
      if (existsSync(file)) {
        try {
          json = JSON.parse(await readFile(file, 'utf-8'))
        } catch (error) {
          // 配置损坏时按默认本地绑定启动，绝不把坏文件当作暴露网络的授权。
          console.log(`dns config unreadable: ${String(error)}`)
        }
      }
      const plan = resolveDnsBind({ bind: json?.bind, allowLan: json?.allowLan })
      if (plan.warning) {
        console.log(`DNS bind: ${plan.warning}`)
      }
      const resolveIP: Record<string, string> = json?.resolveIP ?? {}
      const resolveServer: string[] = json?.resolveServer ?? []
      if (resolveServer.length > 0) {
        tangerine.setServers(resolveServer)
      }
      this.hosts = { ...resolveIP }
      const LOCAL_IP = getPrimaryLocalIPAddress()
      this.localIP = LOCAL_IP
      const port = Number.isInteger(json?.port) ? json.port : 53
      const handler = createDnsHandler({
        getHosts: () => {
          // 与原先一致：每请求触发一次节流刷新，立即返回当前映射。
          this.initHosts(LOCAL_IP!).catch(() => {})
          Object.assign(this.hosts, this.appHosts)
          return this.hosts
        },
        getWildcard: (name: string) => this.checkWildcardDomainMatch(name),
        forward: (name: string, type: string) =>
          tangerine.resolve(name, type, { ttl: true }) as Promise<Array<{ address: string; ttl: number }>>,
        notify: (host: string, ip: string, ttl: number) => {
          process?.send?.({
            on: true,
            key: this.ipcCommandKey,
            info: { host, ttl, ip }
          })
        },
        allowNonLoopbackClients: plan.lan,
        log: (message: string) => console.log(`dns: ${message}`)
      })
      const listeners = await startDnsServers({
        handler,
        addresses: plan.addresses,
        port,
        log: (message: string) => console.log(`dns: ${message}`)
      })
      this.listeners = listeners
      this.server = { close: () => listeners.stop() }
      console.log(`DNS listening on ${listeners.addresses.join(', ')} port ${listeners.port}`)
      resolve(true)
    })
  }
  async close() {
    // DNS server 由专用 fork 持有；await close 确认 socket 已释放，拒绝时保留实例供重试。
    await this.server?.close?.()
    this.server = null
  }

  stopService(_version?: SoftInstalled, stopOptions?: ServiceStopContext): any {
    // 与其他模块使用同一可选参数位置；DNS 仅关闭自己 socket，不消费列表或 kill 宿主。
    return withServiceStopContext(
      stopOptions,
      () =>
        new ForkPromise(async (resolve) => {
          await this.close()
          // 回传的是宿主 fork PID 供登记清理，绝不把宿主 Electron worker 当作外部服务去 kill。
          resolve({ 'APP-Service-Stop-PID': [`${process.pid}`] })
        })
    )
  }

  startService(): ForkPromise<any> {
    return new ForkPromise((resolve, reject, on) => {
      // 与外部服务采用同一成功终态登记，但停止动作仅关闭模块自己的 socket。
      this.start()
        .on(on)
        .then(() => resolve({ 'APP-Service-Start-PID': `${process.pid}` }))
        .catch(reject)
    })
  }

  getConfigFiles(_version?: SoftInstalled): Array<{ name: string; path: string }> {
    const baseDir = join(global.Server.BaseDir!, 'dns')
    return [
      { name: 'DNS config', path: join(baseDir, 'dns.json') },
      { name: 'DNS default config', path: join(baseDir, 'dns.default.json') }
    ]
  }

  getLogFiles(_version?: SoftInstalled): Array<{ name: string; path: string }> {
    return []
  }
}

export default new Manager()

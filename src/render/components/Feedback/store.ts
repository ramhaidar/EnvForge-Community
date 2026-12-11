import { reactive } from 'vue'
import { MessageError, MessageSuccess } from '@/util/Element'
import { I18nT } from '@lang/index'
import IPC from '@/util/IPC'
import { app, fs as nodeFs, shell } from '@/util/NodeFn'
import { isCommunityEdition } from '@shared/build-edition'

/**
 * Community builds never post feedback to the upstream FlyEnv API. The report is
 * written to a local file, and the UI says so instead of claiming a submission that
 * did not happen.
 */
const buildLocalReport = (data: {
  email: string
  country: string
  message: string
  version: string
}) =>
  [
    'EnvHarbor Community feedback report',
    `Created: ${new Date().toISOString()}`,
    `Version: ${data.version}`,
    `Platform: ${navigator.userAgent}`,
    `Email: ${data.email || '(not provided)'}`,
    `Country: ${data.country || '(not provided)'}`,
    '',
    data.message
  ].join('\n')

export const FeedbackStore = reactive({
  email: '',
  country: '',
  message: '',
  time: 0,
  loading: false,
  run(time?: number) {
    this.time = time ?? 30
    let timer: any
    const doRun = () => {
      if (this.time === 0) {
        clearInterval(timer)
        timer = undefined
        return
      }
      this.time -= 1
    }
    timer = setInterval(doRun, 1000)
  },
  init() {
    const cache = localStorage.getItem('App-Feedback')
    if (cache) {
      const obj = JSON.parse(cache)
      Object.assign(this, obj)
      const time = Math.round(new Date().getTime() / 1000)
      const diffTime = time - obj.sendTime
      if (diffTime < 30) {
        this.time = 30 - diffTime
        this.run(this.time)
      }
    }
  },
  send() {
    return new Promise(async (resolve, reject) => {
      if (this.time > 0 || this.loading) {
        reject(new Error('Wait'))
        return
      }
      if (this.message.length < 5 || this.message.length > 1024) {
        MessageError(I18nT('feedback.messagelengthErr'))
        reject(new Error('Message length is 5 - 1024'))
        return
      }
      this.loading = true
      const version = await app.getVersion()
      const data = {
        email: this.email,
        country: this.country,
        message: this.message,
        version
      }

      if (isCommunityEdition()) {
        try {
          // No native save dialog: it depends on main-process window state that a
          // packaged build can fail to provide, and a failed dialog looked like a failed
          // export. The report goes to the user's Downloads folder, the exact path is
          // shown, and the folder is revealed so the file is easy to find.
          const dir = await app.getPath('downloads')
          const file = `${dir}/envforge-feedback-${Date.now()}.txt`
          await nodeFs.writeFile(file, buildLocalReport(data))
          MessageSuccess(`${I18nT('feedback.savedLocally')} ${file}`)
          shell.showItemInFolder(file)
          resolve(true)
        } catch (e) {
          MessageError(I18nT('base.fail'))
          reject(e)
        } finally {
          this.loading = false
        }
        return
      }
      IPC.send('app-fork:app', 'feedback', data).then((key: string, res: any) => {
        IPC.off(key)
        if (res?.code === 0) {
          localStorage.setItem(
            'App-Feedback',
            JSON.stringify({
              email: data.email,
              country: data.country,
              sendTime: Math.round(new Date().getTime() / 1000)
            })
          )
          MessageSuccess(I18nT('base.success'))
          this.run()
          resolve(true)
        } else {
          MessageError(res?.msg ?? I18nT('base.fail'))
          reject(new Error('Fail'))
        }
        this.loading = false
      })
    })
  }
})
FeedbackStore.init()

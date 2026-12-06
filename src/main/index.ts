import { app } from 'electron'
import path from 'path'
import { existsSync } from 'node:fs'
import is from 'electron-is'
import { isLinux } from '@shared/utils'
import { isCommunityBuild, resolveUserDataPath } from '@shared/community-data-path'
import { getElectronResourcePath } from './utils/AppRuntimePath'

const community = isCommunityBuild(app.getPath('exe'))

if (is.production() && !isLinux()) {
  if (community) {
    // Community builds never read, copy, or migrate official FlyEnv/PhpWebStudy data.
    const communityUserData = resolveUserDataPath(app.getPath('appData'), true)
    app.setName('EnvForge Community')
    app.setPath('userData', communityUserData)
    app.setPath('sessionData', communityUserData)
    app.setPath('logs', path.join(communityUserData, 'logs'))
  } else if (process.env?.PORTABLE_EXECUTABLE_DIR) {
    const portableDataPath = path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'FlyEnv-Data')
    app.setPath('userData', portableDataPath)
    app.setPath('sessionData', portableDataPath)
  } else {
    const appData = app.getPath('appData')
    const oldPath = path.join(appData, 'PhpWebStudy')
    if (existsSync(oldPath)) {
      app.setPath('userData', oldPath)
      app.setPath('sessionData', oldPath)
    }
  }
}

global.__static = getElectronResourcePath('static').replace(/\\/g, '\\\\')
const { default: Launcher } = await import('./Launcher')
global.launcher = new Launcher()

export default () => {}

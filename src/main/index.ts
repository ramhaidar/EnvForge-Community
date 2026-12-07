import { app } from 'electron'
import path from 'path'
import { existsSync } from 'node:fs'
import is from 'electron-is'
import { isLinux } from '@shared/utils'
import { isCommunityBuild, resolveUserDataPath } from '@shared/community-data-path'
import { admitsPluginRuntimeSmoke } from './plugins/SmokeAdmissionPolicy'
import { getElectronResourcePath } from './utils/AppRuntimePath'

const community = isCommunityBuild(app.getPath('exe'))
const smokeAdmitted = admitsPluginRuntimeSmoke({ isPackaged: app.isPackaged, smoke: process.env.FLYENV_PLUGIN_SMOKE })

if (smokeAdmitted) {
  const fixtureRoot = process.env.FLYENV_SMOKE_ROOT
  if (!fixtureRoot || !process.env.FLYENV_DATA_ROOT) throw new Error('Smoke fixture root is not configured.')
  const smokeUserData = path.join(fixtureRoot, 'electron-user-data')
  app.setPath('userData', smokeUserData)
  app.setPath('sessionData', path.join(fixtureRoot, 'electron-session-data'))
  app.setPath('logs', path.join(fixtureRoot, 'logs'))
}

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

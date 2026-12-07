import type { Configuration } from 'electron-builder'
import productionConfig from './electron-builder.win'

const artifactName = 'EnvForge-Community-Setup-${version}.${ext}'

const config: Configuration = {
  ...productionConfig,
  productName: 'EnvForge Community',
  executableName: 'EnvForge',
  appId: 'org.envforge.community',
  directories: {
    ...productionConfig.directories,
    output: 'release-community'
  },
  artifactName,
  // Reuse bundled node-pty prebuilds; rebuilding requires unavailable Spectre libraries.
  npmRebuild: false,
  win: {
    ...productionConfig.win,
    artifactName,
    // Community builds ship their own original mark, never the upstream icon.
    icon: 'build/icons/envforge/envforge.ico',
    // Community builds are distributed unsigned until a separate signing policy exists.
    signExecutable: false,
    target: [
      {
        target: 'nsis',
        arch: ['x64']
      },
      {
        target: 'portable',
        arch: ['x64']
      }
    ]
  },
  nsis: {
    ...productionConfig.nsis,
    artifactName,
    installerIcon: 'build/icons/envforge/envforge.ico',
    uninstallerIcon: 'build/icons/envforge/envforge.ico',
    installerHeaderIcon: 'build/icons/envforge/envforge.ico',
    installerSidebar: 'build/icons/envforge/installerSidebar.bmp',
    installerHeader: 'build/icons/envforge/installerHeader.bmp'
  },
  portable: {
    ...productionConfig.portable,
    artifactName: 'EnvForge-Community-Portable-${version}.${ext}',
    unpackDirName: 'EnvForge-Community-Portable-${version}'
  },
  // Community builds never poll the official FlyEnv update feed.
  publish: []
}

export default config

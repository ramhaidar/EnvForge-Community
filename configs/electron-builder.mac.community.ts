import type { Configuration } from 'electron-builder'
import { existsSync, readdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import productionConfig from './electron-builder'
import AfterPack from '../build/afterPack'

// Community macOS build: the official config with an EnvHarbor identity. The architecture is
// resolved here (native unless overridden) so the artifact name always states the arch that
// was actually built; scripts/app-builder-mac-community.ts validates and sets the same value.
const configuredArch = process.env.ENVFORGE_MAC_ARCH ?? process.env.FLYENV_MAC_BUILD_ARCH
const currentArch =
  configuredArch === 'arm64' || (configuredArch !== 'x64' && process.arch === 'arm64')
    ? 'arm64'
    : 'x64'

const artifactName = `EnvHarbor-Community-\${version}-mac-${currentArch}.\${ext}`

const config: Configuration = {
  ...productionConfig,
  productName: 'EnvHarbor Community',
  executableName: 'EnvHarbor',
  appId: 'org.envharbor.community',
  // Same unused-dependency exclusion as the Windows community build (see
  // electron-builder.win.community.ts): node-rsa is not imported by the shipped bundles.
  files: [...((productionConfig.files ?? []) as string[]), '!**/node_modules/node-rsa/**'],
  directories: {
    ...productionConfig.directories,
    output: 'release-community'
  },
  artifactName,
  mac: {
    ...productionConfig.mac,
    // EnvHarbor's own mark, never the upstream icon.
    icon: 'build/icons/envharbor/icon.icns',
    // Community builds are not Developer ID signed or notarized. identity: null follows the
    // local mac config; on Apple Silicon the builder still applies the minimum ad-hoc
    // signature arm64 code requires. No identity or credentials are impersonated.
    identity: null,
    notarize: false,
    hardenedRuntime: false,
    target: [
      { target: 'dmg', arch: [currentArch] },
      { target: 'zip', arch: [currentArch] }
    ],
    extendInfo: {
      ...productionConfig.mac?.extendInfo,
      'Icon file': 'icon.icns',
      CFBundleDisplayName: 'EnvHarbor Community',
      CFBundleExecutable: 'EnvHarbor'
      // FlyEnvHelperProtocolVersion is inherited deliberately: it is the sealed-installation
      // protocol key the helper bootstrap checks, a security contract of the shipped helper
      // build, not a product identity. The community helper is built from the same helper
      // source and keeps the same protocol; impersonating or dropping it would weaken the
      // check, not rebrand the app.
    }
  },
  dmg: {
    ...productionConfig.dmg,
    sign: false
  },
  // Notices travel with the application, as in the Windows community build.
  extraResources: [
    { from: 'LICENSE', to: 'legal/LICENSE' },
    { from: 'THIRD_PARTY_NOTICES.md', to: 'legal/THIRD_PARTY_NOTICES.md' },
    { from: 'docs/release/license-inventory.md', to: 'legal/license-inventory.md' },
    { from: 'build/legal', to: 'legal/licenses' }
  ],
  // Community builds never poll the official FlyEnv update feed.
  publish: [],
  afterPack: async (context) => {
    await AfterPack(context)
    // Defensive: publish: [] should stop electron-builder emitting an update descriptor,
    // but a community bundle must not carry one at all (see the Windows community build).
    const appBundle = readdirSync(context.appOutDir).find((name) => name.endsWith('.app'))
    if (appBundle) {
      const file = join(context.appOutDir, appBundle, 'Contents', 'Resources', 'app-update.yml')
      if (existsSync(file)) {
        unlinkSync(file)
        console.log('community build: removed foreign app-update.yml')
      }
    }
  },
  // No notarization hook: the official afterSign submits to Apple's service, which a
  // non-Developer-ID build must not do.
  afterSign: undefined
}

export default config

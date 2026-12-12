import type { Configuration } from 'electron-builder'
import productionConfig from './electron-builder.linux'

// Community Linux build: the official config with an EnvHarbor identity. The manifest is
// x64-only for now; the arch name is still computed from the host so a future arm64 runner
// extension names its artifacts correctly instead of silently claiming x64.
const archName = process.arch === 'arm64' ? 'arm64' : 'x64'

/** Drop any inherited publish setting so a future upstream change cannot restore one. */
export const excludePublish = <T extends object>(value: T): Omit<T, 'publish'> => {
  const { publish: _excludedPublish, ...rest } = value as T & { publish?: unknown }
  return rest as Omit<T, 'publish'>
}

const productionWithoutPublish = excludePublish(productionConfig)
const productionLinuxWithoutPublish = excludePublish(productionConfig.linux ?? {})

const config: Configuration = {
  ...productionWithoutPublish,
  productName: 'EnvHarbor Community',
  executableName: 'EnvHarbor',
  appId: 'org.envharbor.community',
  // Same unused-dependency exclusion as the Windows community build.
  files: [...((productionConfig.files ?? []) as string[]), '!**/node_modules/node-rsa/**'],
  directories: {
    ...productionConfig.directories,
    output: 'release-community'
  },
  artifactName: `EnvHarbor-Community-\${version}-linux-${archName}.\${ext}`,
  deb: {
    ...productionConfig.deb,
    packageName: 'envharbor-community'
  },
  rpm: {
    ...productionConfig.rpm,
    packageName: 'envharbor-community'
  },
  linux: {
    ...productionLinuxWithoutPublish,
    // electron-builder's AppImage target requires linux.executableName (the top-level
    // field does not satisfy it); without it the build aborts before the FPM targets run.
    executableName: 'EnvHarbor',
    // FPM (deb/rpm) requires a maintainer; root package.json author has no email.
    // GitHub no-reply address for the account that owns this repository: not a
    // monitored mailbox — support belongs on the project Issues page.
    maintainer: 'EnvHarbor Community contributors <49301219+ramhaidar@users.noreply.github.com>',
    // EnvHarbor's own PNG ladder, never the upstream icon set.
    icon: 'build/icons/envharbor',
    target: [{ target: 'deb' }, { target: 'rpm' }, { target: 'AppImage' }],
    desktop: {
      entry: {
        Name: 'EnvHarbor Community',
        Comment: 'All-In-One Full-Stack Environment Management Tool',
        Icon: 'org.envharbor.community',
        Terminal: 'false',
        StartupNotify: 'true',
        Type: 'Application',
        Categories: 'Development;Utility;'
      }
    }
  },
  // Notices travel with the application, as in the Windows community build.
  extraResources: [
    { from: 'LICENSE', to: 'legal/LICENSE' },
    { from: 'THIRD_PARTY_NOTICES.md', to: 'legal/THIRD_PARTY_NOTICES.md' },
    { from: 'docs/release/license-inventory.md', to: 'legal/license-inventory.md' },
    { from: 'build/legal', to: 'legal/licenses' }
  ],
  // No updater descriptor in community packages. In the installed builder
  // (PublishManager.getPublishConfigs), an absent publish or an empty array
  // falls through to GitHub inference from the repository and writes
  // app-update.yml into the packaged resources; only an explicit null
  // returns null before inference. The entrypoint also passes publish:'never'.
  publish: null
  // afterPack is inherited from the official Linux config: it copies the Go helper and the
  // launcher scripts into resources/helper/. The helper keeps its internal binary name
  // (flyenv-helper); it is an internal identifier, not the product identity.
}

export default config

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import {
  applyCommunityBrandingToMessages,
  communityMcpAsidePrefix,
  communityMcpServerLabel,
  defaultTestHostPrefix
} from '../src/shared/community-branding'

test('community branding helpers return EnvForge labels when community=true and FlyEnv when false', () => {
  assert.equal(communityMcpServerLabel(true), 'EnvForge MCP Server')
  assert.equal(communityMcpServerLabel(false), 'FlyEnv MCP Server')
  assert.equal(communityMcpAsidePrefix(true), 'EnvForge')
  assert.equal(communityMcpAsidePrefix(false), 'FlyEnv')
  assert.equal(defaultTestHostPrefix(true), 'envforge')
  assert.equal(defaultTestHostPrefix(false), 'flyenv')
})

test('applyCommunityBrandingToMessages rewrites targeted user-visible strings only when community=true', () => {
  const sample = {
    aside: {
      appExit: 'Stop all running services and exit FlyEnv'
    },
    setup: {
      pluginsUpdateFlyEnv: 'Update FlyEnv',
      pluginsDescription: 'Install optional FlyEnv modules and keep the core app focused.',
      pluginsThirdPartyWarning: 'Third-party plugins are not reviewed by FlyEnv and can execute native code.',
      pluginsRestartTip: 'Restart FlyEnv after plugin changes to reload its frontend and backend.',
      pluginsRestartConfirm: 'Plugin changes are ready. Restart FlyEnv now?',
      autoHideTips: 'Whether to hide the main interface and keep only the system tray icon after starting FlyEnv',
      autoLaunchTips: 'Whether to launch FlyEnv automatically when computer boots',
      langTips: 'Load user-defined language packs. This will also initialize the default language pack, making it easier for users to translate FlyEnv into other languages.',
      moduleOnboarding: {
        description: 'FlyEnv will show only the related modules. You can change this later in Settings → Modules.'
      }
    },
    mcp: {
      addToClientTip: "Register this FlyEnv MCP Server into the selected AI CLI's MCP list."
    },
    menu: {
      app: 'FlyEnv',
      hide: 'Hide FlyEnv',
      quit: 'Quit FlyEnv',
      front: 'Bring FlyEnv to Front'
    },
    feedback: {
      about: {
        thanks: 'Thanks for using FlyEnv. If you have any questions or suggestions, you can join the community for discussion. You can also submit GitHub Issues',
        starSponsor: 'If FlyEnv is helpful to you, please star and sponsor for the project. Thanks'
      }
    },
    update: {
      'update-available-message': 'A newer version of FlyEnv is available, update now?'
    },
    tools: {
      systemProxyCheck: 'Detected that the network is using a proxy, is FlyEnv set to use this proxy?'
    }
  }

  const official = applyCommunityBrandingToMessages(sample, false)
  assert.equal(official.aside.appExit, 'Stop all running services and exit FlyEnv')
  assert.equal(official.menu.app, 'FlyEnv')

  const community = applyCommunityBrandingToMessages(sample, true)
  assert.equal(community.aside.appExit, 'Stop all running services and exit EnvForge Community')
  assert.equal(community.setup.pluginsDescription, 'Install optional EnvForge Community modules and keep the core app focused.')
  assert.equal(community.setup.pluginsThirdPartyWarning, 'Third-party plugins are not reviewed by EnvForge Community and can execute native code.')
  assert.equal(community.setup.moduleOnboarding.description, 'EnvForge Community will show only the related modules. You can change this later in Settings → Modules.')
  assert.equal(community.mcp.addToClientTip, "Register this EnvForge MCP Server into the selected AI CLI's MCP list.")
  assert.equal(community.menu.app, 'EnvForge Community')
  assert.equal(community.menu.quit, 'Quit EnvForge Community')
  assert.equal(community.feedback.about.thanks.includes('EnvForge Community'), true)
})

test('source components use community branding helpers instead of hardcoded FlyEnv strings', () => {
  const mcpModule = readFileSync(resolve('src/render/components/MCP/Module.ts'), 'utf8')
  const mcpAside = readFileSync(resolve('src/render/components/MCP/aside.vue'), 'utf8')
  const hostEdit = readFileSync(resolve('src/render/components/Host/Edit.vue'), 'utf8')
  const langRuntime = readFileSync(resolve('src/lang/runtime.ts'), 'utf8')

  assert.match(mcpModule, /communityMcpServerLabel/)
  assert.match(mcpAside, /communityMcpAsidePrefix/)
  assert.match(hostEdit, /defaultTestHostPrefix/)
  assert.match(langRuntime, /applyCommunityBrandingToMessages/)
})

test('all real English MCP strings and nested toolDescriptions are branded only in community mode', () => {
  const mcpEn = JSON.parse(readFileSync(resolve('src/lang/en/mcp.json'), 'utf8'))

  const official = applyCommunityBrandingToMessages({ mcp: structuredClone(mcpEn) }, false)
  assert.match(official.mcp.description, /FlyEnv/)
  assert.match(official.mcp.autoStartTip, /FlyEnv/)
  assert.match(official.mcp.allowRemoteTip, /FlyEnv/)
  assert.match(official.mcp.allowRemoteWarning, /FlyEnv/)
  assert.match(official.mcp.stdioConfigTip, /FlyEnv/)
  assert.match(official.mcp.toolDescriptions.list_services, /FlyEnv/)

  const community = applyCommunityBrandingToMessages({ mcp: structuredClone(mcpEn) }, true)
  for (const key of [
    'description',
    'autoStartTip',
    'allowRemoteTip',
    'allowRemoteWarning',
    'addToClientTip',
    'stdioConfigTip'
  ]) {
    assert.doesNotMatch(
      community.mcp[key],
      /FlyEnv/,
      `mcp.${key} should not contain FlyEnv in community mode`
    )
    assert.match(
      community.mcp[key],
      /EnvForge/,
      `mcp.${key} should contain EnvForge branding in community mode`
    )
  }

  const toolEntries = Object.entries(community.mcp.toolDescriptions as Record<string, string>)
  assert.ok(toolEntries.length >= 18, 'expected all mcp.toolDescriptions entries to be present')
  for (const [toolKey, description] of toolEntries) {
    assert.doesNotMatch(
      description,
      /FlyEnv/,
      `mcp.toolDescriptions.${toolKey} should not contain FlyEnv in community mode`
    )
    assert.match(
      description,
      /EnvForge/,
      `mcp.toolDescriptions.${toolKey} should contain EnvForge branding in community mode`
    )
  }
})

test('audited English locale files preserve technical identifiers and upstream attribution while branding product identity', () => {
  const loadEn = (name: string) =>
    JSON.parse(readFileSync(resolve(`src/lang/en/${name}.json`), 'utf8'))

  const payload = {
    appLog: loadEn('appLog'),
    base: loadEn('base'),
    cron: loadEn('cron'),
    mysql: loadEn('mysql'),
    podman: loadEn('podman'),
    service: loadEn('service'),
    setup: loadEn('setup'),
    versionmanager: loadEn('versionmanager')
  }

  const officialSnapshot = structuredClone(payload)
  const official = applyCommunityBrandingToMessages(structuredClone(payload), false)
  assert.deepEqual(official, officialSnapshot)

  const community = applyCommunityBrandingToMessages(structuredClone(payload), true)

  // Classification A: community product identity is branded
  assert.match(community.base.helperBinaryMissing, /reinstall EnvForge Community/)
  assert.match(community.base.dataDirectoryRecoveryFailed, /EnvForge Community could not restore/)
  assert.match(community.base.versionDeleteManual, /managed by EnvForge Community/)
  assert.equal(community.cron.flyenvTask, 'EnvForge Task')
  assert.match(community.mysql.savePasswordTips, /stored in EnvForge Community/)
  assert.match(community.podman.podmanErrorTips, /EnvForge Community cannot invoke it/)
  assert.match(community.service.linuxFtpUnmanagedRoot, /EnvForge Community's managed service/)
  assert.equal(community.service.setByApp, 'Environment variables set by EnvForge Community')
  assert.equal(community.service.setByNoApp, 'Environment variables not set by EnvForge Community')
  assert.match(community.setup.linuxHelperScope, /EnvForge Community's PID directory/)
  assert.match(community.setup.windowsElevationMethodTips, /EnvForge Community runs them directly/)
  assert.match(community.setup.windowsPrivilege.unselected, /EnvForge Community will ask/)
  assert.equal(
    community.setup.windowsPrivilege.operations.ensureFlyEnvDataDirectory,
    'Restore EnvForge Community data directory permissions'
  )
  assert.equal(
    community.setup.windowsPrivilege.operations.setAutoStartWin,
    'Update EnvForge Community startup'
  )
  assert.match(community.versionmanager.brewErrorTips, /EnvForge Community cannot call them/)
  assert.match(community.versionmanager.brewUpgradeImpact, /outside EnvForge Community/)

  // Classification B & C: upstream URLs, helper binary names, and internal keys remain unchanged
  assert.match(community.appLog.processListFail, /FlyEnv Helper/)
  assert.match(community.base.needInstallHelperTips, /FlyEnv Helper/)
  assert.match(community.base.helperBinaryMissing, /^FlyEnv Helper is missing\./)
  assert.equal(community.setup.flyenvHelper, 'Fix FlyEnv Helper')
  assert.equal(community.setup.flyenvHelperFixSuccess, 'FlyEnv Helper Fixed Successfully')
  assert.match(community.setup.flyenvHelperInstallFailTips, /FlyEnv helper installation failed/)
  assert.equal(community.setup.windowsPrivilege.operations.shellRuntime, 'Install the FlyEnv PowerShell script')
  assert.match(community.versionmanager.noBrewFound, /https:\/\/flyenv\.com\/guide\//)
  assert.ok('flyenvTask' in community.cron)
  assert.ok('ensureFlyEnvDataDirectory' in community.setup.windowsPrivilege.operations)
  assert.ok('setAutoStartWin' in community.setup.windowsPrivilege.operations)

  // About attribution & license metadata remain intact
  const aboutVue = readFileSync(resolve('src/render/components/About/index.vue'), 'utf8')
  assert.match(aboutVue, /EnvForge Community — based on FlyEnv; not endorsed by upstream\./)
  const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8'))
  assert.equal(pkg.license, 'MIT')
})

const loadEnLocale = (name: string) =>
  JSON.parse(readFileSync(resolve(`src/lang/en/${name}.json`), 'utf8'))

function collectFlyEnvPaths(node: unknown, path: string, found: Map<string, string>): void {
  if (typeof node === 'string') {
    if (/FlyEnv/i.test(node)) {
      found.set(path, node)
    }
    return
  }
  if (Array.isArray(node)) {
    node.forEach((value, index) => collectFlyEnvPaths(value, `${path}.${index}`, found))
    return
  }
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      collectFlyEnvPaths(value, path ? `${path}.${key}` : key, found)
    }
  }
}

// Classification of FlyEnv references that must survive community branding:
// B = upstream attribution, official licensing or upstream documentation (preserve)
// C = technical identifiers, helper binaries, certificates, internal compatibility keys (preserve)
// A message listed here may also brand its own product-identity occurrence in place (see
// BRANDED_WITHIN_TECHNICAL_MESSAGE) while the technical occurrence itself stays FlyEnv.
const RETAINED_FLYENV_REFERENCES: Record<string, 'B' | 'C'> = {
  'ai.brewNotInstall': 'B',
  'appLog.processListFail': 'C',
  'base.helperBinaryMissing': 'C',
  'base.needInstallHelperTips': 'C',
  'host.sslTips': 'C',
  'licenses.communityNoLicenseNotice': 'B',
  'licenses.description': 'B',
  'licenses.howToObtain.description': 'B',
  'licenses.howToObtain.methods.0.description': 'B',
  'licenses.howToObtain.methods.1.description': 'B',
  'licenses.howToObtain.methods.2.description': 'B',
  'licenses.oauthSuccessMessage': 'B',
  'licenses.restrictions.title': 'B',
  'licenses.trialExpiredTips': 'B',
  'menu.helperInstallTitle': 'C',
  'setup.flyenvHelper': 'C',
  'setup.flyenvHelperFixSuccess': 'C',
  'setup.flyenvHelperInstallFailTips': 'C',
  'setup.windowsPrivilege.operations.shellRuntime': 'C',
  'versionmanager.noBrewFound': 'B'
}

const BRANDED_WITHIN_TECHNICAL_MESSAGE: Record<string, string> = {
  'base.helperBinaryMissing':
    'FlyEnv Helper is missing. Please reinstall EnvForge Community or repair the Helper.'
}

test('flutter locale strings are community-branded while official messages stay unchanged', () => {
  const flutterEn = loadEnLocale('flutter')

  const official = applyCommunityBrandingToMessages({ flutter: structuredClone(flutterEn) }, false)
  assert.deepEqual(official, { flutter: flutterEn })

  const community = applyCommunityBrandingToMessages({ flutter: structuredClone(flutterEn) }, true)
  assert.equal(
    community.flutter.androidSdkInstallHint,
    'EnvForge Community does not install the Android SDK automatically. Install the SDK using Android Studio or the official Android command-line tools.'
  )
  assert.equal(
    community.flutter.androidSdkAfterInstall,
    'After installing the SDK, return to EnvForge Community, click Refresh, then use Auto-fix to configure the environment.'
  )
  assert.equal(community.flutter.sourceFlyenv, 'EnvForge Community managed SDK')
  for (const key of ['androidSdkInstallHint', 'androidSdkAfterInstall', 'sourceFlyenv']) {
    assert.doesNotMatch(
      community.flutter[key],
      /FlyEnv/,
      `flutter.${key} should not contain FlyEnv in community mode`
    )
  }
})

test('windows startup permission operations are community-branded while official messages stay unchanged', () => {
  const setupEn = loadEnLocale('setup')

  const official = applyCommunityBrandingToMessages({ setup: structuredClone(setupEn) }, false)
  assert.deepEqual(official, { setup: setupEn })

  const community = applyCommunityBrandingToMessages({ setup: structuredClone(setupEn) }, true)
  assert.equal(
    community.setup.windowsPrivilege.operations.autoStartEnable,
    'Enable EnvForge Community startup'
  )
  assert.equal(
    community.setup.windowsPrivilege.operations.autoStartDisable,
    'Disable EnvForge Community startup'
  )
  assert.equal(
    community.setup.windowsPrivilege.operations.setAutoStartWin,
    'Update EnvForge Community startup'
  )
  assert.ok('autoStartEnable' in community.setup.windowsPrivilege.operations)
  assert.ok('autoStartDisable' in community.setup.windowsPrivilege.operations)
})

test('full English locale audit preserves only classified upstream attribution and technical identifiers', () => {
  const files = readdirSync(resolve('src/lang/en'))
    .filter((name) => name.endsWith('.json'))
    .sort()
  const officialValues = new Map<string, string>()
  const communityValues = new Map<string, string>()

  for (const file of files) {
    const namespace = file.replace(/\.json$/, '')
    const en = JSON.parse(readFileSync(resolve(`src/lang/en/${file}`), 'utf8'))

    const official = applyCommunityBrandingToMessages({ [namespace]: structuredClone(en) }, false)
    assert.deepEqual(official, { [namespace]: en }, `${file} official messages must stay unchanged`)

    const officialFound = new Map<string, string>()
    collectFlyEnvPaths(en, namespace, officialFound)
    for (const [path, value] of officialFound) {
      officialValues.set(path, value)
    }

    const community = applyCommunityBrandingToMessages({ [namespace]: structuredClone(en) }, true)
    collectFlyEnvPaths(community[namespace], namespace, communityValues)
  }

  const retained = [...communityValues.keys()].sort()
  assert.deepEqual(
    retained,
    Object.keys(RETAINED_FLYENV_REFERENCES).sort(),
    'every remaining FlyEnv reference must be classified B or C'
  )
  for (const path of retained) {
    if (path in BRANDED_WITHIN_TECHNICAL_MESSAGE) {
      assert.equal(
        communityValues.get(path),
        BRANDED_WITHIN_TECHNICAL_MESSAGE[path],
        `${path} must keep the FlyEnv helper name while branding the product identity`
      )
      continue
    }
    assert.equal(
      communityValues.get(path),
      officialValues.get(path),
      `${path} (${RETAINED_FLYENV_REFERENCES[path]}) must stay identical to the official message`
    )
  }

  assert.match(communityValues.get('licenses.description') ?? '', /FlyEnv license supports/)
  assert.match(communityValues.get('licenses.trialExpiredTips') ?? '', /using FlyEnv for \{days\} days/)
  assert.match(communityValues.get('ai.brewNotInstall') ?? '', /https:\/\/flyenv\.com\/guide\//)
  assert.match(communityValues.get('versionmanager.noBrewFound') ?? '', /https:\/\/flyenv\.com\/guide\//)
  assert.equal(communityValues.get('host.sslTips')?.includes('FlyEnv-Root-CA'), true)
  assert.equal(communityValues.get('setup.flyenvHelper'), 'Fix FlyEnv Helper')
  assert.equal(
    communityValues.get('setup.windowsPrivilege.operations.shellRuntime'),
    'Install the FlyEnv PowerShell script'
  )
})

test('MCP branding stays intact across the whole English MCP namespace', () => {
  const mcpEn = loadEnLocale('mcp')

  const official = applyCommunityBrandingToMessages({ mcp: structuredClone(mcpEn) }, false)
  assert.deepEqual(official, { mcp: mcpEn })

  const community = applyCommunityBrandingToMessages({ mcp: structuredClone(mcpEn) }, true)
  assert.equal(
    JSON.stringify(community).includes('FlyEnv'),
    false,
    'community MCP messages should not expose FlyEnv branding'
  )
  assert.match(community.mcp.description, /EnvForge Community/)
  assert.match(community.mcp.addToClientTip, /EnvForge MCP Server/)
  assert.match(community.mcp.toolDescriptions.list_services, /EnvForge/)
})

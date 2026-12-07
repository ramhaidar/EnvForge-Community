import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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

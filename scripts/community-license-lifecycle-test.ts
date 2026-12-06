import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (relPath: string) => readFileSync(join(root, relPath), 'utf8')

const extractBody = (source: string, marker: RegExp) => {
  const match = marker.exec(source)
  assert.ok(match, `expected to find ${marker} in source`)
  const open = source.indexOf('{', match.index + match[0].length - 1)
  assert.notEqual(open, -1, `expected a body after ${marker}`)
  let depth = 0
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++
    if (source[i] === '}') {
      depth--
      if (depth === 0) return source.slice(open, i + 1)
    }
  }
  throw new Error(`unbalanced body after ${marker}`)
}

test('community app startup does not invoke App-Start', () => {
  const application = read('src/main/Application.ts')
  assert.doesNotMatch(
    application,
    /App-Start/,
    'Application startup must not trigger the automatic official-license App-Start request'
  )
  assert.doesNotMatch(application, /licensesInit/)
})

test('SetupStore initialization does not call licensesInit or show the seven-day expiration popup', () => {
  const store = read('src/render/components/Setup/store.ts')
  const init = extractBody(store, /\binit\(\)\s*\{/)
  assert.doesNotMatch(init, /licensesInit/, 'init() must not request official license state')
  assert.doesNotMatch(init, /githubUserRefresh/, 'init() must not refresh official license data')
  assert.doesNotMatch(init, /trialExpired/, 'init() must not show the trial-expired popup')
  assert.doesNotMatch(init, /7 \* 24 \* 60 \* 60/, 'init() must not evaluate the seven-day trial window')
  assert.doesNotMatch(init, /ElMessageBox\.alert/)
})

test('explicit official-license action still refreshes official license state', () => {
  const store = read('src/render/components/Setup/store.ts')
  const action = extractBody(store, /\bloadOfficialLicenseState\(\)\s*\{/)
  assert.match(action, /licensesInit/, 'explicit action must still query official license state')
  assert.doesNotMatch(action, /trialExpired/)

  const licenses = read('src/render/components/Setup/Licenses/index.vue')
  assert.match(licenses, /onMounted\(/)
  assert.match(
    licenses,
    /store\.loadOfficialLicenseState\(\)/,
    'opening the optional official-license page must refresh license state explicitly'
  )

  const plugins = read('src/render/components/Setup/Plugins/index.vue')
  assert.match(
    plugins,
    /setupStore\.loadOfficialLicenseState\(\)/,
    'choosing the official catalog must refresh license state explicitly'
  )
})

test('official catalog stays license-gated while community plugin sources are not', () => {
  const plugins = read('src/render/components/Setup/Plugins/index.vue')
  assert.match(
    plugins,
    /if \(!licensed\.value && item\.official === true\)/,
    'the install license gate must apply to official catalog items only'
  )
  assert.match(plugins, /item\.official !== true \? undefined : Lock/)
})

test('local feature policy remains enabled when official license state is false', async () => {
  const policy = await import('../src/shared/community-edition-policy')
  const storeSource = read('src/render/components/Setup/store.ts')
  assert.match(storeSource, /isActive: false/)
  for (const feature of policy.COMMUNITY_LOCAL_FEATURES) {
    assert.equal(
      policy.isCommunityLocalFeatureEnabled(feature),
      true,
      `${feature} must stay enabled without an official license`
    )
  }
})

test('official-license page explains that local development and community sources need no license', () => {
  const licenses = read('src/render/components/Setup/Licenses/index.vue')
  assert.match(licenses, /licenses\.communityNoLicenseNotice/)
  const messages = JSON.parse(read('src/lang/en/licenses.json'))
  assert.equal(typeof messages.communityNoLicenseNotice, 'string')
  assert.match(messages.communityNoLicenseNotice, /local development/i)
  assert.match(messages.communityNoLicenseNotice, /community/i)
})

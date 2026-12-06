import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (relPath: string) => readFileSync(join(root, relPath), 'utf8')

const rendererGateFiles = [
  'src/render/components/Host/Index.vue',
  'src/render/components/LanguageProjects/Project.ts',
  'src/render/components/LanguageProjects/index.vue',
  'src/render/components/Cron/Index.vue',
  'src/render/components/CloudflareTunnel/setup.ts',
  'src/render/components/StartupGroup/class/StartupGroupStore.ts',
  'src/render/components/StartupGroup/Index.vue',
  'src/render/components/Setup/Module/module/moduleAdd.vue',
  'src/render/components/Setup/Module/moduleItem.vue',
  'src/render/components/Setup/Module/moduleItemCustomer.vue',
  'src/render/components/Tools/CodeLibrary/codeAdd.vue'
]

test('renderer local feature gates do not depend on SetupStore.isActive', () => {
  for (const file of rendererGateFiles) {
    const content = read(file)
    assert.doesNotMatch(
      content,
      /setupStore\.isActive|isLicenseActive/,
      `${file} should not gate local features on SetupStore.isActive or isLicenseActive`
    )
  }
})

test('host and language-project count thresholds are absent from community gates', () => {
  assert.doesNotMatch(read('src/render/components/Host/Index.vue'), /hosts\.length\s*>\s*2/)
  assert.doesNotMatch(
    read('src/render/components/LanguageProjects/Project.ts'),
    /this\.project\.length\s*>\s*2/
  )
  assert.doesNotMatch(
    read('src/render/components/LanguageProjects/index.vue'),
    /project\.project\.length\s*>\s*2/
  )
})

test('cron, tunnel, DNS, startup-group, custom-module, and code-library count thresholds are absent', () => {
  assert.doesNotMatch(read('src/render/components/Cron/Index.vue'), /stats\.value\.total\s*>=\s*1/)
  const cfSetup = read('src/render/components/CloudflareTunnel/setup.ts')
  assert.doesNotMatch(cfSetup, /CloudflareTunnelStore\.items\.length\s*>\s*0/)
  assert.doesNotMatch(cfSetup, /isLocked\.value\s*&&\s*item\.dns\.length\s*>\s*0/)
  assert.doesNotMatch(
    read('src/render/components/StartupGroup/class/StartupGroupStore.ts'),
    /this\.groups\.length\s*>=\s*1/
  )
  assert.doesNotMatch(
    read('src/render/components/Setup/Module/module/moduleAdd.vue'),
    /item\.value\.item\.length\s*>\s*2/
  )
  assert.doesNotMatch(
    read('src/render/components/Setup/Module/moduleItem.vue'),
    /AppCustomerModule\.module\.length\s*>\s*2/
  )
  assert.doesNotMatch(
    read('src/render/components/Setup/Module/moduleItemCustomer.vue'),
    /AppCustomerModule\.module\.length\s*>\s*2/
  )
  assert.doesNotMatch(
    read('src/render/components/Tools/CodeLibrary/codeAdd.vue'),
    /CodeLibrary\.items\.length\s*>\s*2/
  )
})

test('StartupGroupStore creation policy exposes add without a license parameter', async () => {
  const { StartupGroupStore } = await import(
    '../src/render/components/StartupGroup/class/StartupGroupStore'
  )
  const store = new StartupGroupStore({
    get: async () => undefined,
    set: async () => {},
    startService: async () => {},
    stopService: async () => {},
    createId: () => 'id-1',
    now: () => 1
  })
  assert.equal(store.isCreationLocked(), false)
})

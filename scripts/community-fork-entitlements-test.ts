import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = (relPath: string) => readFileSync(join(root, relPath), 'utf8')

const hostModule = () => read('src/fork/module/Host/index.ts')
const imageModule = () => read('src/fork/module/Image/index.ts')
const ollamaModule = () => read('src/fork/module/Ollama/index.ts')

test('host add path has no license or three-host entitlement guard', () => {
  const source = hostModule()
  assert.doesNotMatch(source, /global\.Server\.Licenses/)
  assert.doesNotMatch(source, /hostList\.length\s*>\s*2/)
  assert.doesNotMatch(source, /isLock/)
  assert.doesNotMatch(source, /publicDecrypt|machineId/)
  assert.doesNotMatch(source, /host\.licenseTips/)
})

test('host duplicate name and port validation remains present', () => {
  const source = hostModule()
  assert.match(source, /host\.samePortTips/)
  assert.match(source, /const samePort = \(a: AppHost, b: AppHost\) =>/)
  assert.match(source, /a\.port\?\.nginx === b\.port\?\.nginx/)
  assert.match(source, /a\.useSSL && b\.useSSL/)
  assert.match(source, /a\.port\?\.nginx_ssl === b\.port\?\.nginx_ssl/)
  assert.match(source, /h\.name === host\.name/)
})

test('ollama chat no longer receives or evaluates a trial timestamp', () => {
  const renderer = read('src/render/components/AI/AIOllama.ts')
  assert.doesNotMatch(renderer, /trialStartTime/)
  assert.match(renderer, /'app-fork:ollama',\s*'chat',\s*data,\s*this\.currentChatKey/)

  const fork = ollamaModule()
  assert.match(fork, /chat\(param: any, key: string\)/)
  assert.doesNotMatch(fork, /trialStartTime/)
  assert.doesNotMatch(fork, /fork\.trialEnd/)
  assert.doesNotMatch(fork, /3 \* 24 \* 60 \* 60/)
  assert.doesNotMatch(fork, /global\.Server\.Licenses/)
  assert.doesNotMatch(fork, /publicDecrypt/)

  const setup = read('src/render/components/AI/setup.ts')
  assert.doesNotMatch(setup, /trialStartTime/)
  assert.doesNotMatch(setup, /flyenv-ai-start-try-time/)
  assert.doesNotMatch(setup, /ai\.noLiencesTips/)
})

test('image compression no longer receives or evaluates a trial timestamp', () => {
  const renderer = read('src/render/components/Tools/ImageCompress/setup.ts')
  assert.doesNotMatch(renderer, /trialStartTime/)
  assert.doesNotMatch(renderer, /ai\.noLiencesTips/)
  assert.doesNotMatch(renderer, /SetupStore/)
  assert.match(renderer, /'doCompressTask',[\s\S]*?this\.backupDir\s*\)\s*\.then/)

  const batch = read('src/render/components/Tools/ImageCompress/BatchImage.vue')
  assert.doesNotMatch(batch, /trialStartTime/)
  assert.doesNotMatch(batch, /isLocked/)
  assert.doesNotMatch(batch, /3 \* 24 \* 60 \* 60/)

  const fork = imageModule()
  assert.match(
    fork,
    /doCompressTask\(\s*files: ImageInfoFetchTask\[\],\s*config: SharpConfig,\s*savePath: string,\s*backPath: string\s*\)/
  )
  assert.doesNotMatch(fork, /trialStartTime/)
  assert.doesNotMatch(fork, /fork\.trialEnd/)
  assert.doesNotMatch(fork, /global\.Server\.Licenses/)
  assert.doesNotMatch(fork, /publicDecrypt/)
})

test('screenshot actions remain available after an expired legacy trial timestamp', () => {
  const setup = read('src/render/components/Tools/Capturer/setup.ts')
  assert.doesNotMatch(setup, /trialStartTime/)
  assert.doesNotMatch(setup, /SetupStore/)
  assert.doesNotMatch(setup, /3 \* 24 \* 60 \* 60/)
  assert.match(setup, /IPC\.send\('Capturer:Config-Update'/)

  const view = read('src/render/components/Tools/Capturer/index.vue')
  assert.doesNotMatch(view, /trialStartTime/)
  assert.doesNotMatch(view, /isLocked/)
  assert.doesNotMatch(view, /ai\.noLiencesTips/)
  assert.match(view, /IPC\.send\('Capturer:doCapturer', hideWindow\)/)
})

test('legacy persisted trial fields are ignored without breaking configuration load', () => {
  const aiSetup = read('src/render/components/AI/setup.ts')
  assert.doesNotMatch(aiSetup, /trialStartTime/)
  assert.match(aiSetup, /if \(res && res\?\.ollamaServer\)/)
  assert.match(aiSetup, /if \(res && res\?\.modelChatList\)/)

  const imageSetup = read('src/render/components/Tools/ImageCompress/setup.ts')
  assert.doesNotMatch(imageSetup, /trialStartTime/)
  assert.match(imageSetup, /if \(res && res\?\.config\)/)
  assert.match(imageSetup, /config: setup/)

  const capturerSetup = read('src/render/components/Tools/Capturer/setup.ts')
  assert.doesNotMatch(capturerSetup, /trialStartTime/)
  assert.match(capturerSetup, /this\.key = res\.key/)
  assert.match(capturerSetup, /this\.name = res\.name/)
  assert.match(capturerSetup, /this\.dir = res\.dir/)
})

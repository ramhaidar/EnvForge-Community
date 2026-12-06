import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (file: string) => readFileSync(path.join(root, file), 'utf8')
const build = read('scripts/run-community-build.mjs')
const appBuilder = read('scripts/app-builder-win-community.ts')
const winScript = read('src/helper-go/build-win.ps1')
const packageJson = JSON.parse(read('package.json')) as { scripts: Record<string, string> }

test('Windows community build generates and verifies Go helper before Electron Builder', () => {
  assert.match(build, /'mod', 'download'/)
  assert.match(build, /GOROOT:/)
  assert.match(build, /GOCACHE:/)
  assert.match(build, /go-winres@v[\d.]+/)
  assert.doesNotMatch(build, /go-winres@latest/)
  assert.match(build, /'make'/)
  assert.match(build, /build-win\.ps1/)
  assert.match(build, /helper-version-sync-test\.ts/)
  assert.match(build, /flyenv-helper-windows-amd64-v1\.exe/)
  assert.ok(build.indexOf('flyenv-helper-windows-amd64-v1.exe') < build.indexOf('app-builder-win-community.mjs'))
  assert.match(appBuilder, /flyenv-helper-windows-amd64-v1\.exe/)
  assert.match(winScript, /"build"/)
  assert.match(packageJson.scripts['test:community-helper-build'], /community-helper-build-test/)
})

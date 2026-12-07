import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const root = process.cwd()
const store = readFileSync(join(root, 'src/render/components/Feedback/store.ts'), 'utf8')
const appModule = readFileSync(join(root, 'src/fork/module/App/index.ts'), 'utf8')

const communityBranch = (() => {
  const start = store.indexOf('if (isCommunityEdition()) {')
  assert.notEqual(start, -1, 'the community branch must exist in the feedback store')
  const end = store.indexOf('IPC.send(', start)
  assert.notEqual(end, -1, 'the upstream submission call must still exist for other editions')
  return store.slice(start, end)
})()

const upstreamBranch = store.slice(store.indexOf("IPC.send('app-fork:app'"))

test('the community feedback branch writes a local report instead of posting it', () => {
  assert.match(communityBranch, /nodeFs\.writeFile\(/)
  assert.match(communityBranch, /app\.getPath\('downloads'\)/)
  assert.doesNotMatch(communityBranch, /IPC\.send\(/)
  assert.doesNotMatch(communityBranch, /api\.one-env\.com/)
})

test('the export no longer depends on the native save dialog', () => {
  assert.doesNotMatch(communityBranch, /showSaveDialog/)
  assert.doesNotMatch(store, /feedback\.saveReportTitle/)
})

test('the success message never claims the report was submitted', () => {
  assert.match(communityBranch, /I18nT\('feedback\.savedLocally'\)/)
  assert.doesNotMatch(communityBranch, /submitted|sent to|feedback\.success/i)
})

test('a failed write surfaces an error instead of a success message', () => {
  const successIndex = communityBranch.indexOf('MessageSuccess')
  const catchIndex = communityBranch.indexOf('catch')
  assert.ok(catchIndex > successIndex, 'the catch must wrap the success path')
  assert.match(communityBranch, /MessageError\(/)
})

test('the upstream submission path is untouched for other editions', () => {
  assert.match(upstreamBranch, /IPC\.send\('app-fork:app', 'feedback'/)
  assert.match(upstreamBranch, /localStorage\.setItem\(\s*'App-Feedback'/)
})

test('the main process refuses community feedback before building a request', () => {
  const start = appModule.indexOf('feedback(info: any) {')
  assert.notEqual(start, -1)
  const guard = appModule.slice(start, appModule.indexOf('axios(', start))
  assert.match(guard, /if \(isCommunityEdition\(\)\)/)
  assert.match(guard, /reject\(/)
  assert.doesNotMatch(guard, /api\.one-env\.com/)
})

test('every locale carries the local-export message and no dead dialog title', () => {
  const locales = readdirSync(join(root, 'src/lang'))
  let checked = 0
  for (const locale of locales) {
    const path = join(root, 'src/lang', locale, 'feedback.json')
    let data: Record<string, string>
    try {
      data = JSON.parse(readFileSync(path, 'utf8'))
    } catch {
      continue
    }
    checked += 1
    assert.equal(
      typeof data.savedLocally,
      'string',
      `${locale}/feedback.json must define savedLocally`
    )
    assert.ok(data.savedLocally.length > 0, `${locale}/feedback.json savedLocally is empty`)
    assert.equal(
      'saveReportTitle' in data,
      false,
      `${locale}/feedback.json still defines the removed saveReportTitle`
    )
  }
  assert.ok(checked >= 34, `expected at least 34 locales, checked ${checked}`)
})

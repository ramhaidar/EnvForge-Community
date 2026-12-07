import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

test('LanguageProjects table defines min-width for path, links, and comment without fixed columns', () => {
  const source = readFileSync(resolve('src/render/components/LanguageProjects/index.vue'), 'utf8')
  assert.match(source, /<el-table-column[^>]*prop="path"[^>]*min-width="180"/)
  assert.match(source, /<el-table-column[^>]*:label="I18nT\('base\.links'\)"[^>]*min-width="200"/)
  assert.match(source, /<el-table-column[^>]*prop="comment"[^>]*min-width="140"/)
  assert.doesNotMatch(source, /<el-table-column[^>]*\bfixed\b/)
})

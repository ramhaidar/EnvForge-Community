import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { validateStartupGroupDraft } from '../src/render/components/StartupGroup/validation'

test('validateStartupGroupDraft requires non-empty name', () => {
  assert.equal(validateStartupGroupDraft({ name: '   ', items: [{ id: '1' }] }), 'name-required')
})

test('validateStartupGroupDraft requires at least one member', () => {
  assert.equal(validateStartupGroupDraft({ name: 'Web Stack', items: [] }), 'members-required')
})

test('validateStartupGroupDraft accepts valid name and at least one member', () => {
  assert.equal(validateStartupGroupDraft({ name: 'Web Stack', items: [{ id: '1' }] }), null)
})

test('GroupEditor.vue uses validateStartupGroupDraft and handles members-required', () => {
  const editor = readFileSync(resolve('src/render/components/StartupGroup/GroupEditor.vue'), 'utf8')
  assert.match(editor, /validateStartupGroupDraft/)
  assert.match(editor, /membersRequired/)
})

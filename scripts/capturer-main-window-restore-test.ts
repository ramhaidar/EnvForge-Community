import assert from 'node:assert/strict'
import { test } from 'node:test'

import { CapturerMainWindowRestore } from '../src/main/core/CapturerMainWindowRestore'

const alive = { windowDestroyed: false, windowVisible: false }
const visible = { windowDestroyed: false, windowVisible: true }
const destroyed = { windowDestroyed: true, windowVisible: false }

test('a capture that never hid the main window never shows it', () => {
  const restore = new CapturerMainWindowRestore()
  assert.equal(restore.pending, false)
  assert.equal(restore.take(alive), 'none')
  assert.equal(restore.pending, false)
})

test('a window hidden by this capture is shown exactly once', () => {
  const restore = new CapturerMainWindowRestore()
  restore.markHidden()
  assert.equal(restore.pending, true)
  assert.equal(restore.take(alive), 'show')
  assert.equal(restore.pending, false)
  // The stop command can arrive twice (overlay close plus Escape): never show again.
  assert.equal(restore.take(alive), 'none')
})

test('a destroyed window is never resurrected', () => {
  const restore = new CapturerMainWindowRestore()
  restore.markHidden()
  assert.equal(restore.take(destroyed), 'none')
  assert.equal(restore.pending, false)
})

test('a window the user already re-showed is left alone', () => {
  const restore = new CapturerMainWindowRestore()
  restore.markHidden()
  assert.equal(restore.take(visible), 'none')
  assert.equal(restore.pending, false)
})

test('clear drops the pending state without acting', () => {
  const restore = new CapturerMainWindowRestore()
  restore.markHidden()
  restore.clear()
  assert.equal(restore.pending, false)
  assert.equal(restore.take(alive), 'none')
})

test('capture started while already hidden does not surface the window', () => {
  // The handler only calls markHidden when the window was visible at capture start, so a capture
  // started hidden leaves pending false and every stop path stays inert.
  const restore = new CapturerMainWindowRestore()
  assert.equal(restore.take(alive), 'none')
  assert.equal(restore.take(visible), 'none')
  assert.equal(restore.take(destroyed), 'none')
})

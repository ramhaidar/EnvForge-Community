import assert from 'node:assert/strict'
import { join, normalize, sep } from 'node:path'
import test from 'node:test'
import {
  resolveDialogOwner,
  invokeDialogWithReply,
  sanitizeOpenDialogOptions
} from '../src/main/core/DialogHelper'
import {
  resolveBatchOutputPaths,
  validateBatchCompressionInputs
} from '../src/fork/module/Image/ImagePathSafety'

test('resolveDialogOwner prefers sender owning window and ignores destroyed windows', () => {
  const senderWin = { id: 2, isDestroyed: () => false }
  const mainWin = { id: 1, isDestroyed: () => false }
  const destroyedWin = { id: 3, isDestroyed: () => true }

  const sender = { id: 10, isDestroyed: () => false }
  const fromWebContents = (wc: any) => (wc === sender ? senderWin : null)

  assert.equal(
    resolveDialogOwner({ sender, fallbackWindow: mainWin, fromWebContents }),
    senderWin
  )
  assert.equal(
    resolveDialogOwner({
      sender: { id: 11, isDestroyed: () => false },
      fallbackWindow: mainWin,
      fromWebContents: () => destroyedWin
    }),
    mainWin
  )
  assert.equal(
    resolveDialogOwner({
      sender: undefined,
      fallbackWindow: destroyedWin,
      fromWebContents: () => null,
      getFocusedWindow: () => senderWin
    }),
    senderWin
  )
  assert.equal(
    resolveDialogOwner({
      sender: undefined,
      fallbackWindow: destroyedWin,
      fromWebContents: () => null,
      getFocusedWindow: () => null
    }),
    undefined
  )
})

test('invokeDialogWithReply passes owning window when available, omits it when absent, and reports rejections', async () => {
  const calls: Array<{ owner: unknown; options: unknown }> = []
  const replies: Array<{ command: string; key: string; payload: unknown }> = []
  const ownerWin = { id: 7, isDestroyed: () => false }
  const sender = {
    isDestroyed: () => false,
    send: (_channel: string, command: string, key: string, payload: unknown) => {
      replies.push({ command, key, payload })
    }
  }

  await invokeDialogWithReply({
    command: 'App-Node-FN',
    key: 'k1',
    owner: ownerWin,
    replyTarget: sender,
    options: { properties: ['openFile', 'multiSelections'] },
    invoke: async (owner, options) => {
      calls.push({ owner, options })
      return { canceled: false, filePaths: ['C:\\a.png', 'C:\\b.png'] }
    }
  })

  assert.equal(calls.length, 1)
  assert.equal(calls[0].owner, ownerWin)
  assert.deepEqual(replies[0].payload, { canceled: false, filePaths: ['C:\\a.png', 'C:\\b.png'] })

  await invokeDialogWithReply({
    command: 'App-Node-FN',
    key: 'k2',
    owner: undefined,
    replyTarget: sender,
    options: { properties: ['openFile'] },
    invoke: async (owner, options) => {
      calls.push({ owner, options })
      return { canceled: true, filePaths: [] }
    }
  })

  assert.equal(calls[1].owner, undefined)
  assert.deepEqual(replies[1].payload, { canceled: true, filePaths: [] })

  await invokeDialogWithReply({
    command: 'App-Node-FN',
    key: 'k3',
    owner: ownerWin,
    replyTarget: sender,
    options: { properties: ['openFile'] },
    invoke: async () => {
      throw new Error('Native dialog failed')
    }
  })

  assert.deepEqual(replies[2].payload, {
    __ipcError: true,
    message: 'Native dialog failed'
  })
})

test('sanitizeOpenDialogOptions validates properties and filters safely', () => {
  const sanitized = sanitizeOpenDialogOptions({
    properties: ['openFile', 'multiSelections', 'showHiddenFiles'],
    filters: [{ name: 'Image Files', extensions: ['png', 'jpg'] }]
  })
  assert.deepEqual(sanitized.properties, ['openFile', 'multiSelections', 'showHiddenFiles'])
  assert.deepEqual(sanitized.filters, [{ name: 'Image Files', extensions: ['png', 'jpg'] }])
  assert.throws(() => sanitizeOpenDialogOptions(null as any), /Invalid dialog options/)
})

test('resolveBatchOutputPaths preserves nested paths, replaces only trailing extension, and blocks accidental overwrite', () => {
  const source = join('D:', 'images.png.dir', 'sub', 'photo.png')
  const common = join('D:', 'images.png.dir')
  const saveDir = join('D:', 'out')

  const res = resolveBatchOutputPaths({
    sourcePath: source,
    commonPath: common,
    saveDir,
    backupDir: '',
    format: 'webp'
  })

  assert.equal(res.outputPath, normalize(join('D:', 'out', 'sub', 'photo.webp')))
  assert.equal(res.backupPath, '')

  // Non-overwrite mode must refuse to overwrite the original image when saveDir equals source dir.
  assert.throws(
    () =>
      resolveBatchOutputPaths({
        sourcePath: join('D:', 'pics', 'sample.png'),
        commonPath: join('D:', 'pics'),
        saveDir: join('D:', 'pics'),
        backupDir: '',
        format: 'none'
      }),
    /overwrite/i
  )

  // Overwrite mode with backupDir allows writing to sourcePath while backing up to backupDir.
  const overwriteRes = resolveBatchOutputPaths({
    sourcePath: join('D:', 'pics', 'sample.png'),
    commonPath: join('D:', 'pics'),
    saveDir: '',
    backupDir: join('D:', 'backup'),
    format: 'none'
  })
  assert.equal(overwriteRes.outputPath, normalize(join('D:', 'pics', 'sample.png')))
  assert.equal(overwriteRes.backupPath, normalize(join('D:', 'backup', 'sample.png')))
})

test('resolveBatchOutputPaths handles cross-drive or non-matching commonPath safely', () => {
  const source = `E:${sep}photos${sep}pic.png`
  const res = resolveBatchOutputPaths({
    sourcePath: source,
    commonPath: `D:${sep}other`,
    saveDir: `F:${sep}out`,
    backupDir: '',
    format: 'none'
  })
  assert.equal(res.outputPath, normalize(`F:${sep}out${sep}pic.png`))
})

test('validateBatchCompressionInputs rejects missing saveDir or backupDir', () => {
  assert.throws(
    () => validateBatchCompressionInputs({ rewrite: false, saveDir: '', backupDir: '', fileCount: 1 }),
    /save/i
  )
  assert.throws(
    () => validateBatchCompressionInputs({ rewrite: true, saveDir: '', backupDir: '', fileCount: 1 }),
    /backup/i
  )
  assert.throws(
    () => validateBatchCompressionInputs({ rewrite: false, saveDir: 'D:\\out', backupDir: '', fileCount: 0 }),
    /image/i
  )
})

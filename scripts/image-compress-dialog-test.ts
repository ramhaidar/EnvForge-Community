import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, normalize, resolve, sep } from 'node:path'
import test from 'node:test'
import sharp from 'sharp'
sharp.cache(false)
import {
  resolveDialogOwner,
  invokeDialogWithReply,
  sanitizeOpenDialogOptions
} from '../src/main/core/DialogHelper'
import {
  planBatchCompressionTasks,
  resolveBatchOutputPaths,
  validateBatchCompressionInputs
} from '../src/fork/module/Image/ImagePathSafety'
import { ImageCompressTask } from '../src/fork/module/Image/ImageCompressTask'
import { ImageInfoFetchTask } from '../src/fork/module/Image/ImageInfoFetchTask'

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

  // Overwrite mode with backupDir allows writing to sourcePath while backing up to backupDir
  // and preserves the original source extension even when converting to another format.
  const overwriteRes = resolveBatchOutputPaths({
    sourcePath: join('D:', 'pics', 'sample.png'),
    commonPath: join('D:', 'pics'),
    saveDir: '',
    backupDir: join('D:', 'backup'),
    format: 'webp'
  })
  assert.equal(overwriteRes.outputPath, normalize(join('D:', 'pics', 'sample.webp')))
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

const sha256 = (filePath: string) => createHash('sha256').update(readFileSync(filePath)).digest('hex')

const baseSharpConfig = (format: 'none' | 'webp' = 'none') =>
  ({
    fit: 'cover',
    position: 'centre',
    kernel: 'cubic',
    withoutEnlargement: true,
    withoutReduction: false,
    fastShrinkOnLoad: true,
    format,
    compressOpen: true,
    png: { quality: 80, compressionLevel: 6 },
    webp: { quality: 80, effort: 4 },
    jpeg: { quality: 80 }
  }) as any

test('planBatchCompressionTasks detects same-basename across drives, case-insensitive, and alias collisions', () => {
  const crossDrive = planBatchCompressionTasks({
    sourcePaths: [`C:${sep}a${sep}photo.png`, `D:${sep}b${sep}photo.png`],
    commonPath: '',
    saveDir: `E:${sep}out`,
    backupDir: '',
    format: 'none',
    conflictPolicy: 'unique',
    pathExists: () => false,
    resolveCanonical: (p) => normalize(p)
  })
  assert.equal(crossDrive.length, 2)
  assert.notEqual(crossDrive[0].outputPath.toLowerCase(), crossDrive[1].outputPath.toLowerCase())

  assert.throws(
    () =>
      planBatchCompressionTasks({
        sourcePaths: [`C:${sep}a${sep}Photo.png`, `D:${sep}b${sep}photo.PNG`],
        commonPath: '',
        saveDir: `E:${sep}out`,
        backupDir: '',
        format: 'none',
        conflictPolicy: 'error',
        pathExists: () => false,
        resolveCanonical: (p) => normalize(p)
      }),
    /Duplicate output destination/i
  )

  // Filesystem alias collision: two paths resolving to the same canonical target.
  assert.throws(
    () =>
      planBatchCompressionTasks({
        sourcePaths: [`D:${sep}real${sep}img.png`, `D:${sep}alias${sep}img.png`],
        commonPath: `D:${sep}`,
        saveDir: `D:${sep}out`,
        backupDir: '',
        format: 'none',
        conflictPolicy: 'error',
        pathExists: () => false,
        resolveCanonical: (p) => normalize(p).replace(`${sep}alias${sep}`, `${sep}real${sep}`)
      }),
    /Duplicate source image/i
  )
})

test('planBatchCompressionTasks rejects collisions before any image is written in error mode', () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-batch-err-'))
  try {
    const srcA = join(work, 'src', 'a.png')
    const outExisting = join(work, 'out', 'a.png')
    mkdirSync(join(work, 'src'), { recursive: true })
    mkdirSync(join(work, 'out'), { recursive: true })
    copyFileSync(resolve('build/icons/envforge/128x128.png'), srcA)
    writeFileSync(outExisting, 'existing-sentinel')

    assert.throws(
      () =>
        planBatchCompressionTasks({
          sourcePaths: [srcA],
          commonPath: join(work, 'src'),
          saveDir: join(work, 'out'),
          backupDir: '',
          format: 'none',
          conflictPolicy: 'error'
        }),
      /Existing destination file/i
    )
    assert.equal(readFileSync(outExisting, 'utf8'), 'existing-sentinel')
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('batch compression preserves existing files, overlapping sources, and converts colliding extensions cleanly', async () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-batch-real-'))
  try {
    const dirA = join(work, 'dirA')
    const dirB = join(work, 'dirB')
    const outDir = join(work, 'out')
    mkdirSync(dirA, { recursive: true })
    mkdirSync(dirB, { recursive: true })
    mkdirSync(outDir, { recursive: true })

    const pngA = join(dirA, 'sample.png')
    const jpgB = join(dirB, 'sample.jpg')
    const overlappingOutSource = join(outDir, 'sample.webp')
    await sharp(resolve('build/icons/envforge/128x128.png')).png().toFile(pngA)
    await sharp(resolve('build/icons/envforge/256x256.png')).jpeg().toFile(jpgB)
    await sharp(resolve('build/icons/envforge/64x64.png')).webp().toFile(overlappingOutSource)

    const hashPngA = sha256(pngA)
    const hashJpgB = sha256(jpgB)
    const hashOverlapSource = sha256(overlappingOutSource)

    const planned = planBatchCompressionTasks({
      sourcePaths: [pngA, jpgB, overlappingOutSource],
      commonPath: '',
      saveDir: outDir,
      backupDir: '',
      format: 'webp',
      conflictPolicy: 'unique'
    })

    assert.equal(planned.length, 3)
    const outKeys = new Set(planned.map((p) => p.outputPath.toLowerCase()))
    assert.equal(outKeys.size, 3)
    assert.ok(!outKeys.has(overlappingOutSource.toLowerCase()))

    for (const item of planned) {
      const info = new ImageInfoFetchTask(item.sourcePath)
      await info.run()
      const task = new ImageCompressTask(info, baseSharpConfig('webp'), item.outputPath, item.backupPath)
      const ok = await task.run()
      assert.equal(ok, true, task.errorMessage)
      const meta = await sharp(item.outputPath).metadata()
      assert.equal(meta.format, 'webp')
    }

    assert.equal(sha256(pngA), hashPngA)
    assert.equal(sha256(jpgB), hashJpgB)
    assert.equal(sha256(overlappingOutSource), hashOverlapSource)
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('intentional overwrite mode preserves original extensions in backups and protects existing backups', async () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-batch-backup-'))
  try {
    const srcDir = join(work, 'src')
    const backupDir = join(work, 'backup')
    mkdirSync(srcDir, { recursive: true })
    mkdirSync(backupDir, { recursive: true })

    const srcImg = join(srcDir, 'photo.png')
    await sharp(resolve('build/icons/envforge/256x256.png')).png().toFile(srcImg)
    const originalHash = sha256(srcImg)

    const existingBackup = join(backupDir, 'photo.png')
    writeFileSync(existingBackup, 'prior-backup-sentinel')

    const planned = planBatchCompressionTasks({
      sourcePaths: [srcImg],
      commonPath: srcDir,
      saveDir: '',
      backupDir,
      format: 'webp',
      conflictPolicy: 'unique'
    })

    assert.equal(planned.length, 1)
    assert.equal(planned[0].backupPath, normalize(join(backupDir, 'photo-1.png')))
    assert.equal(planned[0].outputPath, normalize(join(srcDir, 'photo.webp')))

    const info = new ImageInfoFetchTask(planned[0].sourcePath)
    await info.run()
    const task = new ImageCompressTask(
      info,
      baseSharpConfig('webp'),
      planned[0].outputPath,
      planned[0].backupPath
    )
    const ok = await task.run()
    assert.equal(ok, true, task.errorMessage)

    // Existing backup untouched, new backup holds exact original bytes, and output is valid WebP.
    assert.equal(readFileSync(existingBackup, 'utf8'), 'prior-backup-sentinel')
    assert.equal(sha256(planned[0].backupPath), originalHash)
    const outMeta = await sharp(planned[0].outputPath).metadata()
    assert.equal(outMeta.format, 'webp')
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

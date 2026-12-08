import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, normalize, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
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
import {
  acquireDestinationLock,
  releaseDestinationLock,
  resolveImageTaskConcurrency
} from '../src/fork/module/Image/ImageDestinationLock'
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

test('atomic output reservation refuses sentinel created after planning', async () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-post-plan-'))
  try {
    const srcDir = join(work, 'src')
    const outDir = join(work, 'out')
    mkdirSync(srcDir, { recursive: true })
    mkdirSync(outDir, { recursive: true })

    const srcImg = join(srcDir, 'photo.png')
    await sharp(resolve('build/icons/envforge/128x128.png')).png().toFile(srcImg)
    const srcHash = sha256(srcImg)

    const planned = planBatchCompressionTasks({
      sourcePaths: [srcImg],
      commonPath: srcDir,
      saveDir: outDir,
      backupDir: '',
      format: 'webp',
      conflictPolicy: 'unique'
    })
    assert.equal(planned.length, 1)

    // Create sentinel AFTER planning, BEFORE task execution.
    writeFileSync(planned[0].outputPath, 'late-sentinel')
    const sentinelHash = sha256(planned[0].outputPath)

    const info = new ImageInfoFetchTask(planned[0].sourcePath)
    await info.run()
    const task = new ImageCompressTask(
      info,
      baseSharpConfig('webp'),
      planned[0].outputPath,
      planned[0].backupPath
    )
    const ok = await task.run()
    assert.equal(ok, false)
    assert.equal(task.hasError, true)
    assert.equal(sha256(planned[0].outputPath), sentinelHash)
    assert.equal(sha256(srcImg), srcHash)
    assert.deepEqual(readdirSync(outDir), ['photo.webp'])
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('two concurrent tasks targeting the same destination never overwrite each other', async () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-concurrent-task-'))
  try {
    const src1 = join(work, 'a.png')
    const src2 = join(work, 'b.png')
    const outDir = join(work, 'out')
    const dest = join(outDir, 'shared.webp')
    mkdirSync(outDir, { recursive: true })

    await sharp(resolve('build/icons/envforge/128x128.png')).png().toFile(src1)
    await sharp(resolve('build/icons/envforge/256x256.png')).png().toFile(src2)

    const info1 = new ImageInfoFetchTask(src1)
    const info2 = new ImageInfoFetchTask(src2)
    await Promise.all([info1.run(), info2.run()])

    const t1 = new ImageCompressTask(info1, baseSharpConfig('webp'), dest, '')
    const t2 = new ImageCompressTask(info2, baseSharpConfig('webp'), dest, '')

    const results = await Promise.all([t1.run(), t2.run()])
    assert.equal(results.filter(Boolean).length, 1)
    assert.equal(results.filter((r) => !r).length, 1)

    const meta = await sharp(dest).metadata()
    assert.equal(meta.format, 'webp')
    assert.deepEqual(readdirSync(outDir), ['shared.webp'])
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('two independent processes targeting the same destination never overwrite each other', async () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-concurrent-proc-'))
  try {
    const src1 = join(work, 'p1.png')
    const src2 = join(work, 'p2.png')
    const outDir = join(work, 'out')
    const dest = join(outDir, 'race.webp')
    const runnerScript = join(work, 'run-one.ts')
    mkdirSync(outDir, { recursive: true })

    await sharp(resolve('build/icons/envforge/128x128.png')).png().toFile(src1)
    await sharp(resolve('build/icons/envforge/256x256.png')).png().toFile(src2)

    writeFileSync(
      runnerScript,
      `
import { ImageInfoFetchTask } from ${JSON.stringify(pathToFileURL(resolve('src/fork/module/Image/ImageInfoFetchTask.ts')).href)}
import { ImageCompressTask } from ${JSON.stringify(pathToFileURL(resolve('src/fork/module/Image/ImageCompressTask.ts')).href)}
async function main() {
  const [src, dest] = process.argv.slice(2)
  const info = new ImageInfoFetchTask(src)
  await info.run()
  const task = new ImageCompressTask(info, {
    fit: 'cover', position: 'centre', kernel: 'cubic',
    withoutEnlargement: true, withoutReduction: false, fastShrinkOnLoad: true,
    format: 'webp', compressOpen: true, webp: { quality: 80, effort: 4 }
  } as any, dest, '')
  const ok = await task.run()
  process.exit(ok ? 0 : 2)
}
main().catch((err) => { console.error(err); process.exit(1) })
`,
      'utf8'
    )

    const spawnWorker = (src: string) =>
      new Promise<number | null>((resolveExit, rejectExit) => {
        const cp = spawn(process.execPath, [resolve('node_modules/tsx/dist/cli.mjs'), runnerScript, src, dest], {
          stdio: 'ignore'
        })
        cp.on('error', rejectExit)
        cp.on('exit', (code) => resolveExit(code))
      })

    const codes = await Promise.all([spawnWorker(src1), spawnWorker(src2)])
    assert.deepEqual(codes.sort(), [0, 2])
    const meta = await sharp(dest).metadata()
    assert.equal(meta.format, 'webp')
    assert.deepEqual(readdirSync(outDir), ['race.webp'])
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('failed output write cleans up temp files and reservations while preserving originals', async () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-write-fail-'))
  try {
    const srcDir = join(work, 'src')
    const outDir = join(work, 'out')
    const backupDir = join(work, 'backup')
    mkdirSync(srcDir, { recursive: true })
    mkdirSync(outDir, { recursive: true })
    mkdirSync(backupDir, { recursive: true })

    // 1. Corrupt source file in non-overwrite mode -> reservation must be cleaned up.
    const badSrc = join(srcDir, 'corrupt.png')
    writeFileSync(badSrc, 'not-a-valid-png')
    const badDest = join(outDir, 'corrupt.webp')
    const badInfo = new ImageInfoFetchTask(badSrc)
    await badInfo.run()
    // Force validation past info.hasError to exercise saveImage failure cleanup.
    badInfo.hasError = false
    badInfo.ext = 'png'
    const badTask = new ImageCompressTask(badInfo, baseSharpConfig('webp'), badDest, '')
    const badOk = await badTask.run()
    assert.equal(badOk, false)
    assert.equal(existsSync(badDest), false)
    assert.deepEqual(readdirSync(outDir), [])

    // 2. Explicit overwrite when backup already exists -> original and existing backup preserved.
    const goodSrc = join(srcDir, 'good.png')
    await sharp(resolve('build/icons/envforge/128x128.png')).png().toFile(goodSrc)
    const goodHash = sha256(goodSrc)
    const existingBackup = join(backupDir, 'good.png')
    writeFileSync(existingBackup, 'keep-existing-backup')

    const goodInfo = new ImageInfoFetchTask(goodSrc)
    await goodInfo.run()
    const overwriteTask = new ImageCompressTask(
      goodInfo,
      baseSharpConfig('none'),
      goodSrc,
      existingBackup
    )
    const overwriteOk = await overwriteTask.run()
    assert.equal(overwriteOk, false)
    assert.equal(sha256(goodSrc), goodHash)
    assert.equal(readFileSync(existingBackup, 'utf8'), 'keep-existing-backup')
    assert.deepEqual(readdirSync(srcDir).sort(), ['corrupt.png', 'good.png'])
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('detects NTFS hard-link aliases and directory junction aliases', async () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-alias-'))
  try {
    const dirA = join(work, 'real')
    const dirB = join(work, 'other')
    const outDir = join(work, 'out')
    mkdirSync(dirA, { recursive: true })
    mkdirSync(dirB, { recursive: true })
    mkdirSync(outDir, { recursive: true })

    const orig = join(dirA, 'orig.png')
    await sharp(resolve('build/icons/envforge/128x128.png')).png().toFile(orig)

    // Hard-link alias in another directory.
    const hardLink = join(dirB, 'hardlink.png')
    linkSync(orig, hardLink)
    assert.throws(
      () =>
        planBatchCompressionTasks({
          sourcePaths: [orig, hardLink],
          commonPath: work,
          saveDir: outDir,
          backupDir: '',
          format: 'none',
          conflictPolicy: 'error'
        }),
      /hard-link alias/i
    )

    // Directory junction / symlink alias.
    const junctionDir = join(work, 'junction')
    symlinkSync(dirA, junctionDir, process.platform === 'win32' ? 'junction' : 'dir')
    const junctionFile = join(junctionDir, 'orig.png')
    assert.throws(
      () =>
        planBatchCompressionTasks({
          sourcePaths: [orig, junctionFile],
          commonPath: work,
          saveDir: outDir,
          backupDir: '',
          format: 'none',
          conflictPolicy: 'error'
        }),
      /Duplicate source image/i
    )
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('explicit overwrite concurrency across independent processes protects backup and final output', async () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-overwrite-race-'))
  try {
    const sharedSrc = join(work, 'shared.png')
    const backup1 = join(work, 'backup1', 'shared.png')
    const backup2 = join(work, 'backup2', 'shared.png')
    const workerScript = join(work, 'overwrite-worker.ts')

    await sharp(resolve('build/icons/envforge/256x256.png')).png().toFile(sharedSrc)
    const originalHash = sha256(sharedSrc)

    writeFileSync(
      workerScript,
      `
import { ImageInfoFetchTask } from ${JSON.stringify(pathToFileURL(resolve('src/fork/module/Image/ImageInfoFetchTask.ts')).href)}
import { ImageCompressTask } from ${JSON.stringify(pathToFileURL(resolve('src/fork/module/Image/ImageCompressTask.ts')).href)}
async function main() {
  const [src, backup, widthStr] = process.argv.slice(2)
  const info = new ImageInfoFetchTask(src)
  await info.run()
  const task = new ImageCompressTask(info, {
    width: Number(widthStr),
    fit: 'cover', position: 'centre', kernel: 'cubic',
    withoutEnlargement: true, withoutReduction: false, fastShrinkOnLoad: true,
    format: 'none', compressOpen: true, png: { quality: 80, compressionLevel: 6 }
  } as any, src, backup)
  const ok = await task.run()
  process.exit(ok ? 0 : 2)
}
main().catch((err) => { console.error(err); process.exit(1) })
`,
      'utf8'
    )

    const runWorker = (backup: string, width: number) =>
      new Promise<number | null>((resolveExit, rejectExit) => {
        const cp = spawn(
          process.execPath,
          [resolve('node_modules/tsx/dist/cli.mjs'), workerScript, sharedSrc, backup, String(width)],
          { stdio: 'ignore' }
        )
        cp.on('error', rejectExit)
        cp.on('exit', (code) => resolveExit(code))
      })

    const codes = await Promise.all([runWorker(backup1, 128), runWorker(backup2, 64)])
    assert.deepEqual(codes.sort(), [0, 2])

    const b1Exists = existsSync(backup1)
    const b2Exists = existsSync(backup2)
    assert.notEqual(b1Exists, b2Exists, 'only the winning process may create a backup')
    const winningBackup = b1Exists ? backup1 : backup2
    assert.equal(sha256(winningBackup), originalHash)

    const outMeta = await sharp(sharedSrc).metadata()
    assert.equal(outMeta.format, 'png')
    assert.ok(outMeta.width === 128 || outMeta.width === 64)
    assert.equal(existsSync(`${sharedSrc}.envforge-lock`), false)
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('bounded concurrency policy and streaming toFile handle large concurrent images cleanly', async () => {
  assert.equal(resolveImageTaskConcurrency(32), 4)
  assert.equal(resolveImageTaskConcurrency(2), 2)
  assert.equal(resolveImageTaskConcurrency(0), 1)

  const work = mkdtempSync(join(tmpdir(), 'envforge-large-stream-'))
  try {
    const outDir = join(work, 'out')
    mkdirSync(outDir, { recursive: true })
    const sources: string[] = []
    const sourceHashes: string[] = []

    for (let i = 0; i < 4; i++) {
      const src = join(work, `large-${i}.png`)
      await sharp({
        create: {
          width: 1200,
          height: 900,
          channels: 3,
          background: { r: 40 + i * 30, g: 120, b: 200 - i * 25 }
        }
      })
        .png()
        .toFile(src)
      sources.push(src)
      sourceHashes.push(sha256(src))
    }

    const planned = planBatchCompressionTasks({
      sourcePaths: sources,
      commonPath: work,
      saveDir: outDir,
      backupDir: '',
      format: 'webp',
      conflictPolicy: 'unique'
    })

    const results = await Promise.all(
      planned.map(async (item) => {
        const info = new ImageInfoFetchTask(item.sourcePath)
        await info.run()
        const task = new ImageCompressTask(info, baseSharpConfig('webp'), item.outputPath, item.backupPath)
        return task.run()
      })
    )
    assert.deepEqual(results, [true, true, true, true])
    for (let i = 0; i < planned.length; i++) {
      assert.equal(sha256(sources[i]), sourceHashes[i])
      const meta = await sharp(planned[i].outputPath).metadata()
      assert.equal(meta.format, 'webp')
      assert.equal(meta.width, 1200)
      assert.equal(meta.height, 900)
    }
    assert.equal(readdirSync(outDir).filter((f) => f.endsWith('.tmp') || f.endsWith('.envforge-lock')).length, 0)
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('recovers stale lock after forced child termination while preserving zero-byte user sentinels', async () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-crash-recovery-'))
  try {
    const srcImg = join(work, 'src.png')
    const outDir = join(work, 'out')
    const destImg = join(outDir, 'recovered.webp')
    const zeroByteSentinel = join(outDir, 'user-zero-byte.webp')
    const lockHolderScript = join(work, 'lock-holder.ts')
    mkdirSync(outDir, { recursive: true })

    await sharp(resolve('build/icons/envforge/128x128.png')).png().toFile(srcImg)
    writeFileSync(zeroByteSentinel, '')

    writeFileSync(
      lockHolderScript,
      `
import { acquireDestinationLock } from ${JSON.stringify(pathToFileURL(resolve('src/fork/module/Image/ImageDestinationLock.ts')).href)}
async function main() {
  const [dest] = process.argv.slice(2)
  await acquireDestinationLock(dest)
  console.log('LOCK_ACQUIRED')
  setInterval(() => {}, 1000)
}
main().catch((err) => { console.error(err); process.exit(1) })
`,
      'utf8'
    )

    const child = spawn(
      process.execPath,
      [resolve('node_modules/tsx/dist/cli.mjs'), lockHolderScript, destImg],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    )

    await new Promise<void>((resolveReady, rejectReady) => {
      let buf = ''
      child.stdout.on('data', (chunk) => {
        buf += chunk.toString()
        if (buf.includes('LOCK_ACQUIRED')) resolveReady()
      })
      child.on('error', rejectReady)
      child.on('exit', (code) => {
        if (!buf.includes('LOCK_ACQUIRED')) {
          rejectReady(new Error(`Lock holder exited early with ${code}`))
        }
      })
    })

    // While child is alive, a new compression attempt must NOT steal the active lock.
    const info = new ImageInfoFetchTask(srcImg)
    await info.run()
    const blockedTask = new ImageCompressTask(info, baseSharpConfig('webp'), destImg, '')
    assert.equal(await blockedTask.run(), false)

    // Forcibly terminate child without running cleanup, leaving a stale .envforge-lock.
    child.kill('SIGKILL')
    await new Promise<void>((resolveExit) => child.on('exit', () => resolveExit()))
    assert.equal(existsSync(`${destImg}.envforge-lock`), true)

    // New compression attempt recovers the stale lock and writes valid output.
    const recoveryTask = new ImageCompressTask(info, baseSharpConfig('webp'), destImg, '')
    assert.equal(await recoveryTask.run(), true, recoveryTask.errorMessage)
    const meta = await sharp(destImg).metadata()
    assert.equal(meta.format, 'webp')
    assert.equal(existsSync(`${destImg}.envforge-lock`), false)

    // User-created 0-byte sentinel must never be deleted.
    assert.equal(existsSync(zeroByteSentinel), true)
    assert.equal(readFileSync(zeroByteSentinel).length, 0)
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('atomic lock publication handles write failure, unsupported link, pre/post-publish termination, and token ownership', async () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-lock-atomic-'))
  try {
    const target = join(work, 'out.webp')
    const unrelatedFile = join(work, 'keep-me.txt')
    writeFileSync(unrelatedFile, 'unrelated-content', 'utf8')

    // 1. Failure while writing lock metadata cleans temp lock and never poisons final lockPath.
    await assert.rejects(
      acquireDestinationLock(target, {
        beforeWritePayload: () => {
          throw new Error('simulated disk write failure')
        }
      }),
      /simulated disk write failure/
    )
    assert.equal(existsSync(`${target}.envforge-lock`), false)
    assert.deepEqual(readdirSync(work), ['keep-me.txt'])

    // 2. Unsupported hard-link filesystem fails closed without check-then-rename fallback.
    await assert.rejects(
      acquireDestinationLock(target, {
        linkFn: async () => {
          const err: any = new Error('Operation not supported')
          err.code = 'ENOTSUP'
          throw err
        }
      }),
      /Cannot atomically publish destination lock/
    )
    assert.equal(existsSync(`${target}.envforge-lock`), false)
    assert.deepEqual(readdirSync(work), ['keep-me.txt'])

    // 3. Process termination BEFORE lock publication leaves lockPath clean.
    const lockModuleUrl = pathToFileURL(
      resolve('src/fork/module/Image/ImageDestinationLock.ts')
    ).href
    const prePublishChild = spawn(
      process.execPath,
      [
        '--import',
        'tsx',
        '-e',
        `import(${JSON.stringify(lockModuleUrl)}).then(async ({ acquireDestinationLock }) => {
          await acquireDestinationLock(${JSON.stringify(target)}, {
            beforePublishLock: () => {
              process.stdout.write('BEFORE_PUBLISH\\n');
              setInterval(() => {}, 1000);
            }
          });
        });`
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    )
    await new Promise<void>((resolveReady, rejectReady) => {
      let buf = ''
      prePublishChild.stdout.on('data', (d) => {
        buf += d.toString()
        if (buf.includes('BEFORE_PUBLISH')) resolveReady()
      })
      prePublishChild.on('exit', (code) => {
        if (!buf.includes('BEFORE_PUBLISH')) {
          rejectReady(new Error(`Pre-publish child exited early with ${code}`))
        }
      })
    })
    prePublishChild.kill('SIGKILL')
    await new Promise<void>((resolveExit) => prePublishChild.on('exit', () => resolveExit()))
    assert.equal(existsSync(`${target}.envforge-lock`), false)

    // 4. Process termination IMMEDIATELY AFTER lock publication leaves valid lock recovered cleanly.
    const postPublishChild = spawn(
      process.execPath,
      [
        '--import',
        'tsx',
        '-e',
        `import(${JSON.stringify(lockModuleUrl)}).then(async ({ acquireDestinationLock }) => {
          await acquireDestinationLock(${JSON.stringify(target)});
          process.stdout.write('PUBLISHED\\n');
          setInterval(() => {}, 1000);
        });`
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    )
    await new Promise<void>((resolveReady, rejectReady) => {
      let buf = ''
      postPublishChild.stdout.on('data', (d) => {
        buf += d.toString()
        if (buf.includes('PUBLISHED')) resolveReady()
      })
      postPublishChild.on('exit', (code) => {
        if (!buf.includes('PUBLISHED')) {
          rejectReady(new Error(`Post-publish child exited early with ${code}`))
        }
      })
    })
    // Concurrent acquisition while child is alive must fail.
    await assert.rejects(acquireDestinationLock(target), /locked by active process/)
    postPublishChild.kill('SIGKILL')
    await new Promise<void>((resolveExit) => postPublishChild.on('exit', () => resolveExit()))
    assert.equal(existsSync(`${target}.envforge-lock`), true)

    // 5. Stale lock recovery + ownership-token verification.
    const lock = await acquireDestinationLock(target)
    await releaseDestinationLock({ lockPath: lock.lockPath, token: 'wrong-token' })
    assert.equal(existsSync(lock.lockPath), true)
    await releaseDestinationLock(lock)
    assert.equal(existsSync(lock.lockPath), false)
    assert.equal(readFileSync(unrelatedFile, 'utf8'), 'unrelated-content')
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('non-overwrite finalization refuses unsafe fallback on unsupported hard-link filesystems', async () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-no-rename-fallback-'))
  try {
    const srcImg = join(work, 'src.png')
    const outDir = join(work, 'out')
    mkdirSync(outDir, { recursive: true })
    await sharp({
      create: { width: 120, height: 120, channels: 4, background: { r: 20, g: 160, b: 90, alpha: 1 } }
    })
      .png()
      .toFile(srcImg)
    const srcHashBefore = createHash('sha256').update(readFileSync(srcImg)).digest('hex')

    const destImg = join(outDir, 'src.webp')
    const sentinelBytes = Buffer.from('external-process-sentinel')
    const sentinelHash = createHash('sha256').update(sentinelBytes).digest('hex')

    const info = new ImageInfoFetchTask(srcImg)
    await info.run()
    const task = new ImageCompressTask(info, baseSharpConfig('webp'), destImg, '')
    task.linkOutputFile = async () => {
      // Simulate an external process creating the destination immediately before finalization
      // on a filesystem that does not support hard links.
      writeFileSync(destImg, sentinelBytes)
      const err: any = new Error('Operation not supported')
      err.code = 'ENOTSUP'
      throw err
    }

    assert.equal(await task.run(), false)
    assert.match(task.errorMessage, /does not support atomic no-replace hard links/)
    assert.equal(
      createHash('sha256').update(readFileSync(destImg)).digest('hex'),
      sentinelHash
    )
    assert.equal(
      createHash('sha256').update(readFileSync(srcImg)).digest('hex'),
      srcHashBefore
    )
    assert.deepEqual(readdirSync(outDir), ['src.webp'])
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

test('crash orphan cleanup removes only dead-owner temp outputs while preserving active and user temp files', async () => {
  const work = mkdtempSync(join(tmpdir(), 'envforge-crash-orphan-'))
  try {
    const srcImg = join(work, 'src.png')
    const outDir = join(work, 'out')
    mkdirSync(outDir, { recursive: true })
    await sharp({
      create: { width: 240, height: 180, channels: 4, background: { r: 190, g: 80, b: 40, alpha: 1 } }
    })
      .png()
      .toFile(srcImg)

    const destImg = join(outDir, 'src.webp')
    const userTempFile = join(outDir, 'src.webp.99999.user.tmp')
    writeFileSync(userTempFile, 'user-created-temp')
    const orphanTempPath = join(outDir, 'src.webp.12345.orphan.tmp')

    const lockModuleUrl = pathToFileURL(
      resolve('src/fork/module/Image/ImageDestinationLock.ts')
    ).href
    const child = spawn(
      process.execPath,
      [
        '--import',
        'tsx',
        '-e',
        `import { writeFileSync } from 'node:fs';
         import(${JSON.stringify(lockModuleUrl)}).then(async ({ acquireDestinationLock }) => {
          await acquireDestinationLock(${JSON.stringify(destImg)}, {
            tempOutputPath: ${JSON.stringify(orphanTempPath)}
          });
          writeFileSync(${JSON.stringify(orphanTempPath)}, 'partial-sharp-stream');
          process.stdout.write('TEMP_ACTIVE\\n');
          setInterval(() => {}, 1000);
        });`
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    )

    await new Promise<void>((resolveReady, rejectReady) => {
      let buf = ''
      child.stdout.on('data', (d) => {
        buf += d.toString()
        if (buf.includes('TEMP_ACTIVE')) resolveReady()
      })
      child.on('exit', (code) => {
        if (!buf.includes('TEMP_ACTIVE')) {
          rejectReady(new Error(`Orphan test child exited early with ${code}`))
        }
      })
    })

    // While child is alive, neither the lock nor its active temp output may be removed.
    const info = new ImageInfoFetchTask(srcImg)
    await info.run()
    const blockedTask = new ImageCompressTask(info, baseSharpConfig('webp'), destImg, '')
    assert.equal(await blockedTask.run(), false)
    assert.equal(existsSync(orphanTempPath), true)
    assert.equal(existsSync(userTempFile), true)

    // Kill child mid-operation, then recover with a fresh compression task.
    child.kill('SIGKILL')
    await new Promise<void>((resolveExit) => child.on('exit', () => resolveExit()))
    assert.equal(existsSync(orphanTempPath), true)

    const recoveryTask = new ImageCompressTask(info, baseSharpConfig('webp'), destImg, '')
    assert.equal(await recoveryTask.run(), true, recoveryTask.errorMessage)
    const meta = await sharp(destImg).metadata()
    assert.equal(meta.format, 'webp')
    assert.equal(existsSync(orphanTempPath), false)
    assert.equal(existsSync(`${destImg}.envforge-lock`), false)
    assert.equal(readFileSync(userTempFile, 'utf8'), 'user-created-temp')
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  }
})

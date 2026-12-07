/**
 * Guards the EnvForge identity assets: the vector source, the raster ladder, the ICO
 * container, the NSIS installer graphics, and the runtime wiring that selects them.
 * Every frame in the ICO must be byte-identical to the matching PNG, so the ladder
 * cannot drift from its vector source.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const ICON_DIR = resolve('build/icons/envforge')
const PNG_SIZES = [16, 24, 32, 48, 64, 128, 256, 512]
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256]

type IcoFrame = { size: number; offset: number; length: number }

function readIcoFrames(file: string): IcoFrame[] {
  const ico = readFileSync(file)
  assert.equal(ico.readUInt16LE(0), 0, 'reserved field must be zero')
  assert.equal(ico.readUInt16LE(2), 1, 'type must be ICO (1)')
  const count = ico.readUInt16LE(4)
  const frames: IcoFrame[] = []
  for (let index = 0; index < count; index += 1) {
    const entry = 6 + index * 16
    const rawSize = ico.readUInt8(entry)
    frames.push({
      size: rawSize === 0 ? 256 : rawSize,
      length: ico.readUInt32LE(entry + 8),
      offset: ico.readUInt32LE(entry + 12)
    })
  }
  return frames
}

test('vector sources exist and stay editable', () => {
  for (const name of [
    'envforge-mark.svg',
    'envforge-mark-active.svg',
    'installer-sidebar.svg',
    'installer-header.svg'
  ]) {
    const file = resolve(ICON_DIR, name)
    assert.ok(existsSync(file), `${name} must exist`)
    const svg = readFileSync(file, 'utf8')
    assert.match(svg, /<svg[^>]+viewBox="[^"]+"/, `${name} must be a viewBox-scaled vector`)
  }
})

test('raster ladder covers every required size', () => {
  for (const size of PNG_SIZES) {
    const file = resolve(ICON_DIR, `${size}x${size}.png`)
    assert.ok(existsSync(file), `${size}x${size}.png must exist`)
    const png = readFileSync(file)
    assert.deepEqual(
      [...png.subarray(0, 8)],
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      `${size}x${size}.png must be a PNG`
    )
    assert.equal(png.readUInt32BE(16), size, `${size}x${size}.png width`)
    assert.equal(png.readUInt32BE(20), size, `${size}x${size}.png height`)
  }
})

test('ICO holds every size and each frame matches its PNG byte for byte', () => {
  const icoPath = resolve(ICON_DIR, 'envforge.ico')
  const ico = readFileSync(icoPath)
  const frames = readIcoFrames(icoPath)
  assert.deepEqual(
    frames.map((frame) => frame.size).sort((a, b) => a - b),
    [...ICO_SIZES].sort((a, b) => a - b)
  )
  for (const frame of frames) {
    const png = readFileSync(resolve(ICON_DIR, `${frame.size}x${frame.size}.png`))
    assert.equal(frame.length, png.byteLength, `${frame.size} frame length`)
    assert.deepEqual(
      ico.subarray(frame.offset, frame.offset + frame.length),
      png,
      `${frame.size} frame bytes must equal the PNG`
    )
  }
})

test('NSIS installer graphics are 24-bit bitmaps of the required geometry', () => {
  const expected: Array<[string, number, number]> = [
    ['installerSidebar.bmp', 164, 314],
    ['installerHeader.bmp', 150, 57]
  ]
  for (const [name, width, height] of expected) {
    const bmp = readFileSync(resolve(ICON_DIR, name))
    assert.equal(bmp.subarray(0, 2).toString('ascii'), 'BM', `${name} signature`)
    assert.equal(bmp.readInt32LE(18), width, `${name} width`)
    assert.equal(bmp.readInt32LE(22), height, `${name} height`)
    assert.equal(bmp.readUInt16LE(28), 24, `${name} must be 24-bit`)
  }
})

test('community builder config uses the EnvForge identity and the official build does not', () => {
  const community = readFileSync(resolve('configs/electron-builder.win.community.ts'), 'utf8')
  for (const value of [
    'build/icons/envforge/envforge.ico',
    'build/icons/envforge/installerSidebar.bmp',
    'build/icons/envforge/installerHeader.bmp'
  ]) {
    assert.match(community, new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  }
  const official = readFileSync(resolve('configs/electron-builder.win.ts'), 'utf8')
  assert.match(official, /icon: 'build\/icon\.ico'/)
  assert.doesNotMatch(official, /envforge/)
})

test('runtime surfaces reference assets that exist', () => {
  const tray = readFileSync(resolve('src/main/ui/TrayManager.ts'), 'utf8')
  assert.match(tray, /join\(global\.__static, 'envforge'\)/)
  assert.match(tray, /32x32@1x\.png/)
  assert.match(tray, /32x32_active@1x\.png/)
  for (const name of ['32x32@1x.png', '32x32@2x.png', '32x32_active@1x.png', '32x32_active@2x.png']) {
    assert.ok(existsSync(resolve('static/envforge', name)), `static/envforge/${name} must exist`)
  }

  const about = readFileSync(resolve('src/render/components/About/index.vue'), 'utf8')
  assert.match(about, /app-icon--envforge/)
  assert.ok(existsSync(resolve('src/render/assets/envforge-256.png')))

  const style = readFileSync(resolve('src/render/style/index.scss'), 'utf8')
  assert.match(style, /assets\/envforge-256\.png/)
})

test('no EnvForge asset reuses an upstream file', () => {
  const upstream = readFileSync(resolve('build/icon.ico'))
  const envforge = readFileSync(resolve(ICON_DIR, 'envforge.ico'))
  assert.notEqual(envforge.byteLength, upstream.byteLength)
  assert.ok(
    !envforge.equals(upstream),
    'the EnvForge icon must not be a copy of the upstream icon'
  )
})

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

export const LIBVIPS_SOURCE_BUNDLE_NAME = 'EnvForge-Community-libvips-8.18.7-source.tar.gz'

export interface SourceComponentSpec {
  id: string
  name: string
  version: string
  ref: string
  originUrl: string
  filename: string
  license: string
  expectedSha256: string
}

export const LIBVIPS_SOURCE_COMPONENTS: SourceComponentSpec[] = [
  {
    id: 'libvips',
    name: 'libvips',
    version: '8.18.7',
    ref: 'refs/tags/v8.18.7 (24ad4d042940e6bf99a68871ba886ca8847c9c82)',
    originUrl: 'https://github.com/libvips/libvips/archive/refs/tags/v8.18.7.tar.gz',
    filename: 'libvips-8.18.7.tar.gz',
    license: 'LGPL-2.1-or-later',
    expectedSha256: '5024b4b36f20e722c267f4a9bfbdbbafb3b37d48d7125cf425c55bbf76cc9286'
  },
  {
    id: 'sharp-libvips',
    name: 'sharp-libvips',
    version: '1.3.4',
    ref: 'refs/tags/v1.3.4',
    originUrl: 'https://github.com/lovell/sharp-libvips/archive/refs/tags/v1.3.4.tar.gz',
    filename: 'sharp-libvips-1.3.4.tar.gz',
    license: 'Apache-2.0',
    expectedSha256: 'a8e96acb479c9bc1a5b7950f8f25aa6c8e1ef3a19755b45cf2f00d506aeaccc0'
  },
  {
    id: 'build-win64-mxe',
    name: 'build-win64-mxe',
    version: '8.18.7',
    ref: 'refs/tags/v8.18.7',
    originUrl: 'https://github.com/libvips/build-win64-mxe/archive/refs/tags/v8.18.7.tar.gz',
    filename: 'build-win64-mxe-8.18.7.tar.gz',
    license: 'LGPL-2.1-or-later / MIT',
    expectedSha256: '6e3c03a6af46f06f15495d72d116ceeb0c91faa2bdd7a8f31ffb811a74458fbd'
  }
]

export function sha256File(filePath: string): string {
  const hash = createHash('sha256')
  hash.update(readFileSync(filePath))
  return hash.digest('hex')
}

async function downloadToFile(url: string, destPath: string): Promise<void> {
  const response = await fetch(url, { redirect: 'follow' })
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${response.status} ${response.statusText}`)
  }
  const arrayBuffer = await response.arrayBuffer()
  writeFileSync(destPath, Buffer.from(arrayBuffer))
}

export async function assembleLibvipsSourceBundle(options?: {
  releaseDir?: string
  cacheDir?: string
}): Promise<{ bundlePath: string; bundleSha256: string; manifest: Record<string, unknown> }> {
  const releaseDir = resolve(options?.releaseDir ?? 'release-community')
  const cacheDir = resolve(options?.cacheDir ?? 'node_modules/.cache/libvips-source')
  mkdirSync(releaseDir, { recursive: true })
  mkdirSync(cacheDir, { recursive: true })

  const stageDir = mkdtempSync(join(tmpdir(), 'envforge-libvips-src-'))
  try {
    const componentsOut: Array<Record<string, unknown>> = []
    for (const spec of LIBVIPS_SOURCE_COMPONENTS) {
      const cachedFile = join(cacheDir, spec.filename)
      if (!existsSync(cachedFile) || statSync(cachedFile).size === 0 || sha256File(cachedFile) !== spec.expectedSha256) {
        console.log(`Downloading ${spec.originUrl}...`)
        await downloadToFile(spec.originUrl, cachedFile)
      }
      const stagedFile = join(stageDir, spec.filename)
      copyFileSync(cachedFile, stagedFile)
      const size = statSync(stagedFile).size
      const sha256 = sha256File(stagedFile)
      if (sha256 !== spec.expectedSha256) {
        throw new Error(
          `SHA-256 mismatch for ${spec.filename}: expected ${spec.expectedSha256}, got ${sha256}`
        )
      }
      componentsOut.push({
        ...spec,
        bytes: size,
        sha256
      })
    }

    const versionsPath = resolve('node_modules/@img/sharp-win32-x64/versions.json')
    const lgplPath = resolve('build/legal/LGPL-2.1.txt')
    const apachePath = resolve('build/legal/Apache-2.0-sharp-win32-x64.txt')
    for (const req of [versionsPath, lgplPath, apachePath]) {
      if (!existsSync(req)) {
        throw new Error(`Missing required source-bundle metadata/license file: ${req}`)
      }
    }

    copyFileSync(versionsPath, join(stageDir, 'sharp-win32-x64-versions.json'))
    copyFileSync(lgplPath, join(stageDir, 'LGPL-2.1.txt'))
    copyFileSync(apachePath, join(stageDir, 'Apache-2.0-sharp-win32-x64.txt'))

    const manifest = {
      schema: 'envforge-libvips-corresponding-source/v1',
      sharpVersion: '0.35.5',
      libvipsVersion: '8.18.7',
      sharpLibvipsRecipe: 'v1.3.4',
      buildWin64MxeTag: 'v8.18.7',
      incorporatedVersions: JSON.parse(readFileSync(versionsPath, 'utf8')),
      components: componentsOut,
      notices: ['LGPL-2.1.txt', 'Apache-2.0-sharp-win32-x64.txt']
    }

    writeFileSync(join(stageDir, 'SOURCE-MANIFEST.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

    const bundlePath = join(releaseDir, LIBVIPS_SOURCE_BUNDLE_NAME)
    execFileSync('tar', ['-czf', bundlePath, '-C', stageDir, '.'], { stdio: 'inherit' })
    const bundleSha256 = sha256File(bundlePath)
    return { bundlePath, bundleSha256, manifest }
  } finally {
    rmSync(stageDir, { recursive: true, force: true })
  }
}

const isEntrypoint = process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)
if (isEntrypoint) {
  const { bundlePath, bundleSha256, manifest } = await assembleLibvipsSourceBundle()
  console.log(`Assembled ${bundlePath} (sha256=${bundleSha256})`)
  console.log(JSON.stringify(manifest, null, 2))
}

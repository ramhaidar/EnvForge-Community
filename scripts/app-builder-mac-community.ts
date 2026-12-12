import { build as viteBuild } from 'vite'
import { build as esbuild } from 'esbuild'
import { Arch, build as electronBuild, Platform } from 'electron-builder'
import path from 'node:path'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import viteConfig from '../configs/vite.config'
import esbuildConfig from '../configs/esbuild.config'
import { DoFix } from './fix'
import { buildLanguageAssets } from './build-language-assets'
import { isMacOS } from '../src/shared/utils'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export type CommunityMacArch = 'arm64' | 'x64'

export function resolveCommunityMacArch(
  argv: string[] = process.argv.slice(2),
  env: NodeJS.ProcessEnv = process.env,
  hostArch: string = process.arch,
  hostPlatform: string = process.platform
): CommunityMacArch {
  const arg = argv.find((item) => item.startsWith('--arch='))?.slice('--arch='.length)
  const raw = (arg ?? env.ENVFORGE_MAC_ARCH ?? env.FLYENV_MAC_BUILD_ARCH ?? '').trim().toLowerCase()
  if (raw === 'arm64' || raw === 'x64') return raw
  if (raw !== '') throw new Error(`Unsupported macOS community arch "${raw}". Expected arm64 or x64.`)
  if (hostPlatform !== 'darwin') {
    throw new Error('build:mac:community needs --arch=arm64|x64 off macOS; on a Mac runner the host arch is used')
  }
  return hostArch === 'arm64' ? 'arm64' : 'x64'
}

export function resolveCommunityMacTargets(
  argv: string[] = process.argv.slice(2),
  env: NodeJS.ProcessEnv = process.env
): Array<'dmg' | 'zip'> {
  const arg = argv.find((item) => item.startsWith('--target='))?.slice('--target='.length)
  const raw = (arg ?? env.ENVFORGE_MAC_TARGET ?? 'all').trim().toLowerCase()
  if (raw === 'dmg') return ['dmg']
  if (raw === 'zip') return ['zip']
  if (raw === 'all' || raw === 'dmg,zip' || raw === 'zip,dmg') return ['dmg', 'zip']
  throw new Error(`Unsupported macOS community target "${raw}". Expected dmg, zip, or all.`)
}

async function packMain() {
  await DoFix()
  await buildLanguageAssets({
    sourceRoot: path.resolve(__dirname, '../src/lang'),
    outputRoot: path.resolve(__dirname, '../dist/electron/static/lang')
  })
  await esbuild(esbuildConfig.dist)
  await esbuild(esbuildConfig.distFork)
}

async function main() {
  if (!isMacOS()) {
    throw new Error('build:mac:community can only be used on macOS')
  }

  const arch = resolveCommunityMacArch()
  const targets = resolveCommunityMacTargets()
  // The builder config computes the same arch (it names the artifacts). Set it explicitly
  // before importing the config so a cross build can never pair one arch's targets with
  // another arch's file names.
  process.env.ENVFORGE_MAC_ARCH = arch
  const { default: electronBuilderConfig } = await import('../configs/electron-builder.mac.community')

  const helperName = arch === 'x64' ? 'flyenv-helper-darwin-amd64' : 'flyenv-helper-darwin-arm64'
  const helperPath = path.resolve(__dirname, '../src/helper-go/dist', helperName)
  if (!existsSync(helperPath)) {
    throw new Error(`macOS ${arch} Go helper is missing: ${helperPath}. Run yarn build:mac:community from the repository root to generate it.`)
  }

  const buildStart = Date.now()
  // Sequenced, not concurrent: the renderer build is the heap peak, and bundling the main
  // process beside it is what exhausted the V8 heap on CI runners.
  await packMain()
  await viteBuild(viteConfig.buildConfig)
  await electronBuild({
    targets: Platform.MAC.createTarget(targets, arch === 'arm64' ? Arch.arm64 : Arch.x64),
    publish: 'never',
    config: electronBuilderConfig
  })
  console.log(
    `\nUnsigned macOS community (${arch}) build completed in`,
    Math.floor((Date.now() - buildStart) / 1000),
    's.'
  )
}

const isMainModule =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isMainModule) {
  main().catch((error) => {
    console.error('\nUnsigned macOS community build failed')
    console.error(error)
    process.exitCode = 1
  })
}

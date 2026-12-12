import { build as viteBuild } from 'vite'
import { build as esbuild } from 'esbuild'
import { Arch, build as electronBuild, Platform } from 'electron-builder'
import path from 'node:path'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import viteConfig from '../configs/vite.config'
import esbuildConfig from '../configs/esbuild.config'
import electronBuilderConfig from '../configs/electron-builder.linux.community'
import { DoFix } from './fix'
import { buildLanguageAssets } from './build-language-assets'
import { isLinux } from '../src/shared/utils'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export function resolveCommunityLinuxTargets(
  argv: string[] = process.argv.slice(2),
  env: NodeJS.ProcessEnv = process.env
): Array<'deb' | 'rpm' | 'AppImage'> {
  const arg = argv.find((item) => item.startsWith('--target='))?.slice('--target='.length)
  const raw = (arg ?? env.ENVFORGE_LINUX_TARGET ?? 'all').trim().toLowerCase()
  if (raw === 'deb') return ['deb']
  if (raw === 'rpm') return ['rpm']
  if (raw === 'appimage') return ['AppImage']
  if (raw === 'all' || raw === 'deb,rpm,appimage' || raw === 'appimage,deb,rpm') return ['deb', 'rpm', 'AppImage']
  throw new Error(`Unsupported Linux community target "${raw}". Expected deb, rpm, appimage, or all.`)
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
  if (!isLinux()) {
    throw new Error('build:linux:community can only be used on Linux')
  }
  // The canonical manifest is Linux x64 only for now. Refuse other hosts instead of letting
  // the config name an artifact for an arch the release does not publish.
  if (process.arch !== 'x64') {
    throw new Error(`build:linux:community requires an x64 host (got ${process.arch}); the manifest publishes linux-x64 only`)
  }

  const helperPath = path.resolve(__dirname, '../src/helper-go/dist/flyenv-helper-linux-amd64-v1')
  if (!existsSync(helperPath)) {
    throw new Error(`Linux x64 Go helper is missing: ${helperPath}. Run yarn build:linux:community from the repository root to generate it.`)
  }

  const selectedTargets = resolveCommunityLinuxTargets()
  const buildStart = Date.now()
  await Promise.all([packMain(), viteBuild(viteConfig.buildConfig)])
  await electronBuild({
    targets: Platform.LINUX.createTarget(selectedTargets, Arch.x64),
    publish: 'never',
    config: electronBuilderConfig
  })
  console.log(
    '\nUnsigned Linux community build completed in',
    Math.floor((Date.now() - buildStart) / 1000),
    's.'
  )
}

const isMainModule =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isMainModule) {
  main().catch((error) => {
    console.error('\nUnsigned Linux community build failed')
    console.error(error)
    process.exitCode = 1
  })
}

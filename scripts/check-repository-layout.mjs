#!/usr/bin/env node
// Read-only repository layout check.
//
// Fails when the working tree grows an unapproved root entry or a layout residue that the project
// has decided not to keep. It never deletes, moves, fixes or stages anything.
//
//   node scripts/check-repository-layout.mjs
//   node scripts/check-repository-layout.mjs --json
//   node scripts/check-repository-layout.mjs --root <dir> --skip-required --json
//
// Exit codes: 0 clean, 1 violations found, 2 the check could not run.

import { readdirSync, existsSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// Root entries the project keeps on purpose. Anything else is a violation unless it is an
// untracked, git-ignored local residue, which is reported as a warning instead.
export const APPROVED_ROOT_FILES = [
  '.editorconfig',
  '.flyenv',
  '.gitattributes',
  '.gitignore',
  'AGENTS.md',
  'CHANGELOG.md',
  'COMMUNITY-BUILD.md',
  'CONTRIBUTING.md',
  'LICENSE',
  'README.md',
  'SECURITY.md',
  'THIRD_PARTY_NOTICES.md',
  'eslint.config.mjs',
  'icns.sh',
  'icons.linux.sh',
  'ide.config.js',
  'package.json',
  'postcss.config.mjs',
  'prettier.config.mjs',
  'tailwind.config.ts',
  'tsconfig.json',
  'yarn.lock'
]

export const APPROVED_ROOT_DIRS = [
  '.codex',
  '.git',
  '.github',
  '.native-source-cache',
  '.pig',
  '.superpowers',
  '.yarn',
  'build',
  'configs',
  'data',
  'dist',
  'docs',
  'electron',
  'node_modules',
  'patches',
  'plugins',
  'public',
  'release-community',
  'scripts',
  'src',
  'static',
  'test',
  'tmp'
]

// Root entries that must never come back, with the canonical destination for the content.
export const BANNED_ROOT_ENTRIES = {
  'project-overlay': 'imported branding-kit overlay; shipped assets live in build/icons/envharbor/, static/envharbor/ and src/render/assets/',
  undefined: 'bogus data root; runtime locks belong under the resolved userData/runtime root',
  'EnvForge-UI-Test-Evidence': 'docs/release/evidence/historical-envforge/',
  design: 'docs/branding/assets/ and docs/branding/previews/',
  preview: 'docs/branding/previews/',
  'DESIGN.md': 'docs/branding/design-system.md',
  'SHA256SUMS.txt': 'docs/branding/archive/ for kit provenance, or the release candidate directory for a release manifest'
}

export const BANNED_ROOT_PATTERNS = [
  { pattern: /^screen\d+\.(jpeg|jpg|png)$/i, target: 'docs/archive/upstream/screenshots/' },
  { pattern: /^flyenv-mcp.*\.(jpeg|jpg|png|webp)$/i, target: 'docs/archive/upstream/screenshots/' }
]

// Directories that must not exist anywhere in the tracked tree.
export const BANNED_ANYWHERE = ['undefined', 'project-overlay']

// Records that scripts, tests, workflows or the agent guide resolve by exact path.
export const REQUIRED_PATHS = [
  'AGENTS.md',
  'docs/README.md',
  'docs/development/repository-structure.md',
  'docs/branding/design-system.md',
  'docs/legal/branding-assets.md',
  'docs/release/final-verdict.md',
  'docs/release/release-acceptance-matrix.md',
  'docs/release/known-issues.md',
  'docs/release/release-gates.md',
  'docs/release/license-inventory.md',
  'docs/release/sbom.spdx.json',
  'docs/release/qualification/FINAL-REPORT.md',
  'docs/release/qualification/session-ledger.md'
]

const WALK_SKIP = new Set(['.git', 'node_modules', 'dist', 'electron', 'release-community', 'tmp', '.native-source-cache'])

/** Pure evaluation over an already-collected inventory. */
export function evaluateLayout({ entries = [], ignored = [], missingRequired = [], bannedDirs = [] } = {}) {
  const errors = []
  const warnings = []
  const approvedFiles = new Set(APPROVED_ROOT_FILES.map((p) => p.toLowerCase()))
  const approvedDirs = new Set(APPROVED_ROOT_DIRS.map((p) => p.toLowerCase()))
  const ignoredSet = new Set(ignored.map((p) => p.toLowerCase()))

  for (const entry of entries) {
    const name = entry.name
    const lower = name.toLowerCase()
    const isDir = entry.isDir

    // Git metadata: a directory in a normal checkout, a file in a linked worktree.
    if (lower === '.git') continue

    const banned = BANNED_ROOT_ENTRIES[name]
    if (banned) {
      errors.push(`${name}${isDir ? '/' : ''}: must not exist at the root; canonical location: ${banned}`)
      continue
    }
    const byPattern = BANNED_ROOT_PATTERNS.find((rule) => rule.pattern.test(name))
    if (byPattern) {
      errors.push(`${name}: must not exist at the root; canonical location: ${byPattern.target}`)
      continue
    }

    const known = isDir ? approvedDirs.has(lower) : approvedFiles.has(lower)
    if (known) {
      const canonical = isDir ? APPROVED_ROOT_DIRS : APPROVED_ROOT_FILES
      if (!canonical.includes(name)) {
        errors.push(`${name}: root entry has the wrong case; expected ${canonical.find((p) => p.toLowerCase() === lower)}`)
      }
      continue
    }

    if (ignoredSet.has(lower)) {
      warnings.push(`${name}: git-ignored local residue at the root; keep scratch in tmp/ and do not commit it`)
      continue
    }

    const hint = isDir ? 'move it under an owning folder such as docs/ or scripts/, or delete it if it is scratch' : 'document the reason and update docs/development/repository-structure.md, or move it to docs/'
    errors.push(`${name}${isDir ? '/' : ''}: unapproved root entry; ${hint}`)
  }

  for (const missing of missingRequired) {
    errors.push(`${missing}: required canonical path is missing`)
  }

  for (const dir of bannedDirs) {
    errors.push(`${dir}/: banned directory exists in the tree`)
  }

  return { errors, warnings }
}

function gitIgnored(root, names) {
  if (names.length === 0) return []
  const result = spawnSync('git', ['check-ignore', '--no-index', '--stdin'], {
    cwd: root,
    input: names.join('\n') + '\n',
    encoding: 'utf8'
  })
  if (result.error) return []
  return (result.stdout || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function walkBannedDirs(root, depth = 0, found = []) {
  if (depth > 3) return found
  let dirents = []
  try {
    dirents = readdirSync(root, { withFileTypes: true })
  } catch {
    return found
  }
  for (const dirent of dirents) {
    if (!dirent.isDirectory()) continue
    if (WALK_SKIP.has(dirent.name)) continue
    const child = join(root, dirent.name)
    if (BANNED_ANYWHERE.includes(dirent.name)) found.push(child)
    walkBannedDirs(child, depth + 1, found)
  }
  return found
}

function main(argv) {
  const opts = { root: process.cwd(), json: false, skipRequired: false, quiet: false }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--json') opts.json = true
    else if (arg === '--skip-required') opts.skipRequired = true
    else if (arg === '--quiet') opts.quiet = true
    else if (arg === '--root') {
      const value = argv[i + 1]
      if (!value) {
        console.error('check-repository-layout: --root needs a directory')
        return 2
      }
      opts.root = value
      i += 1
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/check-repository-layout.mjs [--root <dir>] [--json] [--skip-required]')
      return 0
    } else {
      console.error(`check-repository-layout: unknown argument ${arg}`)
      return 2
    }
  }

  const root = resolve(opts.root)
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    console.error(`check-repository-layout: not a directory: ${root}`)
    return 2
  }

  let dirents
  try {
    dirents = readdirSync(root, { withFileTypes: true })
  } catch (error) {
    console.error(`check-repository-layout: cannot read ${root}: ${error.message}`)
    return 2
  }

  const entries = dirents
    .filter((d) => d.name !== '.' && d.name !== '..')
    .map((d) => ({ name: d.name, isDir: d.isDirectory() }))
  const ignored = gitIgnored(root, entries.map((e) => e.name))
  const missingRequired = opts.skipRequired ? [] : REQUIRED_PATHS.filter((p) => !existsSync(join(root, p)))
  const bannedDirs = walkBannedDirs(root).map((p) => p.slice(root.length + 1).split('\\').join('/'))

  const { errors, warnings } = evaluateLayout({ entries, ignored, missingRequired, bannedDirs })

  if (opts.json) {
    console.log(JSON.stringify({ root, errors, warnings }, null, 2))
  } else {
    for (const warning of warnings) console.log(`warn  ${warning}`)
    for (const error of errors) console.error(`fail  ${error}`)
    if (!opts.quiet && errors.length === 0 && warnings.length === 0) console.log('repository layout: clean')
    if (errors.length === 0 && warnings.length > 0) console.log(`repository layout: ok with ${warnings.length} warning(s)`)
    if (errors.length > 0) console.error(`repository layout: ${errors.length} violation(s)`)
  }

  return errors.length > 0 ? 1 : 0
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (invokedDirectly) process.exit(main(process.argv.slice(2)))

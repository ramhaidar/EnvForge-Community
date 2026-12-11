/**
 * Opt-in offline copy of an EnvForge-era community data root into an EnvHarbor one.
 *
 * The rebrand changes the default data directory names, so an existing community install
 * starts from an empty root. This tool performs the least invasive migration: it copies,
 * it never moves, and it refuses whenever the source or destination does not look exactly
 * like the documented case. The application never calls it; a user runs it while both
 * builds are stopped.
 *
 * Dry run by default. `--apply` performs the copy.
 *
 *   tsx scripts/community-data-migration.ts --from <legacy root> --to <new root>
 *   tsx scripts/community-data-migration.ts --from <legacy root> --to <new root> --apply
 */
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

/** Names the previous community edition used for its two default roots. */
export const LEGACY_ROOT_NAMES = Object.freeze(['envforge-community', 'envforge-community-data'])
/** A destination may not be an official, legacy-official, or legacy-community root. */
export const FORBIDDEN_DESTINATION_NAMES = Object.freeze([
  'flyenv',
  'flyenv-data',
  'phpwebstudy',
  'phpwebstudy-data',
  'envforge-community',
  'envforge-community-data'
])
/** At least one of these must exist in the source, so an unrelated folder is not copied. */
export const EXPECTED_LEGACY_ENTRIES = Object.freeze(['config', 'logs', 'server', 'plugins', 'env'])

export class MigrationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MigrationError'
  }
}

export interface MigrationPlan {
  from: string
  to: string
  files: Array<{ relativePath: string; size: number; sha256: string }>
  totalBytes: number
}

const sha256File = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex')

const isWithin = (candidate: string, parent: string): boolean => {
  const rel = relative(parent, candidate)
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
}

const canonical = (target: string): string => {
  const resolved = resolve(target)
  if (!existsSync(resolved)) return resolved
  return resolve(realpathSync(resolved))
}

const samePath = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

function assertAbsolute(label: string, value: string): string {
  if (!value || !isAbsolute(value)) {
    throw new MigrationError(`${label} must be an absolute path: ${value || '(empty)'}`)
  }
  return canonical(value)
}

function collectFiles(root: string, prefix = ''): Array<{ relativePath: string; size: number; sha256: string }> {
  const entries: Array<{ relativePath: string; size: number; sha256: string }> = []
  for (const name of readdirSync(join(root, prefix)).sort()) {
    const relativePath = prefix ? join(prefix, name) : name
    const absolute = join(root, relativePath)
    const stats = statSync(absolute)
    if (stats.isDirectory()) {
      entries.push(...collectFiles(root, relativePath))
      continue
    }
    if (!stats.isFile()) {
      throw new MigrationError(`unsupported entry in the source root: ${relativePath}`)
    }
    entries.push({ relativePath, size: stats.size, sha256: sha256File(absolute) })
  }
  return entries
}

/**
 * Validates a migration without touching the destination. Throws on every case the
 * procedure says must fail closed.
 */
export function planMigration(options: {
  from: string
  to: string
  env?: NodeJS.ProcessEnv
  allowNonEmptyDestination?: boolean
}): MigrationPlan {
  const from = assertAbsolute('--from', options.from)
  const to = assertAbsolute('--to', options.to)
  const env = options.env ?? process.env

  const fromName = basename(from).toLowerCase()
  if (!LEGACY_ROOT_NAMES.includes(fromName)) {
    throw new MigrationError(
      `--from must be an EnvForge-era community data root (${LEGACY_ROOT_NAMES.join(' or ')}), got ${basename(from)}`
    )
  }
  if (FORBIDDEN_DESTINATION_NAMES.includes(basename(to).toLowerCase())) {
    throw new MigrationError(`--to must not be an official or legacy application root: ${basename(to)}`)
  }
  if (!existsSync(from) || !statSync(from).isDirectory()) {
    throw new MigrationError(`--from is not a directory: ${from}`)
  }
  if (samePath(from, to)) {
    throw new MigrationError('--from and --to resolve to the same directory')
  }
  if (isWithin(to, from) || isWithin(from, to)) {
    throw new MigrationError('--from and --to must not overlap or nest')
  }

  const protectedRoots = [
    env.APPDATA ? join(env.APPDATA, 'FlyEnv') : undefined,
    env.APPDATA ? join(env.APPDATA, 'PhpWebStudy') : undefined,
    env.ENVHARBOR_COMMUNITY_DATA_ROOT?.trim() || undefined,
    env.ENVFORGE_COMMUNITY_DATA_ROOT?.trim() || undefined
  ].filter((value): value is string => Boolean(value))
  for (const protectedRoot of protectedRoots) {
    const canonicalProtected = canonical(protectedRoot)
    for (const candidate of [from, to]) {
      if (samePath(candidate, canonicalProtected) || isWithin(candidate, canonicalProtected) || isWithin(canonicalProtected, candidate)) {
        throw new MigrationError(`refusing to migrate into or out of a protected root: ${canonicalProtected}`)
      }
    }
  }

  if (!EXPECTED_LEGACY_ENTRIES.some((entry) => existsSync(join(from, entry)))) {
    throw new MigrationError(
      `--from does not look like a community data root: none of ${EXPECTED_LEGACY_ENTRIES.join(', ')} exist`
    )
  }

  if (existsSync(to)) {
    if (!statSync(to).isDirectory()) throw new MigrationError(`--to exists and is not a directory: ${to}`)
    const populated = readdirSync(to).length > 0
    if (populated && options.allowNonEmptyDestination !== true) {
      throw new MigrationError(
        `--to is not empty: ${to}. A migration never merges into an existing root; pick a new directory or remove the old one.`
      )
    }
  }
  const destinationParent = dirname(to)
  if (existsSync(destinationParent) && !statSync(destinationParent).isDirectory()) {
    throw new MigrationError(`--to parent is not a directory: ${destinationParent}`)
  }

  const files = collectFiles(from)
  if (files.length === 0) throw new MigrationError(`--from is empty: ${from}`)
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0)
  return { from, to, files, totalBytes }
}

/** Copies the plan, verifies every byte, and writes a manifest. The source is only read. */
export function applyMigration(plan: MigrationPlan): { manifestPath: string; copied: number } {
  mkdirSync(plan.to, { recursive: true })
  for (const file of plan.files) {
    const destination = join(plan.to, file.relativePath)
    mkdirSync(dirname(destination), { recursive: true })
    copyFileSync(join(plan.from, file.relativePath), destination)
  }

  const written = collectFiles(plan.to).filter((file) => file.relativePath !== 'MIGRATION.json')
  for (const expected of plan.files) {
    const actual = written.find((file) => file.relativePath === expected.relativePath)
    if (!actual || actual.sha256 !== expected.sha256 || actual.size !== expected.size) {
      throw new MigrationError(`copy verification failed for ${expected.relativePath}`)
    }
  }

  const manifestPath = join(plan.to, 'MIGRATION.json')
  writeFileSync(
    manifestPath,
    `${JSON.stringify(
      {
        schema: 'envharbor-data-migration/v1',
        from: plan.from,
        to: plan.to,
        createdAt: new Date().toISOString(),
        files: plan.files.length,
        totalBytes: plan.totalBytes,
        entries: plan.files
      },
      null,
      2
    )}\n`,
    'utf8'
  )
  return { manifestPath, copied: plan.files.length }
}

function parseArgs(argv: string[]): { from?: string; to?: string; apply: boolean } {
  const parsed: { from?: string; to?: string; apply: boolean } = { apply: false }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--apply') parsed.apply = true
    else if (arg === '--from') parsed.from = argv[++index]
    else if (arg === '--to') parsed.to = argv[++index]
    else if (arg === '--help' || arg === '-h') {
      console.log('usage: tsx scripts/community-data-migration.ts --from <legacy root> --to <new root> [--apply]')
      process.exit(0)
    } else {
      throw new MigrationError(`unknown argument: ${arg}`)
    }
  }
  return parsed
}

function main(): void {
  const args = parseArgs(process.argv.slice(2))
  if (!args.from || !args.to) {
    throw new MigrationError('both --from and --to are required. Stop both applications first, then retry.')
  }
  const plan = planMigration({ from: args.from, to: args.to })
  console.log(`[migrate] ${plan.files.length} files, ${plan.totalBytes} bytes`)
  console.log(`[migrate] from ${plan.from}`)
  console.log(`[migrate] to   ${plan.to}`)
  if (!args.apply) {
    console.log('[migrate] dry run: pass --apply to copy. The source is never modified.')
    return
  }
  const result = applyMigration(plan)
  console.log(`[migrate] copied ${result.copied} files; manifest ${result.manifestPath}`)
  console.log('[migrate] the source root is untouched. Keep it until the new build starts and the data is confirmed.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main()
  } catch (error) {
    console.error(`[migrate] ${(error as Error).message}`)
    process.exit(1)
  }
}

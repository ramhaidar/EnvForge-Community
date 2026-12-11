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
import {
  constants as fsConstants,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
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
/** A source root that already holds a migration manifest keeps it under this name. */
export const PRESERVED_SOURCE_MANIFEST = 'MIGRATION.source.json'
/** Written only when an in-place copy (pre-existing empty destination) fails part-way. */
export const INCOMPLETE_MARKER = 'MIGRATION.INCOMPLETE.json'

export class MigrationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MigrationError'
  }
}

interface FileEntry {
  relativePath: string
  size: number
  sha256: string
}

export interface MigrationPlan {
  from: string
  to: string
  files: FileEntry[]
  totalBytes: number
  /** Present when the legacy root already contains a manifest from an earlier migration. */
  preservedSourceManifest?: { original: string; copiedAs: string }
}

export interface ApplyOptions {
  /** Test-only fault injection: runs after each file lands, before verification. */
  afterFileCopy?: (relativePath: string) => void
}

const WINDOWS = process.platform === 'win32'

/** Windows compares paths case-insensitively; other hosts do not. */
const comparable = (value: string): string => (WINDOWS ? resolve(value).toLowerCase() : resolve(value))

const samePath = (a: string, b: string): boolean => comparable(a) === comparable(b)

const sha256File = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex')

/** Strict containment: a path is never within itself, and component boundaries are respected. */
const isWithin = (candidate: string, parent: string): boolean => {
  const rel = relative(parent, candidate)
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
}

/**
 * Canonical form of a path that may not exist yet: every existing ancestor is resolved
 * through the filesystem (so a junction or symlinked parent is seen for what it is),
 * and the missing tail is appended lexically. A missing component cannot be a link.
 */
function canonicalPath(target: string): string {
  const resolved = resolve(target)
  const tail: string[] = []
  let current = resolved
  while (!existsSync(current)) {
    const parent = dirname(current)
    if (parent === current) {
      throw new MigrationError(`cannot resolve an existing ancestor of ${target}`)
    }
    tail.unshift(basename(current))
    current = parent
  }
  const realAncestor = resolve(realpathSync(current))
  return tail.length > 0 ? join(realAncestor, ...tail) : realAncestor
}

function assertAbsolute(label: string, value: string): string {
  if (!value || !isAbsolute(value)) {
    throw new MigrationError(`${label} must be an absolute path: ${value || '(empty)'}`)
  }
  return canonicalPath(value)
}

/** Refuses anything that is not a real directory, including directory links. */
function assertRealDirectory(label: string, target: string): void {
  const stats = lstatSync(target)
  if (stats.isSymbolicLink()) {
    throw new MigrationError(`${label} is a link (symlink or junction), not a real directory: ${target}`)
  }
  if (!stats.isDirectory()) {
    throw new MigrationError(`${label} is not a directory: ${target}`)
  }
}

/** A destination that is itself a symlink or junction would write wherever it points. */
function assertDestinationIsNotLink(target: string): void {
  if (existsSync(target) && lstatSync(target).isSymbolicLink()) {
    throw new MigrationError(
      `--to is a link (symlink or junction): ${target}. Name a real directory or a new path instead.`
    )
  }
}

/**
 * Walks the source root without following links. Directory entries are checked with lstat
 * (which reports Windows junctions as links) and again by comparing the resolved path with
 * the lexical one, so a reparse point that is not reported as a link is still refused.
 */
function collectFiles(root: string): FileEntry[] {
  const realRoot = resolve(realpathSync(root))
  const entries: FileEntry[] = []
  const visited = new Set<string>([comparable(realRoot)])

  const walk = (absoluteDirectory: string, prefix: string): void => {
    for (const name of readdirSync(absoluteDirectory).sort()) {
      const relativePath = prefix ? join(prefix, name) : name
      const absolute = join(absoluteDirectory, name)
      const stats = lstatSync(absolute)
      if (stats.isSymbolicLink()) {
        throw new MigrationError(
          `refusing a linked entry in the source root (symlink or junction): ${relativePath}. ` +
            'Replace it with real data or remove it before migrating.'
        )
      }
      if (stats.isDirectory()) {
        const realChild = resolve(realpathSync(absolute))
        if (!samePath(realChild, absolute)) {
          throw new MigrationError(
            `refusing a directory that resolves elsewhere (reparse point): ${relativePath} -> ${realChild}`
          )
        }
        if (visited.has(comparable(realChild))) {
          throw new MigrationError(`refusing a directory cycle in the source root: ${relativePath}`)
        }
        visited.add(comparable(realChild))
        walk(realChild, relativePath)
        continue
      }
      if (!stats.isFile()) {
        throw new MigrationError(`unsupported entry in the source root: ${relativePath}`)
      }
      entries.push({ relativePath, size: stats.size, sha256: sha256File(absolute) })
    }
  }

  walk(realRoot, '')
  return entries
}

function protectedRoots(env: NodeJS.ProcessEnv): string[] {
  const candidates = [
    env.APPDATA ? join(env.APPDATA, 'FlyEnv') : undefined,
    env.APPDATA ? join(env.APPDATA, 'PhpWebStudy') : undefined,
    env.LOCALAPPDATA ? join(env.LOCALAPPDATA, 'PhpWebStudy') : undefined,
    env.FLYENV_OFFICIAL_DATA_ROOT?.trim() || undefined,
    env.PHPWEBSTUDY_DATA_ROOT?.trim() || undefined,
    env.FLYENV_DATA_ROOT?.trim() || undefined,
    env.ENVHARBOR_COMMUNITY_DATA_ROOT?.trim() || undefined,
    env.ENVFORGE_COMMUNITY_DATA_ROOT?.trim() || undefined
  ]
  return candidates.filter((value): value is string => Boolean(value))
}

function findPreservedSourceManifest(files: FileEntry[]): MigrationPlan['preservedSourceManifest'] {
  const hasManifest = files.some((file) => file.relativePath === 'MIGRATION.json')
  if (!hasManifest) return undefined
  if (files.some((file) => file.relativePath === PRESERVED_SOURCE_MANIFEST)) {
    throw new MigrationError(
      `the source already contains ${PRESERVED_SOURCE_MANIFEST}; rename it so the earlier ` +
        'MIGRATION.json can be preserved without overwriting data'
    )
  }
  return { original: 'MIGRATION.json', copiedAs: PRESERVED_SOURCE_MANIFEST }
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
  if (options.to && isAbsolute(options.to)) assertDestinationIsNotLink(resolve(options.to))
  const from = assertAbsolute('--from', options.from)
  const to = assertAbsolute('--to', options.to)
  const env = options.env ?? process.env

  if (!LEGACY_ROOT_NAMES.includes(basename(from).toLowerCase())) {
    throw new MigrationError(
      `--from must be an EnvForge-era community data root (${LEGACY_ROOT_NAMES.join(' or ')}), got ${basename(from)}`
    )
  }
  if (FORBIDDEN_DESTINATION_NAMES.includes(basename(to).toLowerCase())) {
    throw new MigrationError(`--to must not be an official or legacy application root: ${basename(to)}`)
  }
  if (!existsSync(from)) {
    throw new MigrationError(`--from is not a directory: ${from}`)
  }
  assertRealDirectory('--from', from)
  if (samePath(from, to)) {
    throw new MigrationError('--from and --to resolve to the same directory')
  }
  if (isWithin(to, from) || isWithin(from, to)) {
    throw new MigrationError('--from and --to must not overlap or nest')
  }

  for (const protectedRoot of protectedRoots(env)) {
    const canonicalProtected = canonicalPath(protectedRoot)
    for (const candidate of [from, to]) {
      if (
        samePath(candidate, canonicalProtected) ||
        isWithin(candidate, canonicalProtected) ||
        isWithin(canonicalProtected, candidate)
      ) {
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
    assertRealDirectory('--to', to)
    const populated = readdirSync(to).length > 0
    if (populated && options.allowNonEmptyDestination !== true) {
      throw new MigrationError(
        `--to is not empty: ${to}. A migration never merges into an existing root; pick a new directory or remove the old one.`
      )
    }
  }
  const destinationParent = dirname(to)
  if (!existsSync(destinationParent)) {
    throw new MigrationError(`--to parent does not exist: ${destinationParent}`)
  }
  assertRealDirectory('--to parent', destinationParent)

  const files = collectFiles(from)
  if (files.length === 0) throw new MigrationError(`--from is empty: ${from}`)
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0)
  const preservedSourceManifest = findPreservedSourceManifest(files)
  return { from, to, files, totalBytes, ...(preservedSourceManifest ? { preservedSourceManifest } : {}) }
}

function verifyCopy(plan: MigrationPlan, copyRoot: string): FileEntry[] {
  const written = collectFiles(copyRoot).filter(
    (file) => file.relativePath !== 'MIGRATION.json' && file.relativePath !== INCOMPLETE_MARKER
  )
  const expected = plan.files.map((file) =>
    plan.preservedSourceManifest && file.relativePath === plan.preservedSourceManifest.original
      ? { ...file, relativePath: plan.preservedSourceManifest.copiedAs }
      : file
  )
  if (written.length !== expected.length) {
    throw new MigrationError(`copy verification failed: expected ${expected.length} files, found ${written.length}`)
  }
  for (const wanted of expected) {
    const actual = written.find((file) => file.relativePath === wanted.relativePath)
    if (!actual) throw new MigrationError(`copy verification failed: missing ${wanted.relativePath}`)
    if (actual.size !== wanted.size || actual.sha256 !== wanted.sha256) {
      throw new MigrationError(`copy verification failed for ${wanted.relativePath}`)
    }
  }
  return written
}

function writeManifest(plan: MigrationPlan, copyRoot: string): string {
  const manifestPath = join(copyRoot, 'MIGRATION.json')
  const entries = plan.files.map((file) =>
    plan.preservedSourceManifest && file.relativePath === plan.preservedSourceManifest.original
      ? { ...file, relativePath: plan.preservedSourceManifest.copiedAs, preservedFrom: file.relativePath }
      : file
  )
  writeFileSync(
    manifestPath,
    `${JSON.stringify(
      {
        schema: 'envharbor-data-migration/v1',
        from: plan.from,
        to: plan.to,
        createdAt: new Date().toISOString(),
        files: entries.length,
        totalBytes: plan.totalBytes,
        entries,
        ...(plan.preservedSourceManifest ? { preservedSourceManifest: plan.preservedSourceManifest } : {})
      },
      null,
      2
    )}\n`,
    { encoding: 'utf8', flag: 'wx' }
  )
  return manifestPath
}

function assertSourceUnchanged(plan: MigrationPlan): void {
  if (!existsSync(plan.from)) throw new MigrationError(`the source root disappeared: ${plan.from}`)
  if (!samePath(canonicalPath(plan.from), plan.from)) {
    throw new MigrationError('the source root now resolves to a different path; re-run the dry run')
  }
  const current = collectFiles(plan.from)
  if (current.length !== plan.files.length) {
    throw new MigrationError('the source changed since planning; re-run the dry run before applying')
  }
  const planned = new Map(plan.files.map((file) => [file.relativePath, file]))
  for (const file of current) {
    const expected = planned.get(file.relativePath)
    if (!expected || expected.size !== file.size || expected.sha256 !== file.sha256) {
      throw new MigrationError(`the source changed since planning: ${file.relativePath}; re-run the dry run`)
    }
  }
}

/**
 * Copies the plan, verifies every byte, and writes a manifest. The source is only read.
 *
 * A destination that does not exist is built in a sibling staging directory owned by this
 * invocation and published with a single rename, so a failure leaves nothing at the final
 * path. A pre-existing empty destination is copied in place with exclusive creates; if
 * that fails part-way it is marked incomplete and reported as such, never as a migration.
 */
export function applyMigration(
  plan: MigrationPlan,
  options: ApplyOptions = {}
): { manifestPath: string; copied: number } {
  if (!samePath(canonicalPath(plan.from), plan.from) || !samePath(canonicalPath(plan.to), plan.to)) {
    throw new MigrationError('--from or --to changed identity since planning; re-run the dry run')
  }
  assertSourceUnchanged(plan)

  const destinationExists = existsSync(plan.to)
  if (destinationExists) {
    assertRealDirectory('--to', plan.to)
    if (readdirSync(plan.to).length > 0) {
      throw new MigrationError(`--to is no longer empty: ${plan.to}`)
    }
  }
  const destinationParent = dirname(plan.to)
  assertRealDirectory('--to parent', destinationParent)

  const staging = destinationExists ? undefined : mkdtempSync(join(destinationParent, '.envharbor-migration-'))
  const copyRoot = staging ?? plan.to

  const markIncomplete = (reason: string): never => {
    const marker = `${JSON.stringify(
      {
        schema: 'envharbor-data-migration-incomplete/v1',
        from: plan.from,
        to: plan.to,
        reason,
        at: new Date().toISOString()
      },
      null,
      2
    )}\n`
    try {
      writeFileSync(join(copyRoot, INCOMPLETE_MARKER), marker, { encoding: 'utf8', flag: 'wx' })
    } catch {
      /* the marker is best effort; the thrown error carries the reason */
    }
    throw new MigrationError(
      `copy failed (${reason}). ${INCOMPLETE_MARKER} marks an incomplete copy at ${plan.to}; ` +
        'delete that directory and retry. The source root is unchanged.'
    )
  }

  try {
    for (const file of plan.files) {
      const targetName =
        plan.preservedSourceManifest && file.relativePath === plan.preservedSourceManifest.original
          ? plan.preservedSourceManifest.copiedAs
          : file.relativePath
      const destination = join(copyRoot, targetName)
      mkdirSync(dirname(destination), { recursive: true })
      copyFileSync(join(plan.from, file.relativePath), destination, fsConstants.COPYFILE_EXCL)
      options.afterFileCopy?.(file.relativePath)
    }

    verifyCopy(plan, copyRoot)
    const manifestInCopy = writeManifest(plan, copyRoot)

    if (staging) {
      try {
        renameSync(staging, plan.to)
      } catch (error) {
        rmSync(staging, { recursive: true, force: true })
        throw new MigrationError(
          `could not publish the staged copy to ${plan.to}: ${(error as Error).message}. ` +
            'Nothing was written there; check that the destination did not appear during the copy.'
        )
      }
      return { manifestPath: join(plan.to, basename(manifestInCopy)), copied: plan.files.length }
    }
    return { manifestPath: manifestInCopy, copied: plan.files.length }
  } catch (error) {
    if (!staging) return markIncomplete((error as Error).message)
    rmSync(staging, { recursive: true, force: true })
    throw error
  }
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
  if (plan.preservedSourceManifest) {
    console.log(`[migrate] the source has a MIGRATION.json; it will be kept as ${PRESERVED_SOURCE_MANIFEST}`)
  }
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

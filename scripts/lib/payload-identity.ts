/**
 * Strict manifest parsing and payload-identity comparison for the extractable ZIP.
 *
 * A `SHA256SUMS.txt` beside a build output proves only that the files it names are unchanged.
 * It says nothing about whether the unpacked tree is the payload of a preserved installer.
 * These helpers keep the two questions apart:
 *
 *   - parsing is strict, so a malformed line, a duplicate name or an unsafe path is a
 *     failure rather than a line that silently disappears;
 *   - comparing a captured per-file manifest against a tree answers "is this the same
 *     payload?", and only when that manifest was captured from a verified payload extraction.
 */
import { readFileSync, statSync } from 'node:fs'

import { collectTreeHashes, unsafeMemberName } from './zip-safety'

export interface ManifestEntry {
  name: string
  sha256: string
}

export interface ManifestParseResult {
  entries: ManifestEntry[]
  problems: string[]
}

/**
 * Parse `sha256sum`-format lines strictly. Blank lines are ignored; every other line must be
 * `<64 hex> <separator><name>`, the name must be a safe relative path, and names must be
 * unique under Windows path folding.
 */
export const parseStrictManifest = (text: string, label = 'manifest'): ManifestParseResult => {
  const entries: ManifestEntry[] = []
  const problems: string[] = []
  const seen = new Map<string, string>()
  const lines = text.split(/\r?\n/)
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim()
    if (line === '') continue
    const match = /^([0-9a-f]{64})[ \t]+\*?(.+)$/.exec(line)
    if (match === null) {
      problems.push(`${label} line ${index + 1} is not in sha256sum format: ${line.slice(0, 120)}`)
      continue
    }
    const [, sha256, rawName] = match
    const name = rawName.trim().replace(/\\/g, '/')
    if (name === '') {
      problems.push(`${label} line ${index + 1} names no file`)
      continue
    }
    const unsafe = unsafeMemberName(name)
    if (unsafe !== null) {
      problems.push(`${label} line ${index + 1} has an unsafe name (${unsafe}): ${name}`)
      continue
    }
    const key = name.toLowerCase()
    const previous = seen.get(key)
    if (previous !== undefined) {
      problems.push(`${label} names ${name} more than once (also ${previous})`)
      continue
    }
    seen.set(key, name)
    entries.push({ name, sha256 })
  }
  if (entries.length === 0 && problems.length === 0) {
    problems.push(`${label} lists no files`)
  }
  return { entries, problems }
}

/**
 * Compare a parsed manifest against every file under `root`. Extra files in the tree are
 * reported too, because a payload with additions is not the payload that was verified.
 */
export const compareManifestToTree = (root: string, entries: ManifestEntry[]): string[] => {
  const problems: string[] = []
  const tree = collectTreeHashes(root)
  if (tree.skipped.length > 0) {
    problems.push(`tree has unhashed entries: ${tree.skipped.slice(0, 5).join('; ')}`)
  }
  const listed = new Map<string, ManifestEntry>()
  for (const entry of entries) listed.set(entry.name.toLowerCase(), entry)
  for (const [name, entry] of listed) {
    const got = tree.files.get(name)
    if (got === undefined) {
      const byOriginal = [...tree.files.entries()].find(([path]) => path.toLowerCase() === name)
      if (byOriginal === undefined) {
        problems.push(`verified payload lists ${entry.name} but the tree does not contain it`)
        continue
      }
      if (byOriginal[1].sha256 !== entry.sha256) {
        problems.push(`tree content differs from the verified payload for ${entry.name}`)
      }
      continue
    }
    if (got.sha256 !== entry.sha256) {
      problems.push(`tree content differs from the verified payload for ${entry.name}`)
    }
  }
  for (const path of tree.files.keys()) {
    if (!listed.has(path.toLowerCase())) {
      problems.push(`tree contains a file the verified payload does not list: ${path}`)
    }
  }
  return problems
}

/** Read and compare a captured payload manifest against the tree. */
export const payloadManifestProblems = (root: string, manifestPath: string): string[] => {
  if (!statSync(manifestPath, { throwIfNoEntry: false })) {
    return [`payload manifest is missing: ${manifestPath}`]
  }
  const parsed = parseStrictManifest(readFileSync(manifestPath, 'utf8'), manifestPath)
  const problems = [...parsed.problems]
  if (problems.length > 0) return problems
  return compareManifestToTree(root, parsed.entries)
}

/**
 * Serialise a per-file manifest for `root`. Useful for capturing the payload of a verified
 * extraction; capturing the working tree instead proves only that the tree equals itself.
 */
export const renderTreeManifest = (root: string): string => {
  const tree = collectTreeHashes(root)
  if (tree.skipped.length > 0) {
    throw new Error(`cannot render a manifest for a tree with unhashed entries: ${tree.skipped.join('; ')}`)
  }
  return (
    [...tree.files.entries()]
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
      .map(([name, entry]) => `${entry.sha256}  ${name}`)
      .join('\n') + '\n'
  )
}
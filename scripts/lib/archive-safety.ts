/**
 * Pure archive-safety predicates used before a source bundle is extracted.
 *
 * The corresponding-source bundle is untrusted input: it is produced on a build host and
 * later re-validated. Extracting it without inspects lets a member escape the destination
 * directory (path traversal) or smuggle a symlink/hardlink that points outside the bundle.
 * These helpers are pure so the rules are unit-tested without building a hostile archive.
 */

/** Member names that would escape the extraction root or write to an absolute path. */
export const findUnsafeMemberNames = (members: string[]): string[] => {
  const unsafe: string[] = []
  for (const raw of members) {
    const name = raw.trim()
    if (name === '') {
      unsafe.push(raw)
      continue
    }
    const normalized = name.replace(/\\/g, '/')
    if (normalized.startsWith('/')) {
      unsafe.push(raw)
      continue
    }
    if (/^[A-Za-z]:/.test(normalized)) {
      unsafe.push(raw)
      continue
    }
    if (normalized.split('/').some((segment) => segment === '..')) {
      unsafe.push(raw)
    }
  }
  return unsafe
}

/**
 * Verbose `tar -tv` lines whose type flag marks a symlink (`l`) or hard link (`h`).
 * A corresponding-source bundle is plain files; a link member is not part of the model
 * and could resolve outside the extracted tree, so it is rejected rather than followed.
 */
export const findLinkedArchiveMembers = (verboseLines: string[]): string[] => {
  return verboseLines.filter((line) => {
    const flag = line.trimStart()[0]
    return flag === 'l' || flag === 'h'
  })
}

/**
 * Extractable ZIP distribution.
 *
 * The portable target is a self-extracting executable: it unpacks to a temporary directory
 * and removes it afterwards. That may leave a user no practical way to replace the
 * LGPL-covered libvips DLLs, so an extractable directory form is prepared as the
 * public-distribution alternative. The standalone portable EXE stays a private candidate.
 *
 * This module only assembles and validates. It does not publish, and it does not claim the
 * extracted tree has the same data-root semantics as the portable EXE — that is a property
 * of the application, not of the archive layout.
 */
import { existsSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'

import { createZipArchive, listZipEntries } from './lib/archive-tool'

export const DEFAULT_UNPACKED_DIR = 'release-community/win-unpacked'

export const zipArtifactName = (version: string): string =>
  `EnvHarbor-Community-${version}-win64-portable.zip`

/** Distributed readme. States what is and is not true of an extracted tree. */
export const DISTRIBUTION_README = `EnvHarbor Community — extractable Windows x64 distribution
================================================================

This archive is the unpacked application, not the self-extracting portable executable.

Data root
---------
Extracting this archive does NOT give the same data-root behaviour as the portable
executable. Run EnvHarbor.exe and confirm where it writes its data before relying on
isolation. To keep this copy away from your normal data, set the documented community
data-root environment variable for the session that launches it. Do not assume the
extracted tree is portable merely because it was extracted.

Replacing the image library
---------------------------
This build uses libvips, which is distributed under the GNU Lesser General Public License.
The shared libraries are shipped as standalone files so they can be replaced:

  resources\\app.asar.unpacked\\node_modules\\@img\\sharp-win32-x64\\lib\\libvips-42.dll
  resources\\app.asar.unpacked\\node_modules\\@img\\sharp-win32-x64\\lib\\libvips-cpp-8.18.7.dll

Build a compatible libvips and replace those two files. Nothing else needs to change and no
container has to be rebuilt: they are plain DLLs on disk. The corresponding source for the
shipped libraries is provided alongside this release.

Notices
-------
  resources\\legal\\              project licence, third-party notices, licence inventory
  resources\\legal\\licenses\\     full licence texts, per-component notices, manifest
`

export interface ZipResult {
  zipPath: string
  members: string[]
}

/**
 * Internal fixture helper. Do not call this from a release path.
 *
 * It writes `DISTRIBUTION-README.txt` into its input tree, which is acceptable only for a
 * disposable fixture tree. The production entry point is `scripts/assemble-community-zip.ts`,
 * which stages a copy and never writes into its source. The explicit `internalFixture` flag
 * makes an accidental production call fail instead of mutating a tree.
 */
export const assembleZipDistribution = (options: {
  from?: string
  outDir: string
  version: string
  /** Must be true to write into the preserved candidate directory. */
  allowFrozenMutation?: boolean
  /** Must be true: marks the caller as this helper's own fixture test. */
  internalFixture?: boolean
  /** Overrides the preserved-candidate root; tests point it at their own fixture. */
  preservedRoot?: string
}): ZipResult => {
  if (options.internalFixture !== true) {
    throw new Error(
      'assembleZipDistribution is an internal fixture helper; build a distribution with scripts/assemble-community-zip.ts'
    )
  }
  const from = options.from ?? DEFAULT_UNPACKED_DIR
  if (!existsSync(join(from, 'EnvHarbor.exe'))) {
    throw new Error(`unpacked application is missing EnvHarbor.exe: ${from}`)
  }
  // The distribution readme is written into the tree before zipping, so the tree must be a
  // staging copy. Writing into the preserved candidate would alter a frozen artifact.
  const frozen = resolve(options.preservedRoot ?? 'release-community') + sep
  if (resolve(from).startsWith(frozen) && options.allowFrozenMutation !== true) {
    throw new Error(
      [
        `refusing to write the distribution readme into the preserved candidate: ${from}`,
        'Stage a copy outside release-community/ (for example release-community-next/win-unpacked) and zip that.'
      ].join(' ')
    )
  }
  writeFileSync(join(from, 'DISTRIBUTION-README.txt'), DISTRIBUTION_README, 'utf8')
  const zipPath = join(options.outDir, zipArtifactName(options.version))
  createZipArchive(zipPath, from)
  return { zipPath, members: listZipEntries(zipPath) }
}

const normalise = (entry: string): string =>
  entry.replace(/[\\/]+/g, '/').replace(/^\.\//, '').replace(/\/$/, '')

/** Required members of a distributable ZIP. Paths are relative to the archive root. */
export const zipRequirements = (): string[] => [
  'EnvHarbor.exe',
  'DISTRIBUTION-README.txt',
  'resources/app.asar',
  'resources/app.asar.unpacked/node_modules/@img/sharp-win32-x64/lib/libvips-42.dll',
  'resources/app.asar.unpacked/node_modules/@img/sharp-win32-x64/lib/libvips-cpp-8.18.7.dll',
  'resources/legal/LICENSE',
  'resources/legal/THIRD_PARTY_NOTICES.md',
  'resources/legal/licenses/LGPL-2.1.txt',
  'resources/legal/licenses/LGPL-3.0.txt',
  'resources/legal/licenses/GPL-3.0.txt',
  'resources/legal/licenses/MPL-1.1.txt',
  'resources/legal/licenses/COMPLIANCE-MANIFEST.json',
  'resources/legal/licenses/notices/sharp-libvips-THIRD-PARTY-NOTICES.md',
  'resources/legal/licenses/notices/heif.txt',
  'resources/legal/licenses/notices/glib.txt'
]

export const validateZipDistribution = (zipPath: string, members?: string[]): string[] => {
  const problems: string[] = []
  if (!existsSync(zipPath) || statSync(zipPath).size === 0) {
    return [`portable ZIP is missing or empty: ${zipPath}`]
  }
  // One listing per archive: the caller that already read the members hands them in, so the
  // contract check and the member-safety check cannot disagree about the same archive.
  const listed = (members ?? listZipEntries(zipPath)).map(normalise)
  const present = new Set(listed)
  for (const required of zipRequirements()) {
    if (!present.has(required)) {
      problems.push(`portable ZIP is missing ${required}`)
    }
  }
  for (const member of listed) {
    if (/(^|\/)app-update\.ya?ml$/i.test(member)) {
      problems.push(`portable ZIP must not carry an update configuration: ${member}`)
    }
    if (member.startsWith('resources/legal/licenses/notices/') && member.endsWith('.txt')) {
      // Present but not checked for content here; the packaged-compliance validator reads
      // the extracted tree and compares hashes.
      continue
    }
  }
  return problems
}

/** Portable semantics are a property of the application, never inferred from the layout. */
export const ZIP_PUBLICATION_LIMITS = [
  'The ZIP is an extractable directory form only. It is not evidence that the extracted application is portable, and it does not by itself discharge every LGPL obligation.',
  'Replacing the two libvips DLLs is necessary but the notice set and corresponding source must ship alongside the archive.',
  'Publication still requires the owner decisions recorded in the qualification report.'
] as const

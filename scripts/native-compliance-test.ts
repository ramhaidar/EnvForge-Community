/**
 * Negative tests for the native-compliance validator.
 *
 * Each test removes or corrupts exactly one piece of required material and asserts the
 * validator names it. A validator that only passes a complete tree proves nothing: these
 * cases are the ones that would otherwise let an incomplete notice set reach an artifact.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'

import {
  HELPER_MODULES,
  NATIVE_COMPONENTS,
  NOTICE_DIR,
  REQUIRED_LICENSE_TEXTS,
  UPSTREAM_NOTICE_TABLE,
  helperNoticeFileName,
  noticeFileName,
  sha256Text,
  validateNativeCompliance,
  writeComplianceManifest
} from './native-compliance'

const workDir = mkdtempSync(join(tmpdir(), 'envforge-native-compliance-'))
test.after(() => rmSync(workDir, { recursive: true, force: true }))

/** The repository's checked-in notices, whose bytes the helper pins are defined over. */
const checkedInNotices = resolve(import.meta.dirname, '..', 'build', 'legal', NOTICE_DIR)

const BODY = (label: string): string =>
  `${label} — copyright and permission notice for the redistributed component.\n` +
  'Redistribution and use in source and binary forms, with or without modification, are\n' +
  'permitted provided that the copyright notice is retained.\n'

/**
 * A complete, internally consistent legal directory: every required text, every component
 * notice, every helper notice, a manifest whose hashes match the files on disk.
 */
const makeLegalDir = (): string => {
  const dir = mkdtempSync(join(workDir, 'legal-'))
  for (const text of REQUIRED_LICENSE_TEXTS) {
    writeFileSync(join(dir, text), BODY(`licence text ${text}`))
  }
  const noticeDir = join(dir, NOTICE_DIR)
  mkdirSync(noticeDir, { recursive: true })

  writeFileSync(
    join(noticeDir, UPSTREAM_NOTICE_TABLE),
    ['# Third-party notices', '', ...NATIVE_COMPONENTS.map((c) => `| ${c.name} | ${c.license} |`)].join('\n')
  )

  const components = NATIVE_COMPONENTS.map((component) => {
    const relative = join(NOTICE_DIR, noticeFileName(component.id))
    writeFileSync(join(dir, relative), BODY(`${component.name} ${component.version}`))
    return {
      id: component.id,
      name: component.name,
      version: component.version,
      license: component.license,
      noticeFile: relative,
      noticeSha256: sha256Text(BODY(`${component.name} ${component.version}`)),
      needsCorrespondingSource: component.needsCorrespondingSource,
      source:
        component.sourceUrl === ''
          ? null
          : {
              url: component.sourceUrl,
              archive: component.sourceFile,
              upstreamSha256: component.sourceSha256,
              computedSha256: 'a'.repeat(64)
            }
    }
  })

  const helper = HELPER_MODULES.map((module) => {
    const relative = join(NOTICE_DIR, helperNoticeFileName(module.id))
    // The helper notices are pinned to the raw upstream licence bytes, so the fixture copies the
    // checked-in notices rather than synthesising text: a synthetic body could never satisfy a
    // meaningful byte-level pin, and rewriting the assertion to accept one would defeat it.
    const bytes = readFileSync(resolve(checkedInNotices, helperNoticeFileName(module.id)))
    writeFileSync(join(dir, relative), bytes)
    return {
      id: module.id,
      module: module.module,
      version: module.version,
      noticeFile: relative,
      noticeSha256: sha256Text(bytes.toString('utf8'))
    }
  })

  writeComplianceManifest(dir, components, helper)
  return dir
}

test('a complete legal directory passes', () => {
  const problems = validateNativeCompliance(makeLegalDir())
  assert.deepEqual(problems, [])
})

test('the inventory is twenty-nine components plus two helper modules', () => {
  // The upstream table has twenty-nine libraries; versions.json has twenty-eight because
  // libnsgif is shipped inside libvips and never appears there.
  assert.equal(NATIVE_COMPONENTS.length, 29)
  assert.equal(HELPER_MODULES.length, 2)
})

test('a missing LGPL-3.0 text fails and names the file', () => {
  const dir = makeLegalDir()
  rmSync(join(dir, 'LGPL-3.0.txt'))
  const problems = validateNativeCompliance(dir)
  assert.match(problems.join('\n'), /LGPL-3\.0\.txt/)
})

test('a missing GPL-3.0 text fails, because LGPLv3 incorporates the GPLv3 terms', () => {
  const dir = makeLegalDir()
  rmSync(join(dir, 'GPL-3.0.txt'))
  assert.match(validateNativeCompliance(dir).join('\n'), /GPL-3\.0\.txt/)
})

test('a missing MPL-1.1 text fails, because cairo is used under MPL-1.1', () => {
  const dir = makeLegalDir()
  rmSync(join(dir, 'MPL-1.1.txt'))
  assert.match(validateNativeCompliance(dir).join('\n'), /MPL-1\.1\.txt/)
})

test('a truncated licence text fails instead of counting as present', () => {
  const dir = makeLegalDir()
  writeFileSync(join(dir, 'LGPL-3.0.txt'), 'LGPLv3')
  assert.match(validateNativeCompliance(dir).join('\n'), /truncated.*LGPL-3\.0\.txt/)
})

test('a missing component notice fails and names the component version', () => {
  const dir = makeLegalDir()
  rmSync(join(dir, NOTICE_DIR, noticeFileName('heif')))
  const problems = validateNativeCompliance(dir).join('\n')
  assert.match(problems, /component notice is missing.*heif\.txt/)
  assert.match(problems, /libheif 1\.23\.5/)
})

test('a missing helper notice fails, because the Go helper also links third-party modules', () => {
  const dir = makeLegalDir()
  rmSync(join(dir, NOTICE_DIR, helperNoticeFileName('go-winio')))
  assert.match(validateNativeCompliance(dir).join('\n'), /helper notice is missing.*go-winio/)
})

test('a helper notice whose bytes drift from the pinned upstream licence fails', () => {
  // The pin is the raw upstream licence. Editing the notice — even consistently with the manifest
  // — means the document being redistributed is no longer the one that was reviewed.
  const dir = makeLegalDir()
  const path = join(dir, NOTICE_DIR, helperNoticeFileName('go-winio'))
  writeFileSync(path, `${readFileSync(path, 'utf8')}and an extra clause\n`)
  assert.match(validateNativeCompliance(dir).join('\n'), /does not match the pinned upstream licence bytes/)
})

test('a helper notice rewritten with CRLF line endings is reported as a transform', () => {
  // Distinguishing a line-ending transform from a content change matters: one is a checkout
  // artefact, the other is a modified notice. Both fail, but the message has to say which.
  const dir = makeLegalDir()
  const path = join(dir, NOTICE_DIR, helperNoticeFileName('go-x-sys'))
  writeFileSync(path, readFileSync(path, 'utf8').replace(/\n/g, '\r\n'))
  assert.match(validateNativeCompliance(dir).join('\n'), /CRLF line endings/)
})

test('a notice edited after the manifest fails the hash comparison', () => {
  const dir = makeLegalDir()
  writeFileSync(join(dir, NOTICE_DIR, noticeFileName('cairo')), BODY('cairo silently replaced'))
  const problems = validateNativeCompliance(dir).join('\n')
  assert.match(problems, /hash does not match the manifest.*cairo\.txt/)
})

test('a manifest that omits a component fails, so a dropped notice cannot hide', () => {
  const dir = makeLegalDir()
  const manifestPath = join(dir, 'COMPLIANCE-MANIFEST.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  manifest.components = manifest.components.filter((c: { id: string }) => c.id !== 'rsvg')
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  assert.match(validateNativeCompliance(dir).join('\n'), /omits component rsvg/)
})

test('a manifest naming an unknown component fails', () => {
  const dir = makeLegalDir()
  const manifestPath = join(dir, 'COMPLIANCE-MANIFEST.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  manifest.components.push({
    id: 'ghost',
    name: 'ghost',
    version: '1.0.0',
    license: 'MIT',
    noticeFile: join(NOTICE_DIR, 'ghost.txt'),
    noticeSha256: 'b'.repeat(64),
    needsCorrespondingSource: false,
    source: null
  })
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  assert.match(validateNativeCompliance(dir).join('\n'), /unknown component ghost/)
})

test('a manifest that drops a helper module fails', () => {
  const dir = makeLegalDir()
  const manifestPath = join(dir, 'COMPLIANCE-MANIFEST.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  manifest.helper = manifest.helper.filter((h: { id: string }) => h.id !== 'go-x-sys')
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  assert.match(validateNativeCompliance(dir).join('\n'), /omits helper module golang\.org\/x\/sys/)
})

test('a missing compliance manifest fails', () => {
  const dir = makeLegalDir()
  rmSync(join(dir, 'COMPLIANCE-MANIFEST.json'))
  assert.match(validateNativeCompliance(dir).join('\n'), /compliance manifest is missing/)
})

test('an unparsable manifest fails without throwing', () => {
  const dir = makeLegalDir()
  writeFileSync(join(dir, 'COMPLIANCE-MANIFEST.json'), '{ not json')
  assert.match(validateNativeCompliance(dir).join('\n'), /not valid JSON/)
})

test('an upstream notice table that stops mentioning a component fails', () => {
  const dir = makeLegalDir()
  const tablePath = join(dir, NOTICE_DIR, UPSTREAM_NOTICE_TABLE)
  writeFileSync(tablePath, '# Third-party notices\n\n| libvips | LGPLv3 |\n')
  const problems = validateNativeCompliance(dir).join('\n')
  assert.match(problems, /does not mention glib/)
})

test('a missing notices directory is reported as one directory-level problem', () => {
  const dir = makeLegalDir()
  rmSync(join(dir, NOTICE_DIR), { recursive: true, force: true })
  const problems = validateNativeCompliance(dir)
  const directoryProblems = problems.filter((problem) => /notice directory is missing/.test(problem))
  assert.equal(directoryProblems.length, 1)
})


test('Windows-generated manifest notice paths validate on every host', () => {
  const dir = makeLegalDir()
  const manifestPath = join(dir, 'COMPLIANCE-MANIFEST.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  for (const entry of manifest.components) entry.noticeFile = entry.noticeFile.replace(/\//g, '\\')
  writeFileSync(manifestPath, JSON.stringify(manifest))
  assert.deepEqual(validateNativeCompliance(dir), [])
  manifest.components[0].noticeFile = '..\\outside.txt'
  writeFileSync(manifestPath, JSON.stringify(manifest))
  assert.match(validateNativeCompliance(dir).join('\n'), /unexpected notice path/)
})

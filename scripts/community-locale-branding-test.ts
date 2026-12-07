import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { applyCommunityBrandingToMessages } from '../src/shared/community-branding'
import {
  RETAINED_FLYENV_REFERENCES,
  type RetainedClassification
} from './fixtures/branding-classification'

/**
 * Every shipped locale is rendered through applyCommunityBrandingToMessages, so a
 * community build must not display the upstream product name in a user-visible
 * string unless the string is upstream attribution, an official-service reference,
 * or a technical identifier. Those exceptions live in PRESERVED_PATHS with a reason.
 *
 * Messages are assembled the way scripts/build-language-assets.ts and
 * LanguageRepository assemble them: one namespace per JSON file in the locale dir.
 */
const LANG_DIR = path.resolve('src/lang')

const PRESERVED_PATHS: Record<string, RetainedClassification> = {
  ...RETAINED_FLYENV_REFERENCES,
  // Present only in some translations: English has no FlyEnv reference there, so
  // the English audit cannot classify it.
  'licenses.howToObtain.methods.2.title': 'B'
}

type Leaf = { path: string; value: string }

function collectStringLeaves(node: unknown, prefix: string, out: Leaf[]): void {
  if (node === null || node === undefined) return
  if (typeof node === 'string') {
    out.push({ path: prefix, value: node })
    return
  }
  if (typeof node !== 'object') return
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    collectStringLeaves(value, prefix ? `${prefix}.${key}` : key, out)
  }
}

function shippedLocales(): string[] {
  return fs
    .readdirSync(LANG_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => fs.existsSync(path.join(LANG_DIR, name, 'index.ts')))
    .sort()
}

async function loadLocaleMessages(locale: string): Promise<Record<string, unknown>> {
  const directory = path.join(LANG_DIR, locale)
  const files = fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => entry.name)
    .sort()
  assert.ok(files.length > 20, `${locale} ships too few namespaces (${files.length})`)
  const messages: Record<string, unknown> = {}
  for (const file of files) {
    const raw = fs.readFileSync(path.join(directory, file), 'utf8')
    const value = JSON.parse(raw) as unknown
    assert.ok(
      value && typeof value === 'object' && !Array.isArray(value),
      `${locale}/${file} is not a namespace object`
    )
    messages[file.slice(0, -'.json'.length)] = value
  }
  return messages
}

function placeholders(value: string): string[] {
  return (value.match(/\{[^}]*\}/g) ?? []).sort()
}

const UPSTREAM_NAME = /FlyEnv|flyenv/

test('all shipped locales are discovered', () => {
  const locales = shippedLocales()
  assert.ok(locales.length >= 30, `expected the full shipped locale set, found ${locales.length}`)
  for (const required of ['en', 'de', 'ja', 'zh', 'pt-br', 'zh-hant']) {
    assert.ok(locales.includes(required), `locale ${required} missing`)
  }
})

test('community branding leaves no upstream product name in any shipped locale', async () => {
  const offenders: string[] = []
  for (const locale of shippedLocales()) {
    const messages = await loadLocaleMessages(locale)
    const branded = applyCommunityBrandingToMessages(structuredClone(messages), true)
    const leaves: Leaf[] = []
    collectStringLeaves(branded, '', leaves)
    for (const leaf of leaves) {
      if (!UPSTREAM_NAME.test(leaf.value)) continue
      if (Object.prototype.hasOwnProperty.call(PRESERVED_PATHS, leaf.path)) continue
      offenders.push(`${locale}: ${leaf.path} -> ${leaf.value}`)
    }
  }
  assert.deepEqual(offenders, [], `upstream branding leaked in ${offenders.length} places`)
})

test('preservation list is not stale', async () => {
  const seen = new Set<string>()
  for (const locale of shippedLocales()) {
    const messages = await loadLocaleMessages(locale)
    const leaves: Leaf[] = []
    collectStringLeaves(messages, '', leaves)
    for (const leaf of leaves) {
      if (Object.prototype.hasOwnProperty.call(PRESERVED_PATHS, leaf.path)) seen.add(leaf.path)
    }
  }
  const stale = Object.keys(PRESERVED_PATHS).filter((key) => !seen.has(key))
  assert.deepEqual(stale, [], 'preservation entries match no locale string')
})

test('branding preserves i18n placeholders', async () => {
  for (const locale of shippedLocales()) {
    const messages = await loadLocaleMessages(locale)
    const branded = applyCommunityBrandingToMessages(structuredClone(messages), true) as Record<
      string,
      any
    >
    const sourceLeaves: Leaf[] = []
    const brandedLeaves: Leaf[] = []
    collectStringLeaves(messages, '', sourceLeaves)
    collectStringLeaves(branded, '', brandedLeaves)
    const brandedMap = new Map(brandedLeaves.map((leaf) => [leaf.path, leaf.value]))
    for (const leaf of sourceLeaves) {
      const after = brandedMap.get(leaf.path)
      assert.equal(
        typeof after,
        'string',
        `${locale}: ${leaf.path} lost its string value during branding`
      )
      assert.deepEqual(
        placeholders(after as string),
        placeholders(leaf.value),
        `${locale}: ${leaf.path} placeholder set changed during branding`
      )
    }
  }
})

test('official builds are not rebranded', async () => {
  const messages = await loadLocaleMessages('en')
  const branded = applyCommunityBrandingToMessages(structuredClone(messages), false)
  const leaves: Leaf[] = []
  collectStringLeaves(branded, '', leaves)
  assert.ok(
    leaves.some((leaf) => /FlyEnv/.test(leaf.value)),
    'official build must keep the upstream product name'
  )
})

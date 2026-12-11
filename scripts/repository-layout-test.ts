import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const here = dirname(fileURLToPath(import.meta.url))
const checker = resolve(here, 'check-repository-layout.mjs')

// Fixtures only. This suite never reads or writes the real repository tree.
async function fixture(files: string[] = [], dirs: string[] = []): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'eh-layout-'))
  spawnSync('git', ['init', '-q'], { cwd: root })
  for (const dir of dirs) await mkdir(join(root, dir), { recursive: true })
  for (const file of files) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), 'x')
  }
  return root
}

function run(root: string, args: string[] = []) {
  const result = spawnSync(process.execPath, [checker, '--root', root, ...args], { encoding: 'utf8' })
  return { code: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' }
}

function parse(root: string, args: string[] = ['--json', '--skip-required']) {
  const out = run(root, args)
  let payload: { errors: string[]; warnings: string[] } = { errors: [], warnings: [] }
  try {
    payload = JSON.parse(out.stdout)
  } catch {
    assert.fail(`checker did not return JSON (code ${out.code}): ${out.stderr}`)
  }
  return { ...out, ...payload }
}

test('accepts the approved root set and canonical records', async () => {
  const root = await fixture(
    [
      'package.json',
      'yarn.lock',
      'AGENTS.md',
      'README.md',
      'tsconfig.json',
      '.gitignore',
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
    ],
    ['src', 'scripts', 'test', 'static', 'build', 'plugins', 'configs', 'public', 'patches', 'docs/guide']
  )
  try {
    const result = parse(root, ['--json'])
    assert.deepEqual(result.errors, [])
    assert.equal(result.code, 0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('accepts the git metadata file a linked worktree uses', async () => {
  const root = await fixture(['package.json', 'AGENTS.md'])
  try {
    await rm(join(root, '.git'), { recursive: true, force: true })
    await writeFile(join(root, '.git'), 'gitdir: /elsewhere/.git/worktrees/linked\n')
    const result = parse(root)
    assert.deepEqual(result.errors, [])
    assert.equal(result.code, 0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('fails on an unknown root file and names it', async () => {
  const root = await fixture(['package.json', 'NOTES.md'])
  try {
    const result = parse(root)
    assert.equal(result.code, 1)
    assert.ok(result.errors.some((e) => e.startsWith('NOTES.md')))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('fails on an accidental root folder', async () => {
  const root = await fixture(['package.json'], ['scratchpad'])
  try {
    const result = parse(root)
    assert.equal(result.code, 1)
    assert.ok(result.errors.some((e) => e.startsWith('scratchpad/')))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('refuses the banned residual entries with a destination', async () => {
  const root = await fixture(['package.json', 'DESIGN.md', 'SHA256SUMS.txt', 'screen2.png'], ['project-overlay', 'undefined'])
  try {
    const result = parse(root)
    assert.equal(result.code, 1)
    for (const name of ['project-overlay', 'undefined', 'DESIGN.md', 'SHA256SUMS.txt', 'screen2.png']) {
      assert.ok(
        result.errors.some((e) => e.startsWith(name)),
        `expected an error for ${name}, got ${JSON.stringify(result.errors)}`
      )
    }
    assert.ok(result.errors.some((e) => e.includes('docs/branding/design-system.md')))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('detects a banned directory deeper in the tree', async () => {
  const root = await fixture(['package.json'], ['docs/project-overlay'])
  try {
    const result = parse(root)
    assert.equal(result.code, 1)
    assert.ok(result.errors.some((e) => e.includes('docs/project-overlay')))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('detects a wrong-case root entry', async () => {
  const root = await fixture(['package.json', 'readme.md'])
  try {
    const result = parse(root)
    assert.equal(result.code, 1)
    assert.ok(result.errors.some((e) => e.includes('wrong case')))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('reports a missing canonical record', async () => {
  const root = await fixture(['package.json'])
  try {
    const result = parse(root, ['--json'])
    assert.equal(result.code, 1)
    assert.ok(result.errors.some((e) => e.startsWith('docs/release/final-verdict.md')))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('ignored scratch is a warning, not a violation', async () => {
  const root = await fixture(['package.json', '.gitignore'])
  try {
    await writeFile(join(root, '.gitignore'), 'tmp/\n*.zip\n')
    await mkdir(join(root, 'tmp'))
    await writeFile(join(root, 'EnvHarbor-export.zip'), 'x')
    const result = parse(root)
    assert.equal(result.code, 0)
    assert.equal(result.warnings.length, 1)
    assert.ok(result.warnings[0].startsWith('EnvHarbor-export.zip'))
    assert.ok(!result.warnings.some((w) => w.startsWith('tmp')))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('fails safely when the root does not exist', async () => {
  const missing = join(tmpdir(), `eh-layout-missing-${Date.now()}`)
  assert.equal(existsSync(missing), false)
  const result = run(missing, ['--json'])
  assert.equal(result.code, 2)
  assert.match(result.stderr, /not a directory/)
})

test('rejects an unknown flag instead of guessing', async () => {
  const root = await fixture(['package.json'])
  try {
    const result = run(root, ['--fix'])
    assert.equal(result.code, 2)
    assert.match(result.stderr, /unknown argument/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

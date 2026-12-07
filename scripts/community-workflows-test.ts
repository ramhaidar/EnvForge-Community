/**
 * Structural guard for the release automation. GitHub Actions cannot be executed
 * locally, so this test asserts the properties that make the workflows safe rather
 * than claiming a live dry run.
 *
 * Covered: which files exist, what triggers them, the permission scopes, the secret
 * surface, the approval gate, and the absence of upstream identity.
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { parse } from 'yaml'

const DIR = resolve('.github/workflows')

type Workflow = Record<string, any>

function load(name: string): { text: string; doc: Workflow } {
  const text = readFileSync(resolve(DIR, name), 'utf8')
  return { text, doc: parse(text) as Workflow }
}

function workflowFiles(): string[] {
  return readdirSync(DIR).filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'))
}

test('only the two community workflows exist', () => {
  assert.deepEqual(workflowFiles().sort(), ['community-ci.yml', 'community-release.yml'])
})

test('no workflow can be triggered by a push, a tag, or pull_request_target', () => {
  for (const name of workflowFiles()) {
    const { text, doc } = load(name)
    assert.doesNotMatch(text, /pull_request_target/, `${name} must not use pull_request_target`)
    const triggers = doc.on ?? doc.true
    assert.ok(triggers, `${name} must declare triggers`)
    const keys = Object.keys(triggers)
    assert.ok(!keys.includes('push'), `${name} must not run on push`)
    assert.ok(!keys.includes('release'), `${name} must not run on release events`)
  }
})

test('CI is read-only and never references a secret', () => {
  const { text, doc } = load('community-ci.yml')
  assert.equal(doc.permissions?.contents, 'read')
  assert.doesNotMatch(text, /secrets\./, 'CI must not use repository secrets')
  const triggers = Object.keys(doc.on)
  assert.deepEqual(triggers.sort(), ['pull_request', 'workflow_dispatch'])
})

test('CI verifies the required notices', () => {
  const { text } = load('community-ci.yml')
  for (const file of [
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'docs/release/license-inventory.md',
    'docs/release/sbom.spdx.json'
  ]) {
    assert.match(text, new RegExp(file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  }
})

test('release workflow is manual-only with an explicit owner and legal gate', () => {
  const { text, doc } = load('community-release.yml')
  assert.deepEqual(Object.keys(doc.on), ['workflow_dispatch'])
  const inputs = doc.on.workflow_dispatch.inputs
  assert.ok(inputs.owner_approval, 'owner_approval input is required')
  assert.ok(inputs.legal_clearance, 'legal_clearance input is required')
  assert.match(text, /APPROVED/)

  const guard = doc.jobs.guard
  assert.ok(guard, 'a guard job must exist')
  assert.match(JSON.stringify(guard), /owner_approval/)
  assert.match(JSON.stringify(guard), /legal_clearance/)
})

test('build job has no write scope, no secrets, and no signing identity', () => {
  const { doc } = load('community-release.yml')
  const build = doc.jobs.build
  assert.equal(build.permissions?.contents, 'read')
  const serialised = JSON.stringify(build)
  assert.doesNotMatch(serialised, /secrets\./, 'the build job must not consume secrets')
  assert.doesNotMatch(serialised, /GH_TOKEN|CSC_LINK|SIGNPATH|api-token/)
  assert.deepEqual(build.needs, 'guard')
})

test('publish job is doubly gated and is the only job with write scope', () => {
  const { doc } = load('community-release.yml')
  const publish = doc.jobs.publish
  assert.deepEqual([...publish.needs].sort(), ['build', 'guard'])
  assert.equal(publish.environment, 'release', 'publishing must use a protected environment')
  assert.equal(publish.permissions?.contents, 'write')
  for (const [name, job] of Object.entries<any>(doc.jobs)) {
    if (name === 'publish') continue
    assert.notEqual(job.permissions?.contents, 'write', `${name} must not have write scope`)
  }
})

test('no upstream identity, signing service, or feed remains in automation', () => {
  for (const name of workflowFiles()) {
    const { text } = load(name)
    assert.doesNotMatch(text, /xpf0000/)
    assert.doesNotMatch(text, /phpstudy/)
    assert.doesNotMatch(text, /signpath/i)
    assert.doesNotMatch(text, /FlyEnv-Setup/)
  }
})

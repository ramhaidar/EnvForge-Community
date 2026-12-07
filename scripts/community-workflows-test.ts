/**
 * Structural guard for the release automation. GitHub Actions cannot be executed locally,
 * so this test asserts the properties that make the workflows safe rather than claiming a
 * live dry run.
 *
 * Covered: triggers, permission scopes, the approval gate, pinned actions, toolchain order,
 * the ban on interpolating workflow inputs into shell commands, the required test suites,
 * source/tag identity, artifact validation, publication requirements and the dry-run mode.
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

function triggers(doc: Workflow): Record<string, any> {
  // YAML 1.1 parses the key `on` as the boolean true.
  return (doc.on ?? doc.true) as Record<string, any>
}

function runSteps(doc: Workflow): Array<{ job: string; step: string; script: string }> {
  const out: Array<{ job: string; step: string; script: string }> = []
  for (const [jobName, job] of Object.entries<any>(doc.jobs ?? {})) {
    for (const step of job.steps ?? []) {
      if (typeof step.run === 'string') {
        out.push({ job: jobName, step: step.name ?? '(unnamed)', script: step.run })
      }
    }
  }
  return out
}

function allUses(doc: Workflow): string[] {
  const out: string[] = []
  for (const job of Object.values<any>(doc.jobs ?? {})) {
    for (const step of job.steps ?? []) {
      if (typeof step.uses === 'string') {
        out.push(step.uses)
      }
    }
  }
  return out
}

test('only the two community workflows exist', () => {
  assert.deepEqual(workflowFiles().sort(), ['community-ci.yml', 'community-release.yml'])
})

test('no workflow can be triggered by a push, a tag, or pull_request_target', () => {
  for (const name of workflowFiles()) {
    const { text, doc } = load(name)
    assert.doesNotMatch(text, /pull_request_target/, `${name} must not use pull_request_target`)
    const keys = Object.keys(triggers(doc))
    assert.ok(!keys.includes('push'), `${name} must not run on push`)
    assert.ok(!keys.includes('release'), `${name} must not run on release events`)
    assert.ok(!keys.includes('create'), `${name} must not run on tag creation`)
  }
})

test('every third-party action is pinned to a full commit SHA', () => {
  for (const name of workflowFiles()) {
    const { doc } = load(name)
    for (const use of allUses(doc)) {
      if (use.startsWith('./')) continue
      assert.match(
        use,
        /^[^@\s]+@[0-9a-f]{40}$/,
        `${name}: "${use}" must be pinned to a 40-character commit SHA`
      )
    }
  }
})

test('no workflow input or context is interpolated into a shell command', () => {
  for (const name of workflowFiles()) {
    const { doc } = load(name)
    for (const { job, step, script } of runSteps(doc)) {
      assert.doesNotMatch(
        script,
        /\$\{\{\s*(inputs|needs|github|secrets|env|steps|vars|matrix)\./,
        `${name}: step "${step}" in job ${job} must pass values through env, not interpolation`
      )
    }
  }
})

test('inputs are mapped to environment variables before the shell sees them', () => {
  const { doc } = load('community-release.yml')
  const guard = doc.jobs.guard
  const step = guard.steps.find((s: any) => s.id === 'validate')
  assert.ok(step, 'the input validation step must exist')
  assert.match(step.run, /\$\{INPUT_VERSION\}/)
  for (const key of ['INPUT_VERSION', 'INPUT_MODE', 'INPUT_APPROVAL', 'INPUT_LEGAL']) {
    assert.ok(step.env?.[key], `${key} must be provided through env`)
  }
})

test('the release version is validated against an explicit supported format', () => {
  const { text, doc } = load('community-release.yml')
  assert.match(doc.env.SUPPORTED_VERSION_REGEX, /\\\./)
  assert.match(text, /grep -Eq "\$\{SUPPORTED_VERSION_REGEX\}"/)
})

test('CI is read-only, secret-free, linted and installs from the locked tree', () => {
  const { text, doc } = load('community-ci.yml')
  assert.equal(doc.permissions?.contents, 'read')
  assert.doesNotMatch(text, /secrets\./, 'CI must not use repository secrets')
  assert.deepEqual(Object.keys(triggers(doc)).sort(), ['pull_request', 'workflow_dispatch'])
  assert.match(text, /actionlint/, 'workflows must be linted')
  assert.match(
    text,
    /go install "github\.com\/rhysd\/actionlint\/cmd\/actionlint@v\$\{ACTIONLINT_VERSION\}"/
  )
  assert.match(text, /yarn install --immutable/)
  assert.doesNotMatch(text, /cache: yarn/, 'the yarn cache must not run before yarn exists')
  assert.match(text, /git diff --exit-code -- yarn\.lock/)
})

test('the toolchain is provisioned before Yarn is used', () => {
  const { text, doc } = load('community-release.yml')
  const installIndex = text.indexOf('yarn install --frozen-lockfile')
  const corepackIndex = text.indexOf('corepack enable')
  assert.ok(corepackIndex > 0, 'corepack must be provisioned')
  assert.ok(installIndex > corepackIndex, 'corepack must come before the install')
  assert.match(text, /command -v corepack/, 'a missing corepack must be detected')
  assert.match(
    text,
    /npm install --global corepack@\d/,
    'corepack must be provisioned at a pinned version'
  )
  assert.match(text, /corepack prepare "yarn@\$\{YARN_VERSION\}" --activate/)
  assert.match(doc.env.EXPECTED_ELECTRON, /^39\.8\.10$/)
  assert.match(doc.env.GO_VERSION, /^1\.27\.4$/)
  assert.match(doc.env.NODE_VERSION, /^24$/)
})

test('the build runs every required suite before packaging', () => {
  const { text, doc } = load('community-release.yml')
  const buildSteps = doc.jobs.build.steps.map((s: any) => s.run ?? '').join('\n')
  const required = [
    'yarn test:community',
    'yarn test:plugin-policy',
    'yarn test:community-host-store',
    'yarn test:helper:contract',
    'yarn test:community-branding',
    'yarn test:windows-git-bash',
    'yarn test:windows-helper-path-args',
    'yarn test:redis-process-ownership',
    'yarn test:redis-config-relocation',
    'yarn test:smoke-runtime-root',
    'yarn test:community-plugin-install'
  ]
  for (const suite of required) {
    assert.ok(buildSteps.includes(suite), `${suite} must run before packaging`)
  }
  const firstTest = text.indexOf('yarn test:community\n')
  const buildIndex = text.indexOf('yarn build:win:community')
  assert.ok(firstTest > 0 && buildIndex > firstTest, 'tests must precede the build')
  assert.match(text, /yarn sbom/, 'a fresh SBOM must be generated')
  assert.match(text, /yarn validate:release-artifacts/)
})

test('the source commit and tag identity are established and checked', () => {
  const { text, doc } = load('community-release.yml')
  const identity = doc.jobs.build.steps.find((s: any) => s.id === 'identity')
  assert.ok(identity, 'an identity step must exist')
  assert.match(identity.run, /git rev-parse HEAD/)
  assert.match(identity.run, /refs\/tags\/\$\{tag\}\^\{commit\}/)
  assert.match(identity.run, /does not exist\. Create and push it yourself/)
  assert.match(identity.run, /resolves to/)
  assert.match(text, /source_commit:/, 'the source revision must be recorded in evidence')
  assert.doesNotMatch(text, /git tag\s/, 'the pipeline must never create a tag')
  assert.doesNotMatch(text, /git push/, 'the pipeline must never push')
})

test('release workflow is manual-only with an explicit owner and legal gate', () => {
  const { text, doc } = load('community-release.yml')
  assert.deepEqual(Object.keys(triggers(doc)), ['workflow_dispatch'])
  const inputs = triggers(doc).workflow_dispatch.inputs
  assert.ok(inputs.owner_approval, 'owner_approval input is required')
  assert.ok(inputs.legal_clearance, 'legal_clearance input is required')
  assert.match(text, /APPROVED/)
  assert.match(text, /dry-run must not claim legal_clearance/)
})

test('a dry run exists and cannot publish', () => {
  const { doc } = load('community-release.yml')
  const modes = triggers(doc).workflow_dispatch.inputs.mode.options
  assert.deepEqual(modes, ['validate', 'dry-run', 'publish'])
  const publish = doc.jobs.publish
  assert.equal(publish.if, "needs.guard.outputs.mode == 'publish'")
  const buildScripts = doc.jobs.build.steps.map((s: any) => s.run ?? '').join('\n')
  assert.doesNotMatch(buildScripts, /gh release/, 'the build job must never publish')
})

test('build job has no write scope, no secrets, and no signing identity', () => {
  const { doc } = load('community-release.yml')
  const build = doc.jobs.build
  assert.equal(build.permissions?.contents, 'read')
  const serialised = JSON.stringify(build)
  assert.doesNotMatch(serialised, /secrets\./, 'the build job must not consume secrets')
  assert.doesNotMatch(serialised, /GH_TOKEN|CSC_LINK|SIGNPATH|api-token/)
})

test('publish job is gated, proves the environment protects it, and is the only writer', () => {
  const { doc } = load('community-release.yml')
  const publish = doc.jobs.publish
  assert.deepEqual([...publish.needs].sort(), ['build', 'guard'])
  assert.equal(publish.environment, 'release')
  assert.equal(publish.permissions?.contents, 'write')
  for (const [name, job] of Object.entries<any>(doc.jobs)) {
    if (name === 'publish') continue
    assert.notEqual(job.permissions?.contents, 'write', `${name} must not have write scope`)
  }
  const text = publish.steps.map((s: any) => s.run ?? '').join('\n')
  assert.match(text, /gh api "repos\/\$\{GITHUB_REPOSITORY\}\/environments\/release"/)
  assert.match(text, /required_reviewers/, 'an unprotected environment must fail the job')
  assert.match(
    text,
    /export GH_REPO="\$\{GITHUB_REPOSITORY\}"/,
    'gh must get an explicit repository'
  )
})

test('publication re-verifies checksums and attaches every required asset', () => {
  const { doc } = load('community-release.yml')
  const publish = doc.jobs.publish
  const text = publish.steps.map((s: any) => s.run ?? '').join('\n')
  assert.match(text, /sha256sum -c SHA256SUMS\.txt/, 'checksums must be re-verified')
  for (const asset of [
    'SHA256SUMS.txt',
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'license-inventory.md',
    'sbom.spdx.json',
    'release-evidence.txt',
    'known-issues.md',
    '--notes-file artifacts/RELEASE-NOTES.md',
    'EnvForge-Community-Setup-${RELEASE_VERSION}.exe',
    'EnvForge-Community-Portable-${RELEASE_VERSION}.exe'
  ]) {
    assert.ok(text.includes(asset), `${asset} must be attached to the release`)
  }
  assert.match(text, /--verify-tag/)
})

test('the uploaded artifact set includes the notices, SBOM and evidence', () => {
  const { doc } = load('community-release.yml')
  const upload = doc.jobs.build.steps.find(
    (s: any) => typeof s.uses === 'string' && s.uses.startsWith('actions/upload-artifact@')
  )
  assert.ok(upload, 'the build must upload artifacts')
  const paths = upload.with.path as string
  for (const file of [
    'release-community/*.exe',
    'release-community/SHA256SUMS.txt',
    'release-community/LICENSE',
    'release-community/THIRD_PARTY_NOTICES.md',
    'release-community/license-inventory.md',
    'release-community/sbom.spdx.json',
    'release-community/release-evidence.txt',
    'release-community/RELEASE-NOTES.md'
  ]) {
    assert.ok(paths.includes(file), `${file} must be uploaded`)
  }
  assert.equal(upload.with['if-no-files-found'], 'error')
})

test('no upstream identity, signing service, or feed remains in automation', () => {
  for (const name of workflowFiles()) {
    const { text } = load(name)
    assert.doesNotMatch(text, /xpf0000/)
    assert.doesNotMatch(text, /phpstudy/)
    assert.doesNotMatch(text, /signpath/i)
    assert.doesNotMatch(text, /FlyEnv-Setup/)
    assert.doesNotMatch(text, /one-env\.com/)
  }
})

/**
 * Structural guard for the conventional publication path.
 *
 * GitHub Actions cannot be executed locally, so this test asserts the properties that make
 * the workflow safe rather than claiming a live run: manual-only trigger, a version read from
 * package.json instead of typed by a dispatcher, an immutable tag created at the built commit,
 * one approval gate before any binary exists, one writer, and a publishable set that comes from
 * the format policy rather than from a name list in YAML.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { parse } from 'yaml'

const WORKFLOW = resolve('.github/workflows/community-release.yml')
const text = readFileSync(WORKFLOW, 'utf8')
type Workflow = Record<string, any>
// YAML 1.1 parses the bare `on` key as the boolean true.
const doc = parse(text) as Workflow
const triggers: any = doc?.on ?? (doc as any)?.true
const inputs: Record<string, any> = triggers?.workflow_dispatch?.inputs ?? {}
const jobs: Record<string, any> = doc?.jobs ?? {}
const jobNames = Object.keys(jobs)

const jobText = (name: string): string =>
  (jobs[name]?.steps ?? [])
    .flatMap((step: any) => [step?.run ?? '', step?.uses ?? '', JSON.stringify(step?.with ?? {})])
    .join('\n')

const publishSteps = (): any[] => jobs.publish?.steps ?? []

const stepNamed = (name: string): any => {
  const step = Object.values<any>(jobs)
    .flatMap((job) => job?.steps ?? [])
    .find((candidate) => candidate?.name === name)
  assert.ok(step, `the workflow must hold a step named "${name}"`)
  return step
}

test('the release workflow stays manual only', () => {
  assert.ok(triggers && typeof triggers === 'object', 'the workflow must declare explicit triggers')
  assert.deepEqual(Object.keys(triggers), ['workflow_dispatch'])
})

test('the only modes are validate and publish', () => {
  assert.deepEqual(inputs.mode?.options, ['validate', 'publish'])
  assert.equal(inputs.mode?.default, 'validate')
})

test('the version is an input nowhere: package.json is the only source', () => {
  assert.equal(inputs.version, undefined, 'a dispatcher must not choose the version')
  assert.equal(inputs.candidate_run_id, undefined, 'cross-run promotion inputs are gone')
  assert.equal(inputs.candidate_run_attempt, undefined)
  assert.equal(inputs.candidate_source_commit, undefined)
  assert.equal(inputs.candidate_manifest_sha256, undefined)

  const read = jobText('guard')
  assert.match(read, /node -p "require\('\.\/package\.json'\)\.version"/)
  assert.match(read, /node scripts\/release-version-preflight\.mjs --version "\$\{declared\}"/)
  assert.equal(
    (text.match(/node scripts\/release-version-preflight\.mjs --version/g) ?? []).length,
    2,
    'the guard reads the version and the build re-proves it before installing anything'
  )
})

test('the tag name derives from the validated version', () => {
  // The preflight script emits `tag=v<version>`; nothing may build a tag from an input.
  assert.match(jobText('guard'), /refs\/tags\/\$\{RELEASE_TAG\}/, 'the guard names the tag exactly')
  assert.match(text, /tag=\$\(steps\.version\.outputs\.tag\)|steps\.version\.outputs\.tag/, 'the tag is the preflight output')
  assert.equal(inputs.tag, undefined)
  assert.match(text, /RELEASE_TAG: \$\{\{ needs\.guard\.outputs\.tag \}\}/)
})

test('publish requires an explicit legal clearance and refuses a fabricated one', () => {
  const guard = jobText('guard')
  assert.match(guard, /legal_clearance must be true before a public release/)
  assert.match(guard, /validate must not claim legal_clearance/)
  assert.equal(inputs.legal_clearance?.type, 'boolean')
  assert.equal(inputs.legal_clearance?.default, false, 'clearance must be declared per run, never defaulted on')
})

test('a release is published from master only', () => {
  assert.match(jobText('guard'), /\[ "\$\{GITHUB_REF\}" != "refs\/heads\/master" \]/)
  assert.match(jobText('guard'), /a release is published from master only/)
})

test('a tag that already carries another commit is refused, and a resume at this commit is allowed', () => {
  const guard = jobText('guard')
  // Peeled to a commit so an annotated tag compares correctly.
  assert.match(guard, /git rev-parse -q --verify "refs\/tags\/\$\{RELEASE_TAG\}\^\{commit\}"/)
  assert.match(guard, /if \[ "\$\{tag_commit\}" != "\$\{GITHUB_SHA\}" \]/)
  assert.match(guard, /refusing to release onto a different commit/)
  // A tag left behind by a run that failed after tagging must be publishable, not a rewrite.
  assert.match(guard, /publication may resume/)
  assert.match(guard, /never moves or reuses a release tag/)
  const refuse = stepNamed('Refuse a tag that points at another commit')
  assert.match(String(refuse.if), /steps\.validate\.outputs\.mode == 'publish'/, 'validate never looks for a tag')
})

test('the approval gate runs before any binary is built or uploaded', () => {
  const publish = jobs.publish
  assert.equal(publish.environment, 'release', 'the protected environment gates the whole job')
  assert.deepEqual([...publish.needs].sort(), ['guard'])
  assert.match(String(publish.if), /needs\.guard\.result == 'success'/)
  const steps = publishSteps()
  const verifyIndex = steps.findIndex((s) => String(s.run ?? '').includes('required_reviewers'))
  const installIndex = steps.findIndex((s) => String(s.run ?? '').includes('yarn deps:install'))
  const buildIndex = steps.findIndex((s) => String(s.run ?? '').includes('yarn build:win:community:release'))
  assert.ok(verifyIndex >= 0, 'an unprotected environment must fail the job')
  assert.ok(verifyIndex < installIndex, 'the environment proof precedes the install')
  assert.ok(verifyIndex < buildIndex, 'no binary is built before the gate is proven')
  assert.equal((text.match(/YML_PLACEHOLDER/g) ?? []).length, 0)
})

test('one job writes and it is the only one', () => {
  const writers = jobNames.filter((name) => jobs[name]?.permissions?.contents === 'write')
  assert.deepEqual(writers, ['publish'])
  assert.equal(jobs.guard?.permissions?.contents, 'read')
  assert.equal(doc.permissions?.contents, 'read', 'the workflow default stays read-only')
  assert.equal((text.match(/gh release create/g) ?? []).length, 1, 'exactly one publication point may exist')
  assert.equal(text.includes('--clobber'), false)
})

test('nothing in the run is uploaded as a workflow artifact', () => {
  assert.equal(text.includes('actions/upload-artifact'), false, 'no artifact may hold a binary or the evidence')
  assert.equal(text.includes('actions/download-artifact'), false, 'the bytes never travel between runs')
  assert.equal(/gh api[^\n]*actions\/runs/.test(text), false, 'no cross-run lookup may exist')
})

test('the published bytes are the bytes this run built', () => {
  const identity = stepNamed('Resolve and verify the exact source commit')
  assert.match(String(identity.run), /git rev-parse HEAD/)
  assert.match(String(identity.run), /if \[ "\$\{source_commit\}" != "\$\{GITHUB_SHA\}" \]/)

  const tag = stepNamed('Create the tag at the built commit')
  assert.match(String(tag.run), /git\/refs/)
  assert.match(String(tag.run), /-f sha="\$\{SOURCE_COMMIT\}"/)
  const readback = /created="\$\(gh api "repos\/\$\{GITHUB_REPOSITORY\}\/git\/ref\/tags\/\$\{RELEASE_TAG\}" --jq '\.object\.sha'\)"/
  assert.match(String(tag.run), readback)
  assert.match(String(tag.run), /if \[ "\$\{created\}" != "\$\{SOURCE_COMMIT\}" \]/)
  // A resumed run must not recreate the ref: the POST is skipped when the tag already exists.
  const skipIndex = String(tag.run).indexOf('already exists; leaving it untouched')
  const postIndex = String(tag.run).indexOf('--method POST')
  assert.ok(skipIndex > 0 && postIndex > skipIndex, 'the ref is only created when it is absent')

  const release = stepNamed('Publish the built bytes')
  assert.match(String(release.run), /--target "\$\{SOURCE_COMMIT\}"/)
  assert.match(String(release.run), /--verify-tag/)
})

test('the stage is verified against the format policy before the tag exists', () => {
  const steps = publishSteps()
  const checks = steps
    .map((step, index) => ({ index, run: String(step.run ?? '') }))
    .filter((entry) => entry.run.includes('release-format-policy.mjs --check-stage'))
  assert.equal(checks.length, 2, 'once after assembly and once immediately before the release')
  const tagIndex = steps.findIndex((s) => s.name === 'Create the tag at the built commit')
  const releaseIndex = steps.findIndex((s) => s.name === 'Publish the built bytes')
  assert.ok(checks[0].index < tagIndex, 'the built set is proven before a tag points at it')
  assert.ok(checks[1].index > tagIndex && checks[1].index < releaseIndex, 'and re-proven after tagging')
  for (const check of checks) {
    assert.match(check.run, /--version "\$\{RELEASE_VERSION\}"/)
  }
})

test('the asset set comes from the policy list, never from a wildcard', () => {
  const recheck = stepNamed('Recheck every published byte immediately before the release')
  assert.match(String(recheck.run), /--list-assets --version "\$\{RELEASE_VERSION\}" > upload-list\.txt/)
  assert.match(String(recheck.run), /release-stage\/\$\{name\}/, 'every planned asset must exist on disk')
  assert.match(String(recheck.run), /unsafe asset name/)

  const release = stepNamed('Publish the built bytes')
  assert.doesNotMatch(String(release.run), /\.\/\*|\*\.exe/, 'no wildcard arguments')
  assert.match(String(release.run), /release-stage\/\$\{name\}/, 'the policy list decides the attached set')
  assert.doesNotMatch(String(release.run), /Portable/, 'the held portable stays out')
  assert.doesNotMatch(String(release.run), /\.zip/, 'the blocked extractable zip stays out')
  assert.match(String(release.run), /--notes-file release-stage\/RELEASE-NOTES\.md/)
})

test('a release is never overwritten', () => {
  const release = stepNamed('Publish the built bytes')
  assert.match(String(release.run), /already exists; this pipeline never overwrites or merges assets/)
  assert.match(String(release.run), /export GH_REPO="\$\{GITHUB_REPOSITORY\}"/, 'gh needs an explicit repository')
})

test('the first release can be marked a pre-release', () => {
  assert.equal(inputs.prerelease?.type, 'boolean')
  assert.equal(inputs.prerelease?.default, true, 'the first published release defaults to a pre-release')
  const release = stepNamed('Publish the built bytes')
  assert.match(String(release.run), /if \[ "\$\{PRERELEASE\}" = "true" \]; then/)
  assert.match(String(release.run), /flags\+=\(--prerelease\)/)
  assert.equal(jobs.publish?.env?.PRERELEASE, undefined, 'the flag is a step env, not a job-wide default')
})

test('validate mode builds and then stops', () => {
  const publishing = publishSteps().filter((step) => {
    const run = String(step.run ?? '')
    return run.includes('gh api --method POST') || run.includes('gh release create')
  })
  assert.equal(publishing.length, 2, 'tag creation and release creation are the only publishing steps')
  for (const step of publishing) {
    assert.match(String(step.if), /needs\.guard\.outputs\.mode == 'publish'/, `${step.name} must be publish-only`)
  }
  const recheck = stepNamed('Recheck every published byte immediately before the release')
  assert.match(String(recheck.if), /mode == 'publish'/)
  const evidence = stepNamed('Write release evidence')
  assert.match(String(evidence.run), /absent \(validate mode creates no tag\)/)
})

test('the required evidence still runs in both modes', () => {
  const build = jobText('publish')
  for (const required of [
    'node scripts/check-repository-layout.mjs',
    'node scripts/check-upstream-sync.mjs --verify-git',
    'yarn test:community',
    'yarn test:community-release-artifacts',
    'yarn test:release-tooling',
    'yarn sbom',
    'yarn build:win:community:release',
    'node scripts/release-candidate-stage.mjs',
    'cp LICENSE THIRD_PARTY_NOTICES.md release-community/'
  ]) {
    assert.ok(build.includes(required), `${required} must still run`)
  }
  const evidence = stepNamed('Write release evidence')
  assert.match(String(evidence.run), /yarn\.lock sha256:/)
  assert.match(String(evidence.run), /signed: no/)
})

test('no signing identity, upstream identity or secret is introduced', () => {
  assert.doesNotMatch(text, /secrets\./)
  assert.doesNotMatch(text, /CSC_LINK|SIGNPATH|api-token/)
  assert.doesNotMatch(text, /xpf0000|phpstudy|FlyEnv-Setup|one-env\.com/)
  assert.match(text, /GH_TOKEN: \$\{\{ github\.token \}\}/, 'the job token is the only credential')
})

test('the two pinned toolchain claims are unchanged', () => {
  assert.equal(doc.env?.EXPECTED_ELECTRON, '45.7.0')
  assert.equal(doc.env?.NODE_VERSION, '24')
  assert.equal(doc.env?.GO_VERSION, '1.27.4')
  assert.match(jobText('publish'), /git diff --exit-code -- yarn\.lock/)
})

// The publication run failed here: the documented --list-assets form was parsed pairwise, so the
// flag ate --version and the policy exited 1 after the tag had already been created.
test('the policy CLI accepts the documented --list-assets form', () => {
  const result = spawnSync(
    process.execPath,
    ['scripts/release-format-policy.mjs', '--list-assets', '--version', '4.21.2'],
    { encoding: 'utf8' }
  )
  assert.equal(result.status, 0, result.stderr)
  const names = result.stdout.split('\n').filter(Boolean)
  assert.ok(names.includes('EnvHarbor-Community-Setup-4.21.2.exe'), 'the installer is published')
  assert.ok(names.includes('SHA256SUMS.txt'), 'the checksum list is published')
  assert.ok(!names.some((name) => name.includes('Portable') || name.endsWith('.zip')), 'held and blocked formats stay out')
})

test('the policy CLI still takes a value for --check-stage', () => {
  const result = spawnSync(
    process.execPath,
    ['scripts/release-format-policy.mjs', '--check-stage', 'does-not-exist', '--version', '4.21.2'],
    { encoding: 'utf8' }
  )
  assert.equal(result.status, 1)
  assert.doesNotMatch(result.stderr, /--version must be X\.Y\.Z/, 'the version was parsed alongside a valued flag')
})

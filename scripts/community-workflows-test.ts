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
import { spawnSync } from 'node:child_process'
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
  for (const key of ['INPUT_VERSION', 'INPUT_MODE', 'INPUT_LEGAL']) {
    assert.ok(step.env?.[key], `${key} must be provided through env`)
  }
  assert.equal(step.env?.INPUT_APPROVAL, undefined, 'approval input strings must not be used')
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
  assert.match(text, /yarn deps:install/, 'CI must install through the repository-owned wrapper')
  assert.match(
    text,
    /yarn electron:install/,
    'Electron 42 removed the postinstall download, so CI must provision the runtime binary explicitly'
  )
  assert.doesNotMatch(
    text,
    /(^|\n)\s*yarn install(\s|$)/,
    'a bare yarn install bypasses the Windows linker contribution'
  )
  assert.doesNotMatch(text, /cache: yarn/, 'the yarn cache must not run before yarn exists')
  assert.match(text, /git diff --exit-code -- yarn\.lock/)
})

test('the toolchain is provisioned before Yarn is used', () => {
  const { text, doc } = load('community-release.yml')
  const installIndex = text.indexOf('yarn deps:install')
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
  assert.match(doc.env.EXPECTED_ELECTRON, /^45\.7\.0$/)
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
    'yarn test:redis-windows-start',
    'yarn test:redis-port-collision',
    'yarn test:service-start-diagnostics',
    'yarn test:redis-config-relocation',
    'yarn test:smoke-runtime-root',
    'yarn test:community-plugin-install',
    'yarn test:community-release-artifacts'
  ]
  for (const suite of required) {
    assert.ok(buildSteps.includes(suite), `${suite} must run before packaging`)
  }
  const firstTest = text.indexOf('yarn test:community\n')
  const buildIndex = text.indexOf('yarn build:win:community')
  assert.ok(firstTest > 0 && buildIndex > firstTest, 'tests must precede the build')
  const releaseArtifactTestIndex = text.indexOf('yarn test:community-release-artifacts')
  assert.ok(
    releaseArtifactTestIndex > 0 && buildIndex > releaseArtifactTestIndex,
    'release-artifact tests must precede packaging'
  )
  assert.match(text, /yarn sbom/, 'a fresh SBOM must be generated')
  assert.match(text, /yarn build:win:community:release/)

  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  const aggregate = String(pkg.scripts?.['test:community'] ?? '')
  assert.match(aggregate, /scripts\/image-compress-dialog-test\.ts/)
  assert.match(aggregate, /scripts\/redis-port-collision-test\.ts/)

  const ci = load('community-ci.yml').text
  assert.match(ci, /yarn test:community\b/)
  assert.match(ci, /yarn test:community-release-artifacts\b/)
})

test('the source commit and tag identity are established and checked', () => {
  const { text, doc } = load('community-release.yml')
  const identity = doc.jobs.build.steps.find((s: any) => s.id === 'identity')
  assert.ok(identity, 'an identity step must exist')
  assert.match(identity.run, /git rev-parse HEAD/)
  assert.match(identity.run, /refs\/tags\/\$\{tag\}\^\{commit\}/)
  // Absence is recorded, not fatal: validate and dry-run run before the tag exists, and only
  // the publication job requires the exact tag on the remote.
  assert.match(identity.run, /tag_state="absent"/)
  assert.match(identity.run, /tag_state="verified"/)
  assert.match(text, /The tag \$\{tag\} does not exist on the remote\. This pipeline never creates tags/)
  assert.match(identity.run, /resolves to/)
  assert.match(text, /source_commit:/, 'the source revision must be recorded in evidence')
  assert.doesNotMatch(text, /git tag\s/, 'the pipeline must never create a tag')
  assert.doesNotMatch(text, /git push/, 'the pipeline must never push')
})

test('release workflow is manual-only with a protected environment approval gate before binary upload', () => {
  const { text, doc } = load('community-release.yml')
  assert.deepEqual(Object.keys(triggers(doc)), ['workflow_dispatch'])
  const inputs = triggers(doc).workflow_dispatch.inputs
  assert.equal(inputs.owner_approval, undefined, 'owner_approval input string must not substitute for environment protection')
  assert.ok(inputs.legal_clearance, 'legal_clearance input is required')
  assert.match(text, /validate and dry-run must not claim legal_clearance/)

  const approval = doc.jobs.approval
  assert.ok(approval, 'approval job must exist before build')
  assert.equal(approval.environment, 'release')
  assert.match(approval.if, /needs\.guard\.outputs\.mode == 'promote'/, 'approval must gate promote')
  assert.doesNotMatch(String(approval.if), /publish/, 'no same-run publication mode may exist')
  assert.deepEqual([...doc.jobs.build.needs].sort(), ['guard'])
  assert.match(doc.jobs.build.if, /needs\.guard\.result == 'success'/, 'a failed input guard must prevent the build')
})

test('a dry run exists and cannot publish', () => {
  const { doc } = load('community-release.yml')
  const modes = triggers(doc).workflow_dispatch.inputs.mode.options
  assert.deepEqual(modes, ['validate', 'dry-run', 'promote'])
  assert.equal(doc.jobs.publish, undefined, 'the same-run publish job must not exist')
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

test('promote-publish is gated, proves the environment protects it, and is the only writer', () => {
  const { doc } = load('community-release.yml')
  const publish = doc.jobs['promote-publish']
  assert.deepEqual([...publish.needs].sort(), ['approval', 'guard', 'promote-verify'])
  assert.equal(publish.environment, 'release')
  assert.equal(publish.permissions?.contents, 'write')
  // Promotion is the only write-scoped path; every producer and verifier stays read-only.
  const writers = Object.entries<any>(doc.jobs)
    .filter(([, job]) => job.permissions?.contents === 'write')
    .map(([name]) => name)
    .sort()
  assert.deepEqual(writers, ['promote-publish'])
  for (const name of Object.keys(doc.jobs)) {
    if (name === 'promote-publish') continue
    assert.equal(doc.jobs[name].permissions?.contents, 'read', `${name} must stay read-only`)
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

test('publication re-verifies the reviewed bytes and attaches exactly the planned assets', () => {
  const { doc } = load('community-release.yml')
  const publish = doc.jobs['promote-publish']
  const steps = publish.steps as any[]
  const verifyIndex = steps.findIndex((s) => (s.run ?? '').includes('--verify-plan'))
  const releaseIndex = steps.findIndex((s) => (s.run ?? '').includes('gh release create'))
  assert.ok(verifyIndex >= 0, 'the writer must re-verify the promotion plan itself')
  assert.ok(releaseIndex > verifyIndex, 'the plan and its bytes must be verified before publishing')
  const verifyRun = String(steps[verifyIndex].run)
  assert.match(verifyRun, /--expect-plan-digest "\$\{PLAN_DIGEST\}"/)
  assert.match(verifyRun, /--expect-manifest-sha256 "\$\{CANDIDATE_MANIFEST_SHA256\}"/)
  assert.match(verifyRun, /--expect-commit "\$\{SOURCE_COMMIT\}"/)
  assert.match(verifyRun, /--upload-list-out upload-list\.txt/, 'the publishable set is recomputed')
  const releaseRun = String(steps[releaseIndex].run)
  assert.match(releaseRun, /candidate\/\$\{name\}/, 'the writer attaches the planned names only')
  assert.match(releaseRun, /--verify-tag/)
  assert.match(releaseRun, /already exists; this pipeline never overwrites or merges assets/)
  assert.doesNotMatch(releaseRun, /--clobber/)
})

test('candidate retention and evidence are separate uploads and never include a held format', () => {
  const { doc } = load('community-release.yml')
  const uploads = (doc.jobs.build.steps as any[]).filter(
    (s) => typeof s.uses === 'string' && s.uses.startsWith('actions/upload-artifact@')
  )
  assert.equal(uploads.length, 2, 'the candidate and the evidence are uploaded by different steps')
  const candidate = uploads.find((s) => s.with.name === 'envharbor-windows-unsigned')
  const evidence = uploads.find((s) => s.with.name === 'envharbor-release-evidence')
  assert.ok(candidate, 'the retained candidate upload must exist')
  assert.ok(evidence, 'the text evidence upload must exist')
  assert.match(
    String(candidate.if),
    /needs\.guard\.outputs\.mode == 'dry-run' && steps\.admission\.outputs\.allow_candidate_storage == 'true'/
  )
  assert.match(String(evidence.if), /allow_candidate_storage != 'true' && steps\.admission\.outputs\.allow_evidence == 'true'/)
  const candidatePaths = String(candidate.with.path)
  assert.equal(candidatePaths.trim(), 'release-stage/', 'the staged retained set is uploaded as one directory')
  assert.equal(String(evidence.with.path).trim(), 'release-stage-evidence/', 'the evidence upload is the text stage')

  // No filename list may live in YAML: the stage script derives it from the canonical policy.
  const buildSteps = jobSteps(doc, 'build')
  const stageStep = buildSteps.find((s) => typeof s.run === 'string' && s.run.includes('scripts/release-candidate-stage.mjs'))
  assert.ok(stageStep && stageStep.run, 'the staging step must exist')
  const policyStep = buildSteps.find((s) => typeof s.run === 'string' && s.run.includes('--check-stage'))
  assert.ok(policyStep && policyStep.run, 'the staged set must be checked against the policy')
  assert.match(String(policyStep.run), /--check-stage release-stage/)
  assert.doesNotMatch(String(policyStep.run), /check-directory release-community/, 'the raw build tree is not the distribution set')
  const yaml = readFileSync('.github/workflows/community-release.yml', 'utf8')
  assert.doesNotMatch(candidatePaths, /Portable/, 'the held portable binary must never be retained')
  assert.doesNotMatch(candidatePaths, /\.zip/, 'the blocked extractable zip must never be retained')
  assert.doesNotMatch(String(evidence.with.path), /Portable|\.exe/, 'the evidence upload is text only')
  assert.doesNotMatch(yaml, /candidate\/EnvHarbor-Community-Portable/, 'the held portable is never published')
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

type Step = { name?: string; id?: string; run?: string; uses?: string; if?: string; env?: Record<string, string> }

function jobSteps(doc: Workflow, job: string): Step[] {
  return (doc.jobs[job]?.steps ?? []) as Step[]
}

function indexOfStep(steps: Step[], needle: string): number {
  return steps.findIndex((s) => typeof s.run === 'string' && s.run.includes(needle))
}

function runNodeScript(script: string, args: string[], env: Record<string, string> = {}) {
  return spawnSync(process.execPath, [resolve(script), ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env }
  })
}

test('the requested version is compared with package.json before anything is installed', () => {
  const { doc } = load('community-release.yml')
  const steps = jobSteps(doc, 'build')
  const preflight = indexOfStep(steps, 'release-version-preflight.mjs')
  const install = indexOfStep(steps, 'yarn deps:install')
  assert.ok(preflight >= 0, 'the build must run the version preflight script')
  assert.ok(install >= 0, 'the build must install dependencies')
  assert.ok(preflight < install, 'the version check must run before dependencies are installed')
  assert.ok(preflight < indexOfStep(steps, 'yarn build:win:community'))
  assert.doesNotMatch(steps[preflight].run ?? '', /yarn /, 'the preflight must not need dependencies')
})

test('the preflight rejects a version that differs from package.json', () => {
  const version = JSON.parse(readFileSync('package.json', 'utf8')).version
  const mismatch = runNodeScript('scripts/release-version-preflight.mjs', ['--version', '9.9.9'])
  assert.equal(mismatch.status, 1, 'a mismatched version must fail the run')
  assert.match(mismatch.stdout + mismatch.stderr, /9\.9\.9/)
  assert.match(mismatch.stdout + mismatch.stderr, new RegExp(version.replace(/\./g, '\.')))
  assert.match(mismatch.stdout + mismatch.stderr, /package\.json/)

  const match = runNodeScript('scripts/release-version-preflight.mjs', ['--version', version])
  assert.equal(match.status, 0, 'the declared version must pass')
  assert.match(match.stdout, new RegExp(`version=${version.replace(/\./g, '\.')}`))
  assert.match(match.stdout, new RegExp(`tag=v${version.replace(/\./g, '\.')}`))
})

test('the preflight rejects a malformed version and a missing argument', () => {
  const bad = runNodeScript('scripts/release-version-preflight.mjs', ['--version', '4.21'])
  assert.equal(bad.status, 1)
  const missing = runNodeScript('scripts/release-version-preflight.mjs', [])
  assert.equal(missing.status, 1)
})

test('promotion re-checks the remote tag against the candidate commit before creating the release', () => {
  const { doc } = load('community-release.yml')
  const steps = jobSteps(doc, 'promote-publish')
  const remote = indexOfStep(steps, 'git ls-remote')
  const publish = indexOfStep(steps, 'gh release create')
  assert.ok(remote >= 0, 'the publishing job must read the remote tag')
  assert.ok(publish >= 0)
  assert.ok(remote < publish, 'the remote tag must be verified before publication')
  assert.match(steps[remote].run ?? '', /SOURCE_COMMIT/)
})

test('publication attaches the planned names, never a wildcard', () => {
  const { doc } = load('community-release.yml')
  const steps = jobSteps(doc, 'promote-publish')
  const publish = steps.find((s) => (s.run ?? '').includes('gh release create'))
  assert.ok(publish?.run)
  assert.doesNotMatch(publish.run, /\.\/\*|\*\.exe/, 'no wildcard arguments')
  assert.match(publish.run, /candidate\/\$\{name\}/, 'the reviewed upload list decides the asset set')
  assert.doesNotMatch(publish.run, /EnvHarbor-Community-Portable/, 'the held portable stays out')
})

test('installation uses Yarn Classic frozen-lockfile semantics through the repository wrapper', () => {
  const { text } = load('community-release.yml')
  assert.match(text, /yarn deps:install/, 'the release must install through the repository wrapper')
  assert.match(
    text,
    /yarn electron:install/,
    'Electron 42 removed the postinstall download, so the release must provision the runtime binary explicitly'
  )
  assert.ok(
    text.indexOf('yarn electron:install') > text.indexOf('yarn deps:install'),
    'the runtime binary is provisioned from the installed package after the install'
  )
  assert.doesNotMatch(
    text,
    /(^|\n)\s*yarn install(\s|$)/,
    'a bare yarn install bypasses the Windows linker contribution'
  )
  const wrapper = readFileSync('scripts/install-community-deps.mjs', 'utf8')
  assert.match(wrapper, /INSTALL_ARGS = Object\.freeze\(\['install', '--frozen-lockfile'\]\)/)
  assert.doesNotMatch(wrapper, /--immutable/, '--immutable is a Yarn Berry flag and fails on Classic')
  assert.doesNotMatch(wrapper, /--ignore-scripts/, 'dependency lifecycle scripts must keep running')
})

test('a build-only mode exists and never retains or publishes binaries', () => {
  const { doc } = load('community-release.yml')
  const modes = triggers(doc).workflow_dispatch.inputs.mode.options
  assert.ok(modes.includes('validate'), 'a build-and-validate mode must be selectable')
  const result = runNodeScript('scripts/release-upload-admission.mjs', [], {
    RELEASE_MODE: 'validate',
    REPO_VISIBILITY: 'private'
  })
  assert.equal(result.status, 0)
  assert.match(result.stdout, /allow_candidate_storage=false/)
  assert.match(result.stdout, /allow_evidence=false/)
})

test('retention admission fails closed when visibility is unknown', () => {
  const result = runNodeScript('scripts/release-upload-admission.mjs', [], {
    RELEASE_MODE: 'dry-run',
    REPO_VISIBILITY: 'unknown'
  })
  assert.equal(result.status, 1, 'an unknown visibility must abort the run')
  assert.match(result.stderr, /visibility/, 'the abort must name the visibility it could not read')
  assert.doesNotMatch(result.stdout, /allow_candidate_storage=true/, 'an unknown visibility never retains binaries')
})

test('a public repository never retains binaries; restricted storage does', () => {
  const publicRun = runNodeScript('scripts/release-upload-admission.mjs', [], {
    RELEASE_MODE: 'dry-run',
    REPO_VISIBILITY: 'public'
  })
  assert.equal(publicRun.status, 0, 'a refusal is not a crash')
  assert.match(publicRun.stdout, /allow_candidate_storage=false/)
  assert.match(publicRun.stdout, /allow_evidence=true/, 'the text evidence may still travel')
  assert.match(publicRun.stdout, /candidate_retention_refused/, 'the refusal names the prerequisite')
  assert.doesNotMatch(publicRun.stdout, /allow_candidate_storage=true/)

  for (const visibility of ['private', 'internal']) {
    const restricted = runNodeScript('scripts/release-upload-admission.mjs', [], {
      RELEASE_MODE: 'dry-run',
      REPO_VISIBILITY: visibility
    })
    assert.equal(restricted.status, 0)
    assert.match(restricted.stdout, /allow_candidate_storage=true/)
    assert.match(restricted.stdout, /retained_formats=installer,source-archive,evidence/)
    assert.doesNotMatch(restricted.stdout, /portable-exe/, 'the held portable is never retained')
  }
})

test('retention admission refuses a publication mode and cannot be unlocked by a boolean', () => {
  const publishMode = runNodeScript('scripts/release-upload-admission.mjs', [], {
    RELEASE_MODE: 'publish',
    REPO_VISIBILITY: 'public'
  })
  assert.equal(publishMode.status, 1, 'no same-run publication mode may reach this gate')
  assert.match(publishMode.stderr, /unknown mode/)

  const cleared = runNodeScript('scripts/release-upload-admission.mjs', [], {
    RELEASE_MODE: 'dry-run',
    REPO_VISIBILITY: 'public',
    LEGAL_CLEARANCE: 'true',
    ENV_APPROVAL_GRANTED: 'true'
  })
  assert.match(cleared.stdout, /allow_candidate_storage=false/, 'a clearance claim alone never unlocks a public artifact')
})

test('every run step that expands a shell variable declares a POSIX shell', () => {
  // windows-latest defaults to pwsh, where "${VAR}" is a PowerShell variable and silently
  // becomes an empty string. A step that relies on bash must say so, or its command runs
  // with empty arguments and the guard it implements can never pass.
  const offenders: string[] = []
  for (const name of workflowFiles()) {
    const { doc } = load(name)
    for (const [jobName, job] of Object.entries<any>(doc.jobs ?? {})) {
      const runner = String(job['runs-on'] ?? '')
      const defaultShell = runner.includes('windows') ? 'pwsh' : 'bash'
      for (const step of job.steps ?? []) {
        if (typeof step.run !== 'string') continue
        const withoutExpressions = step.run.replace(/\$\{\{[^}]*\}\}/g, '')
        if (!/\$\{[A-Za-z_]/.test(withoutExpressions)) continue
        const shell = String(step.shell ?? defaultShell)
        if (!shell.startsWith('bash')) {
          offenders.push(`${name}:${jobName}:${step.name ?? '(unnamed)'} (shell=${shell})`)
        }
      }
    }
  }
  assert.deepEqual(offenders, [], `shell variables need bash: ${offenders.join(', ')}`)
})

test('the acceptance totals match the matrix rows and the verdict', () => {
  const matrix = readFileSync('docs/release/release-acceptance-matrix.md', 'utf8')
  const verdict = readFileSync('docs/release/final-verdict.md', 'utf8')
  const vocabulary = ['PASS', 'FAIL', 'NOT RUN', 'BLOCKED', 'ACCEPTED (unsigned)']
  const normalise = (cell: string) => cell.trim().replace(/\*\*/g, '')

  const counted: Record<string, number> = {}
  let total = 0
  for (const line of matrix.split('\n')) {
    if (!line.startsWith('| K') && !/^\| [0-9]/.test(line)) continue
    const cells = line.split('|').map((c) => normalise(c))
    const status = line.startsWith('| K') ? cells[3] : cells[cells.length - 2]
    if (!vocabulary.includes(status)) continue
    counted[status] = (counted[status] ?? 0) + 1
    total += 1
  }

  const block = matrix.split('<!-- totals:start -->')[1]?.split('<!-- totals:end -->')[0] ?? ''
  const declared: Record<string, number> = {}
  let declaredTotal = 0
  for (const line of block.split('\n')) {
    const cells = line.split('|').map((c) => normalise(c))
    const label = cells[1]
    const value = Number(cells[2])
    if (!Number.isFinite(value)) continue
    if (label === 'Total rows') declaredTotal = value
    else if (label) declared[label] = value
  }

  assert.equal(total, declaredTotal, 'the declared total must equal the rows in the matrix')
  for (const status of vocabulary) {
    assert.equal(
      declared[status] ?? 0,
      counted[status] ?? 0,
      `the declared ${status} count must equal the rows in the matrix`
    )
  }

  const quoted = verdict.match(
    /(\d+) rows — (\d+) PASS, (\d+) NOT RUN, (\d+) BLOCKED, (\d+) ACCEPTED, (\d+) FAIL/
  )
  assert.ok(quoted, 'the verdict must quote the matrix totals')
  const [, rows, pass, notRun, blocked, accepted, fail] = quoted!.map(Number)
  assert.equal(rows, declaredTotal, 'the verdict row count must match the matrix')
  assert.equal(pass, declared.PASS ?? 0, 'the verdict PASS count must match the matrix')
  assert.equal(notRun, declared['NOT RUN'] ?? 0, 'the verdict NOT RUN count must match the matrix')
  assert.equal(blocked, declared.BLOCKED ?? 0, 'the verdict BLOCKED count must match the matrix')
  assert.equal(
    accepted,
    declared['ACCEPTED (unsigned)'] ?? 0,
    'the verdict ACCEPTED count must match the matrix'
  )
  assert.equal(fail, declared.FAIL ?? 0, 'the verdict FAIL count must match the matrix')

  // The summary is part of the same handoff, so it must not drift from the matrix.
  const summary = readFileSync('docs/release/qualification/qualification-summary.md', 'utf8')
  const section = summary.split('## Final gate counts')[1]?.split(/\n## /)[0] ?? ''
  assert.ok(section, 'the qualification summary must carry a gate-count block')
  const summaryTotals: Record<string, number> = {}
  let summaryTotal = 0
  for (const line of section.split('\n')) {
    const cells = line.split('|').map((c) => normalise(c))
    if (cells.length < 4) continue
    const label = cells[1]
    const value = Number(cells[2])
    if (!label || !Number.isFinite(value)) continue
    if (label === 'Total rows') summaryTotal = value
    else if (vocabulary.includes(label)) summaryTotals[label] = value
  }
  assert.equal(summaryTotal, declaredTotal, 'the summary row count must match the matrix')
  for (const status of vocabulary) {
    assert.equal(
      summaryTotals[status] ?? 0,
      declared[status] ?? 0,
      `the summary ${status} count must match the matrix`
    )
  }
})

const NATIVE_SOURCE = 'EnvHarbor-Community-native-source-8.18.7.tar.gz'
const LIBVIPS_SOURCE = 'EnvHarbor-Community-libvips-8.18.7-source.tar.gz'

test('the release workflow invokes the canonical full-release command, not binary-only packaging', () => {
  const { doc } = load('community-release.yml')
  const steps = doc.jobs.build.steps as any[]
  const build = steps.find((s) => s.run === 'yarn build:win:community:release')
  assert.ok(build, 'clean runners must execute the full-release command')
  assert.equal(build.if, undefined)
  assert.ok(!steps.some((s) => s.run === 'yarn build:win:community'))
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  assert.equal(pkg.scripts['build:win:community:release'], 'node scripts/run-community-release.mjs')
  assert.match(pkg.scripts['test:community'], /community-full-release-test\.mjs/)
})

test('the canonical command provisions, captures locked Rust source, and assembles before building', () => {
  const runner = readFileSync('scripts/run-community-release.mjs', 'utf8')
  const provision = runner.indexOf("tsx('provision-native-source.ts'")
  const capture = runner.indexOf("tsx('capture-rust-vendor.ts'")
  const prepare = runner.indexOf("tsx('prepare-native-source.ts'")
  const build = runner.indexOf("['scripts/run-community-build.mjs']")
  const validate = runner.indexOf("tsx('community-release-artifacts.ts'")
  assert.ok(provision >= 0 && provision < capture && capture < prepare && prepare < build && build < validate)
  assert.match(runner, /'rustup', \['toolchain', 'install', RUST_CAPTURE_TOOLCHAIN/)
  assert.match(runner, /'--offline'/)
  assert.match(runner, /'--no-provision'/)
  assert.match(runner, /--rust-vendor=/)
  assert.match(runner, /--cargo-lock=/)
  assert.match(runner, /--toolchain=/)
  assert.match(runner, /mkdtempSync/)
})

test('Rust capture uses the locked dependency graph and checks reviewed identity', () => {
  const capture = readFileSync('scripts/capture-rust-vendor.ts', 'utf8')
  assert.match(capture, /'vendor', '--locked'/)
  assert.match(capture, /trustedSourcePin/)
  assert.match(capture, /rustLockSha256/)
  assert.match(capture, /rustCrateCount/)
  assert.match(capture, /sha256File\(sourceLock\) !== lockHash/)
})

test('the native corresponding-source bundle is checksummed and staged', () => {
  const { doc } = load('community-release.yml')
  const buildSteps = jobSteps(doc, 'build')
  const checksumStep = buildSteps.find(
    (s) => s.name === 'Record the complete build checksums (internal, includes held formats)'
  )
  assert.ok(checksumStep && checksumStep.run, 'the internal complete checksum step must exist')
  assert.ok(
    String(checksumStep.run).includes(NATIVE_SOURCE),
    'the native source bundle must be covered by the internal SHA256SUMS.txt'
  )

  const stageStep = buildSteps.find(
    (s) => typeof s.run === 'string' && s.run.includes('scripts/release-candidate-stage.mjs')
  )
  assert.ok(stageStep && stageStep.run, 'the retained stage must be assembled from the policy')
  assert.match(String(stageStep.run), /--source release-community/)
  assert.match(String(stageStep.run), /--stage release-stage/)

  const upload = buildSteps.find(
    (s) => typeof s.uses === 'string' && s.uses.startsWith('actions/upload-artifact@')
  )
  assert.ok(upload, 'the build must upload artifacts')
  const uploadPath = String((upload as { with?: { path?: string } }).with?.path).trim()
  assert.equal(
    uploadPath,
    'release-stage/',
    'the upload set is the assembled stage, not a filename list in YAML'
  )
})

test('the native corresponding-source bundle is required by the policy and published', () => {
  const { doc } = load('community-release.yml')
  const policy = readFileSync('scripts/release-format-policy.mjs', 'utf8')
  assert.ok(policy.includes(NATIVE_SOURCE), 'the policy must require the native source bundle')
  assert.ok(policy.includes(LIBVIPS_SOURCE), 'the policy must require the libvips source bundle')
  const publish = doc.jobs['promote-publish']
  const releaseStep = (publish.steps as any[]).find((s) => (s.run ?? '').includes('gh release create'))
  assert.ok(releaseStep, 'the release step must exist')
  assert.ok(
    String(releaseStep.run).includes('candidate/${name}'),
    'the native source bundle is attached through the reviewed upload list'
  )
  assert.ok(
    !String(releaseStep.run).includes('RELEASE_VERSION}-Portable'),
    'the held portable binary is never attached'
  )
})

test('every yarn script invoked by a workflow exists in package.json', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  const scripts = pkg.scripts ?? {}
  const missing: string[] = []
  for (const name of workflowFiles()) {
    for (const [, invoked] of load(name).text.matchAll(/^\s*-?\s*yarn\s+([a-z0-9][a-z0-9:_-]*)/gm))
      if (invoked.includes(':') && !(invoked in scripts)) missing.push(`${name}: ${invoked}`)
  }
  assert.deepEqual(missing, [], 'a workflow step would fail with "Command not found"')
})

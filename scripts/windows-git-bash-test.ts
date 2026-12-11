import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import {
  installGitBashIntegration,
  syncShellDirectories
} from '../src/fork/module/Tool.win/GitBashIntegration'

const root = await mkdtemp(join(tmpdir(), "FlyEnv Git Bash [路径] ' $ "))
const scriptContent = await readFile(
  new URL('../static/sh/Windows/fly-env.sh', import.meta.url),
  'utf8'
)
const shellQuote = (text: string) => `'${text.replaceAll("'", "'\\''")}'`
try {
  const home = join(root, 'home')
  const bin = join(root, 'bin')
  const scriptPath = join(bin, 'fly-env.sh')
  await mkdir(home)
  assert.equal(await installGitBashIntegration(home, scriptPath, scriptContent), 'updated')
  const bashrc = await readFile(join(home, '.bashrc'), 'utf8')
  assert.match(bashrc, /FlyEnv Git Bash integration/)
  assert.match(await readFile(join(home, '.bash_profile'), 'utf8'), /FlyEnv Git Bash integration/)
  assert.equal(await installGitBashIntegration(home, scriptPath, scriptContent), 'unchanged')
  assert.equal(await readFile(join(home, '.bashrc'), 'utf8'), bashrc)
  assert.equal(await installGitBashIntegration(home, scriptPath, scriptContent + '\n'), 'updated')

  const profileHome = join(root, 'profile-home')
  await mkdir(profileHome)
  const customProfile = 'export FLYENV_LOGIN_SENTINEL=preserved\n'
  await writeFile(join(profileHome, '.profile'), customProfile)
  await installGitBashIntegration(profileHome, scriptPath, scriptContent)
  assert.ok((await readFile(join(profileHome, '.profile'), 'utf8')).startsWith(customProfile))
  assert.equal(existsSync(join(profileHome, '.bash_profile')), false)

  const brokenHome = join(root, 'broken-home')
  await mkdir(brokenHome)
  await writeFile(join(brokenHome, '.bashrc'), '# preserve my configuration\n')
  const brokenProfile =
    '# <<< FlyEnv Git Bash integration <<<\n# >>> FlyEnv Git Bash integration >>>\n'
  await writeFile(join(brokenHome, '.bash_profile'), brokenProfile)
  await assert.rejects(installGitBashIntegration(brokenHome, scriptPath, scriptContent), /invalid/)
  assert.equal(await readFile(join(brokenHome, '.bashrc'), 'utf8'), '# preserve my configuration\n')
  assert.equal(await readFile(join(brokenHome, '.bash_profile'), 'utf8'), brokenProfile)

  const failedSync = join(root, 'failed-sync')
  await mkdir(join(failedSync, '.flyenv-bash.dir'), { recursive: true })
  const partial = await syncShellDirectories(failedSync, ['C:/Projects/Allowed'])
  assert.equal(partial.status, 'degraded')
  assert.match(partial.warnings[0], /Git Bash directory sync failed/)
  assert.deepEqual(JSON.parse(await readFile(join(failedSync, '.flyenv.dir'), 'utf8')), [
    'C:/Projects/Allowed'
  ])
  const requiredFailure = join(root, 'required-failure')
  await mkdir(join(requiredFailure, '.flyenv.dir'), { recursive: true })
  await assert.rejects(syncShellDirectories(requiredFailure, ['C:/Projects/Allowed']))
  assert.equal(existsSync(join(requiredFailure, '.flyenv-bash.dir')), false)
  const candidateSync = await syncShellDirectories(bin, ['C:/Valid', 'C:/Invalid\nC:/NotAllowed'])
  assert.equal(candidateSync.status, 'degraded')
  assert.deepEqual(JSON.parse(await readFile(join(bin, '.flyenv.dir'), 'utf8')), ['C:/Valid'])
  assert.equal(await readFile(join(bin, '.flyenv-bash.dir'), 'utf8'), 'C:/Valid\n')

  let bash = process.env.GIT_BASH_TEST_BIN
  if (!bash && process.platform === 'win32') {
    const candidates = execFileSync('where.exe', ['git'], { encoding: 'utf8', windowsHide: true })
      .trim()
      .split(/\r?\n/)
      .map((git) => resolve(dirname(git), '../bin/bash.exe'))
    bash = candidates.find(existsSync)
  }
  if (bash) {
    const bashRun = (
      args: string[],
      options: { cwd?: string; input?: string; home?: string } = {}
    ) =>
      execFileSync(bash!, args, {
        cwd: options.cwd ?? root,
        input: options.input,
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: 20000,
        windowsHide: true,
        env: {
          ...process.env,
          HOME: options.home ?? home,
          CHERE_INVOKING: '1',
          HISTFILE: '/dev/null'
        }
      })
    // The product canonicalises every entry with `cygpath -aml` before injecting it, so an
    // expectation built from the raw spelling is not comparable when the parent is a short
    // name (8.3 alias) or when the spelling differs in case only.
    const unixPath = (path: string) =>
      bashRun([
        '--noprofile',
        '--norc',
        '-c',
        'cygpath -u "$(cygpath -aml "$1")"',
        'bash',
        path
      ]).trim()
    const projectA = join(root, 'ProjectA')
    const projectB = join(root, 'ProjectB')
    const projectV = join(root, 'ProjectVariant')
    const projectS = join(root, 'ProjectShort')
    const outside = join(root, 'Outside')
    const runtimeA = join(root, 'RuntimeA')
    const runtimeB = join(root, 'RuntimeB')
    const runtimeC = join(root, 'RuntimeC')
    const runtimeLiteral = join(root, 'Runtime $(touch INJECTION) `literal`')
    await Promise.all(
      [
        projectA,
        projectB,
        projectV,
        projectS,
        outside,
        runtimeA,
        join(runtimeA, 'bin'),
        join(runtimeA, 'sbin'),
        runtimeB,
        runtimeC,
        runtimeLiteral
      ].map((path) => mkdir(path, { recursive: true }))
    )
    // Each sentinel reports the directory it actually runs from, so precedence is proven by
    // execution and filesystem identity instead of by string equality.
    const runtimeSentinel = [
      '#!/usr/bin/env bash',
      'cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P',
      'exit 0',
      ''
    ].join('\n')
    for (const path of [runtimeA, join(runtimeA, 'bin'), join(runtimeA, 'sbin'), runtimeB, runtimeC]) {
      await writeFile(join(path, 'flyenv-test-runtime'), runtimeSentinel, {
        mode: 0o755
      })
    }
    const envLine = (paths: string[]) =>
      `$env:PATH = '${(paths.join(';') + ';').replaceAll("'", "''")}' + $env:PATH #FlyEnv-ID-test`
    const projectAPaths = [runtimeA, join(runtimeA, 'bin'), join(runtimeA, 'sbin')]
    await writeFile(join(projectA, '.flyenv'), envLine(projectAPaths))
    await writeFile(join(projectB, '.flyenv'), envLine([runtimeB]))
    // Same directories as ProjectA, spelled with a different case.
    await writeFile(
      join(projectV, '.flyenv'),
      envLine(projectAPaths.map((path) => path.replace('RuntimeA', 'RUNTIMEA')))
    )
    // The hosted runner's temp parent is an 8.3 short name (RUNNER~1), so the alias root is
    // exercised there; a host without 8.3 aliases records the limitation instead.
    const shortRoot = bashRun([
      '--noprofile',
      '--norc',
      '-c',
      'cygpath -w -s "$1"',
      'bash',
      root
    ]).trim()
    const aliasRoot = shortRoot.toLowerCase() === root.toLowerCase() ? null : shortRoot
    if (aliasRoot) {
      await writeFile(
        join(projectS, '.flyenv'),
        envLine(projectAPaths.map((path) => aliasRoot + path.slice(root.length)))
      )
    }
    await syncShellDirectories(bin, [
      join(root, 'Missing'),
      projectA,
      projectB,
      projectV,
      ...(aliasRoot ? [aliasRoot + projectS.slice(root.length)] : [])
    ])
    const a = unixPath(projectA)
    const b = unixPath(projectB)
    const v = unixPath(projectV)
    const other = unixPath(outside)
    const dirA = unixPath(runtimeA)
    const dirB = unixPath(runtimeB)
    const dirC = unixPath(runtimeC)
    const expectedA = dirA + '/flyenv-test-runtime'
    const spellingCheck = [
      `cd ${shellQuote(v)}; flyenv_autoload`,
      `assert_runtime 'non-canonical spelling not canonicalised' ${shellQuote(dirA)}`,
      'saved_path="$PATH"',
      `PATH="${dirC}:$PATH"`,
      `assert_runtime 'precedence order ignored' ${shellQuote(dirC)}`,
      'PATH="$saved_path"',
      `cd ${shellQuote(other)}; flyenv_autoload`,
      aliasRoot
        ? `cd ${shellQuote(unixPath(projectS))}; flyenv_autoload`
        : "printf 'Short-name alias case: this host exposes no 8.3 alias for the fixture root\n'",
      ...(aliasRoot ? [`assert_runtime 'short-name alias root' ${shellQuote(dirA)}`] : []),
      `cd ${shellQuote(a)}; flyenv_autoload`
    ].join('\n')
    const testScript = join(root, 'runtime-test.sh')
    await writeFile(
      testScript,
      `
fail() { printf 'FAIL: %s\\n' "$1" >&2; exit 1; }
assert_runtime() {
  local label="$1" expected="$2" exe dir
  exe=$(command -v flyenv-test-runtime) || fail "$label: runtime not resolved"
  dir=$(cd "$(dirname "$exe")" && pwd -P) || fail "$label: runtime directory unavailable"
  [[ "$dir" == "$(cd "$expected" && pwd -P)" ]] || fail "$label: resolved $dir but expected $expected"
  [[ "$(flyenv-test-runtime)" == "$dir" ]] || fail "$label: executed binary reported $dir"
}
cd() { builtin cd "$@"; }
original_cd=$(declare -f cd)
PROMPT_COMMAND=': keep-existing-handler'
source ${shellQuote(unixPath(join(home, '.bashrc')))}
[[ "$(declare -f cd)" == "$original_cd" ]] || fail 'cd function overwritten'
[[ "\${PROMPT_COMMAND[0]}" == ': keep-existing-handler' ]] || fail 'prompt handler lost'
[[ \${#PROMPT_COMMAND[@]} == 2 ]] || fail 'missing prompt hook'
baseline="$PATH:${unixPath(join(runtimeA, 'sbin'))}:"
PATH="$baseline"
cd ${shellQuote(a)}; flyenv_autoload
assert_runtime 'reversed PATH priority' ${shellQuote(dirA)}
loaded_path="$PATH"
flyenv_autoload; cd .; flyenv_autoload
[[ "$PATH" == "$loaded_path" ]] || fail 'repeated PATH growth'
source ${shellQuote(unixPath(join(home, '.bashrc')))}
[[ \${#PROMPT_COMMAND[@]} == 2 && "$PATH" == "$loaded_path" ]] || fail 'duplicate source changed state'
cd ${shellQuote(b)}; flyenv_autoload
assert_runtime 'project B not active' ${shellQuote(dirB)}
[[ "$PATH" == ${shellQuote(unixPath(runtimeB))}:"$baseline" ]] || fail 'old injected paths remain or original PATH changed'
cd ${shellQuote(a.replace('ProjectA', 'projecta'))}; flyenv_autoload
assert_runtime 'case variant did not load A' ${shellQuote(dirA)}
${spellingCheck}
PATH="/external-tool:$PATH"
cd ${shellQuote(other)}; flyenv_autoload
[[ "$PATH" == "/external-tool:$baseline" ]] || fail 'external PATH edit or trailing entry lost'
PATH="$baseline"
cd ${shellQuote(a)}; flyenv_autoload
printf '' > ${shellQuote(unixPath(join(bin, '.flyenv-bash.dir')))}
flyenv_autoload
[[ "$PATH" == "$baseline" ]] || fail 'revoked directory still active'
printf '%s\\n' ${shellQuote(projectA)} > ${shellQuote(unixPath(join(bin, '.flyenv-bash.dir')))}
printf '%s\\n' ${shellQuote(envLine([join(root, 'MissingRuntime'), runtimeLiteral]))} > .flyenv
flyenv_autoload
[[ "$PATH" == ${shellQuote(unixPath(runtimeLiteral))}:* ]] || fail 'valid sibling skipped after missing runtime'
[[ ! -e INJECTION ]] || fail 'project file executed shell code'
printf '%s\\n' ${shellQuote(`$env:PATH = "${runtimeB};" + $env:PATH #FlyEnv-ID-legacy`)} > .flyenv
flyenv_autoload
assert_runtime 'legacy double-quoted paths not loaded' ${shellQuote(dirB)}
printf '%s\\n' ${shellQuote(envLine([runtimeA]))} ${shellQuote(envLine([runtimeB]))} > .flyenv
flyenv_autoload
assert_runtime 'assignment order differs from PowerShell' ${shellQuote(dirB)}
printf '%s\\n' ${shellQuote(envLine([runtimeA]))} > .flyenv
flyenv_autoload
assert_runtime 'changed project file not reloaded' ${shellQuote(dirA)}
false
flyenv_autoload
[[ $? == 1 ]] || fail 'prompt handler overwrote exit status'
cd ${shellQuote(other)}; flyenv_autoload
[[ "$PATH" == "$baseline" ]] || fail 'leaving project did not restore PATH'
printf 'Git Bash runtime checks passed\\n'
`
    )
    assert.match(
      bashRun(['--noprofile', '--norc', unixPath(testScript)], { cwd: outside }),
      /runtime checks passed/
    )

    await syncShellDirectories(bin, [projectA, projectB])
    for (const loginHome of [home, profileHome]) {
      const output = bashRun(
        [
          '--login',
          '-c',
          'type flyenv_autoload >/dev/null && printf "HOOK_READY=%s\\n" "$FLYENV_LOGIN_SENTINEL"'
        ],
        { home: loginHome }
      )
      assert.match(output, /HOOK_READY=/)
      if (loginHome === profileHome) assert.match(output, /HOOK_READY=preserved/)
    }
    const interactive = bashRun(
      ['--noprofile', '--rcfile', unixPath(join(home, '.bashrc')), '-i'],
      {
        cwd: outside,
        input: `cd ${shellQuote(a)}\nprintf 'ACTIVE=%s\\n' "$(command -v flyenv-test-runtime)"\ncd ${shellQuote(other)}\ncommand -v flyenv-test-runtime || printf 'RESTORED\\n'\nexit\n`
      }
    )
    assert.ok(interactive.includes(`ACTIVE=${expectedA}`))
    assert.match(interactive, /RESTORED/)
    console.log(
      'Real Git Bash: PATH order and execution identity, canonical spelling, cleanup, case, source idempotence, safe parsing, login and interactive hooks passed'
    )
  } else {
    console.log('Native Git Bash checks skipped: set GIT_BASH_TEST_BIN to run them')
  }
} finally {
  assert.ok(resolve(root).startsWith(resolve(tmpdir()) + sep) && root.includes('FlyEnv Git Bash ['))
  await rm(root, { recursive: true, force: true })
}
console.log(
  'Git Bash profile creation, preservation, repeat initialization and failure boundaries passed'
)

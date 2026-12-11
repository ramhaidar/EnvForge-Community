/**
 * Regression cover for the repository-owned Windows dependency installation wrapper.
 *
 * The Windows linker defect this guards is real: `@xpf0000/node-window-manager` compiles
 * C++/WinRT code whose `WINRT_IMPL_*` shims need `WindowsApp.lib`, and its binding.gyp does
 * not link it. Without the wrapper's LINK contribution the addon fails with LNK2001. These
 * tests assert the environment construction, not a live compiler run; the compiled addon is
 * covered separately by native-compliance and the qualification build.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { parse as parseYaml } from 'yaml'
import {
  INSTALL_ARGS,
  RECURSION_ENV,
  WINDOWS_APP_LIB,
  appendWindowsAppLib,
  buildInstallInvocation,
  buildVcvarsCommand,
  findOnPath,
  locateVcvars,
  parseEnvDump,
  planInstall,
  resolveWindowsAppLib,
  resolveYarnLauncher,
  runDepsInstall,
  vcvarsCandidates
} from './install-community-deps.mjs'

const SDK_LIB = 'C:\\Program Files (x86)\\Windows Kits\\10\\Lib\\10.0.26100.0\\um\\x64'
const VC_LIB = 'C:\\BuildTools\\VC\\Tools\\MSVC\\14.51.36231\\lib\\x64'
const VC_SPECTRE_LIB = 'C:\\BuildTools\\VC\\Tools\\MSVC\\14.51.36231\\lib\\spectre\\x64'
const VS_DIR = 'D:\\BuildTools'
const VCVARS = path.win32.join(VS_DIR, 'VC', 'Auxiliary', 'Build', 'vcvars64.bat')

function winExports(exports: Record<string, string>) {
  return <T,>(candidate: string): boolean => Object.prototype.hasOwnProperty.call(exports, candidate)
}

test('the linker contribution is appended to an absent or empty LINK', () => {
  assert.equal(appendWindowsAppLib(undefined), WINDOWS_APP_LIB)
  assert.equal(appendWindowsAppLib(''), WINDOWS_APP_LIB)
  assert.equal(appendWindowsAppLib('   '), WINDOWS_APP_LIB)
})

test('an existing LINK value is preserved verbatim', () => {
  const existing = '/LIBPATH:"C:\\Program Files\\SDK" legacy.lib'
  assert.equal(appendWindowsAppLib(existing), `${existing} ${WINDOWS_APP_LIB}`)
})

test('WindowsApp.lib is never appended twice', () => {
  const variants = [
    '"C:\\Program Files (x86)\\Windows Kits\\10\\Lib\\10.0.26100.0\\um\\x64\\WindowsApp.lib"',
    'WindowsApp.lib',
    'windowsapp.lib',
    'legacy.lib WindowsApp.lib'
  ]
  for (const link of variants) {
    assert.equal(appendWindowsAppLib(link), link, `duplicate appended to: ${link}`)
  }
})

test('the developer-command environment dump is parsed without losing equals signs', () => {
  const dump = [
    'INCLUDE=C:\\include;C:\\include2',
    '=C:=C:\\work',
    'Path=C:\\Windows;=quirk',
    'noequals',
    'LINK=',
    ''
  ].join('\r\n')
  assert.deepEqual(parseEnvDump(dump), {
    INCLUDE: 'C:\\include;C:\\include2',
    Path: 'C:\\Windows;=quirk',
    LINK: ''
  })
})

test('WindowsApp.lib is resolved from a LIB directory containing spaces', () => {
  const env = { LIB: `C:\\elsewhere;${SDK_LIB}` }
  const existsSync = winExports({ [path.win32.join(SDK_LIB, WINDOWS_APP_LIB)]: SDK_LIB })
  assert.equal(resolveWindowsAppLib(env, { existsSync }), path.win32.join(SDK_LIB, WINDOWS_APP_LIB))
})

test('WindowsApp.lib is resolved from the Windows SDK layout when LIB is not populated', () => {
  const env = {
    WindowsSdkDir: 'C:\\Program Files (x86)\\Windows Kits\\10\\',
    WindowsSDKVersion: '10.0.26100.0\\'
  }
  const resolved = path.win32.join(SDK_LIB, WINDOWS_APP_LIB)
  const existsSync = winExports({ [resolved]: SDK_LIB })
  assert.equal(resolveWindowsAppLib(env, { existsSync }), resolved)
})

test('an explicit WindowsApp.lib override wins and a missing library is reported', () => {
  const override = 'E:\\sdk\\WindowsApp.lib'
  const existsSync = winExports({ [override]: override })
  assert.equal(resolveWindowsAppLib({ ENVHARBOR_WINDOWS_APP_LIB: override }, { existsSync }), override)
  // The EnvForge name still works as a deprecated alias, but the EnvHarbor name wins.
  assert.equal(resolveWindowsAppLib({ ENVFORGE_WINDOWS_APP_LIB: override }, { existsSync }), override)
  assert.equal(
    resolveWindowsAppLib(
      {
        ENVFORGE_WINDOWS_APP_LIB: 'E:\\stale\\WindowsApp.lib',
        ENVHARBOR_WINDOWS_APP_LIB: override
      },
      { existsSync }
    ),
    override
  )
  assert.equal(resolveWindowsAppLib({ LIB: SDK_LIB }, { existsSync: () => false }), null)
})

test('an already initialized developer environment is reused without probing Visual Studio', () => {
  const env = {
    VSCMD_VER: '14.51.36231',
    INCLUDE: 'C:\\include',
    LIB: `${VC_LIB};${SDK_LIB}`,
    LINK: 'legacy.lib'
  }
  const plan = planInstall({
    platform: 'win32',
    arch: 'x64',
    env,
    existsSync: winExports({
      [path.win32.join(SDK_LIB, WINDOWS_APP_LIB)]: SDK_LIB,
      [VC_SPECTRE_LIB]: VC_SPECTRE_LIB
    }),
    locateDevEnv: () => {
      throw new Error('Visual Studio must not be probed when the environment is initialized')
    },
    captureDevEnv: () => {
      throw new Error('vcvars64.bat must not run when the environment is initialized')
    }
  })
  assert.equal(plan.env.LINK, `legacy.lib ${WINDOWS_APP_LIB}`)
  assert.equal(env.LINK, 'legacy.lib', 'the caller environment must not be mutated')
  assert.match(plan.notes.join('\n'), /already initialized/i)
})

test('a partial shell with INCLUDE and LIB but no VSCMD_VER is not trusted', () => {
  // Build 19 §0.19.1: this host shell had INCLUDE and LIB exported but no VSCMD_VER.
  // Trusting it skipped vcvars, node-gyp reported an unknown Visual Studio version and
  // the install failed. The wrapper must initialize the environment instead.
  const captured: string[] = []
  const plan = planInstall({
    platform: 'win32',
    arch: 'x64',
    env: { INCLUDE: 'C:\\include', LIB: `${VC_LIB};${SDK_LIB}`, VSINSTALLDIR: VS_DIR },
    existsSync: winExports({
      [VCVARS]: VCVARS,
      [path.win32.join(SDK_LIB, WINDOWS_APP_LIB)]: SDK_LIB,
      [VC_SPECTRE_LIB]: VC_SPECTRE_LIB
    }),
    locateDevEnv: ({
      env,
      existsSync
    }: {
      env: Record<string, string | undefined>
      existsSync: (candidate: string) => boolean
    }) => locateVcvars({ env, existsSync }),
    captureDevEnv: (vcvarsPath: string) => {
      captured.push(vcvarsPath)
      return {
        VSCMD_VER: '14.51.36231',
        INCLUDE: 'C:\\include',
        LIB: `${VC_LIB};${SDK_LIB}`
      }
    }
  })
  assert.deepEqual(captured, [VCVARS], 'the partial shell must be initialized through vcvars')
  assert.equal(plan.env.VSCMD_VER, '14.51.36231')
  assert.equal(plan.env.LINK, WINDOWS_APP_LIB)
})

test('the developer-environment check accepts mixed case and rejects incoherent evidence', () => {
  assert.match(
    planInstall({
      platform: 'win32',
      arch: 'x64',
      env: { vscmd_ver: '14.51.36231', include: 'C:\\include', lib: `${VC_LIB};${SDK_LIB}` },
      existsSync: winExports({
        [path.win32.join(SDK_LIB, WINDOWS_APP_LIB)]: SDK_LIB,
        [VC_SPECTRE_LIB]: VC_SPECTRE_LIB
      }),
      locateDevEnv: () => {
        throw new Error('Visual Studio must not be probed for a complete environment')
      },
      captureDevEnv: () => {
        throw new Error('vcvars64.bat must not run for a complete environment')
      }
    }).notes.join('\n'),
    /already initialized/i
  )

  const partials = [
    { VSCMD_VER: '14.51.36231', LIB: `${VC_LIB};${SDK_LIB}` },
    { VSCMD_VER: '14.51.36231', INCLUDE: 'C:\\include' },
    { INCLUDE: 'C:\\include', LIB: `${VC_LIB};${SDK_LIB}` },
    { VSCMD_VER: 'unknown', INCLUDE: 'C:\\include', LIB: `${VC_LIB};${SDK_LIB}` }
  ]
  for (const partial of partials) {
    let probed = 0
    planInstall({
      platform: 'win32',
      arch: 'x64',
      env: { ...partial, VSINSTALLDIR: VS_DIR },
      existsSync: winExports({
        [VCVARS]: VCVARS,
        [path.win32.join(SDK_LIB, WINDOWS_APP_LIB)]: SDK_LIB,
        [VC_SPECTRE_LIB]: VC_SPECTRE_LIB
      }),
      locateDevEnv: ({
        env,
        existsSync
      }: {
        env: Record<string, string | undefined>
        existsSync: (candidate: string) => boolean
      }) => {
        probed++
        return locateVcvars({ env, existsSync })
      },
      captureDevEnv: () => ({
        VSCMD_VER: '14.51.36231',
        INCLUDE: 'C:\\include',
        LIB: `${VC_LIB};${SDK_LIB}`
      })
    })
    assert.equal(probed, 1, `${JSON.stringify(partial)} must be initialized, not trusted`)
  }
})

test('the explicit Build Tools location is initialized through its vcvars64.bat', () => {
  const captured: string[] = []
  const plan = planInstall({
    platform: 'win32',
    arch: 'x64',
    env: { ENVHARBOR_VS_INSTALL_DIR: VS_DIR },
    existsSync: winExports({
      [VCVARS]: VCVARS,
      [path.win32.join(SDK_LIB, WINDOWS_APP_LIB)]: SDK_LIB,
      [VC_SPECTRE_LIB]: VC_SPECTRE_LIB
    }),
    locateDevEnv: ({ env, existsSync }) => locateVcvars({ env, existsSync }),
    captureDevEnv: (vcvarsPath) => {
      captured.push(vcvarsPath)
      return {
        VSCMD_VER: '14.51.36231',
        INCLUDE: 'C:\\include',
        LIB: `${VC_LIB};${SDK_LIB}`,
        WindowsSdkDir: 'C:\\Kits\\10\\'
      }
    }
  })
  assert.deepEqual(captured, [VCVARS])
  assert.equal(plan.env.INCLUDE, 'C:\\include')
  assert.equal(plan.env.LINK, WINDOWS_APP_LIB)
  assert.match(plan.notes.join('\n'), /vcvars64\.bat/)
})

test('a developer-command invocation quotes a path containing spaces', () => {
  assert.equal(
    buildVcvarsCommand(VCVARS),
    `call "${VCVARS}" >nul 2>&1 && set`
  )
  assert.ok(vcvarsCandidates({ ProgramFiles: 'C:\\Program Files' }).some((p) => p.includes(' ')))
})

test('a missing Visual Studio Build Tools installation is an actionable failure', () => {
  assert.throws(
    () =>
      planInstall({
        platform: 'win32',
        arch: 'x64',
        env: {},
        existsSync: () => false,
        locateDevEnv: () => null
      }),
    (error: Error) =>
      /Visual Studio Build Tools/.test(error.message) &&
      /C\+\+/.test(error.message) &&
      /ENVHARBOR_VS_INSTALL_DIR/.test(error.message)
  )
})

test('a missing WindowsApp.lib is an actionable failure', () => {
  assert.throws(
    () =>
      planInstall({
        platform: 'win32',
        arch: 'x64',
        env: { VSCMD_VER: '14.51.36231', INCLUDE: 'C:\\include', LIB: 'C:\\lib' },
        existsSync: () => false
      }),
    (error: Error) => /Windows SDK/.test(error.message) && /WindowsApp\.lib/.test(error.message)
  )
})

test('a missing Spectre-mitigated library set is an actionable failure', () => {
  assert.throws(
    () =>
      planInstall({
        platform: 'win32',
        arch: 'x64',
        env: { VSCMD_VER: '14.51.36231', INCLUDE: 'C:\\include', LIB: `${VC_LIB};${SDK_LIB}` },
        existsSync: winExports({ [path.win32.join(SDK_LIB, WINDOWS_APP_LIB)]: SDK_LIB })
      }),
    (error: Error) =>
      /Spectre-mitigated/.test(error.message) &&
      /Microsoft\.VisualStudio\.Component\.VC\.Runtimes\.x86\.x64\.Spectre/.test(error.message) &&
      /node-pty/.test(error.message)
  )
})

test('the install plan enforces the frozen lockfile and keeps lifecycle scripts enabled', () => {
  const plan = planInstall({
    platform: 'win32',
    arch: 'x64',
    env: { VSCMD_VER: '14.51.36231', INCLUDE: 'C:\\include', LIB: `${VC_LIB};${SDK_LIB}` },
    existsSync: winExports({
      [path.win32.join(SDK_LIB, WINDOWS_APP_LIB)]: SDK_LIB,
      [VC_SPECTRE_LIB]: VC_SPECTRE_LIB
    })
  })
  assert.deepEqual(plan.args, ['install', '--frozen-lockfile'])
  assert.deepEqual(INSTALL_ARGS, ['install', '--frozen-lockfile'])
  assert.ok(!plan.args.includes('--ignore-scripts'), 'lifecycle scripts must run')
  assert.ok(!plan.args.includes('--immutable'), '--immutable is Yarn Berry only')
})

test('the Yarn launcher is resolved from PATH with PATHEXT precedence and a Corepack fallback', () => {
  const yarnDir = 'C:\\Program Files\\nodejs'
  const exists = winExports({ [path.win32.join(yarnDir, 'yarn.cmd')]: yarnDir })
  assert.equal(
    resolveYarnLauncher({ platform: 'win32', env: { PATH: `C:\\missing;${yarnDir}` }, existsSync: exists }),
    path.win32.join(yarnDir, 'yarn.cmd')
  )
  const corepackOnly = winExports({ 'C:\\nodejs\\corepack.cmd': 'C:\\nodejs' })
  assert.equal(
    resolveYarnLauncher({ platform: 'win32', env: { PATH: 'C:\\nodejs' }, existsSync: corepackOnly }),
    'C:\\nodejs\\corepack.cmd'
  )
  assert.equal(resolveYarnLauncher({ platform: 'win32', env: { PATH: 'C:\\none' }, existsSync: () => false }), null)
  assert.equal(
    findOnPath('yarn', { platform: 'linux', env: { PATH: '/usr/bin' }, existsSync: (p: string) => p === '/usr/bin/yarn' }),
    '/usr/bin/yarn'
  )
})

test('a PowerShell-launched process exposes Path, not PATH, and still resolves Yarn', () => {
  const yarnDir = 'C:\\Program Files\\nodejs'
  const exists = winExports({ [path.win32.join(yarnDir, 'yarn.cmd')]: yarnDir })
  assert.equal(
    resolveYarnLauncher({ platform: 'win32', env: { Path: yarnDir }, existsSync: exists }),
    path.win32.join(yarnDir, 'yarn.cmd'),
    'Windows environment names are case-insensitive, so Path must be read as PATH'
  )
})

test('an install launched from PowerShell installs with the case-corrected environment', () => {
  const yarnDir = 'C:\\Program Files\\nodejs'
  const seen: Array<{ command: string; env: Record<string, string | undefined> }> = []
  const result = runDepsInstall({
    platform: 'win32',
    arch: 'x64',
    env: { Path: yarnDir, Vscmd_Ver: '14.51.36231', Include: 'C:\\include', Lib: 'C:\\vc\\lib\\x64', Existing: 'kept' },
    existsSync: () => true,
    spawnSync: (command: string, _args: string[], options: { env: Record<string, string | undefined> }) => {
      seen.push({ command, env: options.env })
      return { status: 0 }
    },
    log: () => {}
  })
  assert.equal(result.status, 0)
  assert.ok(
    seen[0].command.toLowerCase().startsWith(yarnDir.toLowerCase()),
    `the launcher must be found through Path: ${seen[0].command}`
  )
  assert.equal(seen[0].env.LINK, WINDOWS_APP_LIB)
  assert.equal(seen[0].env.Existing, 'kept')
  assert.ok(
    !Object.keys(seen[0].env).some((key) => key !== 'LIB' && key.toUpperCase() === 'LIB'),
    'the child environment must carry a single LIB spelling'
  )
})

test('a .cmd launcher is spawned through cmd.exe with a quoted path', () => {
  const invocation = buildInstallInvocation(
    'C:\\Program Files\\nodejs\\yarn.cmd',
    ['install', '--frozen-lockfile'],
    { platform: 'win32', env: { ComSpec: 'C:\\Windows\\system32\\cmd.exe' } }
  )
  assert.equal(invocation.command, 'C:\\Windows\\system32\\cmd.exe')
  assert.deepEqual(invocation.args.slice(0, 3), ['/d', '/s', '/c'])
  assert.equal(
    invocation.args[3],
    '""C:\\Program Files\\nodejs\\yarn.cmd" install --frozen-lockfile"'
  )
  assert.equal(invocation.verbatim, true)
})

test('a Corepack shim is invoked as corepack yarn and executables are spawned directly', () => {
  const corepack = buildInstallInvocation('C:\\nodejs\\corepack.cmd', ['install', '--frozen-lockfile'], {
    platform: 'win32',
    env: { ComSpec: 'cmd.exe' }
  })
  assert.equal(corepack.args[3], '""C:\\nodejs\\corepack.cmd" yarn install --frozen-lockfile"')

  const exe = buildInstallInvocation('C:\\nodejs\\yarn.exe', ['install', '--frozen-lockfile'], { platform: 'win32' })
  assert.deepEqual(exe, { command: 'C:\\nodejs\\yarn.exe', args: ['install', '--frozen-lockfile'], verbatim: false })

  const posix = buildInstallInvocation('/usr/local/bin/yarn', ['install', '--frozen-lockfile'], { platform: 'linux' })
  assert.deepEqual(posix, { command: '/usr/local/bin/yarn', args: ['install', '--frozen-lockfile'], verbatim: false })
})

test('a missing Yarn launcher is an actionable failure', () => {
  assert.throws(
    () =>
      runDepsInstall({
        platform: 'linux',
        arch: 'x64',
        env: { PATH: '' },
        existsSync: () => false,
        spawnSync: () => {
          throw new Error('must not spawn without a launcher')
        }
      }),
    (error: Error) => /Yarn was not found/.test(error.message) && /corepack enable/.test(error.message)
  )
})

test('non-Windows behaviour is unchanged and never touches LINK', () => {
  const env = { LINK: 'legacy.lib' }
  const plan = planInstall({
    platform: 'linux',
    arch: 'x64',
    env,
    existsSync: () => false,
    locateDevEnv: () => {
      throw new Error('Visual Studio must not be probed off Windows')
    },
    captureDevEnv: () => {
      throw new Error('vcvars64.bat must not run off Windows')
    }
  })
  assert.equal(plan.env.LINK, 'legacy.lib')
  assert.deepEqual(plan.args, ['install', '--frozen-lockfile'])
})

test('the child install receives the computed environment and propagates its exit code', () => {
  type SpawnCall = {
    command: string
    args: string[]
    options: { stdio?: unknown; env: Record<string, string | undefined> }
  }
  const seen: SpawnCall[] = []
  const ok = runDepsInstall({
    platform: 'win32',
    arch: 'x64',
    env: {
      VSCMD_VER: '14.51.36231',
      INCLUDE: 'C:\\include',
      LIB: `${VC_LIB};${SDK_LIB}`,
      EXISTING: 'kept'
    },
    existsSync: () => true,
    yarnLauncher: 'C:\\nodejs\\yarn.exe',
    spawnSync: (command: string, args: string[], options: SpawnCall['options']) => {
      seen.push({ command, args, options })
      return { status: 0 }
    },
    log: () => {}
  })
  assert.equal(ok.status, 0)
  assert.equal(seen.length, 1)
  assert.equal(seen[0].command, 'C:\\nodejs\\yarn.exe')
  assert.deepEqual(seen[0].args, ['install', '--frozen-lockfile'])
  assert.equal(seen[0].options.stdio, 'inherit')
  assert.equal(seen[0].options.env.LINK, WINDOWS_APP_LIB)
  assert.equal(seen[0].options.env.EXISTING, 'kept', 'existing variables must be preserved')
  assert.equal(seen[0].options.env[RECURSION_ENV], '1')

  const failed = runDepsInstall({
    platform: 'linux',
    arch: 'x64',
    env: {},
    yarnLauncher: 'yarn',
    spawnSync: () => ({ status: 7 }),
    log: () => {}
  })
  assert.equal(failed.status, 7, 'the real child exit code must reach the caller')

  const killed = runDepsInstall({
    platform: 'linux',
    arch: 'x64',
    env: {},
    yarnLauncher: 'yarn',
    spawnSync: () => ({ status: null, signal: 'SIGTERM' }),
    log: () => {}
  })
  assert.equal(killed.status, 1, 'a signal-terminated child must not look like success')
})

test('re-entering the wrapper through a package.json lifecycle is refused, not looped', () => {
  assert.throws(
    () =>
      runDepsInstall({
        platform: 'linux',
        arch: 'x64',
        env: { [RECURSION_ENV]: '1' },
        spawnSync: () => {
          throw new Error('must not spawn on recursion')
        }
      }),
    /recurs/i
  )
})

test('a failing spawn result is surfaced instead of treated as success', () => {
  assert.throws(
    () =>
      runDepsInstall({
        platform: 'linux',
        arch: 'x64',
        env: {},
        yarnLauncher: 'yarn',
        spawnSync: () => ({ error: new Error('spawn yarn ENOENT') }),
        log: () => {}
      }),
    /ENOENT/
  )
})

test('both community workflows install through the repository-owned procedure', () => {
  for (const name of ['community-ci.yml', 'community-release.yml']) {
    type WorkflowStep = { run?: unknown }
    type WorkflowDoc = { jobs?: Record<string, { steps?: WorkflowStep[] }> }
    const doc = parseYaml(readFileSync(path.join('.github', 'workflows', name), 'utf8')) as WorkflowDoc
    const scripts: string[] = []
    for (const job of Object.values(doc.jobs ?? {})) {
      for (const step of job.steps ?? []) {
        if (typeof step.run === 'string') scripts.push(step.run)
      }
    }
    const joined = scripts.join('\n')
    assert.match(joined, /yarn deps:install/, `${name} must install through the wrapper`)
    assert.doesNotMatch(
      joined,
      /(^|\n)\s*yarn install(\s|$)/,
      `${name} must not bypass the wrapper with a bare yarn install`
    )
    const installIndex = joined.indexOf('yarn deps:install')
    const buildIndex = joined.indexOf('yarn build:win:community')
    if (buildIndex >= 0) {
      assert.ok(installIndex < buildIndex, `${name} must install before the build`)
    }
  }

  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  assert.equal(pkg.scripts['deps:install'], 'node scripts/install-community-deps.mjs')
})

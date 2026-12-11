/**
 * Repository-owned dependency installation.
 *
 * Yarn Classic cannot pass linker configuration to the native modules it compiles, and
 * `@xpf0000/node-window-manager` omits `WindowsApp.lib` from its binding.gyp even though its
 * C++/WinRT shims (`WINRT_IMPL_RoGetActivationFactory`, `WINRT_IMPL_RoOriginateLanguageException`)
 * need it. The addon therefore fails with LNK2001 on a clean Windows install. This wrapper
 * computes the linker contribution for the install child process only: it never edits
 * node_modules, the lockfile, the package-manager cache or the user's environment.
 */
import { spawnSync } from 'node:child_process'
import { existsSync as fsExistsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const WINDOWS_APP_LIB = 'WindowsApp.lib'
export const INSTALL_ARGS = Object.freeze(['install', '--frozen-lockfile'])
export const RECURSION_ENV = 'ENVHARBOR_DEPS_INSTALL_ACTIVE'
export const VS_INSTALL_DIR_ENV = 'ENVHARBOR_VS_INSTALL_DIR'
export const WINDOWS_APP_LIB_ENV = 'ENVHARBOR_WINDOWS_APP_LIB'
/** EnvForge-era names, still honoured when the EnvHarbor name is unset. */
export const LEGACY_ENV_ALIASES = Object.freeze({
  [RECURSION_ENV]: 'ENVFORGE_DEPS_INSTALL_ACTIVE',
  [VS_INSTALL_DIR_ENV]: 'ENVFORGE_VS_INSTALL_DIR',
  [WINDOWS_APP_LIB_ENV]: 'ENVFORGE_WINDOWS_APP_LIB'
})

/** Reads an EnvHarbor setting, falling back to its deprecated EnvForge alias only when blank. */
export function readEnv(env, name) {
  const primary = getEnv(env, name)
  if (primary !== undefined && String(primary).trim() !== '') return primary
  const legacy = LEGACY_ENV_ALIASES[name]
  return legacy ? getEnv(env, legacy) : primary
}

export class DepsInstallError extends Error {
  constructor(message) {
    super(message)
    this.name = 'DepsInstallError'
  }
}

/** Append WindowsApp.lib unless an equivalent entry (name or full path) is already present. */
export function appendWindowsAppLib(link) {
  const value = typeof link === 'string' ? link : ''
  if (!value.trim()) return WINDOWS_APP_LIB
  // Quoted paths split on whitespace, so compare basenames of the unquoted tokens instead.
  const present = value
    .replace(/["']/g, '')
    .trim()
    .split(/\s+/)
    .some((token) => path.win32.basename(token).toLowerCase() === WINDOWS_APP_LIB.toLowerCase())
  return present ? value : `${value.trimEnd()} ${WINDOWS_APP_LIB}`
}

/** Parse the output of `cmd /c set` (one KEY=VALUE per line). */
export function parseEnvDump(stdout) {
  const env = {}
  for (const rawLine of String(stdout ?? '').split(/\r?\n/)) {
    const line = rawLine.replace(/\r$/, '')
    const separator = line.indexOf('=')
    if (separator <= 0) continue
    const key = line.slice(0, separator)
    // `set` also lists per-drive current directories as `=C:=C:\path`; the empty key is not a variable.
    if (!key) continue
    env[key] = line.slice(separator + 1)
  }
  return env
}

/**
 * Windows environment names are case-insensitive, but a plain object copied from `process.env`
 * (`{ ...process.env }`) or parsed from `cmd /c set` is not: a PowerShell- or cmd-launched
 * process spells the variable `Path`, so `env.PATH` would be undefined there.
 */
export function getEnv(env, name) {
  if (!env) return undefined
  const direct = env[name]
  if (direct !== undefined) return direct
  const wanted = String(name).toUpperCase()
  for (const key of Object.keys(env)) {
    if (key.toUpperCase() === wanted) return env[key]
  }
  return undefined
}

/** Write a variable under one canonical spelling and drop any case-variant duplicate. */
export function setEnv(env, name, value) {
  const wanted = String(name).toUpperCase()
  for (const key of Object.keys(env)) {
    if (key !== name && key.toUpperCase() === wanted) delete env[key]
  }
  env[name] = value
  return env
}

function libDirectories(env) {
  return String(getEnv(env, 'LIB') ?? '')
    .split(';')
    .map((entry) => entry.trim())
    .filter(Boolean)
}

/** Candidate Spectre-mitigated MSVC library directories for the x64 toolset. */
export function spectreLibCandidates(env) {
  const candidates = []
  const toolsInstallDir = getEnv(env, 'VCToolsInstallDir')
  if (toolsInstallDir) {
    candidates.push(path.win32.join(toolsInstallDir, 'lib', 'spectre', 'x64'))
  }
  for (const directory of libDirectories(env)) {
    if (/[\\/]lib[\\/]x64$/i.test(directory)) {
      candidates.push(directory.replace(/[\\/]lib[\\/]x64$/i, '\\lib\\spectre\\x64'))
    }
  }
  return [...new Set(candidates)]
}

/** node-pty sets `SpectreMitigation` in its binding.gyp, so its source build needs these libs. */
export function resolveSpectreLibs(env, { existsSync = fsExistsSync } = {}) {
  return spectreLibCandidates(env).find((candidate) => existsSync(candidate)) ?? null
}

/** Locate the x64 Windows Runtime umbrella import library. */
export function resolveWindowsAppLib(env, { existsSync = fsExistsSync } = {}) {
  const override = readEnv(env, WINDOWS_APP_LIB_ENV)
  if (override && existsSync(override)) return override

  const candidates = []
  for (const directory of libDirectories(env)) {
    candidates.push(path.win32.join(directory, WINDOWS_APP_LIB))
  }
  const sdkDir = getEnv(env, 'WindowsSdkDir')
  if (sdkDir) {
    const versions = []
    const sdkVersion = getEnv(env, 'WindowsSDKVersion')
    if (sdkVersion) versions.push(sdkVersion)
    versions.push('')
    for (const version of versions) {
      const base = version ? [sdkDir, 'Lib', version] : [sdkDir, 'Lib']
      candidates.push(path.win32.join(...base, 'um', 'x64', WINDOWS_APP_LIB))
    }
  }
  return candidates.find((candidate) => existsSync(candidate)) ?? null
}

/** A developer command prompt has already exported the compiler, SDK search paths and VSCMD_VER. */
export function isDeveloperEnvironment(env) {
  const include = String(getEnv(env, 'INCLUDE') ?? '').trim()
  const lib = String(getEnv(env, 'LIB') ?? '').trim()
  // node-gyp keys its Visual Studio discovery on VSCMD_VER. A shell that exports only
  // INCLUDE and LIB can be a partial leftover environment (build 19 section 0.19.1),
  // and trusting it skipped vcvars, so node-gyp reported an unknown Visual Studio
  // version and the install failed. All three must be coherent to reuse a shell.
  const vscmd = String(getEnv(env, 'VSCMD_VER') ?? '').trim()
  return Boolean(include && lib && /\d/.test(vscmd))
}

/** Candidate vcvars64.bat locations, explicit configuration first. */
export function vcvarsCandidates(env) {
  const candidates = []
  const fromInstallRoot = (root) => {
    if (root) candidates.push(path.win32.join(root, 'VC', 'Auxiliary', 'Build', 'vcvars64.bat'))
  }
  fromInstallRoot(readEnv(env, VS_INSTALL_DIR_ENV))
  fromInstallRoot(getEnv(env, 'VSINSTALLDIR'))
  const vcInstallDir = getEnv(env, 'VCINSTALLDIR')
  if (vcInstallDir) {
    candidates.push(path.win32.join(vcInstallDir, 'Auxiliary', 'Build', 'vcvars64.bat'))
  }
  for (const root of [getEnv(env, 'ProgramFiles'), getEnv(env, 'ProgramFiles(x86)')]) {
    if (!root) continue
    for (const year of ['2026', '2022', '2019']) {
      for (const edition of ['Enterprise', 'Professional', 'Community', 'BuildTools']) {
        fromInstallRoot(path.win32.join(root, 'Microsoft Visual Studio', year, edition))
      }
    }
  }
  return candidates
}

/** Query vswhere for installations carrying the C++ x64 build tools (used as a last resort). */
export function queryVswhere({ env = process.env, spawn = spawnSync } = {}) {
  const programFilesX86 = getEnv(env, 'ProgramFiles(x86)') ?? 'C:\\Program Files (x86)'
  const vswhere = path.win32.join(programFilesX86, 'Microsoft Visual Studio', 'Installer', 'vswhere.exe')
  if (!fsExistsSync(vswhere)) return []
  const result = spawn(
    vswhere,
    [
      '-latest',
      '-products',
      '*',
      '-requires',
      'Microsoft.VisualStudio.Component.VC.Tools.x86.x64',
      '-property',
      'installationPath'
    ],
    { encoding: 'utf8', env }
  )
  if (result.error || result.status !== 0) return []
  return String(result.stdout ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export function locateVcvars({ env = process.env, existsSync = fsExistsSync, findInstalls = queryVswhere } = {}) {
  const direct = vcvarsCandidates(env).find((candidate) => existsSync(candidate))
  if (direct) return direct
  for (const installation of findInstalls({ env })) {
    const candidate = path.win32.join(installation, 'VC', 'Auxiliary', 'Build', 'vcvars64.bat')
    if (existsSync(candidate)) return candidate
  }
  return null
}

/** The developer command prompt command that prints the resulting environment. */
export function buildVcvarsCommand(vcvarsPath) {
  return `call "${vcvarsPath}" >nul 2>&1 && set`
}

export function captureDevEnv(vcvarsPath, { env = process.env, spawn = spawnSync } = {}) {
  const command = getEnv(env, 'ComSpec') || getEnv(env, 'COMSPEC') || 'cmd.exe'
  const result = spawn(command, ['/d', '/s', '/c', buildVcvarsCommand(vcvarsPath)], {
    encoding: 'utf8',
    env,
    windowsVerbatimArguments: true
  })
  if (result.error) throw new DepsInstallError(`Could not run ${vcvarsPath}: ${result.error.message}`)
  if (result.status !== 0) {
    throw new DepsInstallError(`${vcvarsPath} failed (exit ${result.status ?? 'unknown'}); the C++ build environment could not be initialized`)
  }
  const captured = parseEnvDump(result.stdout)
  if (!isDeveloperEnvironment({ ...env, ...captured })) {
    throw new DepsInstallError(`${vcvarsPath} did not export INCLUDE, LIB and VSCMD_VER; the C++ build environment is incomplete`)
  }
  return captured
}

function ensureLibDirectory(lib, directory) {
  if (!lib || !String(lib).trim()) return directory
  const entries = String(lib).split(';').map((entry) => entry.trim())
  const present = entries.some((entry) => path.win32.normalize(entry).toLowerCase() === path.win32.normalize(directory).toLowerCase())
  return present ? lib : `${directory};${lib}`
}

function missingBuildToolsMessage() {
  return [
    'Visual Studio Build Tools with the C++ build tools workload is required to compile Windows native dependencies,',
    'but no vcvars64.bat was found. Install "Desktop development with C++" (MSVC v143/v145 + Windows 10/11 SDK),',
    `or set ${VS_INSTALL_DIR_ENV} to an installation directory that contains VC\\Auxiliary\\Build\\vcvars64.bat,`,
    'then rerun: yarn deps:install'
  ].join(' ')
}

function missingWindowsAppLibMessage(env) {
  return [
    'The Windows SDK in use does not provide WindowsApp.lib, which @xpf0000/node-window-manager needs to resolve',
    'its C++/WinRT shims. Install a Windows 10/11 SDK (10.0.26100.0 or newer) through the Visual Studio installer,',
    `or set ${WINDOWS_APP_LIB_ENV} to an existing WindowsApp.lib path.`,
    `LIB=${getEnv(env, 'LIB') ?? '(unset)'}`
  ].join(' ')
}

function missingSpectreLibsMessage(env) {
  const checked = spectreLibCandidates(env)
  return [
    'The MSVC toolset has no Spectre-mitigated libraries, which node-pty requires (its binding.gyp sets SpectreMitigation).',
    'Install the "MSVC v143/v145 - C++ x64/x86 Spectre-mitigated libs" component from the Visual Studio Installer',
    '(component id Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre), then rerun: yarn deps:install.',
    `Checked: ${checked.length ? checked.join(', ') : '(no MSVC x64 lib directory in LIB)'}`
  ].join(' ')
}

function missingYarnMessage() {
  return [
    'Yarn was not found on PATH, so dependencies cannot be installed.',
    'Provision it with "corepack enable" (the workflows also run "corepack prepare yarn@1.22.22 --activate"),',
    'or install Yarn Classic, then rerun: yarn deps:install'
  ].join(' ')
}

/** PATH lookup that follows PATHEXT order on Windows and never needs a shell. */
export function findOnPath(name, { platform = process.platform, env = process.env, existsSync = fsExistsSync } = {}) {
  const pathApi = platform === 'win32' ? path.win32 : path.posix
  const separator = platform === 'win32' ? ';' : ':'
  // Windows paths are case-insensitive; the extensionless name is last so a Node-style shim wins.
  const suffixes = platform === 'win32' ? ['.com', '.exe', '.bat', '.cmd', ''] : ['']
  for (const directory of String(getEnv(env, 'PATH') ?? '').split(separator)) {
    if (!directory) continue
    for (const suffix of suffixes) {
      const candidate = pathApi.join(directory, `${name}${suffix}`)
      if (existsSync(candidate)) return candidate
    }
  }
  return null
}

/** Find the caller's Yarn, falling back to the Corepack shim on machines without `corepack enable`. */
export function resolveYarnLauncher({ platform = process.platform, env = process.env, existsSync = fsExistsSync } = {}) {
  return (
    findOnPath('yarn', { platform, env, existsSync }) ??
    findOnPath('corepack', { platform, env, existsSync })
  )
}

/**
 * Windows cannot CreateProcess a .cmd/.bat file, and Node does no PATHEXT lookup. Spawn the
 * canonical cmd.exe form instead: cmd /d /s /c ""<path with spaces>" arg1 arg2".
 */
export function buildInstallInvocation(launcher, args, { platform = process.platform, env = process.env, existsSync = fsExistsSync } = {}) {
  const isCmd = /\.(cmd|bat)$/i.test(launcher)
  const corepackShim = /(^|[\\/])corepack(\.(cmd|bat|exe))?$/i.test(launcher)
  const invocationArgs = corepackShim ? ['yarn', ...args] : [...args]
  if (platform !== 'win32' || !isCmd) {
    return { command: launcher, args: invocationArgs, verbatim: false }
  }
  const shell = getEnv(env, 'ComSpec') || getEnv(env, 'COMSPEC') || 'cmd.exe'
  return {
    command: shell,
    args: ['/d', '/s', '/c', `""${launcher}" ${invocationArgs.join(' ')}"`],
    verbatim: true
  }
}

/**
 * Compute the install child environment. Pure: returns a new env, never mutates the caller's.
 */
export function planInstall(options = {}) {
  const platform = options.platform ?? process.platform
  const arch = options.arch ?? process.arch
  const env = options.env ?? process.env
  const existsSync = options.existsSync ?? fsExistsSync
  const notes = []
  const childEnv = { ...env }
  const plan = () => ({ platform, arch, args: [...INSTALL_ARGS], env: childEnv, notes })

  if (platform !== 'win32') {
    notes.push('non-Windows host: the Windows linker contribution is not required')
    return plan()
  }
  if (arch !== 'x64') {
    notes.push(`Windows ${arch}: the ${WINDOWS_APP_LIB} contribution is only defined for x64 and was skipped`)
    return plan()
  }
  if (isDeveloperEnvironment(childEnv)) {
    notes.push('reused the already initialized Visual Studio developer environment')
  } else {
    const locate = options.locateDevEnv ?? ((args) => locateVcvars(args))
    const vcvarsPath = locate({ env: childEnv, existsSync })
    if (!vcvarsPath) throw new DepsInstallError(missingBuildToolsMessage())
    const capture = options.captureDevEnv ?? ((target) => captureDevEnv(target, { env: childEnv }))
    const captured = capture(vcvarsPath)
    for (const [key, value] of Object.entries(captured)) setEnv(childEnv, key, value)
    notes.push(`initialized the Visual Studio x64 developer environment from ${vcvarsPath}`)
  }

  const windowsAppLib = resolveWindowsAppLib(childEnv, { existsSync })
  if (!windowsAppLib) throw new DepsInstallError(missingWindowsAppLibMessage(childEnv))
  if (!resolveSpectreLibs(childEnv, { existsSync })) throw new DepsInstallError(missingSpectreLibsMessage(childEnv))
  setEnv(childEnv, 'LIB', ensureLibDirectory(getEnv(childEnv, 'LIB'), path.win32.dirname(windowsAppLib)))
  setEnv(childEnv, 'LINK', appendWindowsAppLib(getEnv(childEnv, 'LINK')))
  notes.push(`linker resolves the C++/WinRT shims through ${WINDOWS_APP_LIB}`)
  return { ...plan(), windowsAppLib }
}

/** Run the frozen-lockfile install with the computed environment. Returns the real exit status. */
export function runDepsInstall(options = {}) {
  const env = options.env ?? process.env
  if (readEnv(env, RECURSION_ENV) === '1') {
    throw new DepsInstallError(
      'Refusing to recurse: the dependency installer is already active. The wrapper must not be wired to the package install lifecycle; invoke it as yarn deps:install.'
    )
  }
  const plan = planInstall({ ...options, env })
  const log = options.log ?? console.log
  for (const note of plan.notes) log(`[deps:install] ${note}`)
  const platform = plan.platform
  const existsSync = options.existsSync ?? fsExistsSync
  const launcher = options.yarnLauncher ?? resolveYarnLauncher({ platform, env: plan.env, existsSync })
  if (!launcher) throw new DepsInstallError(missingYarnMessage())
  const invocation = buildInstallInvocation(launcher, plan.args, { platform, env: plan.env })
  const spawn = options.spawnSync ?? spawnSync
  const result = spawn(invocation.command, invocation.args, {
    cwd: options.cwd ?? process.cwd(),
    stdio: 'inherit',
    env: { ...plan.env, [RECURSION_ENV]: '1' },
    ...(invocation.verbatim ? { windowsVerbatimArguments: true } : {})
  })
  if (result.error) throw result.error
  return { status: result.status ?? 1, signal: result.signal ?? null, plan, launcher }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length > 2) throw new DepsInstallError('Usage: yarn deps:install (no arguments)')
    const { status } = runDepsInstall()
    process.exitCode = status
  } catch (error) {
    console.error(`[deps:install] FAIL ${error.message}`)
    process.exitCode = 1
  }
}

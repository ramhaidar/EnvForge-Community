export type SmokePhase = 'install' | 'verify'

export const REQUIRED_SMOKE_STORAGE_KEYS = [
  'userData',
  'sessionData',
  'logs',
  'runtimeRoot',
  'BaseDir',
  'pluginsRoot',
  'pluginsJson',
  'installSecret'
] as const

export type SmokeStoragePaths = {
  userData: string
  sessionData: string
  logs: string
  runtimeRoot: string
  BaseDir: string
  pluginsRoot: string
  pluginsJson: string
  installSecret: string
  pluginData?: string
}

export type SmokeSuccessResult = {
  runId: string
  phase: SmokePhase
  ok: true
  checkpoints: string[]
  storagePaths: SmokeStoragePaths
}

export type SmokeFailureResult = {
  runId: string
  phase: SmokePhase
  ok: false
  checkpoints: string[]
  error?: string
}

export type SmokeResult = SmokeSuccessResult | SmokeFailureResult

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function validateSmokeResult(
  raw: unknown,
  expected?: { runId?: string; phase?: SmokePhase }
): SmokeResult {
  if (!isPlainObject(raw)) {
    throw new Error('Smoke result must be a JSON object')
  }
  if (typeof raw.runId !== 'string' || raw.runId.length === 0) {
    throw new Error('Smoke result is missing a valid runId')
  }
  if (raw.phase !== 'install' && raw.phase !== 'verify') {
    throw new Error(`Smoke result has invalid phase: ${String(raw.phase)}`)
  }
  if (typeof raw.ok !== 'boolean') {
    throw new Error('Smoke result is missing boolean ok')
  }
  if (!Array.isArray(raw.checkpoints) || !raw.checkpoints.every((item) => typeof item === 'string')) {
    throw new Error('Smoke result has invalid checkpoints')
  }
  if (expected?.runId !== undefined && raw.runId !== expected.runId) {
    throw new Error(`Smoke result runId mismatch: expected ${expected.runId}, got ${raw.runId}`)
  }
  if (expected?.phase !== undefined && raw.phase !== expected.phase) {
    throw new Error(`Smoke result phase mismatch: expected ${expected.phase}, got ${raw.phase}`)
  }

  if (raw.ok === false) {
    if (raw.error !== undefined && typeof raw.error !== 'string') {
      throw new Error('Smoke failure result has non-string error')
    }
    return raw as SmokeFailureResult
  }

  if (!isPlainObject(raw.storagePaths)) {
    throw new Error('Smoke success result is missing storagePaths')
  }
  for (const key of REQUIRED_SMOKE_STORAGE_KEYS) {
    const val = raw.storagePaths[key]
    if (typeof val !== 'string' || val.length === 0) {
      throw new Error(`Smoke success result is missing storagePaths.${key}`)
    }
  }
  if (
    raw.storagePaths.pluginData !== undefined &&
    (typeof raw.storagePaths.pluginData !== 'string' || raw.storagePaths.pluginData.length === 0)
  ) {
    throw new Error('Smoke success result has invalid storagePaths.pluginData')
  }

  return raw as SmokeSuccessResult
}

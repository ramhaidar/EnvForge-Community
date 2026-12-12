export type FormatDecision = 'approved' | 'proposed' | 'held' | 'blocked'

export type FormatRecord = {
  decision: FormatDecision
  required: boolean
  retained: boolean
  publishable: boolean
  reason?: string
  os: string | null
  arch: string | null
  kind: string
  label: string
  assets: (version: string) => string[]
}

export declare const LIBVIPS_SOURCE: string
export declare const NATIVE_SOURCE: string
export declare const CHECKSUM_FILE: string
export declare const EVIDENCE_ASSETS: string[]
export declare const FORMATS: Record<string, FormatRecord>
export declare const FORMAT_IDS: string[]
export declare const REQUIRED_FORMATS: string[]
export declare const PUBLISHABLE_FORMATS: string[]
export declare const HELD_FORMATS: string[]
export declare const BLOCKED_FORMATS: string[]
export declare const RETAINED_FORMATS: string[]
export declare const BINARY_FORMATS: string[]
export declare const PLATFORM_IDS: string[]

export declare const requiredAssetNames: (version: string) => string[]
export declare const publishableAssetNames: (version: string) => string[]
export declare const publicAssetNames: (version: string) => string[]
export declare const retainedAssetNames: (version: string) => string[]
export declare const assetsForPlatform: (version: string, platform: string) => string[]
export declare const classifyAsset: (name: string, version: string) => string | null
export declare const distributionChecksumAssets: (version: string) => string[]

export type StageInspection = {
  ok: boolean
  problems: string[]
  assets: string[]
}

export declare const inspectStage: (dir: string, version: string) => StageInspection

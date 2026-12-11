export type PromotionExpectation = {
  repositoryId: number
  repository: string
  runId: string
  runAttempt: string
  commit: string
  version: string
  checkpoint: string
}

export type PromotionAsset = { name: string; format: string; size: number; sha256: string }

export type PromotionPlan = {
  schemaVersion: number
  repository: { id: number; fullName: string }
  workflow: { path: string; ref: string; runId: string | number; runAttempt: string | number }
  source: { commit: string; version: string; platform: string; upstreamCheckpoint: string }
  candidateManifestSha256: string
  assets: PromotionAsset[]
  publishable: string[]
  held: string[]
  formats: string[]
  promotesSameBytes: boolean
}

export type PromotionResult = {
  ok: boolean
  reasons: string[]
  plan: PromotionPlan | null
  planDigest?: string | null
}

export declare const SCHEMA_VERSION: number
export declare const REPOSITORY_ID: number
export declare const REPOSITORY_FULL_NAME: string
export declare const WORKFLOW_PATH: string
export declare const RELEASE_ENVIRONMENT: string
export declare const PLATFORM: string
export declare const FORMAT_ALLOWLIST: string[]
export declare const HELD_FORMATS: string[]

export declare const unsafeNameReason: (name: string) => string | null

export declare const verifyCandidate: (input: {
  manifestBuffer: Buffer
  expectedManifestSha256: string
  artifactsDir: string
  expect: PromotionExpectation
  now?: string
}) => PromotionResult

export type PlanVerification = {
  ok: boolean
  reasons: string[]
  uploadList: string[]
  planDigest: string
}

export declare const verifyPlan: (input: {
  planBuffer: Buffer
  expectedPlanDigest?: string
  expectedManifestSha256?: string
  expect: { commit: string; version: string }
  artifactsDir: string
}) => PlanVerification

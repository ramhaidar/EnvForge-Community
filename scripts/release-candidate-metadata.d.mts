export declare const REPOSITORY_ID: number
export declare const REPOSITORY_FULL_NAME: string
export declare const WORKFLOW_PATH: string
export declare const ELIGIBLE_EVENT: string

export type MetadataExpectation = {
  repositoryId: number
  repository: string
  workflow: string
  runId: string
  runAttempt: string
  commit: string
  artifactName: string
}

export type MetadataResult = {
  ok: boolean
  reasons: string[]
  artifact: {
    id: number
    name: string
    sizeInBytes: number
    expiresAt: string | null
    digest: string | null
  } | null
  run: {
    id: number | null
    attempt: number | null
    headSha: string | null
    event: string | null
    conclusion: string | null
  }
}

export declare const verifyCandidateMetadata: (input: {
  run: unknown
  artifacts: unknown
  expect: MetadataExpectation
  now: string
}) => MetadataResult

export type StageResult = {
  ok: boolean
  problems: string[]
  staged: string[]
  checksummed: string[]
}

export declare const stageCandidate: (input: {
  version: string
  sourceDir?: string
  sourceDirs?: string[]
  stageDir: string
  evidenceDir: string
}) => StageResult

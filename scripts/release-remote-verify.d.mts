export type RemoteAsset = { name: string; size: number; digest: string }

export declare function verifyRemoteAssets(input: {
  stageDir: string
  version: string
  remoteAssets: RemoteAsset[]
}): { ok: boolean; problems: string[] }

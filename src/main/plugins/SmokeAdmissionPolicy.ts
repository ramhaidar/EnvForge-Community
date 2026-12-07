export type SmokeAdmissionInput = {
  isPackaged: boolean
  smoke: string | undefined
}

export function admitsPluginRuntimeSmoke({ isPackaged, smoke }: SmokeAdmissionInput): boolean {
  return !isPackaged && smoke === '1'
}

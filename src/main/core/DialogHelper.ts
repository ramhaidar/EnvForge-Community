import type { BrowserWindow, OpenDialogOptions, SaveDialogOptions, WebContents } from 'electron'

export interface DialogWindowLike {
  isDestroyed(): boolean
}

export interface DialogReplyTargetLike {
  isDestroyed(): boolean
  send(channel: string, command: string, key: string, payload: unknown): void
}

export interface ResolveDialogOwnerParams<W extends DialogWindowLike = BrowserWindow> {
  sender?: Partial<WebContents>
  fallbackWindow?: W
  fromWebContents: (wc: WebContents) => W | null | undefined
  getFocusedWindow?: () => W | null | undefined
}

const isUsableWindow = <W extends DialogWindowLike>(win: W | null | undefined): win is W => {
  return Boolean(win && !win.isDestroyed())
}

/**
 * Resolves the owning BrowserWindow for an IPC-triggered native dialog,
 * preferring the sender's window and falling back to main/focused windows.
 */
export function resolveDialogOwner<W extends DialogWindowLike = BrowserWindow>(
  params: ResolveDialogOwnerParams<W>
): W | undefined {
  if (params.sender && typeof params.sender.isDestroyed === 'function' && !params.sender.isDestroyed()) {
    const owned = params.fromWebContents(params.sender as WebContents)
    if (isUsableWindow(owned)) {
      return owned
    }
  }
  if (isUsableWindow(params.fallbackWindow)) {
    return params.fallbackWindow
  }
  const focused = params.getFocusedWindow?.()
  if (isUsableWindow(focused)) {
    return focused
  }
  return undefined
}

const ALLOWED_OPEN_PROPERTIES = new Set([
  'openFile',
  'openDirectory',
  'multiSelections',
  'showHiddenFiles',
  'createDirectory',
  'promptToCreate',
  'noResolveAliases',
  'treatPackageAsDirectory',
  'dontAddToRecent'
])

/**
 * Validates and normalizes Electron OpenDialogOptions received over IPC.
 */
export function sanitizeOpenDialogOptions(options: unknown): OpenDialogOptions {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new Error('Invalid dialog options')
  }
  const raw = options as Record<string, unknown>
  const sanitized: OpenDialogOptions = {}
  if (typeof raw.title === 'string') sanitized.title = raw.title
  if (typeof raw.defaultPath === 'string') sanitized.defaultPath = raw.defaultPath
  if (typeof raw.buttonLabel === 'string') sanitized.buttonLabel = raw.buttonLabel
  if (typeof raw.message === 'string') sanitized.message = raw.message
  if (Array.isArray(raw.properties)) {
    sanitized.properties = raw.properties.filter(
      (p): p is NonNullable<OpenDialogOptions['properties']>[number] =>
        typeof p === 'string' && ALLOWED_OPEN_PROPERTIES.has(p)
    )
  }
  if (Array.isArray(raw.filters)) {
    sanitized.filters = raw.filters
      .filter(
        (f): f is { name: string; extensions: string[] } =>
          Boolean(f) &&
          typeof f === 'object' &&
          typeof (f as any).name === 'string' &&
          Array.isArray((f as any).extensions)
      )
      .map((f) => ({
        name: f.name,
        extensions: f.extensions.filter((e) => typeof e === 'string' && e.length > 0)
      }))
  }
  return sanitized
}

/**
 * Validates and normalizes Electron SaveDialogOptions received over IPC.
 */
export function sanitizeSaveDialogOptions(options: unknown): SaveDialogOptions {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new Error('Invalid dialog options')
  }
  const raw = options as Record<string, unknown>
  const sanitized: SaveDialogOptions = {}
  if (typeof raw.title === 'string') sanitized.title = raw.title
  if (typeof raw.defaultPath === 'string') sanitized.defaultPath = raw.defaultPath
  if (typeof raw.buttonLabel === 'string') sanitized.buttonLabel = raw.buttonLabel
  if (typeof raw.message === 'string') sanitized.message = raw.message
  if (typeof raw.nameFieldLabel === 'string') sanitized.nameFieldLabel = raw.nameFieldLabel
  if (typeof raw.showsTagField === 'boolean') sanitized.showsTagField = raw.showsTagField
  if (Array.isArray(raw.properties)) {
    sanitized.properties = raw.properties.filter(
      (p): p is NonNullable<SaveDialogOptions['properties']>[number] => typeof p === 'string'
    )
  }
  if (Array.isArray(raw.filters)) {
    sanitized.filters = raw.filters
      .filter(
        (f): f is { name: string; extensions: string[] } =>
          Boolean(f) &&
          typeof f === 'object' &&
          typeof (f as any).name === 'string' &&
          Array.isArray((f as any).extensions)
      )
      .map((f) => ({
        name: f.name,
        extensions: f.extensions.filter((e) => typeof e === 'string' && e.length > 0)
      }))
  }
  return sanitized
}

export interface InvokeDialogParams<W extends DialogWindowLike, O, R> {
  command: string
  key: string
  owner: W | undefined
  replyTarget: DialogReplyTargetLike | undefined
  options: O
  invoke: (owner: W | undefined, options: O) => Promise<R>
}

/**
 * Runs a main-process Electron dialog and always replies on the IPC channel,
 * returning a structured error payload if the dialog throws or rejects.
 */
export async function invokeDialogWithReply<W extends DialogWindowLike, O, R>(
  params: InvokeDialogParams<W, O, R>
): Promise<void> {
  const sendReply = (payload: unknown) => {
    if (params.replyTarget && !params.replyTarget.isDestroyed()) {
      params.replyTarget.send('command', params.command, params.key, payload)
    }
  }
  try {
    const owner = isUsableWindow(params.owner) ? params.owner : undefined
    const result = await params.invoke(owner, params.options)
    sendReply(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    sendReply({ __ipcError: true, message })
  }
}

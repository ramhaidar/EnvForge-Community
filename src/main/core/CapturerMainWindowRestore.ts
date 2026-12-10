/**
 * Decides whether a capture session that hid the main window must show it again.
 *
 * Only a window this session actually hid is restored, so a capture started while the
 * application was already hidden does not surface it. The decision is taken once per
 * session; a destroyed window is never resurrected.
 */
export type MainWindowRestoreAction = 'show' | 'none'

export interface MainWindowRestoreState {
  windowDestroyed: boolean
  windowVisible: boolean
}

export class CapturerMainWindowRestore {
  private hiddenByCapture = false

  /** Records that this capture session hid a visible main window. */
  markHidden(): void {
    this.hiddenByCapture = true
  }

  /** True while the session still owns a window it hid. */
  get pending(): boolean {
    return this.hiddenByCapture
  }

  /**
   * Consumes the pending state and reports whether the window must be shown. Repeated calls
   * return 'none', so the overlay stop command arriving twice cannot re-show a window the
   * user hid afterwards.
   */
  take(state: MainWindowRestoreState): MainWindowRestoreAction {
    const pending = this.hiddenByCapture
    this.hiddenByCapture = false
    if (!pending || state.windowDestroyed || state.windowVisible) return 'none'
    return 'show'
  }

  /** Drops the pending state without acting, e.g. when the session ends during teardown. */
  clear(): void {
    this.hiddenByCapture = false
  }
}

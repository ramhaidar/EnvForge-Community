export type StartupGroupValidationError = 'name-required' | 'members-required' | null

export interface StartupGroupDraftForValidation {
  name: string
  items: readonly unknown[]
}

/**
 * Validate a startup group draft before saving.
 * Requires both a non-empty group name and at least one selected member.
 */
export function validateStartupGroupDraft(
  draft: StartupGroupDraftForValidation
): StartupGroupValidationError {
  if (!draft.name.trim()) {
    return 'name-required'
  }
  if (!Array.isArray(draft.items) || draft.items.length === 0) {
    return 'members-required'
  }
  return null
}

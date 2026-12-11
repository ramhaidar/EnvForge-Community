#!/usr/bin/env node
/**
 * Candidate retention admission.
 *
 * This decides one thing only: may this run retain the built candidate binaries as a workflow
 * artifact? It never authorises publication — `promote` mode has its own gates (reviewed run,
 * manifest digest, per-format approvals, protected environment, remote tag).
 *
 * A public Actions artifact is distribution, not private storage. Until every retained format has
 * recorded rights clearance and the owner has authorised candidate retention, a public repository
 * must not hold the candidate binaries. This gate therefore cannot be unlocked by a boolean: in a
 * public repository the retention result is always false and the run keeps only the text evidence.
 * The concrete prerequisite for the public path is a restricted store — a private or internal
 * candidate repository — or recorded per-format clearance plus an explicit retention authorisation.
 *
 * Inputs (environment only, so no workflow input is interpolated into a shell):
 *   RELEASE_MODE          validate | dry-run
 *   REPO_VISIBILITY       private | internal | public | unknown
 *
 * Outputs: allow_candidate_storage, allow_evidence, retained_formats.
 */
import { appendFileSync } from 'node:fs'
import { RETAINED_FORMATS } from './release-format-policy.mjs'

const mode = process.env.RELEASE_MODE ?? ''
const visibility = process.env.REPO_VISIBILITY ?? 'unknown'

const emit = (key, value) => {
  console.log(`${key}=${value}`)
  const output = process.env.GITHUB_OUTPUT
  if (output) {
    appendFileSync(output, `${key}=${value}\n`)
  }
}

const stop = (message) => {
  console.error(`::error::${message}`)
  process.exitCode = 1
}

const refuse = (evidenceOnly) => {
  emit('allow_candidate_storage', 'false')
  emit('allow_evidence', evidenceOnly ? 'true' : 'false')
  emit('retained_formats', '')
}

if (!['validate', 'dry-run'].includes(mode)) {
  stop(`upload-admission: unknown mode "${mode}"; only validate and dry-run can retain anything`)
} else if (!['private', 'internal', 'public'].includes(visibility)) {
  // Fail closed: an unreadable or unexpected visibility is not a private repository.
  stop(
    `upload-admission: repository visibility is "${visibility}", which this gate cannot interpret; refusing to retain anything`
  )
} else if (mode === 'validate') {
  refuse(false)
} else if (visibility === 'private' || visibility === 'internal') {
  // Restricted storage: a private or internal artifact is not public distribution.
  emit('allow_candidate_storage', 'true')
  emit('allow_evidence', 'true')
  emit('retained_formats', RETAINED_FORMATS.join(','))
} else {
  // Public repository: the binaries are not retained, no matter who claims clearance here.
  // No boolean in this workflow can substitute for recorded clearance of every format.
  console.log(
    '::warning::candidate_retention_refused: a public artifact is distribution; ' +
      'hold the candidate in a private or internal store, or record clearance for every format ' +
      'and the owner retention authorisation before enabling public retention'
  )
  refuse(true)
}

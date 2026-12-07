#!/usr/bin/env node
/**
 * Upload admission for release artifacts.
 *
 * A workflow must never publish executable binaries it is not allowed to distribute.
 * This decides whether the run may upload the installer and portable executable, and it
 * fails closed: when the repository visibility cannot be established, the run stops
 * instead of guessing.
 *
 * Inputs (environment only, so no workflow input is interpolated into a shell):
 *   RELEASE_MODE      validate | dry-run | publish
 *   REPO_VISIBILITY   private | internal | public | unknown
 *   LEGAL_CLEARANCE   true | false
 *   OWNER_APPROVAL    APPROVED | anything else
 *
 * Output: allow_binaries=true|false (also appended to GITHUB_OUTPUT when set),
 * plus allow_evidence=true when the text-only evidence may travel.
 */
import { appendFileSync } from 'node:fs'

const mode = process.env.RELEASE_MODE ?? ''
const visibility = process.env.REPO_VISIBILITY ?? 'unknown'
const clearance = process.env.LEGAL_CLEARANCE === 'true'
const approved = process.env.OWNER_APPROVAL === 'APPROVED'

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

if (!['validate', 'dry-run', 'publish'].includes(mode)) {
  stop(`upload-admission: unknown mode "${mode}"`)
} else if (!['private', 'internal', 'public'].includes(visibility)) {
  // Fail closed: an unreadable or unexpected visibility is not a private repository.
  stop(
    `upload-admission: repository visibility is "${visibility}", which this gate cannot interpret; refusing to upload`
  )
} else if (mode === 'validate') {
  emit('allow_binaries', 'false')
  emit('allow_evidence', 'false')
} else if (visibility === 'private' || visibility === 'internal') {
  // A restricted private environment may carry binaries before redistribution clearance:
  // nobody outside the repository can download them from an artifact.
  emit('allow_binaries', 'true')
  emit('allow_evidence', 'true')
} else if (mode === 'publish' && clearance && approved) {
  // Public binary distribution requires the owner approval and a legal clearance that
  // the run itself declares; both are gated again in the guard job and the publish job.
  emit('allow_binaries', 'true')
  emit('allow_evidence', 'true')
} else {
  emit('allow_binaries', 'false')
  emit('allow_evidence', 'true')
}

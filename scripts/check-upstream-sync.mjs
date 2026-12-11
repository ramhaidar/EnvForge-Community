#!/usr/bin/env node
// Read-only validator for the upstream provenance record.
//
//   node scripts/check-upstream-sync.mjs
//   node scripts/check-upstream-sync.mjs --json
//   node scripts/check-upstream-sync.mjs --verify-git
//   node scripts/check-upstream-sync.mjs --verify-git --require-tag v4.21.2
//   node scripts/check-upstream-sync.mjs --root <dir> --record <path> --json
//
// Structural checks never touch the network. --verify-git adds local object and ancestry
// checks, which a shallow checkout cannot pass.
//
// Exit codes: 0 clean, 1 violations found, 2 the check could not run.

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const CANONICAL_UPSTREAM = 'https://github.com/xpf0000/FlyEnv.git'
export const RECORD_PATH = 'docs/development/upstream-sync.json'

const FULL_SHA = /^[0-9a-f]{40}$/
const SHORT_SHA = /^[0-9a-f]{4,39}$/
const TAG = /^v\d+\.\d+\.\d+(?:-[0-9a-z.-]+)?$/
const VERSION = /^(\d+\.\d+\.\d+)(?:-[0-9a-z.-]+)?$/
const UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
const MODES = new Set(['merge', 'reviewed-patches', 'baseline'])
const DISPOSITIONS = ['accepted', 'equivalent', 'adapted', 'deferred', 'excluded']
const EXCEPTION_DISPOSITIONS = new Set(['deferred', 'excluded', 'adapted', 'resolved'])

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function commitProblem(where, value) {
  if (typeof value !== 'string' || !value) return `${where}: a full upstream commit ID is required`
  if (FULL_SHA.test(value)) return undefined
  if (SHORT_SHA.test(value)) return `${where}: abbreviated commit ID "${value}"; record the full 40-character SHA`
  return `${where}: "${value}" is not a commit ID`
}

function commitListProblem(where, value, { allowEmpty }) {
  if (!Array.isArray(value)) return `${where}: must be an array of full commit IDs`
  if (!allowEmpty && value.length === 0) return `${where}: at least one integration commit is required`
  for (const [index, item] of value.entries()) {
    const problem = commitProblem(`${where}[${index}]`, item)
    if (problem) return problem
  }
  return undefined
}

function numericBase(version) {
  const matched = VERSION.exec(version ?? '')
  return matched ? matched[1] : undefined
}

/** Pure structural evaluation. No filesystem, no Git, no network. */
export function evaluateRecord(record, { packageVersion, requireTag } = {}) {
  const errors = []
  const warnings = []

  if (!isObject(record)) return { errors: ['record: missing or not a JSON object'], warnings }

  if (record.schemaVersion !== 1) errors.push(`schemaVersion: expected 1, found ${JSON.stringify(record.schemaVersion)}`)
  if (record.upstreamRepository !== CANONICAL_UPSTREAM)
    errors.push(`upstreamRepository: expected ${CANONICAL_UPSTREAM}, found ${JSON.stringify(record.upstreamRepository)}`)
  if (record.recordPath !== undefined && record.recordPath !== RECORD_PATH)
    errors.push(`recordPath: expected ${RECORD_PATH}, found ${JSON.stringify(record.recordPath)}`)

  const checkpoint = record.integratedThrough
  if (!isObject(checkpoint)) {
    errors.push('integratedThrough: missing; the checkpoint must name the verified target')
  } else {
    if (typeof checkpoint.tag !== 'string' || !TAG.test(checkpoint.tag))
      errors.push(`integratedThrough.tag: expected a release tag such as v4.21.2, found ${JSON.stringify(checkpoint.tag)}`)
    const problem = commitProblem('integratedThrough.commit', checkpoint.commit)
    if (problem) errors.push(problem)
    if (!MODES.has(checkpoint.integrationMode))
      errors.push(`integratedThrough.integrationMode: expected merge, reviewed-patches or baseline, found ${JSON.stringify(checkpoint.integrationMode)}`)
    if (!isText(checkpoint.envharborVersion))
      errors.push('integratedThrough.envharborVersion: expected the EnvHarbor version the checkpoint produced')
    const listProblem = commitListProblem('integratedThrough.integrationCommits', checkpoint.integrationCommits, {
      allowEmpty: true
    })
    if (listProblem) errors.push(listProblem)
    if (requireTag !== undefined && checkpoint.tag !== requireTag)
      errors.push(`integratedThrough.tag: ${JSON.stringify(checkpoint.tag)} is not the required upstream base ${requireTag}`)
  }

  const history = Array.isArray(record.history) ? record.history : undefined
  if (!history || history.length === 0) {
    errors.push('history: expected an append-only list with at least one entry')
    return { errors, warnings }
  }

  const seenCommits = new Set()
  const seenTags = new Set()

  history.forEach((entry, index) => {
    const label = `history[${index}]`
    if (!isObject(entry)) {
      errors.push(`${label}: expected an object`)
      return
    }
    if (typeof entry.targetUpstreamTag !== 'string' || !TAG.test(entry.targetUpstreamTag))
      errors.push(`${label}.targetUpstreamTag: expected a release tag, found ${JSON.stringify(entry.targetUpstreamTag)}`)
    const targetProblem = commitProblem(`${label}.targetUpstreamCommit`, entry.targetUpstreamCommit)
    if (targetProblem) errors.push(targetProblem)
    if (!MODES.has(entry.integrationMode))
      errors.push(`${label}.integrationMode: expected merge, reviewed-patches or baseline, found ${JSON.stringify(entry.integrationMode)}`)
    if (!isText(entry.envharborVersion)) errors.push(`${label}.envharborVersion: expected a version string`)

    if (index === 0) {
      if (entry.previousUpstreamCommit !== null)
        errors.push(`${label}.previousUpstreamCommit: the first entry must record null`)
    } else {
      const previous = history[index - 1]
      const expected = isObject(previous) ? previous.targetUpstreamCommit : undefined
      if (entry.previousUpstreamCommit !== expected)
        errors.push(
          `${label}.previousUpstreamCommit: expected ${JSON.stringify(expected)} to continue the chain, found ${JSON.stringify(entry.previousUpstreamCommit)}`
        )
    }

    if (entry.integrationMode === 'baseline' && index !== 0)
      errors.push(`${label}.integrationMode: baseline is only valid for the first entry`)

    const listProblem = commitListProblem(`${label}.integrationCommits`, entry.integrationCommits, {
      allowEmpty: entry.integrationMode === 'baseline'
    })
    if (listProblem) errors.push(listProblem)

    if (entry.integrationMode === 'baseline') {
      if (entry.integratedAt !== null)
        errors.push(`${label}.integratedAt: a baseline entry records null when the historical time is unknown`)
      if (!isText(entry.recordedAt))
        errors.push(`${label}.recordedAt: expected the UTC time this baseline was established`)
    } else if (typeof entry.integratedAt !== 'string' || !UTC_INSTANT.test(entry.integratedAt)) {
      errors.push(`${label}.integratedAt: expected a UTC instant such as 2026-12-11T06:37:47Z, found ${JSON.stringify(entry.integratedAt)}`)
    }

    const dispositions = entry.dispositions
    if (!isObject(dispositions)) {
      errors.push(`${label}.dispositions: expected an object with ${DISPOSITIONS.join(', ')}`)
    } else {
      for (const key of DISPOSITIONS) {
        const value = dispositions[key]
        if (!Array.isArray(value)) {
          errors.push(`${label}.dispositions.${key}: expected an array`)
          continue
        }
        value.forEach((item, itemIndex) => {
          if (!isText(item)) errors.push(`${label}.dispositions.${key}[${itemIndex}]: expected a description`)
        })
      }
    }

    if (entry.integrationCommits) {
      const commit = entry.targetUpstreamCommit
      if (typeof commit === 'string' && seenCommits.has(commit))
        errors.push(`${label}.targetUpstreamCommit: ${commit} is already recorded; a target is integrated once`)
      if (typeof commit === 'string') seenCommits.add(commit)
    }
    if (typeof entry.targetUpstreamTag === 'string') {
      if (seenTags.has(entry.targetUpstreamTag))
        errors.push(`${label}.targetUpstreamTag: ${entry.targetUpstreamTag} is already recorded`)
      seenTags.add(entry.targetUpstreamTag)
    }
  })

  const last = history[history.length - 1]
  if (isObject(last) && isObject(checkpoint)) {
    if (last.targetUpstreamTag !== checkpoint.tag)
      errors.push(
        `integratedThrough.tag: ${JSON.stringify(checkpoint.tag)} does not match the latest history entry ${JSON.stringify(last.targetUpstreamTag)}`
      )
    if (last.targetUpstreamCommit !== checkpoint.commit)
      errors.push(
        `integratedThrough.commit: ${JSON.stringify(checkpoint.commit)} does not match the latest history entry ${JSON.stringify(last.targetUpstreamCommit)}`
      )
    if (last.integrationMode !== checkpoint.integrationMode)
      errors.push('integratedThrough.integrationMode: does not match the latest history entry')
    if (last.envharborVersion !== checkpoint.envharborVersion)
      errors.push('integratedThrough.envharborVersion: does not match the latest history entry')
    if (JSON.stringify(last.integrationCommits ?? []) !== JSON.stringify(checkpoint.integrationCommits ?? []))
      errors.push('integratedThrough.integrationCommits: does not match the latest history entry')
  }

  const exceptionList = Array.isArray(record.exceptions) ? record.exceptions : []
  if (record.exceptions !== undefined && !Array.isArray(record.exceptions))
    errors.push('exceptions: expected an array')
  const exceptions = new Map()
  for (const [index, item] of exceptionList.entries()) {
    const label = `exceptions[${index}]`
    if (!isObject(item)) {
      errors.push(`${label}: expected an object`)
      continue
    }
    if (!isText(item.id)) {
      errors.push(`${label}.id: expected a stable identifier`)
      continue
    }
    if (exceptions.has(item.id)) errors.push(`${label}.id: ${item.id} is defined twice`)
    exceptions.set(item.id, item)
    if (!isText(item.scope)) errors.push(`${label}.scope: expected the version or range the exception applies to`)
    if (!isText(item.subject)) errors.push(`${label}.subject: expected what is deferred or excluded`)
    if (!isText(item.reason)) errors.push(`${label}.reason: expected the reason the checkpoint may still advance`)
    if (!EXCEPTION_DISPOSITIONS.has(item.disposition))
      errors.push(
        `${label}.disposition: expected deferred, excluded, adapted or resolved, found ${JSON.stringify(item.disposition)}`
      )
    if (typeof item.material !== 'boolean')
      errors.push(`${label}.material: expected true or false; a material exception blocks the checkpoint`)
    if (!isText(item.followUp)) errors.push(`${label}.followUp: expected the next step`)
    if (item.disposition === 'resolved') {
      const resolution = item.resolution
      if (!isObject(resolution)) errors.push(`${label}.resolution: a resolved exception needs the evidence that closed it`)
      else {
        const where = `${label}.resolution`
        if (!isText(resolution.resolvedAt)) errors.push(`${where}.resolvedAt: expected when the change landed`)
        if (!isText(resolution.audit)) errors.push(`${where}.audit: expected the command and date the advisories were re-checked with`)
        if (!Array.isArray(resolution.after) || !resolution.after.length) {
          errors.push(`${where}.after: expected one entry per resolved package with its version in the lockfile`)
        } else {
          for (const [position, done] of resolution.after.entries()) {
            const at = `${where}.after[${position}]`
            if (!isObject(done)) {
              errors.push(`${at}: expected an object`)
              continue
            }
            for (const field of ['package', 'resolved']) if (!isText(done[field])) errors.push(`${at}.${field}: expected a value`)
            if (typeof done.advisories !== 'number')
              errors.push(`${at}.advisories: expected the advisory count left on that version, as a number`)
          }
          const stillAffected = resolution.after.filter((done) => isObject(done) && done.advisories > 0)
          if (stillAffected.length)
            errors.push(
              `${where}.after: ${stillAffected.map((done) => done.package).join(', ')} still report advisories, so this cannot be resolved`
            )
        }
        if (resolution.residual !== undefined) {
          if (!Array.isArray(resolution.residual)) errors.push(`${where}.residual: expected an array, empty when nothing remains`)
          else
            for (const [position, left] of resolution.residual.entries()) {
              const at = `${where}.residual[${position}]`
              if (!isObject(left)) errors.push(`${at}: expected an object`)
              else if (!isText(left.package) || !isText(left.detail))
                errors.push(`${at}: expected package and detail, so the remaining exposure stays visible`)
            }
        }
      }
    }
    if (item.disposition === 'deferred') {
      const inventory = item.inventory
      if (!Array.isArray(inventory) || !inventory.length) {
        errors.push(`${label}.inventory: a deferred exception needs one entry per deferred package`)
      } else {
        for (const [position, held] of inventory.entries()) {
          const where = `${label}.inventory[${position}]`
          if (!isObject(held)) {
            errors.push(`${where}: expected an object`)
            continue
          }
          for (const field of ['package', 'resolvedInTree', 'upstreamRequests', 'futureAction'])
            if (!isText(held[field])) errors.push(`${where}.${field}: expected a value`)
          if (!isObject(held.security) || typeof held.security.applicable !== 'boolean')
            errors.push(`${where}.security.applicable: expected true or false after checking advisories`)
          else if (held.security.applicable === true && !isText(held.security.patchedIn))
            errors.push(`${where}.security.patchedIn: an applicable advisory needs the fixed version`)
        }
      }
      if (item.observations !== undefined) {
        if (!Array.isArray(item.observations)) errors.push(`${label}.observations: expected an array`)
        else
          for (const [position, seen] of item.observations.entries()) {
            const where = `${label}.observations[${position}]`
            if (!isObject(seen)) errors.push(`${where}: expected an object`)
            else if (!isText(seen.package) || !isText(seen.relationToThisDelta))
              errors.push(`${where}: expected package and relationToThisDelta, so a reader can tell it apart from the deferred delta`)
          }
      }
    }
  }

  for (const [index, entry] of history.entries()) {
    if (!isObject(entry) || entry.exceptions === undefined) continue
    if (!Array.isArray(entry.exceptions)) {
      errors.push(`history[${index}].exceptions: expected an array of exception ids`)
      continue
    }
    for (const id of entry.exceptions) {
      const exception = exceptions.get(id)
      if (!exception) {
        errors.push(`history[${index}].exceptions: ${JSON.stringify(id)} is not defined in exceptions`)
        continue
      }
      if (exception.material === true && isObject(last) && entry === last)
        errors.push(
          `history[${index}]: material exception ${id} is cited by the verified checkpoint; integrate it or keep the checkpoint unchanged`
        )
    }
  }

  if (isObject(last)) {
    const cited = Array.isArray(last.exceptions) ? last.exceptions : []
    const citedDispositions = cited.map((id) => exceptions.get(id)?.disposition)
    for (const key of ['deferred', 'excluded']) {
      const items = isObject(last.dispositions) && Array.isArray(last.dispositions[key]) ? last.dispositions[key] : []
      if (items.length > 0 && !citedDispositions.some((disposition) => disposition === key || disposition === 'resolved'))
        errors.push(
          `history[${history.length - 1}].dispositions.${key}: ${items.length} change(s) recorded without a ${key} exception explaining why the checkpoint may advance`
        )
    }
  }

  if (isText(packageVersion) && isObject(checkpoint)) {
    const base = numericBase(packageVersion)
    const tagBase = numericBase(String(checkpoint.tag ?? '').replace(/^v/, ''))
    if (!base) errors.push(`package.json version: ${JSON.stringify(packageVersion)} is not a release version`)
    else if (base !== tagBase)
      errors.push(
        `package.json version: ${packageVersion} does not belong to upstream base ${checkpoint.tag}; a version-only bump cannot move the checkpoint`
      )
    const lastVersion = isObject(last) ? last.envharborVersion : undefined
    if (lastVersion !== undefined && lastVersion !== packageVersion)
      errors.push(`history[${history.length - 1}].envharborVersion: ${JSON.stringify(lastVersion)} does not match package.json ${packageVersion}`)
  }

  return { errors, warnings }
}

function git(root, args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  return { status: result.status, stdout: (result.stdout ?? '').trim(), stderr: (result.stderr ?? '').trim() }
}

/** Local-object provenance check. Never contacts a remote. */
export function verifyGitRecord(record, { root }) {
  const errors = []
  const probe = git(root, ['rev-parse', '--git-dir'])
  if (probe.status !== 0) return { errors: [`git: no repository metadata at ${root}; ancestry cannot be verified`] }

  const present = (commit) => git(root, ['cat-file', '-e', `${commit}^{commit}`]).status === 0
  const ancestor = (from, to) => {
    const result = git(root, ['merge-base', '--is-ancestor', from, to])
    if (result.status === 0) return true
    if (result.status === 1) return false
    errors.push(`git: ancestry check failed for ${from} -> ${to}: ${result.stderr || 'unknown error'}`)
    return undefined
  }

  const history = Array.isArray(record.history) ? record.history : []
  history.forEach((entry, index) => {
    const label = `history[${index}]`
    const target = entry?.targetUpstreamCommit
    if (typeof target !== 'string') return
    if (!present(target)) {
      errors.push(`${label}: upstream commit ${target} is not present locally; a shallow checkout cannot report verified ancestry`)
      return
    }
    const previous = entry.previousUpstreamCommit
    if (typeof previous === 'string') {
      if (!present(previous)) {
        errors.push(`${label}: previous upstream commit ${previous} is not present locally`)
      } else if (ancestor(previous, target) === false) {
        errors.push(`${label}: target ${target} does not descend from the recorded checkpoint ${previous}; investigate before advancing`)
      }
    }
    const commits = Array.isArray(entry.integrationCommits) ? entry.integrationCommits : []
    for (const commit of commits) {
      if (!present(commit)) {
        errors.push(`${label}: integration commit ${commit} is not present locally`)
        continue
      }
      if (entry.integrationMode === 'merge' && ancestor(target, commit) === false)
        errors.push(`${label}: merge integration commit ${commit} does not contain upstream target ${target}`)
    }
  })

  const checkpoint = record.integratedThrough
  const latest = history[history.length - 1]
  if (isObject(checkpoint) && commitListProblem('integratedThrough.integrationCommits', checkpoint.integrationCommits, { allowEmpty: true }) === undefined) {
    for (const commit of checkpoint.integrationCommits ?? []) {
      if (!present(commit)) {
        errors.push(`integratedThrough.integrationCommits: ${commit} is not present locally`)
        continue
      }
      if (latest?.integrationMode === 'merge' && ancestor(checkpoint.commit, commit) === false)
        errors.push(`integratedThrough: ${commit} does not contain upstream ${checkpoint.commit}`)
      if (ancestor(commit, 'HEAD') === false)
        errors.push(`integratedThrough.integrationCommits: ${commit} is not an ancestor of HEAD`)
    }
  }

  return { errors }
}

export function loadRecord(root, recordPath = RECORD_PATH) {
  const path = join(root, recordPath)
  if (!existsSync(path)) return { error: `${recordPath}: missing; the upstream provenance record is required` }
  try {
    return { record: JSON.parse(readFileSync(path, 'utf8')), path }
  } catch (error) {
    return { error: `${recordPath}: not valid JSON (${error.message})` }
  }
}

function readPackageVersion(root) {
  const path = join(root, 'package.json')
  if (!existsSync(path)) return undefined
  try {
    return JSON.parse(readFileSync(path, 'utf8')).version
  } catch {
    return undefined
  }
}

const USAGE = `usage: check-upstream-sync.mjs [--json] [--verify-git] [--require-tag <tag>] [--record <path>] [--root <dir>]`

function parseArgs(argv) {
  const options = { json: false, verifyGit: false, requireTag: undefined, record: RECORD_PATH, root: resolve(dirname(fileURLToPath(import.meta.url)), '..') }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--json') options.json = true
    else if (arg === '--verify-git') options.verifyGit = true
    else if (arg === '--require-tag') {
      options.requireTag = argv[index + 1]
      index += 1
      if (!options.requireTag) throw new Error('--require-tag needs a value')
    } else if (arg === '--record') {
      options.record = argv[index + 1]
      index += 1
      if (!options.record) throw new Error('--record needs a value')
    } else if (arg === '--root') {
      options.root = resolve(argv[index + 1] ?? '')
      index += 1
    } else if (arg === '--help' || arg === '-h') {
      options.help = true
    } else {
      throw new Error(`unknown argument ${arg}`)
    }
  }
  return options
}

function main() {
  let options
  try {
    options = parseArgs(process.argv.slice(2))
  } catch (error) {
    console.error(`upstream sync: ${error.message}`)
    console.error(USAGE)
    process.exit(2)
  }
  if (options.help) {
    console.log(USAGE)
    process.exit(0)
  }

  const loaded = loadRecord(options.root, options.record)
  if (loaded.error) {
    if (options.json) console.log(JSON.stringify({ errors: [loaded.error], warnings: [] }, null, 2))
    else console.error(`fail  ${loaded.error}`)
    process.exit(1)
  }

  const packageVersion = readPackageVersion(options.root)
  const { errors, warnings } = evaluateRecord(loaded.record, { packageVersion, requireTag: options.requireTag })
  if (options.verifyGit) errors.push(...verifyGitRecord(loaded.record, { root: options.root }).errors)

  if (options.json) {
    console.log(JSON.stringify({ errors, warnings }, null, 2))
  } else {
    for (const warning of warnings) console.log(`warn  ${warning}`)
    for (const error of errors) console.error(`fail  ${error}`)
    if (errors.length === 0) console.log('upstream sync: clean')
  }
  process.exit(errors.length === 0 ? 0 : 1)
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) main()

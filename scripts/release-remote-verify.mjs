// Verifies a GitHub release's remote asset set against the locally verified stage.
//
// The checksum file is never listed inside itself, so it cannot be verified from the
// manifest like every other asset: its expected digest is computed directly from the
// staged file. Every other asset must match the manifest digest, the staged bytes and
// the staged size, and the remote set must be exactly the policy's public set.
//
// Usage: node scripts/release-remote-verify.mjs --stage DIR --version X.Y.Z --remote-assets FILE
//   FILE holds a JSON array of {name, size, digest} as returned by the GitHub API
//   (digest in the API's "sha256:<hex>" form, or a bare hex digest).
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { CHECKSUM_FILE, publicAssetNames } from './release-format-policy.mjs'

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex')

const parseManifest = (text) => {
  const entries = new Map()
  const problems = []
  for (const line of text.split('\n')) {
    if (!line) continue
    const match = /^([0-9a-f]{64}) [ *](.+)$/.exec(line)
    if (!match) {
      problems.push(`manifest_unparseable:${line}`)
      continue
    }
    const [, digest, name] = match
    if (name === CHECKSUM_FILE) problems.push('manifest_lists_itself')
    if (entries.has(name)) problems.push(`manifest_duplicate:${name}`)
    entries.set(name, digest)
  }
  return { entries, problems }
}

export const verifyRemoteAssets = ({ stageDir, version, remoteAssets }) => {
  const problems = []
  const expected = publicAssetNames(version)

  let manifestText
  try {
    manifestText = readFileSync(join(stageDir, CHECKSUM_FILE), 'utf8')
  } catch {
    return { ok: false, problems: [`stage_manifest_missing:${CHECKSUM_FILE}`] }
  }
  const manifest = parseManifest(manifestText)
  problems.push(...manifest.problems)

  const remote = new Map()
  for (const asset of remoteAssets) {
    if (remote.has(asset.name)) problems.push(`remote_asset_duplicate:${asset.name}`)
    remote.set(asset.name, asset)
  }
  for (const name of expected) {
    if (!remote.has(name)) problems.push(`remote_asset_missing:${name}`)
  }
  for (const name of remote.keys()) {
    if (!expected.includes(name)) problems.push(`remote_asset_unexpected:${name}`)
  }

  const remoteDigest = (name) => {
    const digest = remote.get(name)?.digest
    return typeof digest === 'string' ? digest.replace(/^sha256:/, '') : ''
  }

  for (const name of expected) {
    if (name === CHECKSUM_FILE) continue
    const stagedDigest = manifest.entries.get(name)
    if (!stagedDigest) {
      problems.push(`manifest_missing:${name}`)
      continue
    }
    let bytes
    try {
      bytes = readFileSync(join(stageDir, name))
    } catch {
      problems.push(`stage_asset_missing:${name}`)
      continue
    }
    if (sha256(bytes) !== stagedDigest) problems.push(`staged_digest_mismatch:${name}`)
    const remoteAsset = remote.get(name)
    if (!remoteAsset) continue
    if (remoteDigest(name) !== stagedDigest) problems.push(`remote_asset_digest_mismatch:${name}`)
    if (remoteAsset.size !== bytes.length) problems.push(`remote_asset_size_mismatch:${name}`)
  }

  // The checksum file proves itself: its remote digest must equal the digest of the
  // staged file bytes, never a value read out of the manifest it contains.
  if (remote.has(CHECKSUM_FILE)) {
    const sumsBytes = Buffer.from(manifestText, 'utf8')
    if (remoteDigest(CHECKSUM_FILE) !== sha256(sumsBytes)) {
      problems.push(`remote_asset_digest_mismatch:${CHECKSUM_FILE}`)
    }
    if (remote.get(CHECKSUM_FILE).size !== statSync(join(stageDir, CHECKSUM_FILE)).size) {
      problems.push(`remote_asset_size_mismatch:${CHECKSUM_FILE}`)
    }
  }

  for (const name of manifest.entries.keys()) {
    if (!expected.includes(name)) problems.push(`manifest_unexpected:${name}`)
  }

  return { ok: problems.length === 0, problems }
}

const parseArgs = (argv) => {
  const args = {}
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]
    if (!key?.startsWith('--') || argv[i + 1] === undefined) {
      throw new Error(`expected --flag value pairs, got: ${argv.join(' ')}`)
    }
    args[key.slice(2)] = argv[i + 1]
  }
  return args
}

const main = () => {
  const args = parseArgs(process.argv.slice(2))
  if (!args.stage || !args.version || !args['remote-assets']) {
    console.error('usage: release-remote-verify.mjs --stage DIR --version X.Y.Z --remote-assets FILE')
    process.exit(1)
  }
  const remoteAssets = JSON.parse(readFileSync(args['remote-assets'], 'utf8'))
  const result = verifyRemoteAssets({ stageDir: args.stage, version: args.version, remoteAssets })
  if (!result.ok) {
    for (const problem of result.problems) console.error(`release-remote-verify: ${problem}`)
    process.exit(1)
  }
  console.log(`remote asset set verified (${remoteAssets.length} assets)`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()

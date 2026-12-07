import { join } from 'path'
import type { AppHost } from '@shared/app'
import { existsSync } from 'fs'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from '../../Fn'

/**
 * Local site list (`host.json`).
 *
 * The upstream implementation obfuscated this file with `node-rsa`, encrypting with a
 * private key that shipped inside the application and decrypting with the matching
 * public key. Both halves were in the client, so the scheme provided no confidentiality
 * and no authenticity: anyone holding the published source could produce a file the
 * app accepted. The private key has therefore been removed from this fork rather than
 * carried into a public release.
 *
 * The file is now plain JSON with a SHA-256 checksum of the site list, which detects
 * accidental corruption and casual edits without pretending to be a signature. Files
 * written by an older build cannot be decrypted without the removed key; they are
 * preserved as `host.back.json` and the app reports the situation instead of silently
 * discarding the user's site list.
 */

export const HOST_STORE_VERSION = 2

type HostStoreEnvelope = {
  version: number
  hosts: Array<AppHost>
  sha256: string
}

const checksum = (hosts: Array<AppHost>): string =>
  createHash('sha256').update(JSON.stringify(hosts)).digest('hex')

const baseDir = (): string => global.Server.BaseDir!

const hostFilePath = (): string => join(baseDir(), 'host.json')

const backupFilePath = (): string => join(baseDir(), 'host.back.json')

const backup = async (content: string): Promise<void> => {
  await writeFile(backupFilePath(), content)
}

export const fetchHostList = async (): Promise<Array<AppHost>> => {
  const hostfile = hostFilePath()
  if (!existsSync(hostfile)) {
    return []
  }
  const content = (await readFile(hostfile, 'utf-8')).trim()
  if (content.length === 0) {
    return []
  }

  // Plain JSON array: the oldest format, still readable and rewritten as v2 on save.
  if (content.startsWith('[') && content.endsWith(']')) {
    try {
      return JSON.parse(content) as Array<AppHost>
    } catch (e) {
      await backup(content)
      throw e
    }
  }

  // Current format.
  if (content.startsWith('{')) {
    let envelope: HostStoreEnvelope
    try {
      envelope = JSON.parse(content) as HostStoreEnvelope
    } catch (e) {
      await backup(content)
      throw e
    }
    if (envelope.version !== HOST_STORE_VERSION || !Array.isArray(envelope.hosts)) {
      await backup(content)
      throw new Error(
        `Unrecognised host.json format (version ${String(envelope.version)}). ` +
          'The original file was copied to host.back.json.'
      )
    }
    const actual = checksum(envelope.hosts)
    if (actual !== envelope.sha256) {
      await backup(content)
      throw new Error(
        'host.json failed its integrity check and was not loaded. ' +
          'The original file was copied to host.back.json.'
      )
    }
    return envelope.hosts
  }

  // Legacy encrypted store written by a build that shipped the RSA key. The key is gone
  // by design, so this data cannot be opened here. Preserve it and say so.
  await backup(content)
  throw new Error(
    'host.json was written by an older build that encrypted the site list with a key ' +
      'this build does not contain. The file was preserved as host.back.json; ' +
      're-create the site entries in the UI.'
  )
}

export const saveHostList = async (list: any): Promise<void> => {
  list.forEach((h: any) => {
    if (!h.type) {
      h.type = 'php'
    }
  })
  const hosts = list as Array<AppHost>
  const envelope: HostStoreEnvelope = {
    version: HOST_STORE_VERSION,
    hosts,
    sha256: checksum(hosts)
  }
  await writeFile(hostFilePath(), JSON.stringify(envelope))
}

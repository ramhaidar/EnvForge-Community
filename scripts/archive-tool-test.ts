/**
 * Tests for archive-tool resolution.
 *
 * The release validator and the corresponding-source assembler used a bare `tar` command
 * name. On Windows that resolves through PATH, and when GNU tar precedes the Windows
 * bsdtar the drive-letter form `D:\path` is parsed as `host:path`, so tar tries to reach
 * SSH host `D`:
 *
 *   tar (child): Cannot connect to D: resolve failed
 *
 * These tests pin the resolution rule: on Windows the system bsdtar wins over whatever
 * PATH offers, a GNU tar is rejected rather than used, and arguments reach the process as
 * an argv array so spaces and shell metacharacters survive.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, win32 } from 'node:path'
import test from 'node:test'

import {
  createArchive,
  isGnuTarVersion,
  listArchiveEntries,
  listArchiveEntriesVerbose,
  resolveArchiveTool
} from './lib/archive-tool'

const workDir = mkdtempSync(join(tmpdir(), 'envforge archive tool '))
test.after(() => rmSync(workDir, { recursive: true, force: true }))

const GNU_VERSION = 'tar (GNU tar) 1.35\nCopyright (C) 2023 Free Software Foundation, Inc.'
const BSDTAR_VERSION = 'bsdtar 3.7.2 - libarchive 3.7.2 zlib/1.2.13.1-motley'

test('a GNU tar version string is recognised as GNU', () => {
  assert.equal(isGnuTarVersion(GNU_VERSION), true)
  assert.equal(isGnuTarVersion(BSDTAR_VERSION), false)
  assert.equal(isGnuTarVersion(''), false)
})

test('on Windows the system bsdtar wins even when GNU tar comes first in PATH', () => {
  const gitTar = ['D:', 'Program Files', 'Git', 'usr', 'bin', 'tar.exe'].join(win32.sep)
  const systemTar = ['C:', 'Windows', 'System32', 'tar.exe'].join(win32.sep)
  const asked: string[] = []

  const tool = resolveArchiveTool({
    platform: 'win32',
    systemRoot: 'C:\\Windows',
    pathValue: ['D:\\Program Files\\Git\\usr\\bin', 'C:\\Windows\\System32'].join(';'),
    exists: (candidate) => {
      asked.push(candidate)
      return candidate === systemTar || candidate === gitTar
    },
    probeVersion: (command) => (command === gitTar ? GNU_VERSION : BSDTAR_VERSION)
  })

  assert.equal(tool.command, systemTar)
  assert.equal(tool.name, 'windows-system-tar')
  assert.equal(tool.version, BSDTAR_VERSION)
  // The system candidate must be consulted before PATH is walked at all.
  assert.equal(asked[0], systemTar)
})

test('on Windows a GNU tar on PATH is refused when no usable system tar exists', () => {
  const gitTar = ['D:', 'Program Files', 'Git', 'usr', 'bin', 'tar.exe'].join(win32.sep)

  assert.throws(
    () =>
      resolveArchiveTool({
        platform: 'win32',
        systemRoot: 'C:\\Windows',
        pathValue: 'D:\\Program Files\\Git\\usr\\bin',
        exists: (candidate) => candidate === gitTar,
        probeVersion: () => GNU_VERSION
      }),
    (error: Error) => {
      // The failure must name the real problem, not merely "tar not found".
      assert.match(error.message, /GNU tar/i)
      assert.match(error.message, /drive-letter|Cannot connect to D:|host:path/i)
      return true
    }
  )
})

test('on Windows a non-GNU tar on PATH is a usable fallback when the system copy is absent', () => {
  const fallbackTar = ['D:', 'tools', 'bsdtar', 'tar.exe'].join(win32.sep)

  const tool = resolveArchiveTool({
    platform: 'win32',
    systemRoot: 'C:\\Windows',
    pathValue: 'D:\\tools\\bsdtar',
    exists: (candidate) => candidate === fallbackTar,
    probeVersion: () => BSDTAR_VERSION
  })

  assert.equal(tool.command, fallbackTar)
  assert.equal(tool.name, 'path-tar')
})

test('on Windows no tar at all fails clearly instead of falling through to a bare name', () => {
  assert.throws(
    () =>
      resolveArchiveTool({
        platform: 'win32',
        systemRoot: 'C:\\Windows',
        pathValue: 'D:\\tools',
        exists: () => false,
        probeVersion: () => null
      }),
    /no usable tar/i
  )
})

test('on non-Windows platforms the PATH tar is used as-is', () => {
  const tool = resolveArchiveTool({
    platform: 'linux',
    pathValue: '/usr/bin:/bin',
    exists: (candidate) => candidate === ['', 'usr', 'bin', 'tar'].join(win32.sep),
    probeVersion: () => GNU_VERSION
  })

  // GNU tar is correct on POSIX; the drive-letter objection is Windows-only.
  assert.equal(tool.name, 'path-tar')
  assert.equal(tool.version, 'tar (GNU tar) 1.35')
})

test('real archives round-trip through a directory name containing spaces and metacharacters', () => {
  const tool = resolveArchiveTool()
  const awkward = join(workDir, 'a b & c; d')
  mkdirSync(awkward, { recursive: true })
  writeFileSync(join(awkward, 'payload.txt'), 'archive-tool-probe')

  const archive = join(workDir, 'a b & c; d.tar.gz')
  createArchive(archive, awkward, tool)

  const entries = listArchiveEntries(archive, tool)
  const normalised = entries.map((entry) => entry.replace(/[\\/]+/g, '/').replace(/^\.\//, ''))
  assert.ok(
    normalised.includes('payload.txt'),
    `payload.txt missing from listing: ${entries.join(', ')}`
  )
})

test('a missing archive fails with the child exit status instead of passing silently', () => {
  const tool = resolveArchiveTool()
  const missing = join(workDir, 'does-not-exist.tar.gz')

  assert.throws(
    () => listArchiveEntries(missing, tool),
    (error: Error) => {
      assert.match(error.message, /tar/)
      assert.match(error.message, /status|exit/i)
      return true
    }
  )
})


test('large archive listings exceed the Node default buffer without ENOBUFS', () => {
  const dir = join(workDir, 'large-listing')
  mkdirSync(dir)
  // Long filenames make both real listings exceed 1 MiB without large file contents.
  for (let i = 0; i < 5500; i += 1) {
    writeFileSync(join(dir, `${i.toString().padStart(5, '0')}-${'x'.repeat(190)}.txt`), '')
  }
  const archive = join(workDir, 'large-listing.tar.gz')
  createArchive(archive, dir)
  const plain = listArchiveEntries(archive)
  const verbose = listArchiveEntriesVerbose(archive)
  assert.ok(Buffer.byteLength(plain.join('\n')) > 1024 * 1024)
  assert.ok(Buffer.byteLength(verbose.join('\n')) > 1024 * 1024)
  assert.equal(plain.filter(line => line.endsWith('.txt')).length, 5500)
})

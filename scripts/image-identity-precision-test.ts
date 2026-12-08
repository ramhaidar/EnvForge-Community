/**
 * Failure A root-cause evidence and precision characterization.
 *
 * `src/fork/module/Image/ImagePathSafety.ts` previously built `inode:${dev}:${ino}` from the JS
 * numbers returned by `statSync(path)` (no `bigint: true`). Node numbers are IEEE-754 doubles,
 * so any file id above 2^53-1 is rounded and two distinct ids can collapse to the same key.
 *
 * This host's NTFS volume reports inodes above 2^53 (for example `10133099163133764`), so the
 * old number path genuinely loses precision here. The `fileIdentityKey` regression test below
 * pins the corrected production path to exact BigInt ids; the arithmetic test pins the defect.
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { fileIdentityKey, formatFileIdentity } from '../src/fork/module/Image/ImagePathSafety'

/** The formula the frozen source used before the fix (numbers, `inode:dev:ino`). */
const numberKey = (dev: number, ino: number): string | undefined => {
  if (Number.isFinite(dev) && Number.isFinite(ino) && ino !== 0) {
    return `inode:${dev}:${ino}`
  }
  return undefined
}

/** The proposed fix: exact bigint ids, serialized without passing through Number. */
const exactKey = (dev: bigint, ino: bigint): string | undefined => {
  if (ino !== 0n) {
    return `inode:${dev.toString()}:${ino.toString()}`
  }
  return undefined
}

test('two distinct file ids above 2^53-1 round to the same JS number', () => {
  const base = 2n ** 54n
  const a = base + 1n
  const b = base + 2n
  assert.notEqual(a, b, 'the bigint ids are distinct')
  assert.equal(Number(a), Number(b), 'both ids round to the same double — the defect')
})

test('the number-based key collides for those ids while an exact key distinguishes them', () => {
  const base = 2n ** 54n
  const a = base + 1n
  const b = base + 2n
  assert.equal(numberKey(0, Number(a)), numberKey(0, Number(b)), 'current formula equates them')
  assert.notEqual(exactKey(0n, a), exactKey(0n, b), 'exact formula keeps them distinct')
})

test('zero ids still produce no identity, so absence handling is preserved', () => {
  assert.equal(numberKey(1, 0), undefined)
  assert.equal(exactKey(1n, 0n), undefined)
})

test('a real file identity is exact on this filesystem (BigInt path)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'envforge-ident-'))
  try {
    const file = join(dir, 'probe.bin')
    writeFileSync(file, 'probe')
    const numeric = statSync(file)
    const exact = statSync(file, { bigint: true })
    assert.equal(typeof numeric.ino, 'number')
    assert.equal(typeof exact.ino, 'bigint')

    // The corrected production path must return the exact BigInt identity.
    assert.equal(
      fileIdentityKey(file),
      formatFileIdentity(exact.dev, exact.ino),
      'fileIdentityKey must use the exact BigInt identity'
    )

    // Failure A evidence: when this volume reports an inode that is not exactly representable
    // as a double, the Number path has already lost precision, so the old formula could equate
    // two distinct files. (The shortest decimal rendering of the rounded double can coincidentally
    // match the exact decimal, so precision is asserted on the integer value, not the string.)
    if (BigInt(numeric.ino) !== exact.ino) {
      assert.ok(
        !Number.isSafeInteger(Number(exact.ino)),
        'a rounded Number id implies the inode exceeds 2^53-1'
      )
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

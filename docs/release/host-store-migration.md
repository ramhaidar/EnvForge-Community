# Host store migration and recovery

`host.json` holds the local site list. This document describes every format the build
accepts, what happens on migration, how a damaged file is handled, and what downgrade
compatibility means.

## Formats

| Format | Written by | How this build reads it | On success |
| --- | --- | --- | --- |
| **v2 envelope** `{version:2, hosts, sha256}` | this build | checksum of `hosts` is recomputed and compared | no rewrite |
| **v1 plain array** `[{...}]` | old development builds | parsed, every record validated | migrated to v2 |
| **v1 encrypted blob** (base64) | released upstream builds | decoded with the *public* half of the retired key | migrated to v2 |
| anything else | — | refused | preserved, recovery required |

### Why the encrypted format is still readable

Upstream wrote the file with `node-rsa` `encryptPrivate(...)`, which is the RSA private
operation, and read it with `decryptPublic(...)`, the RSA public operation. Reading only
needs the public exponent, so a legacy file can be decoded with the **public** key —
which is not a secret and is still shipped. Producing such a file needs the private key,
which is gone from this fork and must stay gone (see `SECURITY.md`).

Decoding is **not** authentication. A blob that decodes proves nothing about who wrote
it, so every migrated record is treated as untrusted input:

- `id` must be a finite number (numeric strings are converted);
- `name` must be a non-empty string;
- `port` must be an object whose published fields are finite numbers;
- `useSSL`, `autoSSL`, `isTop`, `isSorting` must be booleans;
- `ssl` must be `{cert, key}` strings, `nginx` an object, `reverseProxy` an array of
  `{path, url}`, `cronJobs` an array of objects;
- unknown fields are dropped rather than carried forward.

If any record fails, **the whole file is rejected**, not partially imported.

## What happens step by step

1. Read the file as bytes. A missing file is an empty list; a **zero-byte** or
   whitespace-only file is treated as an interrupted write and is *not* an empty list.
2. Detect the format.
3. For a legacy or v1 file: copy the original bytes to a **unique** recovery file
   `host.recovery-<timestamp>-<nonce>.json` (written with `wx`, so an existing copy is
   never overwritten), then write the v2 file.
4. For v2: verify the checksum. A mismatch is refused; the checksum is corruption
   detection, not a signature.
5. If the file cannot be read: copy the original bytes to a unique recovery file, write
   `host.json.recovery-required`, and fail with a message naming the recovery file.

## The recovery marker

While `host.json.recovery-required` exists, `saveHostList` refuses to write, so an
ordinary UI save cannot destroy data the user may still need. The marker records the
recovery file path. Removing the marker is the explicit recovery decision; passing
`{ recoverUnreadable: true }` to `saveHostList` is the programmatic equivalent and
clears the marker after a successful write.

The renderer surfaces the failure: the site list is left as it was, a message shows the
reason, and the recovery file is revealed in Explorer. An unreadable store is never
rendered as "you have no sites".

## Atomic writes

Every write goes to `.‹pid›-‹nonce›.tmp` in the same directory, is flushed with
`fsync`, closed, then renamed over `host.json`. A failed write unlinks its temp file and
leaves the previous file untouched. A crash between flush and rename leaves the old file
valid and a stray `.tmp` file that is never read as data.

## Downgrade compatibility

| Move | Result |
| --- | --- |
| v2 build reads v1 plain array | migrates, keeps a copy |
| v2 build reads v1 encrypted blob | migrates, keeps a copy |
| v1 plain-array build reads a v2 file | fails: it expects `[` or base64. The file is not damaged; the older build cannot read it |
| upstream encrypted build reads a v2 file | its `decryptPublic` throws, it backs the file up and shows empty. No data loss, but the sites do not appear |
| downgrade after migration | the recovery copy of the original file is still on disk, so a downgrade can be reversed by restoring it |

**Recommendation:** before downgrading, keep the `host.recovery-*` file that the
migration created. It is the exact pre-migration bytes.

## Tests

`scripts/community-host-store-test.ts` (27 tests) covers: real legacy fixture migration,
plain-array migration, v2 roundtrip, unknown version, corrupted checksum, invalid record
schema in both legacy and v2 files, empty and truncated files, failed atomic
replacement, existing-backup preservation, interrupted migration, repeated migration,
the no-empty-overwrite guard, explicit recovery authorization, and absence of private
key material in source and fixtures.

Fixtures live in `scripts/fixtures/host-store/` and contain fake site definitions only.

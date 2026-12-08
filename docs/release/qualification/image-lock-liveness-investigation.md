# Image destination lock — EPERM liveness investigation

Date: 2026-12-08. This section records the read-only diagnosis. Failure B was subsequently **patched under
the owner's A2 grant** (`publishLockMetadataRetry` in `ImageDestinationLock.ts`); the hypothesis below is the
diagnosis that justified that bounded retry, not a reproduction of the EPERM.

## What was observed (from prior aggregate runs)

Under full-suite contention the winning compression task sometimes aborts with a Windows
`EPERM` sharing violation while it is recording the temp-output ownership into its own lock
file. The abort is **fail-safe**: no overwrite, no destination published, no residue. It is a
liveness loss, not a safety defect.

## Code path (read this session)

`src/fork/module/Image/ImageDestinationLock.ts`:

- `attachTempOutputToLock` (lines 435-470) reads the current lock payload, re-verifies that the
  caller still owns it (`parsed.token === lock.token && parsed.pid === process.pid`), writes an
  updated payload to a fresh `.tmp.<pid>.<uuid>` file, `fsync`s it, then does
  `await rename(tempUpdatedPath, lock.lockPath)` (line 466).
- `tryCreateLockFile` (163-206) publishes the initial lock with a hard link (`link`), and treats
  `EPERM` there as a hard-link-unsupported condition, not as contention.

## Hypothesis for the `EPERM`

`rename()` onto an **existing** destination on Windows is a replace operation. If another
process concurrently holds the destination lock file open for reading (a contender in
`readFile(lock.lockPath)` doing the ownership check), the replace can fail with a Windows
sharing violation surfaced by Node as `EPERM`/`EACCES`. The writer still owns the lock (the
token is unchanged and no other owner exists); only the metadata update fails.

This is a **code-derived hypothesis**. It was not reproduced this session with a synthetic
fixture: on this host a normal `rename` over an open file did not fail, and the contention that
triggers it is timing-dependent. Confirming it needs instrumentation at the `rename` call inside
the frozen source, which is out of scope without the patch grant.

## Why it cannot be "fixed" by loosening exclusivity

The lock's safety comes from the atomic hard-link publish and the token re-check. A retry must
therefore:

- retry only transient `EPERM`/`EACCES` from the metadata `rename`, nothing else;
- bound the retry (small count with backoff, e.g. 3 attempts over <1s), then fail as today;
- re-read the lock and re-verify token + pid ownership before every retry, so a lost lock is
  never overwritten;
- keep the temp file cleanup and never publish a partial payload;
- never touch the initial hard-link publish path, so exclusivity is unchanged.

## Decision needed from the owner

**Decided.** The owner granted A2 on 2026-12-08 (`ask_user_question`, option "Authorize A1+A2 patches"); the
bounded ownership-aware retry above is implemented and verified (20×Bash + 20×PowerShell + 20 concurrent
stress rounds, zero failures). The table below is retained as the decision record.

| Option | Effect | Field |
|---|---|---|
| Accept the residual | Documented fail-safe refusal under extreme contention; no code change | `RESIDUAL_ACCEPTANCE=image-lock-liveness` |
| Bounded ownership-aware retry | Adds the retry above; needs production edit + the contention harness re-run | `IMAGE_LOCK_LIVENESS_PATCH=YES` |

Default is **do not patch**. The mandatory happy-path test must not be relabelled PASS because
it failed safely; if the residual is accepted, the exact affected claim is recorded and a
distinct meaningful test is preserved.

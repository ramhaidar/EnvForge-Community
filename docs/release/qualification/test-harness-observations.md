# Test-Harness Observations

Date: 2026-12-08 (UTC)
Scope: harness and runner behaviour, **not** application defects. Nothing here changes a product gate.

---

## VER-07 — GNU tar misparses `D:\…` as a remote host

`corepack yarn test:community-release-artifacts` and `corepack yarn validate:release-artifacts`
fail when GNU tar is resolved before Windows `tar.exe`:

```
tar (child): Cannot connect to D: resolve failed
tar: Child returned status 128
FAIL failed to inspect EnvForge-Community-libvips-8.18.7-source.tar.gz
```

GNU tar treats `D:\path` as `host:path` and tries to open an SSH connection to host `D`. Windows'
own `C:\Windows\System32\tar.exe` (bsdtar) does not. **Harness artifact, not a release defect.**

**The controlling variable is `PATH` order, not the shell.** Corrected during verification: an earlier
version of this note said "bash fails, PowerShell passes". A PowerShell process launched *from* Git
Bash inherits the MSYS `PATH` and fails identically (`pass 9 / fail 8`, plus
`validate:release-artifacts` exit 1), which disproves the shell-based explanation. Measured directly:

| Invocation | Resolved `tar` | Result |
|---|---|---|
| Git Bash, inherited `PATH` | `/usr/bin/tar` (GNU) | `test:community-release-artifacts` 8 failures, exit 1; `validate:release-artifacts` exit 1 |
| `PATH="/c/Windows/System32:$PATH"` (any shell) | `C:\Windows\System32\tar.exe` (bsdtar) | 17/17 pass, exit 0; `validate:release-artifacts` exit 0, `SHA256SUMS.txt` byte-identical |

Both commands also pass in the native PowerShell session, which resolves Windows `tar` first. The
workflow's Windows runner uses PowerShell and therefore hits the working path. Anyone re-running these
locally should ensure `C:\Windows\System32` precedes any MSYS `bin` directory — switching shells alone
is not sufficient if `PATH` is inherited. Do not "fix" the scripts.

---

## VER-09 — `test:community` aggregate result depends on machine contention

> **SUPERSEDED — read `ver-09-correction.md` first.** The four timing-dependent harness defects described
> below were corrected test-only on 2026-12-08. The corrected file passes 25/25 isolated (bash and pwsh),
> 10/10 concurrent runs, and 180/180 in the aggregate suite in both shells; the pristine `HEAD` file failed
> 10/10 concurrent runs. Everything below is preserved as the historical observation that motivated the fix,
> not as a current statement about the suite.

### Observation (historical)

`corepack yarn test:community` reported 179/179 in every aggregate run executed under Bash, but failed
in every aggregate run executed under PowerShell, and in half the deliberately contended Bash runs.

| Run mode | Runs | Result |
|---|---:|---|
| Aggregate, Bash | 3 | 179/179 pass, exit 0 (every run) |
| Aggregate, PowerShell (`pwsh -NoProfile`) | 3 | 177/179, 178/179, 178/179 — exit 1 (every run) |
| `tsx --test scripts/image-compress-dialog-test.ts` alone, Bash | 3 | 24/24 pass, exit 0 |
| `tsx --test scripts/image-compress-dialog-test.ts` alone, PowerShell | 3 | 24/24 pass, exit 0 |
| Two concurrent copies of the same file, Bash | 3 pairs | 3 of 6 failed |

### Failing assertions

Both are in `scripts/image-compress-dialog-test.ts`. The dominant one fails deterministically under
PowerShell aggregate load:

```
test at scripts/image-compress-dialog-test.ts:642
  explicit overwrite concurrency across independent processes protects backup and final output
  AssertionError: Expected values to be strictly deep-equal
    actual:   [ 0, 0 ]
    expected: [ 0, 2 ]
    at scripts\image-compress-dialog-test.ts:688:12
```

and intermittently at:

```
test at scripts/image-compress-dialog-test.ts:838
  atomic lock publication handles write failure, unsupported link, pre/post-publish termination...
  actual: true, expected: false   at scripts\image-compress-dialog-test.ts:906:12
```

### What the evidence supports

The test writes a worker script, spawns two `tsx` workers concurrently against the **same** source file
with different target widths, and asserts `codes.sort()` is exactly `[0, 2]` — one worker wins, the
other is refused by the destination lock. `ImageCompressTask.run()` returns `false` (exit 2) only when
the atomic lock acquisition fails.

`[0, 0]` therefore means both workers returned success. Two mechanisms produce that:

1. **Workers did not overlap.** The second worker started after the first released the lock, so it
   legitimately succeeded. Benign; the test's assumption that a 400 ms window always interleaves is
   simply wrong under load.
2. **The lock failed to exclude.** Both workers held the destination concurrently. That would be a
   real defect in the accepted lock design.

**The test cannot distinguish these two cases.** It asserts on exit codes only, and it aborts at line
688 before reaching line 692 (`only the winning process may create a backup`), which is the assertion
that would begin to discriminate. So this session's evidence does **not** prove a lock defect, and
does **not** prove the lock is sound under contention either. It proves the test is timing-dependent
and that its failure mode is ambiguous.

Consistent with the contention evidence: PowerShell aggregate runs add `corepack` → `yarn.cmd` → `cmd.exe`
wrapper processes, which raises contention enough to close the interleaving window; the same file
passes 24/24 in isolation in both shells; and Bash reproduces the failure only when deliberately
overloaded with a second concurrent copy of the suite.

### What was and was not changed

No application source or lock implementation was modified. The documented design
(`ImageDestinationLock` atomic hard-link publication, fail-closed on `EXDEV`/`ENOTSUP`/`EPERM`) is part
of the accepted engineering freeze and was not touched. The test file **was** modified: the correction
described below was applied and verified — see `ver-09-correction.md` for the result.

### Proposed correction (historical) — APPLIED, see ver-09-correction.md

Test-only, no product change:

- Force the interleaving instead of hoping for it: have both workers rendezvous on a barrier file after
  `ImageInfoFetchTask` and before `task.run()`, so the second worker is guaranteed to attempt lock
  acquisition while the first holds it; then assert `[0, 2]` is meaningful rather than incidental.
- Additionally assert, on the losing branch, that no second backup was created (already at line 692)
  and evaluate it *before* the exit-code assertion so a failure identifies which mechanism occurred.

The last paragraph of this historical section stated the gate as "179/179 in Bash and 24/24 in isolation".
That is no longer the record. The applied result is **`test:community` 180/180 in both shells (3/3 runs
each) and the isolated image suite 25/25 in both shells**, with the pristine `HEAD` file failing 10/10
under the same contention and the barrier-removal mutation failing red. The gate is recorded as a
corrected **test harness defect**, not a product failure — see `ver-09-correction.md`.

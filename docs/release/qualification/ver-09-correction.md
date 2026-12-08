# VER-09 — contention harness defects, corrected

Status: **test harness defect, corrected.** No application source, lock logic, packaging or lockfile was
changed. Four timing-dependent harness defects were corrected in `scripts/image-compress-dialog-test.ts`
only. This file supersedes the "OBSERVATION / evidence gap" framing in
`test-harness-observations.md` §VER-09 and in earlier report text.

## 1. Root causes, read from source (not inferred)

**RC-1 — `beforePublishLock` hook did not block.** `ImageDestinationLock.tryCreateLockFile` awaits
`options.beforePublishLock(...)` *before* `link()` publishes the lock (lines 184-190). The two tests that
used this hook wrote their readiness line and then called `setInterval`, returning `undefined`. Publication
therefore proceeded immediately, so:

- the "kill before publication" stage usually found the lock already published (`actual true`), and
- the temp lock file had already been unlinked by `tryCreateLockFile`'s `finally`.

Both assertions in the pre-publication stages (`lock absent` and `temp residue present`) can only hold if
publication is genuinely blocked. They passed before only by racing the parent's `SIGKILL` against `link()`.

**RC-2 — the overwrite race asserted an outcome without synchronising the critical section.** Two workers
were spawned concurrently and the exit codes were asserted to be `[0,2]`. Nothing guaranteed that the second
worker reached `acquireDestinationLock` while the first held it. `[0,0]` therefore had two possible causes
(no overlap, or a lock that failed to exclude) and the test could not tell them apart. It also aborted at the
exit-code assertion before reaching the backup assertions that would have discriminated.

**RC-3 — the stale-recovery racer round counted arrivals, not overlap.** Four racers acquired, held for
80 ms, released and printed `WIN`; the test required exactly one `WIN`. A racer that arrives after the first
has released is a *legitimate* sequential winner. Under spawn-skew (large under load) the round produced
`[WIN, LOSE, WIN, LOSE]`, which is two sequential waves, not two simultaneous owners.

**RC-4 — the non-overwrite race treated a Windows sharing violation as a test failure.** One worker died
with `EPERM: operation not permitted, rename '…\race.webp.envforge-lock.tmp.<pid>.<uuid>' -> '…\race.webp.envforge-lock'`
while the other process was reading that same lock file. This is a Windows sharing violation inside
`attachTempOutputToLock`, not a data-integrity failure.

## 2. What was changed (test-only)

| Harness | Change |
|---|---|
| Pre-publication kill (two stages) | hook now returns an unsettled promise after writing its readiness line, with an interval keeping the child alive; publication cannot occur before the kill |
| Explicit-overwrite contention | holder pauses inside the real critical section by overriding `saveBackupImage` on the test task instance, which runs *after* `acquireDestinationLock` and *before* any output; it acks its pid plus the on-disk payload; the parent verifies the on-disk token belongs to the holder before starting the contender |
| Contender assertion | must exit `2` **and** print a lock-specific failure (`locked by active process`), so an unrelated image error cannot satisfy it |
| Invariants added | holder token unchanged after the rejected contender; no contender backup; original byte-identical while the holder is paused; winner-only backup byte-identical to the original; output width authored only by the holder; no lock residue; a sequential overwrite after release must still succeed |
| Inverse role | a mirror round with the roles swapped, so the result cannot depend on launch order |
| Stale-recovery racer round | each holder creates an exclusive `wx` hold-marker; `EEXIST` means genuine overlap. The assertion is "no overlap" plus "at least one acquisition" instead of "exactly one arrival" |
| Non-overwrite race | workers now report `{ok, errorMessage}` on stdout with stderr piped; assertions are safety-based (never two winners, refusal must be for an ownership/concurrency reason, destination presence must match the winner count, no residue) |
| Negative control | a new test holds the real lock in-process and requires the worker to be refused with the lock-specific message, then requires the same overwrite to succeed after release; it also asserts the outcome helper rejects `[0,0]` and `[2,2]` and accepts `[2,0]` |

No assertion was deleted or relaxed to make the suite pass; the safety property was made *stronger*
(mutual exclusion proven by an exclusive file, not inferred from exit codes).

## 3. Evidence

### 3.1 Corrected harness

| Run mode | Invocations | Result |
|---|---:|---|
| Isolated file, bash | 3 | 25/25 pass, exit 0, every run |
| Isolated file, PowerShell | 3 | 25/25 pass, exit 0, every run |
| Two concurrent isolated copies (5 pairs) | 10 | all 25/25 pass, exit 0 |
| `corepack yarn test:community`, bash | 3 | 180/180 pass, exit 0 |
| `corepack yarn test:community`, PowerShell | 3 | 180/180 pass, exit 0 |

### 3.2 A/B against the pristine file

`git show HEAD:scripts/image-compress-dialog-test.ts` extracted read-only (nothing reverted) and run 10×
concurrently on the same host: **10/10 runs failed, 3-7 failures each**:

```
16 × explicit overwrite concurrency across independent processes protects backup and final output
18 × serialized stale-lock recovery prevents Process B from moving or deleting Process A lock
 2 × two independent processes targeting the same destination never overwrite each other
```

The corrected file: 10/10 runs green under the same load.

### 3.3 Mutation check

The barrier was deleted in a disposable copy (`scripts/.tmp-mutation-image-test.ts`, deleted after use).
Result: **exit 1, 24/25**, with

```
AssertionError: contender must fail; stdout={"ok":true,"errorMessage":""}   0 !== 2
```

which is exactly the `[0,0]` mode. The harness now rejects the condition it previously accepted silently.

## 4. Residual finding — open, needs an owner decision

Under extreme contention (10 concurrent suites) a *winning* process can abort with the Windows `EPERM`
sharing violation shown in RC-4, while a concurrent process is reading the same lock file. Observed once in
30 corrected-harness runs, with full diagnostics captured (`worker exit=2`,
`errorMessage: 保存图片失败: EPERM … rename`). The behaviour fails **safe**: no overwrite, no destination
written, no temp or lock residue, and the other worker was refused for the normal lock reason.

It is a liveness/robustness observation about `attachTempOutputToLock`, it predates this session, and it is
**not** evidence of double ownership. Changing it means changing production lock code, which the freeze
forbids without approval. Classification: open, owner decision required, not a release-blocking safety
defect.

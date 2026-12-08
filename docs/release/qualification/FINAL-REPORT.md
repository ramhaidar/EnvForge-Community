# EnvForge Community 4.21.1 — Final Qualification and Compliance Handoff

Date: 2026-12-08 (UTC)
Repository: `D:\GitHub\FlyEnv` · branch `master`
Frozen candidate: **fifteenth build**, source `ddb8ce18a01070c1eca9872f211eefaab2525925`
Verdict: **`BLOCKED FOR PUBLIC RELEASE`** — frozen candidate preserved
Protected technical verdict: **`TECHNICAL QUALIFICATION FAILED — frozen candidate preserved; defect approval required`**

This is not a rewrite. No application source, dependency, lockfile, packaging or licence field was
changed. Every change is documentation or evidence.

---

## 1. Candidate identity and preservation

### 1.1 Artifact hashes — recomputed 2026-12-08, all match the frozen record

| File | Bytes | SHA-256 |
|---|---:|---|
| `release-community/EnvForge-Community-Setup-4.21.1.exe` | 155,302,807 | `424a60a3de8d993bdd2146d3e31d71e311d824c8029e023494a9ab22523bf5ba` |
| `release-community/EnvForge-Community-Portable-4.21.1.exe` | 155,023,673 | `02e007b3badb379ad59d80c2fc0cb9c1c89ebb3aebcb7a26d74636153d0b21b3` |
| `release-community/EnvForge-Community-libvips-8.18.7-source.tar.gz` | 28,065,484 | `025ed83eb64f038eda338c7b629d51128a96ca6671a1a179ee115deeaa1cfa04` |
| `release-community/win-unpacked/EnvForge.exe` | 210,896,896 | `0abb6a1721f41bc06b6c17bdd90e972db0ec6b8b076aabeb1467065646bb9e5d` |
| `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe` | 4,242,944 | `f061b22e02982634e63b4b7cd6bd9a085ddfb973f408394bafd34f48931d0009` |

`release-community/SHA256SUMS.txt` — `c4bdbe08870c7e0b27f0b9d1d8b0dec2ea4bbd5bc90de2201371107688e592ed`, byte-identical before and after the validator regenerated it.

`yarn.lock` — `5de3efc426b49a6e04854a6ae02215d9b9fd0d8e24024b4211a44e7cb68c7e07`, unchanged, clean both staged and unstaged.

### 1.2 Git state — changed during this session by another party, recorded not reverted

```
b430b41d  (state at session start)
  ↓ another session / owner created 5 commits, docs-only
14f35b4d  docs(release): refresh acceptance matrix, verdict and known issues
  ↓ one further docs-only commit
178c55c2  (HEAD now; remote master is identical)
```

Files touched by those commits: 7 release documents, 12 new files under `docs/release/qualification/`,
and `.pig/.gitignore` + `.pig/memories/MAIN.md`. The directory holds 15 files after this session's work;
the three untracked additions (`test-harness-observations.md`, `FINAL-REPORT.md`, `ver-09-correction.md`)
are working-tree files, not commits. **No `src/`, `package.json`, `yarn.lock` or
packaging change.** Verified `git diff --name-only b430b41d..HEAD` and
`git merge-base --is-ancestor ddb8ce18 HEAD` → still an ancestor.

This session did **not** run `git commit`. The commits are attributed to another party and were left
in place per the workspace guard. Working tree at handoff: `docs/release/qualification/qualification-summary.md`
modified, `docs/release/qualification/test-harness-observations.md` untracked. No stray probe files.

---

## 2. Gate outcome

### 2.1 Acceptance matrix — one authoritative count, enforced by test

| Status | Count |
|---|---:|
| PASS | 54 |
| NOT RUN | 5 |
| BLOCKED | 9 |
| ACCEPTED (unsigned) | 1 |
| FAIL | 0 |
| **Total rows** | **69** |

Enforced by `scripts/community-workflows-test.ts` → *"the acceptance totals match the matrix rows and
the verdict"*. The test re-derives counts from the matrix rows and cross-checks `final-verdict.md`, so a
declared number that does not match the rows fails the suite.

### 2.2 Blocking gates and unexecuted gates

The table has nine rows: six are K-gates (K1, K2, K4, K5, K6, K7) plus publication authorisation, and
the last two are gates that are **not run** rather than blocked.

| Gate | Status | What is missing | Who can close it |
|---|---|---|---|
| Publication authorisation | **BLOCKED** | An actual owner decision | Owner only |
| **K1** repository licence | **BLOCKED** | `LICENSE` is BSD-3-Clause (2023, `524cc31a`); `package.json` says MIT (2020); scope unresolved | Owner / rights holder |
| **K2** native notices + `plugins/*` rights | **BLOCKED** | `LGPL-3.0.txt`, `MPL-1.1.txt`, `sharp-libvips` notices, LGPL-linked corresponding source; no licence in any `plugins/*` subtree | Owner / legal |
| **K4** clean machine | **BLOCKED** | No Sandbox, no VM (proven, not assumed) | Owner + admin |
| **K5** coexistence | **BLOCKED** | No legitimate official FlyEnv build | Owner |
| **K7** protected environment | **BLOCKED** | `release` environment does not exist (`total_count: 0`) | Owner |
| **K6** name | **BLOCKED** | Four adjacent tools use `EnvForge`; no clearance claimed | Owner / counsel |
| Runner execution | **NOT RUN** | Dispatch authorisation only — repo is public at the exact frozen SHA | Owner |
| GUI-observed tests | **NOT RUN** | No screenshot/input capability | Owner |

---

## 3. Tests executed this session

| ID | Command / action | Result | Exit |
|---|---|---|---|
| VER-01 | `Get-FileHash` over five frozen artifacts + `SHA256SUMS.txt` + `yarn.lock` | **PASS** — all match | 0 |
| VER-02 | `corepack yarn test:community` | **PASS 180/180** in Bash and in PowerShell, 3/3 runs each — see §4.1 | 0 |
| VER-09 (isolated) | `tsx --test scripts/image-compress-dialog-test.ts` alone, Bash and PowerShell | **PASS 25/25** in both shells, 3/3 each — see §4.1 | 0 |
| VER-03 | `corepack yarn test:plugin-policy` | **PASS 55/55** | 0 |
| VER-04 | `corepack yarn test:community-workflows` | **PASS 28/28**, totals test included | 0 |
| VER-05 | `corepack yarn test:community-release-artifacts` | **PASS 17/17** (Windows `tar.exe` first in `PATH`) | 0 |
| VER-06 | `corepack yarn validate:release-artifacts` | **PASS**; `SHA256SUMS.txt` rewritten byte-identically | 0 |
| VER-08 | `git diff --check`, `yarn.lock` exit-code checks | **PASS** | 0 |
| REDIS-01 | `ENVFORGE_REDIS_BIN=…\redis-server.exe corepack yarn tsx scripts/redis-module-live-smoke.ts` | **PASS** — `{"ok":true,"port":60359,"ping":"PONG","exited":true}` | 0 |
| **REDIS-02a** | disposable probe: real `redis-server.exe` holds port P, managed instance configured on P, `startService` called | **PASS** — 2 runs, ports 57254 / 62493, both exit 0 | 0 |
| ENV-01 | hash-verified portable copy launched as standard user; processes/data root/log inspected; owned PIDs closed | **PASS** — title `EnvForge Community`, adjacent data root, 0 writes to `%APPDATA%\envforge-community`, 0 orphans | 0 |

### 3.1 REDIS-02a — the substantive new result

Earlier records said the collision test required a GUI. That was wrong. Reading the code showed
`detectRedisPortCollision` runs inside `buildStartFailureError` in `src/fork/module/Redis/index.ts`
(~line 251), reached from the reject paths at 320/338 driven by `startService` — fork-level, not UI-level.

A disposable probe (written, run, deleted) drove the real module twice against a real occupied port:

```
[REDIS_PORT_COLLISION:PORT=62493] Redis failed to start because port 62493 is already in use by
another process. Open Redis Configuration to choose another port.
Could not create server TCP listening socket 127.0.0.1:62493: bind: No such file or directory
```

Asserted: classified as a collision and not a generic spawn error; the message names the **actual**
conflicting port; no managed process survived; the unrelated fixture still answered `PONG`.

This proves detection, attribution, keep-stopped and unrelated-owner survival **against the real
native binary**. It does **not** prove the packaged modal or the Open-Configuration recovery path —
that row stays NOT RUN.

---

## 4. Test-harness observations (not product defects)

### 4.1 VER-09 — contention harness defects, corrected

Status: **test harness defect, corrected** (was recorded as an open evidence gap). Four timing-dependent
defects were corrected in `scripts/image-compress-dialog-test.ts` only; no application source, lock logic
or lockfile changed. Full record: `docs/release/qualification/ver-09-correction.md`.

Root causes, read from the implementation:

- `beforePublishLock` is awaited *before* `link()` (lock lines 184-190), but the two hooks returned
  `undefined`, so publication proceeded instantly and the pre-publication assertions passed only by racing
  the parent's `SIGKILL`.
- The overwrite race asserted `[0,2]` without synchronising the critical section, so `[0,0]` could mean
  either no overlap or a lock that failed to exclude.
- The stale-recovery racer round counted arrivals, not overlap; racers arriving after a release were
  legitimate sequential winners.
- The non-overwrite race treated a Windows `EPERM` sharing violation in `attachTempOutputToLock` as
  plain failure.

Evidence after correction:

| Run mode | Invocations | Result |
|---|---:|---|
| Isolated file, bash | 3 | 25/25, exit 0 |
| Isolated file, PowerShell | 3 | 25/25, exit 0 |
| Two concurrent isolated copies | 10 | all 25/25, exit 0 |
| `test:community`, bash | 3 | 180/180, exit 0 |
| `test:community`, PowerShell | 3 | 180/180, exit 0 |

A/B against the pristine `HEAD` file, 10× concurrently: **10/10 runs failed** (18 stale-recovery, 16
overwrite, 2 non-overwrite failures). Barrier-removal mutation: **red**, `contender must fail … 0 !== 2`.

One residual observation stays open and is not a safety defect: under extreme contention a winner can
abort on a Windows `EPERM` sharing violation while another process reads the same lock file. It fails safe
(no overwrite, no residue) but loses liveness. Changing it requires a production-code decision.


### 4.2 VER-07 — GNU tar vs Windows tar

`test:community-release-artifacts` and `validate:release-artifacts` fail when GNU tar resolves before
Windows `tar.exe`, because GNU tar reads `D:\path` as `host:path` and tries to SSH to host `D`.

Attribution corrected this session: the controlling variable is **`PATH` order, not the shell**. A
PowerShell process launched *from* Git Bash inherits the MSYS `PATH` and fails identically
(`pass 9 / fail 8`, validate exit 1). With `C:\Windows\System32` first, both pass in either shell
(17/17, validate exit 0, `SHA256SUMS.txt` byte-identical). The Windows runner uses PowerShell and hits
the working path. Harness artifact, not a release defect.

---

## 5. Corrected false claims

Six factual errors were found and corrected. Each was a claim that looked plausible and was wrong:

| Claim | Correction | Evidence |
|---|---|---|
| "No Redis binary on this host" | 7.4.0 is present at `D:\laragonzo\bin\redis\redis-x64-7.4.0\`, SHA-256 `79b9adb7…` | hash + version check |
| "Redis collision test needs a GUI" | Detection is fork-level and was executed headlessly | code path + REDIS-02a |
| `libimagequant` is GPLv3/commercial | **BSD-2-Clause**, `lovell` fork, `build/libimagequant.mk` in `build-win64-mxe` v8.18.7 | pinned recipe |
| "28 transitive libraries" | 28 recorded components **including** `libvips` itself | `versions.json` |
| "`plugins/` source is not redistributed" | Source **is** redistributed by publishing the repo; only the binaries exclude it | electron-builder `files` allowlist |
| `community-release.yml` has an `APPROVED` input | Inputs are `version`, `mode` ∈ {validate, dry-run, publish}, `legal_clearance`; `validate` is the no-upload first run | actual YAML |

`workflow-dry-run.md` also separates CI-pinned `ACTIONLINT_VERSION: 1.7.7` from the local 1.7.12.

---

## 6. Independent review findings

Three verifier passes and one self-audit. **Six verifier findings raised, six confirmed, none
rejected** — every one corresponded to real text in the workspace. Two further defects were found by
self-audit and are labelled as such, not counted as verifier findings.

### Round 1 — five findings, all confirmed

| # | Finding | Action |
|---|---|---|
| 1 | `release-candidate.md` G4/G5 still claimed the Redis binary was absent | G4/G5 rewritten; G6 corrected to the API-verified environment state |
| 2 | `known-issues.md` K11 contradicted the K15 correction | K11 rewritten, absence claim retracted for Redis |
| 3 | The native collision test was executable headlessly; the blocker was misattributed to the GUI | Disposable probe written, run twice, REDIS-02a recorded PASS |
| 4 | `final-verdict.md` said "no service binaries were exercised" beside its own contradiction | Rewritten; relocation result attributed to matrix 4.6 as earlier evidence |
| 5 | Matrix 5.7 still named `libimagequant` as a BLOCKED library and said "28-library" | 5.7 rewritten |

### Round 2 — one finding, confirmed

`redistribution-report.md` and `known-issues.md` K2 still listed `libimagequant` as an unresolved
obligation, contradicting `libvips-compliance.md`, matrix 5.7 and the K2 evidence record. This matters
because `redistribution-report.md` is the table the owner uses to decide which rights to obtain — it
would have sent the owner pursuing a GPL/commercial grant that the pinned recipe shows is not owed.
Both corrected to name only `libheif` (LGPL-3.0-or-later, HEVC disabled), the missing notice texts and
the missing LGPL-linked corresponding source. Recorded as finding 6 in
`qualification-summary.md`.

### Round 3 — passed, no findings

### Self-audit — two defects, corrected (not verifier findings)

1. **Deliverable 3 was half-delivered.** `VM-01..VM-12`, `COEX-*` and relocation rows were cited but
   defined nowhere — results without a plan. A reviewer given a VM could not have executed the gate
   without inventing procedure. Added `clean-machine-plan.md` with per-row preconditions, steps,
   expected observation and pass criterion.
2. **`test:community` was reported as unconditionally green.** It is not. See §4.1.

### The pattern, stated plainly

Rounds 1 and 2 and the self-audit were the same failure mode: a claim corrected in one file while its
contradiction was left standing in a sibling file. After each factual correction the set of files
repeating that claim needs to be enumerated and swept, not sampled.

---

## 7. Owner decision packet — 13 decisions, none closable by an agent

1. **Publication itself.** The only decision that actually gates release. No agent may authorise it.
2. **K1 licence scope.** Adopt BSD-3-Clause as authoritative and align `package.json`/`AGENTS.md`, or send the drafted upstream question and wait. *Draft prepared, unsent.*
3. **K2 `plugins/*`.** Establish rights, or exclude un-cleared subtrees from the public source branch.
4. **K2 native notices/source delta.** Authorise a future packaging change shipping `LGPL-3.0.txt`, `MPL-1.1.txt`, the `sharp-libvips` `THIRD-PARTY-NOTICES.md` and per-component notices; expand the corresponding-source bundle.
5. **K2 portable format.** Self-extracting `.exe` vs extractable directory/ZIP — LGPL DLL replaceability is the mechanism relied on.
6. **K6 name.** Jurisdictions and scope; retain provisionally, commission counsel review, or rename.
7. **K4 clean environment.** Authorise enabling Windows Sandbox (admin + reboot) or supply a disposable Windows 11 x64 VM.
8. **K5 coexistence.** Authorise downloading a legitimate official FlyEnv build and installing it inside the disposable environment only.
9. **CI dispatch.** `workflow_dispatch` of both workflows on `ramhaidar/EnvForge-Community` at `master`, `mode=validate`, `legal_clearance=false`. Dispatch only — no commit, push, tag, release or upload.
10. **K7 protected environment.** Create `release` with a required reviewer other than the dispatching account, self-review prevented, deployments restricted to tags.
11. **Plugin lifecycle fixture.** Benign licensed plugin on a restricted HTTPS endpoint with a valid chain — no root CA install, no verification bypass, no public tunnel — plus a second version and a GUI-observed run.
12. **GUI-observed run.** A GUI-automation session or a human observer for the click-driven rows.
13. **Acceptance standard for residual gaps.** If any gate stays open at publication, state in writing which gates are consciously accepted.

Prepared but **not executed**:

```
gh workflow run community-ci.yml --repo ramhaidar/EnvForge-Community --ref master
gh workflow run community-release.yml --repo ramhaidar/EnvForge-Community --ref master \
  -f version=4.21.1 -f mode=validate -f legal_clearance=false
```

---

## 8. What this packet does not prove

- **No GUI interaction** was possible. Every visible-state claim is NOT RUN, never inferred from process state. A running window title is not a rendering test; a created data root is not a lifecycle test.
- **No clean machine.** ENV-01 is one launch on a developer host with developer runtimes present.
- **No runner execution.** Structural workflow assertions are not runner results. A green `actionlint` or 28 structural tests is not a Windows runner pass.
- **No legal opinion.** K1, K2 and K6 are rights questions. An accepted technical limitation is not a licence.
- **The lock is not proven exclusive under contention** (§4.1). It is also not disproven.
- **K3 remains ACCEPTED unsigned** — checksums verify the file, not the publisher.

---

## 9. Side effects

No commit, push, tag, release, upload, workflow dispatch, environment creation, elevation, software
install, firewall/hosts/PATH change, or contact with any upstream/legal party occurred in this session.

Local writes: the qualification documents, one disposable probe file (deleted after use), disposable
temp directories under `D:\Mise\temp\` (removed), and one hash-verified portable copy (deleted). All
test-owned processes closed; `0` remaining. `%APPDATA%\envforge-community` left untouched.
Pre-existing temp directories not created here were left alone.

---

## 10. Files

**Added — `docs/release/qualification/` (14 documents)**

`baseline-verification.md` · `k1-license-evidence.md` · `k2-native-component-evidence.md` ·
`k2-distribution-evidence.md` · `k6-name-search.md` · `environment-qualification.md` ·
`clean-machine-plan.md` · `redis-qualification.md` · `plugin-qualification.md` · `ci-qualification.md` ·
`test-harness-observations.md` · `owner-decisions.md` · `qualification-summary.md`

**Modified — 7 tracked release documents**

`workflow-dry-run.md` · `libvips-compliance.md` · `redistribution-report.md` · `release-candidate.md` ·
`known-issues.md` · `final-verdict.md` · `release-acceptance-matrix.md`

**Deleted:** `scripts/.tmp-redis-collision-probe.ts`, `scripts/.tmp-mutation-image-test.ts` and `scripts/.tmp-baseline-image-test.ts` — disposable probes, removed after use, never part of the candidate.

**Added by the VER-09 correction:** `docs/release/qualification/ver-09-correction.md`.

**Modified by the VER-09 correction:** `scripts/image-compress-dialog-test.ts` — test-only harness fix, the
only non-documentation change in this session; `docs/release/qualification/test-harness-observations.md`
(§VER-09 marked superseded).

---

## 11. Stop statement

All independent authorised work is complete. The candidate is preserved with matching hashes, one
authoritative matrix at 69 rows, and 13 batched owner decisions. Publication remains the owner's
decision and is **BLOCKED FOR PUBLIC RELEASE**.

No sixteenth build, broad audit, feature work, lock redesign or unauthorised remote operation was
performed, and none should be started on the basis of this packet.

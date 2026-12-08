# Session Task Ledger — 2026-12-08 (corrected baseline)

Authority: corrected qualification prompt against snapshot `FlyEnv-20261208-162009.zip`
(SHA-256 `d552cdf06fb507048eab3e4cea82cbb7df361587f8029dfa51a35cb411489373`).
Work is performed in the owner's `D:\GitHub\FlyEnv` checkout, read-only against preserved candidates.

## Provenance captured at session start (2026-12-08T09:32Z)

| Ref | Value |
|---|---|
| `git rev-parse HEAD` | `73ac2ef1fb8e1b71cef2352356f63cf997251d82` |
| branch | `master` |
| commits ahead of `origin/master` | 19 |
| `git rev-parse origin/master` | `178c55c2e4bb027fbdb8d0fbf2c6755d31ae18f4` |
| `git status --short` | clean (no staged/unstaged/untracked) |
| `git diff --check` | clean |
| `git remote -v` | `origin https://github.com/ramhaidar/FlyEnv`; `upstream https://github.com/xpf0000/FlyEnv.git` |

Frozen artifact hashes re-verified this session (`sha256sum`), all match the frozen record:

| Asset | SHA-256 | Match |
|---|---|---|
| 15 Setup | `424a60a3de8d993bdd2146d3e31d71e311d824c8029e023494a9ab22523bf5ba` | yes |
| 15 Portable | `02e007b3badb379ad59d80c2fc0cb9c1c89ebb3aebcb7a26d74636153d0b21b3` | yes |
| 15 libvips source | `025ed83eb64f038eda338c7b629d51128a96ca6671a1a179ee115deeaa1cfa04` | yes |
| 15 unpacked EnvForge.exe | `0abb6a1721f41bc06b6c17bdd90e972db0ec6b8b076aabeb1467065646bb9e5d` | yes |
| 15 helper | `f061b22e02982634e63b4b7cd6bd9a085ddfb973f408394bafd34f48931d0009` | yes |
| 16 Setup | `8ed29c9651e7b6686dcd5dd0ade77fd760b4e0594c408085801c5b0d7b54069c` | yes |
| 16 Portable | `aa91e1aa8ea90ab6b392a41df4b387a8c695056ad8eeb5eaa964b6c5f7d7d93f` | yes |
| 16 libvips source | `076b2320fd0d2dc8dd2829a7b0a805ae22a7b750e0c52bb39f4846d04a62de78` | yes |
| 16 native source | `66402b867f1964a4d5034ba7a32e71a29871463a8e047c2ddb53dda506fb50e8` | yes |
| `yarn.lock` | `5de3efc426b49a6e04854a6ae02215d9b9fd0d8e24024b4211a44e7cb68c7e07` | yes |

Candidates located: fifteenth at `release-community/` and `D:\Mise\preserve\fifteenth\`;
sixteenth at `D:\Mise\builds\sixteenth\`. The sixteenth directory does not contain `latest.yml` or the
setup `.blockmap`; the fifteenth directory still does (frozen, not cleaned).

## Grant audit (user-role + ask_user toolResult)

- `COMPLIANCE_BUILD=YES` — 2026-12-08T08:37:51Z, **spent** on the sixteenth build. Not requested again.
- No other owner grant for image-identity patch, image-lock liveness patch, build, push, dispatch,
  environment creation, K1/K2/K4/K5/K6/K7 action, or publication exists in this session.

## Work units

Status legend: TODO / DOING / DONE / BLOCKED / NOT RUN.

| # | Unit | Status | Evidence |
|---|---|---|---|
| 1 | Provenance + ledger | DONE | this file |
| 2 | Harden `validateNativeSourceBundle` (manifest + byte hashes + LGPL-2.1 + unsafe members) | TODO | — |
| 3 | Require native source bundle in strict mode; historical waiver distinct | TODO | — |
| 4 | Native source preparation CLI (explicit out/cache, missing-input errors) | TODO | — |
| 5 | Isolated output-path guard (reject frozen/aliased paths) | TODO | — |
| 6 | Auto-remove generated update descriptors from owned fresh output | TODO | — |
| 7 | Workflow asset contract parity including native source | TODO | — |
| 8 | Deterministic >2^53 file-identity test (test-only) | TODO | — |
| 9 | Failure B EPERM read-only investigation | TODO | — |
| 10 | Docs reconciliation | TODO | — |
| 11 | Targeted suites + community aggregate | TODO | — |
| 12 | FINAL-REPORT rewrite + decision packet | TODO | — |

## Measured results (2026-12-08, this checkout)

All commands run from `D:\GitHub\FlyEnv`; raw logs under `/tmp/*.log`.

| Suite | Shell | Result | Exit |
|---|---|---|---|
| `yarn test:community` | Bash | 248/248 pass, 0 fail | 0 |
| `yarn test:community` | PowerShell | 248/248 pass, 0 fail | 0 |
| `yarn test:plugin-policy` | Bash | 55/55 | 0 |
| `yarn test:community-zip` | Bash | 9/9 | 0 |
| `yarn test:native-compliance` | Bash | 34/34 | 0 |
| `yarn test:archive-tool` | Bash | 8/8 | 0 |
| `yarn validate:release-artifacts --dir=<disposable sixteenth copy>` | Bash | pass; SHA256SUMS now includes native source `66402b8…` | 0 |
| `validate:release-artifacts --dir=release-community` (strict, fifteenth) | Bash | fails: missing notices + missing native source (expected historical) | 1 |
| `validate:release-artifacts --historical --dir=release-community` (fifteenth) | Bash | fails on exactly the two update descriptors (expected) | 1 |
| hardened `validateNativeSourceBundle` on real sixteenth bundle (read-only) | Bash | 0 problems, 9 components | 0 |

New test files added: `native-source-validation-test.ts` (18), `release-safety-test.ts` (10),
`image-identity-precision-test.ts` (4). Community aggregate grew from 219 to 248.

The image-compress image suite ran clean in both shells this session; the historical
`217-219/219` instability (Failure A/B) is unpatched and recorded as residual, not reclassified
PASS.

## A1/A2 patches (after owner authorization, 2026-12-08)

- Production files changed: only `src/fork/module/Image/ImagePathSafety.ts` (+17/−7) and
  `src/fork/module/Image/ImageDestinationLock.ts` (+67/−3). Full hunks: `a1-a2-diffs.diff`.
- **Failure A root cause (evidenced):** this NTFS volume returns inodes above 2^53-1
  (`23925373021956210`, `10133099163133764`). A double cannot represent every 64-bit id, so the old
  number key can equate two distinct files — the reported symptom.
- **Fix A:** `statSync(path, { bigint: true })` + `formatFileIdentity(dev, ino)` exact decimal strings;
  all absence/error guards preserved (missing, non-file, zero inode, stat error → `undefined`).
- **Fix B:** bounded `publishLockMetadataRetry` — retries only `EPERM`/`EACCES`, re-verifies token+pid
  ownership before every attempt, 6 attempts / 10 ms linear backoff, fail-closed on exhaustion.
- **RED:** `image-identity-lock-fix-test.ts` did not load before the exports existed.
- **GREEN:** fix test 9/9, precision test 4/4, `image-compress-dialog-test.ts` 25/25.
- **Verification (zero product failures):** `test:community` 257/257, Bash 20/20 consecutive,
  PowerShell 20/20 consecutive; concurrent image stress 20 rounds × 3 parallel, 0 failures; precision
  test 10/10.
- **Honesty note:** two early loops (18/20, then 2/20) failed only on my own probe test's incorrect
  assertion (parity/decimal-string coincidence); fixed on evidence. No product path failed, nothing
  suppressed, no selective rerun.

## Reviewer cross-check (2026-12-08T10:06Z)

- **Confirmed + fixed (doc accuracy):** FINAL-REPORT §0.1 said the native bundle requires "all five licence
  texts"; `REQUIRED_NATIVE_BUNDLE_FILES` is `SOURCE-MANIFEST.json` + four texts (`LGPL-2.1`, `LGPL-3.0`,
  `GPL-3.0`, `MPL-1.1`). `Apache-2.0-sharp-win32-x64.txt` is in the packaged payload, not this bundle. Wording
  corrected.
- **Confirmed (real gap, not a doc fix):** the workflow prepare step reads a cache nothing populates, so it
  fails closed on a clean runner. The verifier's suggested "download the nine pinned archives" is only partly
  possible: 4 of the 9 (`exif`, `fribidi`, `pango`, `rsvg`) have empty `sourceSha256`, so a verifiable
  download would require inventing pins. Kept the fail-closed step, corrected the overclaim in FINAL-REPORT
  §0.1/§0.3 and the packet, and recorded provisioning as blocked prerequisite F1. Validation was not relaxed.

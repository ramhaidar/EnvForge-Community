# Owner Decision Packet — 2026-12-08

One consolidated request. Each row is a single decision. **Default for every row is NO**: nothing
below happens unless you answer. Answer with the field name(s) on the right.

Candidate state (re-measured at completion, `session-ledger.md`): `HEAD` `5260f11c`, `src/` clean at
HEAD (`ImagePathSafety.ts` blob `0d5529b0…`, `ImageDestinationLock.ts` blob `339697f3…`), working tree
carrying 9 uncommitted doc/script files from this pass; a third party advanced HEAD from `73ac2ef1`
during the pass. Fifteenth at `release-community/`, sixteenth at `D:\Mise\builds\sixteenth\`;
`test:community` **260/260** at completion (257/257 across the 20×20 loops). Top-level verdict remains **BLOCKED FOR PUBLIC RELEASE**.

## A. Production source patches (each needs its own field)

| # | Operation | Why | Side effects | Default | If NO |
|---|---|---|---|---|---|
| A1 | Apply `statSync(path, { bigint: true })` + `0n` checks + string serialization in `src/fork/module/Image/ImagePathSafety.ts` | The number-based `inode:${dev}:${ino}` key provably collides for two ids above 2^53 (`image-identity-precision-test.ts`). Hypothesis for Failure A, not a proven NTFS reproduction | Small, isolated; changes identity key format; needs the image suite re-run | **GRANTED (applied)** — `ask_user_question`, 2026-12-08 | — (applied) |
| A2 | Add a bounded, ownership-aware retry around the metadata `rename` in `attachTempOutputToLock` | `EPERM` sharing violation can abort the lock winner under contention (liveness, fail-safe). `image-lock-liveness-investigation.md` | Adds retry logic to a frozen concurrency file; must not relax exclusivity | **GRANTED (applied)** — `ask_user_question`, 2026-12-08 | — (applied) |

## B. Remote identity and transfer (each is a separate grant)

| # | Operation | Why | Side effects | Default | If NO |
|---|---|---|---|---|---|
| B1 | Name the exact destination repository and ref | `origin` is `ramhaidar/FlyEnv`; every report names `ramhaidar/EnvForge-Community`. A push/dispatch target cannot be guessed | None (naming only) | **NO** | Remote work cannot proceed |
| B2 | Commit the reviewed diff locally | The tooling/tests/docs above exist only in the working tree | Local commits only | **NO** — `CI_COMMIT=YES` | Work stays uncommitted |
| B3 | Push the approved ref | Distribution of source | Publishes source to the named repo | **NO** — `CI_PUSH=YES` | Nothing leaves this machine |
| B4 | Dispatch `community-release.yml` in `mode=validate`, `legal_clearance=false` | Prove the pipeline on a runner | Consumes runner minutes; no uploads/release | **NO** — `CI_DISPATCH_VALIDATE=YES` | Runner behaviour stays unproven |
| B5 | Create/configure the protected `release` environment with an independent reviewer (K7) | Approval gate must be demonstrated, not assumed | Environment creation + protection rules | **NO** — `K7_CONFIGURE=YES` | Publication gate unverifiable |

## C. Legal / rights (cannot be waived by owner risk acceptance)

| # | Operation | Why | Side effects | Default | If NO |
|---|---|---|---|---|---|
| C1 | Approve sending the prepared upstream question on the BSD-3 vs MIT conflict (K1) | `LICENSE` (BSD-3, 2023) vs `package.json` (MIT, 2020) | External correspondence | **NO** — `K1_SEND=YES` | K1 stays blocked (and K2 helper inherits it) |
| C2 | Decide plugin rights: per-subtree grant audit, or an allowlisted exclusion plan (K2) | ASAR exclusion ≠ out of a public Git repo; absent `LICENSE` ≠ no grant | Possible exclusions; no history rewrite | **NO** | Plugins cannot be distributed |
| C3 | Decide trademark scope or obtain counsel review (K6) | Four adjacent EnvForge-name findings; absence of a hit is not clearance | May imply a rename decision, not a rename project | **NO** | Name stays unresolved |
| C4 | Approve the ZIP extracted-form as a public distribution format | ZIP currently prepared but not in the release format policy | Adds the format to the asset contract | **NO** | Portable EXE stays private; ZIP not published |

## D. Environment and GUI evidence (needs an observer or a machine)

| # | Operation | Why | Side effects | Default | If NO |
|---|---|---|---|---|---|
| D1 | Provide a disposable Windows 11 x64 VM or a Windows Sandbox (K4) and authorize official install | Clean-machine install/upgrade/uninstall and VM-01..VM-12 | Machine provisioning | **NO** | VM rows stay NOT RUN |
| D2 | Provide a GUI observer + an authorized benign licensed plugin fixture on restricted HTTPS | PL-01..PL-10 on the packaged build; GUI Redis collision modal | Observer time | **NO** | GUI rows stay NOT RUN |

## E. Build and publication

| # | Operation | Why | Side effects | Default | If NO |
|---|---|---|---|---|---|
| E1 | Authorize a new build (names the change + isolated output path) | Only if A1/A2 or a notice change requires new binaries. **The sixteenth build grant is spent; this is not a re-request of it** | New binaries; new candidate identity | **NO** — `BUILD=YES + path` | No new candidate |
| E2 | Authorize publication | Only after A–D mandatory gates close | Public release | **NO** | Nothing is published |

## F. Pinned native-source provisioning (blocking the release pipeline)

| # | Operation | Why | Side effects | Default | If NO |
|---|---|---|---|---|---|
| F1 | Record exact upstream bytes/sha256 for the 4 unpinned corresponding-source archives (`exif`, `fribidi`, `pango`, `rsvg`), then wire a verifiable download or a seeded cache into the release workflow | The workflow prepare step read a cache that is never populated, and those 4 archives had `sourceSha256: ''`, so a verifiable automatic provisioning path could not be implemented without first pinning them | Adds 4 pins + a provisioning step/cache | **DONE 2026-12-09** | Implemented and measured locally: reviewed-byte pins recorded with provenance, deterministic provisioner added, 9/9 provisioned and 9/9 re-verified offline, 357 Rust crates captured, workflow gate removed. `FINAL-REPORT.md` §0.5. What remains is a GitHub Actions run, which is packet row CI-DISPATCH, not F1 |

## Independent work already completed (no grant needed)

- Native-source validator hardened (manifest + byte hashes + trusted pins + unsafe-member rejection),
  12 tests; strict mode requires the bundle, historical waiver kept distinct.
- Native-source preparation entry (`yarn prepare:native-source`) with explicit out/cache and
  fail-closed missing-input errors.
- Guarded, marker-owned build output; refuses frozen paths and junctions; update-descriptor
  sanitizer runs in the build runner.
- Workflow asset parity: native source in checksums, upload, required-asset check and release; provisioning
  runs unconditionally on a clean runner and preparation then assembles from the verified cache. **F1 is
  implemented and measured (2026-12-09), superseding the earlier "clean-runner provisioning is still blocked"
  statement:** all nine archives now resolve to a trusted pin (the four that had none carry a recorded
  reviewed-byte pin), a real cold-cache run provisioned and verified 9/9, the immediate `--offline`
  re-verification passed 9/9, and 357 librsvg crates were captured against the archive's own `Cargo.lock`.
  Full detail and evidence: `FINAL-REPORT.md` §0.5.
- Failure A characterized (test-only) and Failure B investigated (read-only); both documented.
- Docs reconciled: `FINAL-REPORT.md` §0, `k2-native-component-evidence.md`, matrix row 5.14,
  `final-verdict.md`, `qualification-summary.md`, `session-ledger.md`.

## Not requested

- The spent sixteenth build is **not** re-requested.
- No publication request until all mandatory rights and qualification gates close.

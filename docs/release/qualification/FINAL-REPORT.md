# EnvForge Community 4.21.1 — Final Qualification and Compliance Handoff

Date: 2026-12-08, reconciled 2026-12-09 (UTC)
Repository: `D:\GitHub\FlyEnv` · branch `master`.

**Current measured state, 2026-12-09T06:57Z (this pass).** HEAD `6399752ed3ed670a7adc87a9207921963afe46a0`, working tree **clean** (`git status --porcelain` empty), `origin` `https://github.com/ramhaidar/EnvForge-Community.git`, local `origin/master` tracking ref equal to HEAD, and a read-only `git ls-remote --symref origin HEAD` the same minute returning `ref: refs/heads/master HEAD` at `6399752e`. A read-only authenticated API call at 06:57Z reports `"visibility":"public"`, `"private":false`, `"fork":true`, `"pushed_at":"2026-12-09T06:52:17Z"` — observed now, not inferred from older evidence. The dependency-installation wrapper and the canonical release command were **committed and pushed by another party** in the commits listed in §1.4; this session made no commit, push, tag, dispatch or publish, and reverted nothing.

**Historical entry states, kept as the state they recorded.** §0.5 entered at HEAD `f4b378ff`; §0.6 committed `5ba31fc5` with `PUSH=NO` and recorded the remote at `f4b378ff`, 1 commit behind. §1.2's `8b963412`/16-ahead figures were measured against an earlier `origin` (`ramhaidar/FlyEnv`). None of those figures is current.
Frozen candidates: **fifteenth** `release-community/` (source `ddb8ce18a01070c1eca9872f211eefaab2525925`); **sixteenth** `D:\Mise\builds\sixteenth\` (built at `c3e8d691` with a dirty tree, §12); **seventeenth** `D:\Mise\builds\seventeenth\` (source `5ba31fc5` plus the uncommitted archive listing buffer fix, §0.7). All four seventeenth artifact hashes were re-verified byte-identical in this pass before the GUI sweep.
Verdict: **`BLOCKED FOR PUBLIC RELEASE`**. The layers are separated:
- `APPLICATION FREEZE` — held. Since `5ba31fc5`, 26 paths changed (1,512 insertions, 220 deletions) and **none of them is application source**: `git diff --stat 5ba31fc5..HEAD -- src plugins yarn.lock configs` is empty, and the `package.json` change is script entries only (§1.4). A1/A2 remain the only `src/` edits (§0.4).
- `LOCAL TECHNICAL QUALIFICATION` — **332/332, exit 0** (`test:community`) is the current figure, measured on this tier at the dependency-installation pass together with `test:deps-install` 25/25 and the six companion suites recorded in §0.10. **292/292 is historical**: it was measured at `5ba31fc5` before the dependency-wrapper tests existed (§0.2). The matrix/verdict/summary totals test was re-run this pass: `test:community-workflows` 33/33, exit 0.
- `PACKAGING AND CORRESPONDING SOURCE` — the canonical `build:win:community:release` command (§0.0, `DIRECT-REMEDIATION.md`) provisions the nine pinned archives, captures the Rust vendor payload and assembles the native source before packaging, so the §0.8 clean-runner sequence defect is closed **at source level**. A native `--prepare-only` run with nine pinned archives and 357 crates is reported complete in this assignment's accepted evidence; no log of it is held in this repository and it was not re-executed here. **Actual GitHub runner execution remains NOT RUN**, and it is the only technical qualification gap left.
- `LEGAL AND ENVIRONMENTAL CLEARANCE` — K1 (BSD-3 vs MIT), K2 (plugins, plus the remaining corresponding-source and DLL-replacement obligations), K4 (VM), K5 (coexistence), K6 (name) and K7 (protected environment) all remain open. `LEGAL_CLEARANCE=false` everywhere; the source tree is public, which is itself distribution (§1.4).
- `PUBLIC RELEASE` — blocked; `PUBLICATION_AUTHORIZED=false`.
- `PACKAGED GUI` — first interactive packaged sweep of the seventeenth candidate completed this pass (`packaged-gui-seventeenth.md`): branding, navigation, feedback export and shutdown PASS; compression with colliding names NOT PASS (anomaly, undiagnosed); Redis Start/Stop and the collision modal NOT RUN (no managed library installed); interactive node-pty has no UI surface in this build.

Earlier in this work a protected heading read `TECHNICAL QUALIFICATION FAILED — frozen candidate preserved;
defect approval required`. That heading is superseded, not erased: the ten concurrent failures it recorded
are still in §4.1, and the corrected harness evidence that replaced the verdict is in §3 and §4.1. Nothing
here says the candidate is releasable; the release gate is still closed.

No dependency, lockfile or licence field was changed this session. Application source changed only via the
two owner-authorized A1/A2 edits (§0.4). Compliance material was added under `build/legal/`, test/build
tooling was added and fixed, and documentation was reconciled. The packaged binaries are untouched.

---

## 0.0 Direct tooling correction — 2026-12-09 (after seventeenth build)

The source-only changes described in `DIRECT-REMEDIATION.md` supersede the implementation
status in §§0.8–0.9: `build:win:community:release` is now the shared canonical local/CI
command; it provisions archives, captures Rust sources with the pinned toolchain, prepares
and validates native source before packaging, then builds and validates the complete
candidate. `--prepare-only` runs the source path without packaging. The archive listing
buffer fix from the seventeenth build is retained and covered by a real >1 MiB listing test.
The reviewed lockfile digest and crate count are checked independently of bundle metadata.

**Evidence boundary:** 11 new orchestration tests and 114 selected native/archive/artifact
regression tests passed in the Linux review environment (the latter using the installed
TypeScript loader, not a Windows Yarn installation). The actual Cargo download/capture,
Windows aggregate, full build and GitHub runner have NOT RUN in this pass. Do not mark
§0.8 clean-runner qualification PASS until the real workflow succeeds. No application
source, Electron dependency, licence declaration, yarn.lock, prior binary or Git state was
changed. No new candidate was built. All legal and environmental gates remain open.
The historical seventeenth-build provenance remains `5ba31fc5` plus the uncommitted
archive-tool buffer fix; these subsequent tooling edits did not produce that candidate.

## 0. Corrective tooling pass — 2026-12-08T09:32Z (this pass)

This pass closed reproducible tooling defects in the release pipeline. It did **not** change dependencies,
the lockfile, licence declarations, or either frozen candidate; application source changed only through the
two owner-authorized A1/A2 edits (§0.4). Full command/exit evidence is in `session-ledger.md`.

### 0.1 Fixes landed (with tests)

| Area | Change | Tests |
|---|---|---|
| Native corresponding-source validation | `validateNativeSourceBundle` parses `SOURCE-MANIFEST.json`, extracts the bundle into a bounded temp dir, and verifies each selected component's **actual bytes** against both the manifest record and the trusted pin; it requires the four LGPL/MPL licence texts (`LGPL-2.1.txt`, `LGPL-3.0.txt`, `GPL-3.0.txt`, `MPL-1.1.txt`) plus `SOURCE-MANIFEST.json` (four texts, not five — `Apache-2.0-sharp-win32-x64.txt` ships in the packaged payload but is not part of this source bundle), rejects duplicate/missing components and unsafe members (traversal, absolute path, symlink, hard link), and fails closed with no success manifest | `native-source-validation-test.ts` (12) |
| Strict candidate gate | `validateReleaseDirectory` requires the native source bundle in strict mode; `--historical` (alias `--without-native-compliance`) is the only waiver and still validates whatever is supplied | `community-release-artifacts-test.ts` (25) |
| Native source preparation | new `yarn prepare:native-source --out=… --cache=…` assembles and verifies; a missing input fails closed with the component id and pinned URL; it refuses a non-empty output directory lacking the ownership marker, so the shipped `--out=release-community` cannot add a file to the frozen fifteenth candidate | `release-safety-test.ts` (12) |
| Build output safety | guarded marker-owned output; refuses to delete a non-empty `release-community/`, a frozen path, or a junction into one | `release-safety-test.ts` |
| Update descriptors | the build runner strips electron-builder's `latest*.yml`/`*.blockmap` from the owned output before validation | `release-safety-test.ts` |
| Workflow asset parity | the native source is added to checksums, upload, the required-asset check and `gh release create`, and preparation runs before strict validation. **Superseded 2026-12-09 (§0.5):** this row previously recorded that the prepare step was gated on a seeded cache, that a clean runner therefore skipped it, and that 4 of 9 archives had no pinned checksum so automatic download was not implementable. All of that is now implemented: the gate is gone, provisioning runs unconditionally, and every archive resolves to a trusted pin | `community-workflows-test.ts` (33) |
| File-identity hypothesis | test-only characterization of >2^53 precision loss plus a real-filesystem probe; no `src/` edit | `image-identity-precision-test.ts` (4) |

### 0.2 Measured results this pass

- `yarn test:community` — **292/292, exit 0** (2026-12-09, after the provisioning and Rust-vendor suites were added). The previous pass closed at **260/260, exit 0**; 257/257 was the figure across 20 consecutive Bash + 20 consecutive PowerShell runs before the ownership-guard and gate-agreement tests were added (pre-A1/A2: 248, see §0.4). Companion aggregates on 2026-12-09: `test:native-compliance` 65/65, `test:plugin-policy` 55/55, `test:community-workflows` 33/33, `test:community-release-artifacts` 25/25, `test:community-zip` 9/9, `test:release-safety` 12/12, all exit 0.
- `yarn test:community` **re-run at the shipping state, 2026-12-09T04:2xZ** — **292/292, 0 fail, exit 0**, recorded against `HEAD 5ba31fc5061e8a103a30371bb6a42a226cba9a03` with `scripts/lib/archive-tool.ts` still modified in the working tree. This matters because the earlier 292 figure predates that file's change, and `test:community` includes `archive-tool-test.ts` plus suites that import the module. Same count, but this run covers the tree that produced the seventeenth candidate.
- `validate:release-artifacts --dir=<disposable sixteenth copy>` — **exit 0**; the native source `66402b8…` is now in `SHA256SUMS.txt`.
- Hardened validator on the real sixteenth native bundle (read-only) — **0 problems, 9 components**.
- Frozen fifteenth — strict **fails** (missing notices + native source); `--historical` fails on exactly the two update descriptors. Both are expected historical outcomes; the frozen directories were not modified.

### 0.3 Still blocked — **superseded 2026-12-09 (§0.5, §0.7, §0.8); this list is kept as the state it recorded**

Failure A and Failure B were diagnosed and then **patched under the owner's A1/A2 grant** (§0.4); they are no
longer open. The blocked items as recorded here on 2026-12-08 were:

- **librsvg 2.63.2 Rust crate sources** are still incomplete (need a `cargo vendor --locked` capture).
- **Clean-runner native-source provisioning is not implemented.** The workflow prepare step fails closed, but
the cache it reads is never populated, and 4 of the 9 required archives (`exif`, `fribidi`, `pango`, `rsvg`)
have no pinned `sourceSha256`, so a verifiable automatic download cannot be added without first recording
their exact upstream bytes. Until then the release workflow cannot produce a current candidate on a clean
runner. This is a prerequisite, not a closed gap, and it is not worked around by relaxing validation.
- All K1/K2/K4/K6/K7 legal and environmental gates are open.

**Both technical items above are now stale and must not be quoted as current.** The Rust crates were captured (357 of them, bound to the archive's own `Cargo.lock`, §0.5); all nine archives carry a trusted pin, four of them through `reviewedArchiveSha256` with recorded provenance (§0.5); provisioning measured 9/9 cold and 9/9 offline. What is genuinely still open - and was *not* on this list - is that the workflow has no step producing the Rust payload, so a clean runner fails at the preflight (§0.8). The legal/environmental gates are still open as stated.

See `owner-decisions-packet-2026-12-08.md` for the single consolidated decision request.

### 0.4 A1/A2 production patches (owner-authorized 2026-12-08)

The owner authorized A1 (identity) and A2 (lock liveness) only, via an `ask_user_question` answer on
2026-12-08 (option "Authorize A1+A2 patches (Recommended)"; operative text "Authorize A1+A2 production
patches only", plus the A1/A2 requirements and the mandatory verification below; the answer is a toolResult
record, not a user-role message — see `session-ledger.md` "Grant audit"). Exactly two production files
changed:
`ImagePathSafety.ts` **+17/−7** and `ImageDestinationLock.ts` **+67/−3** (full hunks in
`docs/release/qualification/a1-a2-diffs.diff`). `yarn.lock`, Electron `39.8.10`, the frozen candidates and
all other `src/` files are untouched; no build was run.

**Failure A — precision mechanism proven; the reported aggregate reproduction not captured.** This host's
NTFS volume returns inodes above `2^53-1` (observed: `23925373021956210`, `10133099163133764`).
`fileIdentityKey` built `inode:${dev}:${ino}` from `statSync(path)` numbers, and a double cannot represent
every 64-bit file id: an odd or otherwise non-representable id rounds to a neighbour, so two distinct files
**can** collapse to one key — a necessary mechanism for the reported "two distinct files share filesystem
identity" symptom. No aggregate run captured that specific failure, so as a root cause for it this remains a
code-derived hypothesis, not a reproduction, consistent with packet row A1 and
`image-lock-liveness-investigation.md`. The fix calls `statSync(targetPath, { bigint: true })` and formats the
exact ids as decimal strings via the new `formatFileIdentity(dev, ino)`. Safety guards are preserved: missing
file → `undefined`, non-file (directory or junction) → `undefined`, zero inode → `undefined`, any stat error →
`undefined`. A genuine hard link still collapses to one key; two distinct files with identical bytes never do.

**Failure B — destination-lock `EPERM`.** `attachTempOutputToLock` replaced the lock with a plain `rename`,
which a concurrent reader's open handle can make fail with `EPERM`/`EACCES` on Windows. Publishing now goes
through `publishLockMetadataRetry`, which retries **only** `EPERM`/`EACCES`, re-reads and re-verifies
token+pid ownership before **every** attempt (a lost lock is never overwritten), uses a bounded 6-attempt /
10 ms-linear backoff, and rethrows (fail-closed) on exhaustion or any non-transient error. The initial
ownership check and temp-file cleanup are unchanged.

**Tests, RED → GREEN.** `scripts/image-identity-lock-fix-test.ts` did not load before the exports existed
(RED); after the patch it is 9/9. `scripts/image-identity-precision-test.ts` is 4/4 and pins the corrected
production path to the exact BigInt id on the real filesystem. Existing `image-compress-dialog-test.ts`
stays 25/25 with every assertion preserved.

**Verification actually run after the patch — zero product failures.**

| Gate | Result |
|---|---|
| Full `test:community`, Bash, 20 consecutive | **20/20 pass** (257/257 tests each) |
| Full `test:community`, PowerShell, 20 consecutive | **20/20 pass** |
| Concurrent image stress, 20 rounds × 3 parallel | **20/20 rounds, 0 failures** |
| `image-identity-precision-test.ts` alone, 10× | **10/10 pass** |

Two earlier loops, run before the probe test was corrected, failed 18/20 and then 2/20 — exclusively on
`image-identity-precision-test.ts`, a defective assertion in my own new probe test, never on a product
path. Each was fixed on evidence and the 20 + 20 + stress gates were re-run clean. No assertion was
suppressed and no run was selectively rerun to obtain green.

---

### 0.5 Native-source provisioning (F1) — implemented, measured 2026-12-09

**Measured baseline for this section:** entry `2026-12-09T03:19Z`, HEAD `f4b378ffb4f7a0d7e59a688fbb537b0b71a45cc8`, branch `master`, working tree clean at entry, `origin/master` tracking ref `f4b378ff` (left-right `0 0`). Every figure below was measured after that point, in this tree, and the working tree now additionally carries this pass's uncommitted tooling and documentation changes. No GitHub Actions run, no packaging build and no commit was performed.

**The defect.** `community-release.yml` ran `prepare:native-source` only when `hashFiles('.native-source-cache/*')` was non-empty, and no step in the workflow filled that cache. A clean runner therefore skipped preparation entirely, and the release could not produce corresponding source however the rest of the pipeline behaved. Separately, **four of the nine** LGPL/MPL archives — `exif`, `fribidi`, `pango` and `rsvg` — carried `sourceSha256: ''` because the recipe publishes no checksum for them (cairo, glib, heif, proxy-libintl and vips always carried a recipe checksum; cairo's is `a95ae4f5…`), and the validator skipped the pin check when the pin was blank, so a self-consistent forged archive plus a matching rewritten manifest passed that portion of validation.

**What changed, and how it was verified.**

| Change | Evidence |
| --- | --- |
| `scripts/lib/native-source-provision.ts`: deterministic provisioner — trusted pin or hard failure, every cache hit re-hashed, unique temp file, hash-from-disk before atomic rename, explicit per-pin redirect allowlist, HTTPS-only, bounded size and time, offline verify mode naming missing component ids | `scripts/native-source-provision-test.ts`, 14/14 pass |
| `scripts/provision-native-source.ts` + `yarn provision:native-source` | real cold-cache run below |
| Four blank pins replaced by a separately named `reviewedArchiveSha256` with recorded provenance; `trustedSourcePin()` is now the single source of truth and a blank pin is a hard failure | `native-source-validation-test.ts` negative controls: no-pin, pin-mismatch, self-consistent forged bundle |
| `librsvg` Rust crate sources: `rustCrateSource` had been a prose sentence the validator never read. It is now a structured payload (Cargo.lock + `RUST-VENDOR-MANIFEST.json` + `rust-vendor/` bijection) that strict validation requires, with an explicit `historical` mode for the sixteenth artifact | `scripts/rust-vendor-test.ts`, 12/12 pass |
| `scripts/capture-rust-vendor.ts` + `yarn capture-rust-vendor` | captured **357 crates**; `Cargo.lock` sha256 `e79e2a2735a0b5b151bb4133becd3008223fabedd34a8b787a872edab9854941`, identical to the lockfile inside the pinned librsvg 2.63.2 archive; toolchain `rustc 1.100.1 (20ddd0171 2026-11-25)` |
| Helper module pins were fabricated: `24a71ba4…`, `8b0d9e4c…` matched neither the checked-in notices nor `go.sum`, and were never compared to anything. Corrected to the raw upstream licence bytes (`cf248820…` go-winio v0.6.2, `2d36597f…` x/sys v0.10.0), which are byte-identical to the checked-in notices, plus the `go.sum` `h1:` digest as an independent module-level anchor; the comparison is now enforced | `native-compliance-test.ts`: drift and CRLF-transform cases |
| Workflow: provisioning and a Rust-vendor preflight run before packaging; the `hashFiles` gate is gone; preparation assembles verified inputs with `--no-provision` | `community-workflows-test.ts`, 33/33 pass |

**Measured cold-cache provisioning, 9 of 9 (real network, real bytes).** `yarn provision:native-source --cache=<disposable>`: cairo `a95ae4f5…` (recipe pin, fetched with the curl transport), exif `32e59145…`, fribidi `ab015bb0…`, glib `b67a1cf3…`, heif `fd903606…`, pango `67b20e56…`, proxy-libintl `f7a1cbd7…`, rsvg `39fd9027…`, vips `5024b4b3…` — all nine matched their pins. The immediate `--offline` re-verification of the same cache passed 9/9 in 0.77 s with no network access. The four previously unpinned archives were independently re-fetched from their pinned URLs and reproduced the historic bytes exactly, which is what the recorded provenance states.

**Two real defects this measurement found, both fixed.** GitLab answered `406` to Node's fetch for cairo's URL and `200` to curl for the same URL and headers, so a fetch-only provisioner could not obtain cairo at all; the module now drives curl itself (no `-L`, so every hop still passes the allowlist). GitHub answers the libheif release-asset download with a redirect to `release-assets.githubusercontent.com`, which was not an allowed origin, so libheif could not be provisioned; the host is now listed for `github.com` pins. Both were found by running the provisioner against the live origins, not by reasoning about it.

**What this does not establish.** No GitHub Actions run has executed (the workflow change is static and locally tested only). No packaging build had run when this section was written — one has since (§0.7). Provisioning proves that pinned upstream bytes are obtainable and verified from a clean cache; it says nothing about the Rust crate payload, which the workflow preflight requires but no step produces (§0.8). It does not establish redistribution rights for any component, and the release verdict is unchanged: **BLOCKED FOR PUBLIC RELEASE**.

### 0.6 Owner grants recorded 2026-12-09, and what was done with them

The owner's answer to the consolidated packet, recorded verbatim:

```
COMMIT_LOCAL=YES
PUSH=NO
CI_DISPATCH=NO
BUILD_17=YES
PUBLICATION_DESTINATION=ramhaidar/EnvForge-Community
PUBLICATION_REF=master
PUBLICATION_AUTHORIZED=NO
LEGAL_CLEARANCE=NO
```

**Local commit — done.** `5ba31fc5` (`feat(release): provision pinned native sources and capture librsvg Rust crates`), 21 files, 1,879 insertions, 74 deletions, parent `f4b378ff`, working tree clean afterwards. The earlier "16-file" figure in §0.5 counted modified tracked files only; the diff is 21 paths because five of them are new files (`scripts/lib/native-source-provision.ts`, `scripts/provision-native-source.ts`, `scripts/capture-rust-vendor.ts`, `scripts/native-source-provision-test.ts`, `scripts/rust-vendor-test.ts`). Every path was reviewed before staging and staged by explicit path — no `git add -A`, no amend, no reset. Nothing in the commit is a credential, a downloaded archive, a generated executable or personal data. The `PRIVATE KEY` text does appear in the tree in places that are all test fixtures, negative detectors or documentation, never a real key: `community-release-artifacts-test.ts:249` and `community-release-artifacts.ts:159` (the retired-header scan and its fixture), `community-host-store-test.ts`, `plugins/opensearch/tests/tls.test.ts`, and two Go tests that encode a throwaway PEM block (`unix_business_test.go`, `unix_ca_test.go`). None of those files is part of this commit except the two `community-release-artifacts*` entries, which are the detector and its fixture.

**Remote verification (read-only, no push).** `origin` is `https://github.com/ramhaidar/EnvForge-Community.git`; `git ls-remote --symref origin HEAD` reports `ref: refs/heads/master HEAD` with `f4b378ff` and `refs/heads/master` at `f4b378ff`, equal to this clone's tracking ref. Local `HEAD` is therefore exactly **1 commit ahead** of the remote, and that commit is not published. Repository visibility was not read: it needs an authenticated API call, and nothing in this pass was authorized to make one.

**Not done, by explicit instruction:** no push, no workflow dispatch, no tag, no release, no upload. `PUBLICATION_AUTHORIZED=NO` and `LEGAL_CLEARANCE=NO` mean the technical work below does not move the release verdict.

### 0.7 Seventeenth build — built, validated, preserved 2026-12-09

Provenance: isolated worktree at `D:\Mise\builds\seventeenth-src` checked out from commit `5ba31fc5`, **plus one uncommitted release-tooling fix** described below. `yarn install --frozen-lockfile` (lockfile unchanged), `node_modules` never copied from another tree, and the build ran via `yarn build:win:community` with `BUILD_EXIT=0` in 5 min 9 s. The fifteenth (`release-community/`) and sixteenth (`D:\Mise\builds\sixteenth\`) were not written to; the fifteenth's two executables still hash to `424a60a3…` and `02e007b3…`, matching §1.1.

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| `EnvForge-Community-Setup-4.21.1.exe` | 155,450,375 | `31be3e338c0ddebd49b06e690f51236fdcd95dedd5e4b7afbc683278e73393e2` |
| `EnvForge-Community-Portable-4.21.1.exe` | 155,171,251 | `9c81e731f3cc47a54851a0dd36f580ec3f0c19b0c7864c47343ea48d1e68a27d` |
| `EnvForge-Community-libvips-8.18.7-source.tar.gz` | 28,065,474 | `cfc2df6713ce205e7e9087c2d504830fac0e661432be7654ec8b4f842f4725cf` |
| `EnvForge-Community-native-source-8.18.7.tar.gz` | 142,153,312 | `5ee9d8cc41b9db80be6ed7f5fc11f6209fb7fd4beab3de558356a84c97f57703` |

Candidate preserved at `D:\Mise\builds\seventeenth\`; `SHA256SUMS.txt` written by the strict validator, which exited 0.

**Verified on the packaged candidate, not inferred:** no `latest*.yml` or `*.blockmap` anywhere in the release directory; `win-unpacked/resources/legal/licenses/` carries the five licence texts, `COMPLIANCE-MANIFEST.json` and the 32 notices; `win-unpacked/resources/app.asar.unpacked/node_modules/@img/sharp-win32-x64/lib/` carries `libvips-42.dll` and `libvips-cpp-8.18.7.dll`; the asar still contains the A1 literals (`No images selected for compression`, `Save location is required before starting compression`, `Backup directory is required when overwrite source files is enabled`) and the A2 literal `envforge-image-recovery-lock`, so both patches are in the payload even though the bundle is minified. The native-source bundle contains the nine archives, `Cargo.lock`, `RUST-VENDOR-MANIFEST.json` and 357 `rust-vendor/` crate directories.

**GUI acceptance.** The packaged portable executable launched and rendered its first-run screen: window `EnvForge Community`, branded module chooser listing Site/PHP/Node.js/Java/Python/Go/.NET/Ruby/Rust and the AI Coding section, `Apply and start` active, no missing assets or blank panes. This is a launch-and-render check, not a full interactive acceptance pass; K7 still calls for an independent clean-environment observer.

**A new defect this build found, and the fix that is NOT yet committed.** Assembly failed first with `tar listing failed … spawnSync C:\WINDOWS\System32\tar.exe ENOBUFS`: Node's default 1 MiB `maxBuffer` is exceeded by `tar -tzf` once 357 vendored crates are inside the bundle, and the error surfaces as an opaque buffer overflow rather than a tar error. `scripts/lib/archive-tool.ts` now passes a bounded 64 MiB `maxBuffer` on the three listing calls. With that change the bundle assembled and verified. **The fix is left uncommitted deliberately** — the owner's commit grant covered the reviewed 21-path diff, and this one is a separate change that should be reviewed on its own. The candidate above is therefore built from `5ba31fc5` plus that uncommitted tooling change; that provenance must be carried with it.

**What this does not prove.** The build is unsigned (`CSC_IDENTITY_AUTO_DISCOVERY=false`), it was not installed through the NSIS installer, no clean VM or Sandbox run exists, and nothing has been uploaded. The verdict remains **BLOCKED FOR PUBLIC RELEASE**.

### 0.8 Clean-runner path is still not executable — confirmed defect, 2026-12-09

§0.5 and §0.7 said the only things left were a GitHub Actions run and a packaging build. **That was wrong, and this section records the correction.** Verified against the workflow and `package.json`:

- The provisioning step (`.github/workflows/community-release.yml:262-272`) runs `yarn provision:native-source`, and that command fills **only the nine archives**. `scripts/provision-native-source.ts` has no Rust handling at all.
- The next step, "Preflight the librsvg Rust crate sources" (`:274-286`), hard-fails when `.native-source-cache/rust-vendor`, `.native-source-cache/Cargo.lock` or `.native-source-cache/rust-toolchain.txt` is absent.
- **No workflow step creates those three paths.** `yarn capture-rust-vendor` (`package.json:105`) is never invoked anywhere in `.github/`; its only mention there is a comment at `:280` describing it. There is no `actions/cache` restore either.

Consequence, stated plainly: on a clean runner the job now fails at the preflight, before packaging — which is a better failure than the old silent skip, but it is still a failure. The corresponding-source path is executable **on this machine only**, because the Rust payload was captured by hand into `node_modules/.cache/native-compliance` and, for the seventeenth build, copied into the isolated checkout's `.native-source-cache`. My own §0.7 run reproduced exactly that shape: the payload was copied in, never produced by a pipeline step.

What closing it requires (not done, and not authorized): either invoke `capture-rust-vendor` in the workflow before the preflight, or cache the payload between runs and populate it once. Either choice needs a decision about network access and time on the runner, so it is a change to propose, not to smuggle in.

**This does not invalidate measured results.** The nine-archive provisioner really did run 9/9 cold and 9/9 offline; the Rust vendor really was captured with 357 crates bound to the archive's `Cargo.lock`; the seventeenth candidate really was built and validated. What was overstated is that a clean runner could do the same unaided.

### 0.9 Requirement §3.2 (standard release sequence, canonical command) — not done

The task required one defined standard release sequence and, if `build:win:community` stays binary-only, an explicit canonical full-release command. Confirmed absent: `package.json` offers only `build:win:community`, `build:win:community:nsis` and `build:win:community:portable`, with no full-release script; `scripts/run-community-build.mjs:76` assembles the libvips source bundle and never the native-source bundle, so build plus source assembly plus validation remain three separate manual commands; and no document labels `build:win:community` as binary-only or names a canonical sequence. The ordered list exists only as the workflow's step order, which — per §0.8 — does not currently run end to end on a clean runner. Recorded as an unmet requirement, not as delivered.

### 0.10 Windows dependency installation — both defects fixed, isolated install completes (2026-12-09)

**Root cause, confirmed by isolation.** `@xpf0000/node-window-manager@0.0.16` compiles a C++/WinRT translation unit whose `base.h` routes `WINRT_IMPL_RoOriginateLanguageException` and `WINRT_IMPL_RoGetActivationFactory` through `/alternatename` shims; the real symbols live in `WindowsApp.lib`, and neither the package's build configuration nor node-gyp's default `LINK` includes it. Probe: in a shell initialized by `vcvars64.bat`, appending `WindowsApp.lib` to `LINK` before `node-gyp rebuild` produced exit 0 with both symbols resolved and an addon that loads. Baseline log preserved at `.native-source-cache/diagnostics/baseline-rebuild.log` (`LNK2001` ×2, `LNK1120`).

**Fix landed in the repository (uncommitted).** New `scripts/install-community-deps.mjs` exposes `yarn deps:install`. It initializes the Visual Studio x64 developer environment (explicit `ENVFORGE_VS_INSTALL_DIR`, then `VSINSTALLDIR`/`VCINSTALLDIR`, then standard install paths, then `vswhere`), captures the developer environment through `vcvars64.bat`, resolves `WindowsApp.lib` from `LIB`, the Windows SDK layout or `ENVFORGE_WINDOWS_APP_LIB`, and appends it to `LINK` without duplicating an existing entry. It refuses re-entry, propagates the child exit code, resolves Yarn from `PATH` with a Corepack fallback (this machine has no `yarn` shim, only `corepack`), and spawns a `.cmd` launcher through `cmd.exe` with the canonical quoted form. Both community workflows and the release preflight error now point at this command; `yarn install` is no longer invoked directly by them. Environment lookups are case-insensitive (`getEnv`/`setEnv`) because Windows spells the variable `Path` in cmd- and PowerShell-launched processes while a plain `{ ...process.env }` copy stays case-sensitive: the first version resolved Yarn from `env.PATH`, so `yarn deps:install` refused to install from PowerShell and could only work from a shell that happens to export `PATH`. Reproduced live in the isolated copy and corrected before this report was finalised.

**Tests.** `scripts/community-deps-install-test.ts` is 25/25, and the guarantee is red-green: deleting the single `LINK` append line fails three of them, and reverting the case-insensitive `PATH` lookup fails the two PowerShell cases (`Path` spelling, and a full install whose environment carries `Include`/`Lib`/`Path`). `test:community` is 332/332. `test:plugin-policy`, `test:native-compliance`, `test:community-release-artifacts`, `test:community-workflows`, `test:community-zip` and `test:release-safety` all exit 0; `git diff --check` is clean. `actionlint` is not installed on this host, so workflow YAML was validated only by the workflow test suite.

**Clean-room result for the original defect.** In `D:\Mise\builds\envforge-deps-qual-20261209T061909Z` (source copy, no `node_modules`, no `.git`; the Yarn and Electron download caches were reused, not cold) the dependency compiled: `build/Release/addon.node`, 352,256 bytes, 33 native exports, `captureWindow` is a function. It loads under Node 24 and under Electron 39.8.10 (`ADDON_LOADED_OK`), and `yarn.lock` stayed byte-identical at `5de3efc426b49a6e04854a6ae02215d9b9fd0d8e24024b4211a44e7cb68c7e07` with `electron` still `^39.8.10`. The reported linker failure is therefore resolved in an environment that had no prior `node_modules`.

**Second prerequisite, found by that run, then resolved.** `node-pty@1.2.0-beta.15` sets `SpectreMitigation` in its `binding.gyp`, and the Mise Build Tools toolset had no `VC\Tools\MSVC\14.51.36231\lib\spectre\x64`, so MSBuild failed with `MSB8040` for `conpty.vcxproj` and `conpty_console_list.vcxproj`. That is not caused by this change and cannot be fixed in the repository without weakening a third-party hardening flag or skipping that module's rebuild; the supported fix is the matching Visual Studio component. Measured against the official Visual Studio 18 Release catalog (`VisualStudio.18.Release.chman` → `VisualStudio.vsman`, version 18.13.12501.278): the unversioned `Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre` resolves to MSVC 14.52 packages, while the pinned `Microsoft.VisualStudio.Component.VC.14.51.x86.x64.Spectre` depends on `Microsoft.VC.14.51.CRT.x64.Desktop.spectre` 14.51.36254, whose VSIX payload path is `Contents/VC/Tools/MSVC/14.51.36231/lib/spectre/x64` — exactly the installed toolset. That VSIX was downloaded from the catalog URL, its SHA-256 checked against the catalog (`d806ef641124a6ace9cf5c7f8eaf3b83730c8d79dd67177b55accd572361029d`), and its 73 files installed with elevation. The toolset went from 1,599 to 1,672 files and nothing else in it changed: `VCToolsInstallDir` is still `…\14.51.36231\` and `cl` still reports 19.51.36257. The payload was installed directly rather than through `setup.exe modify`, because the instance is not registered with the Visual Studio Installer and the installer route would also pull `Microsoft.VisualStudio.Component.VC.14.51.x86.x64`, a toolset upgrade the authorization forbids. `Get-AuthenticodeSignature` reports `UnknownError` for a VSIX, so integrity rests on the catalog hash. The wrapper still detects a missing directory before installing and stops with the component ID.

**Isolated clean install now completes.** In `D:\Mise\builds\envforge-deps-qual-20261209T1358Z` (fresh source copy, no `node_modules`, no `.git`; the Yarn and Electron download caches were reused, not cold) `corepack yarn deps:install` exits 0 in 83 s: `@electron/rebuild` rebuilds `@xpf0000/node-window-manager`, `dtrace-provider` and `node-pty` at `electronVersion=39.8.10`, producing `build/Release/conpty.node` and `conpty_console_list.node` from source, and `yarn.lock` stays byte-identical at `5de3efc426b49a6e04854a6ae02215d9b9fd0d8e24024b4211a44e7cb68c7e07`. Under Electron 39.8.10 (`process.versions.node` 22.22.1) the window-manager addon loads and `node-pty` spawns `cmd.exe` with exit code 0 and its marker on the pty stream. All eight mandatory suites then pass (§3), and `git diff --check` is clean.

**Consequence.** Both prerequisites are met, so the repository command finishes in an isolated installation on this machine. The verdict does **not** change: the open blockers are legal and organizational (§2.2, §7), and the installation wrapper itself is still uncommitted.

## 0.11 Packaged GUI acceptance — seventeenth candidate (2026-12-09)

First interactive sweep of a packaged candidate in this programme; the earlier "no GUI capability" statements are historical. Full log, environment and clean-up: `packaged-gui-seventeenth.md`.

- **PASS on the packaged portable**, hash `9c81e731…` re-verified after copying to `D:\Mise\temp\gui-qual-20261209T0700Z\`: first-run stack chooser and branding, the complete sidebar after "Show all modules", Redis module page (Service/Version/Configuration/Log), the Tools grid and Image Compression shell, the About page, and feedback export, which wrote `envforge-feedback-1796799771022.txt` with the message and the Electron 39.8.10 user agent and displayed "Nothing was sent to any server". Shutdown was clean: `CloseMainWindow` plus targeted termination of the seven PIDs this launch created, zero remaining, no pre-existing process touched. `%APPDATA%\envforge-community` was not written (its last write, 2026-12-08 09:27:11, predates the run); the data root was adjacent to the executable.
- **NOT PASS, undiagnosed:** after the first image was added, three further adds (colliding basename in another directory, the folder itself, and a distinct filename) closed their dialogs without adding a row and without an error. Compression with colliding names therefore could not be executed in the packaged app. The batch planner is covered by `image-compress-dialog-test.ts` 25/25, but that is not a packaged observation. Reproduce by hand or drag-and-drop before filing it as a product defect; the driver's dialog handling is not excluded as the cause.
- **NOT RUN:** Redis Start/Stop and the occupied-port notification — the portable data root holds no managed Redis library and the Version tab offers only network `Install`; the Laragon 7.4.0 binary used by REDIS-02a is present on the host but not registered in this build. Interactive node-pty — this build exposes no terminal surface; the headless Electron 39.8.10 spawn evidence in §0.10 stands and is not a GUI result. Installer lifecycle, clean machine, coexistence and plugin lifecycle remain out of scope here.

**What this does not establish.** It is one launch on a developer host, not a clean VM; the binary is unsigned; no installer ran; and one packaged surface produced an anomaly that must be reproduced before it is characterised. K4, K5, K7 and the plugin lifecycle are untouched.

## 0.12 Authorized compliance and environment pass — 2026-12-09, second half

Owner grants in force for this pass: `K1_INVESTIGATION`, `K2_COMPLIANCE_REMEDIATION`, `K4_SANDBOX_VM`, `K5_OFFICIAL_FLYENV_TEST`, `K6_TRADEMARK_INVESTIGATION`, `K7_INSPECTION_AND_PREPARATION`, `PL_FIXTURE`, `COMPUTER_USE` = YES. `LEGAL_CLEARANCE`, `BUILD_18_LOCAL`, `CI_DISPATCH`, `COMMIT`, `PUSH`, `TAG`, `PUBLICATION` = NO. No commit, push, tag, dispatch, build, publication or remote change occurred.

**K4 — the environment became available, with one owner gate left.** The host is Windows 11 IoT Enterprise LTSC 26100.1742, 15.8 GB RAM, 8 logical cores, hypervisor not running, no VM tooling installed. `Containers-DisposableClientVM` (Windows Sandbox) **exists** on this image and was disabled; it was enabled by elevated `dism /online /enable-feature /all /norestart`, which completed successfully. `CBS RebootPending` is now true, `WindowsSandbox.exe` is staged but not yet present, `VirtualMachinePlatform` remains disabled until the reboot completes. **No reboot was performed**; it is an owner gate. Until it happens, K4, K5 and the in-sandbox half of PL stay NOT RUN, and this host is still not a clean environment.

**K7 — inspection complete, configuration prepared, nothing applied.** `k7-release-environment-prep.md`. Identity re-verified (HEAD = remote = `6399752e`; public; `admin:true`; plan `pro`; 0 environments; 2 workflows). Two corrections to earlier assumptions: a `mode=validate` dispatch does **not** consume the protected `release` environment (only the publish path references it), and `scripts/release-upload-admission.mjs` hard-codes `allow_binaries=false` for validate on **every** repository, so validate can never upload an artifact — while `dry-run` on a private repository can. Also recorded: `gh` in this working directory resolves to upstream `xpf0000/FlyEnv`, so every remote command must pass `-R ramhaidar/EnvForge-Community`.

**K1 — scope determined, not declared.** `k1-license-evidence.md` §5. One operative licence text exists in the tree (BSD-3-Clause at the root, unchanged since the author added it); `"license": "MIT"` in `package.json` is metadata with no matching licence text, and no file carries an SPDX header. Modified source and compiled binaries can be read as BSD-3-Clause redistribution with the notice retained; binding the author to that reading requires their word. `package.json` was **not** changed; the drafted upstream message quotes a stale commit and must be refreshed before any send, which remains an owner action.

**K2 — formats specified.** `k2-distribution-formats.md`. The installed NSIS build is the only format whose obligations are satisfiable as currently built; the portable satisfies corresponding source but only partially satisfies library replacement, because it re-extracts to `%TEMP%` on each launch; an extractable ZIP would satisfy replacement fully and is not produced today. `plugins/*` carries no licence in any subtree and is public source, so excluding it from a binary does not remove the exposure. Four scoped corrections are proposed; none applied, because each is either a rights declaration or a new packaging surface.

**K6 — screening extended, clearance still impossible here.** `k6-name-search.md` §2-§3. Registry screening could not be repeated: no web-search or trademark API is configured and the registries need interactive sessions. The software namespace was measured instead — 57 GitHub repositories named `envforge`, 4 npm packages, and a live PyPI `envforge`. That is confusion-risk evidence in the same domain, not a clearance opinion.

**PL — fixture built and served, lifecycle not yet run.** Two MIT-0 versions (`1.0.0`, `1.1.0`) generated under `D:\Mise\temp\pl-fixture` with pinned SHA-256s, registries computed from the artifacts, and an HTTPS origin verified serving them byte-identically (`localhost:8443`). PL-01..PL-09 have still not been driven in the packaged app: that is the post-reboot step.

## 0.13 In-sandbox K4 and K5 run — 2026-12-09, after the reboot

Windows Sandbox exists on this host now (`WindowsSandbox.exe` present, `HypervisorPresent = True`) and three scripted runs were executed inside it. Full evidence: `k4-k5-sandbox-run-2026-12-09.md`.

The sandbox is Windows 11 Enterprise LTSC 26100.1591, 8 GB RAM, 8 logical processors, account `WDAGUtilityAccount` in Administrators, and **`EnableLUA = 0`**. That setting decides two matrix rows permanently: UAC and SmartScreen prompt behaviour cannot be observed in a Windows Sandbox, and the sandbox is not a non-admin client.

Candidate integrity was recomputed inside the VM against the read-only mapping and matches every recorded hash, including the native-source archive `5ee9d8cc…` which had not been hashed from a second location before.

**K4, partially observed.** Silent NSIS install exits 0 and lands in `%LOCALAPPDATA%\Programs\EnvForge`; the uninstall record is `EnvForge Community 4.21.1` with an empty install path; Desktop and Start Menu shortcuts carry the product name; the app launches, stays alive, closes, and leaves 0 processes; silent uninstall exits 0 and leaves `%LOCALAPPDATA%\Programs\EnvForge-Community-Data` behind. The portable is a self-extracting launcher: it stages the real application under `%APPDATA%` and creates its data root beside the exe. Still NOT RUN: non-admin, Redis, sharp, node-pty, `@xpf0000/node-window-manager`, and every prompt row. **Corrected 2026-12-09 late:** the earlier line here said `%APPDATA%\flyenv-updater` appears on install and is removed on uninstall. Re-testing with inert sentinels (§0.14) shows the community installer creates neither `flyenv-updater` nor `envforge-updater`, and both sentinel files survived two full install/uninstall cycles unchanged.

**K5, answered for installation and simultaneous running.** The official build came from the official channel only: release `v4.21.2`, asset `FlyEnv-Setup-4.21.2.exe`, 157,099,648 bytes, SHA-256 `bfe35bc5…` equal to the digest the release API publishes. Both products install side by side with distinct directories, uninstall records, shortcuts, roaming and local data roots, no autostart entries and no protocol handlers, and both ran at the same time. The remaining sub-check is independence on uninstall.

**Fixture transport.** `certutil -addstore -f Root` in the VM succeeded and `https://localhost:8443/registry.json` returned 200 (791 bytes) with the artifact at 2840 bytes; `https://127.0.0.1:8443` was rejected because the certificate carries `DNS:localhost` only. The `-user` store variant hangs in this environment and is unnecessary.

**What the sandbox cannot do for us.** Input injection into the VM window fails on this host (`click` cannot move the cursor even at host coordinates), but the packaged renderer is drivable over a debug port, so the plugin lifecycle was exercised programmatically. **This paragraph was wrong and is superseded by §0.14.** The source does persist, and the catalogue fetch is attempted; it is rejected by certificate verification for the private fixture CA. The wrong `<runpath>/server/plugins.json` path is corrected there too. PL-03..PL-09 remain unrun for a different reason.

---

## 0.14 Late 2026-12-09 sandbox runs — corrections and new evidence

Stage letters P–Y in `k4-k5-sandbox-run-2026-12-09.md`; raw transcripts `report-p.txt` … `report-y.txt` under `D:\Mise\temp\pl-fixture`.

**Wrong plugin state path, corrected.** `pluginsRoot = join(dirname(global.Server.BaseDir!), 'plugins')` and `statePath = join(dirname(this.pluginsRoot), 'plugins.json')`, with `global.Server.BaseDir = join(runpath, 'server')`, resolve to `<runpath>/plugins.json` and `<runpath>/plugins/` — not `<runpath>/server/plugins.json`. For the installed build the runpath is `%LOCALAPPDATA%\Programs\EnvForge-Community-Data`, which exists before any plugin activity and carries `mcp\flyenv-mcp-stdio.mjs`.

**The source persists.** After adding `https://localhost:8443/registry.json` the state file holds `{ "version": 2, "plugins": {}, "sources": [ "https://localhost:8443/registry.json" ] }`, and the app's own IPC returns `application:plugin-sources` → `{"code":0,"data":[{"url":"https://localhost:8443/registry.json","official":false}]}`. `application:plugin-installed` → `{"code":0,"data":[]}`.

**The catalogue works, and the fixture is refused at TLS.** With the main process under its Node inspector and `node:http`/`node:https` wrapped, one `application:plugin-market-list` produced two official-registry requests returning 200, and two fixture requests failing with `UNABLE_TO_VERIFY_LEAF_SIGNATURE — unable to verify the first certificate`. The reply carried 13 entries, all `official:true` from `https://oss.macphpstudy.com/plugins/registry.json`, and the fixture server logged no request at all because the handshake never completed. `NODE_EXTRA_CA_CERTS` pointed at the fixture CA, visible to the main process, changed nothing; Electron's Node TLS uses BoringSSL and its own trust bundle, so a private fixture CA is not trusted without a build-level CA injection or disabling verification, and disabling verification is out of bounds. Axes cleared individually: saved state, `validateFetchUrl` URL policy, proxy selection (`netsh winhttp show proxy` = direct, no proxy env), and the Axios transport itself. Axes not reached: HTTP status handling, JSON schema at runtime, platform filtering, `apiVersion`, refresh races. PL-01..PL-10 therefore stay NOT RUN with one prerequisite: a registry served over a chain Electron already trusts.

**A real UI defect, independent of the fixture.** `src/render/components/Setup/Plugins/index.vue:426-444` renders the green dot and `setup.pluginsSourceConnected` for every configured source with no health data behind it. "Connected" means "configured". In the instrumented runs a failing source also produced no `console.warn` in any sink the app keeps, so a broken registry is silent in the UI. A source-status change is proposed in `plugin-qualification.md`, not applied.

**Upgrade over the preserved build — PASS for data preservation.** `D:\Mise\builds\sixteenth\EnvForge-Community-Setup-4.21.1.exe` (155,447,973 B, SHA-256 `8ed29c9651e7b6686dcd5dd0ade77fd760b4e0594c408085801c5b0d7b54069c`) installed and launched; a marker written into `%LOCALAPPDATA%\Programs\EnvForge-Community-Data` and `user.json` (1,447 B, SHA-256 `02e73736a9a31e3877063add1598a1dafb2716aecb400de0a37bbbc044bf81f6`) were recorded; the seventeenth build installed over it (exit 0) and its relaunch left the marker unchanged and `user.json` byte-identical (`FileVersion 4.21.1`, uninstall `InstallLocation` empty). Both artifacts share version 4.21.1, so this proves reinstall data preservation, **not** a version-changing upgrade.

**Updater-cache isolation — no shared-cache deletion reproduced.** Inert sentinels under `%APPDATA%\flyenv-updater` and `%APPDATA%\envforge-updater` survived two full install/uninstall cycles with contents intact (`Uninstall EnvForge.exe`, exit 0 each time, install directory removed). The community installer creates neither directory.

**K2 inventory.** `fs-native-extensions` ships 13 platform prebuild directories (1,375,352 B) in the x64 payload; only `win32-x64` loads. Recorded in `k2-native-component-evidence.md` §2b as a notice/inventory item, not a runtime failure.

**Still open after these runs:** PL-01..PL-10 (trust-chain prerequisite), the image-picker anomaly (native dialog cannot be driven by the debug-port harness, so it is NOT RUN), Redis GUI lifecycle, native-module entry-point checks, portable shutdown harness, CI validate run, and every legal gate.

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

**Exact commit identity, established independently.**

| Ref | Commit | How obtained |
|---|---|---|
| local `HEAD` (`master`), current | `8b963412d34f1b742f9df6ebea4e81ee60ea49d1` | `git rev-parse HEAD`, re-read at the end of the session that wrote this table — **stale, see the correction below** |
| local `HEAD` when the session began | `c3e8d691b014b1dbf1096e62ecba109effab2675` | `git rev-parse HEAD` at start; 11 further commits were added by another party mid-session |
| `origin/master` tracking ref | `178c55c2e4bb027fbdb8d0fbf2c6755d31ae18f4` | `git rev-parse origin/master` — **stale, see the correction below** |
| live `refs/heads/master` on the remote | `178c55c2e4bb027fbdb8d0fbf2c6755d31ae18f4` | `git ls-remote --heads origin master` (read-only) — **stale, see the correction below** |

**Correction, 2026-12-09 (measured, superseding the three rows marked stale).** This table described a different checkout state: `origin` is not `https://github.com/ramhaidar/FlyEnv` here but `https://github.com/ramhaidar/EnvForge-Community.git`; `git ls-remote --symref origin HEAD` reports `ref: refs/heads/master HEAD` at `f4b378ffb4f7a0d7e59a688fbb537b0b71a45cc8`, identical to the local tracking ref; and local `HEAD` is `5ba31fc5061e8a103a30371bb6a42a226cba9a03`, so the remote is **1 commit behind**, not 16. The historical rows are kept because they were true of the state they recorded, but no authorization decision may be taken from them (§0.6, §7.4).

What the old text said, retained for the record: `origin` fetch and push both pointed at `https://github.com/ramhaidar/FlyEnv`, the tracking ref and the live remote agreed, the remote was 16 commits behind local `HEAD`, and the tip `178c55c2` was the pre-session documentation commit. In that state nothing predicted on the remote had changed, and all 16 commits carrying the work existed only locally.

**Divergence that no longer applies.** Every earlier report in this packet names the target repository as `ramhaidar/EnvForge-Community` while that clone's `origin` was `ramhaidar/FlyEnv`. Measured now, `origin` **is** `ramhaidar/EnvForge-Community`, and no remote was added, renamed or re-pointed in either state — the two observations are of different times, not a contradiction to resolve. The unresolved question is only whether to push the single local commit, which is packet row CI-commit and is explicitly refused (`PUSH=NO`).

```
b430b41d  (state at session start)
  ↓ another session / owner created 5 commits, docs-only
14f35b4d  docs(release): refresh acceptance matrix, verdict and known issues
  ↓ one further docs-only commit
178c55c2  docs(qualification): add final qualification and compliance handoff
  ↓ a collaborator committed this session's work in five commits
c3e8d691  docs(release): refresh acceptance totals to 69 rows and 180 tests
  ↓ mid-session, another party committed this session's tooling and docs in 11 more commits
8b963412  docs(release): record the VER-09 harness correction and final verdict   (HEAD now)
```

Files touched by the earlier commits: 7 release documents, 12 new files under `docs/release/qualification/`,
and `.pig/.gitignore` + `.pig/memories/MAIN.md`. All 15 files now in `docs/release/qualification/`, and the
harness file, are tracked at `c3e8d691`. Five commits after `178c55c2` carry this session's work:
`b4f62e4c` and `83fa789e` and `71f1b3cc` (the harness correction), `5e5789a1` (`ver-09-correction.md`),
`c3e8d691` (the 69-row / 180-test totals). The collaborator committed them; this session ran no
`git commit` and left the commits in place per the workspace guard. `scripts/image-compress-dialog-test.ts`
is byte-identical in the working tree and at HEAD (blob `36749d22`). At that point four documents still carried
uncommitted reconciliation edits — `FINAL-REPORT.md`, `qualification-summary.md`,
`test-harness-observations.md` and `release-candidate.md` — and the collaborator's later commits absorbed them. **No `src/`, `package.json`, `yarn.lock` or
packaging change.** Verified `git diff --name-only b430b41d..HEAD` and
`git merge-base --is-ancestor ddb8ce18 HEAD` → still an ancestor.

This session did **not** run `git commit`. The commits are attributed to another party and were left
in place per the workspace guard.

**Mid-session divergence, preserved not reverted.** While this session was running, another party
committed the working tree in 11 commits on top of `c3e8d691`, moving `HEAD` to
`8b963412d34f1b742f9df6ebea4e81ee60ea49d1` and the distance to `origin/master` from 5 to 16:
`15437527` (legal notices + manifest), `e28a00b2` (tar resolution), `cb834538` (native compliance
inventory/validator), `fa7416ca` (source bundle), `b2cf4d4b` (archive-tool refactor), `ac55adb4`
(packaged native compliance), `286ac677` (auto-update descriptor rejection), `3836e96e` (ZIP
distribution), `5093e25a` (`package.json` script entries), `d303b06b` and `8b963412` (doc updates).
All 11 are documentation, tooling and legal material: `git diff --name-only c3e8d691..HEAD -- src
yarn.lock` is empty, so the built artifacts still correspond to the same application source, and the
`package.json` change is script entries only. This session ran no `git commit` before or after that;
the same engine-freeze and lockfile hashes still hold.

**State at the end of this session.** `HEAD` is `8b963412`; nothing was pushed, tagged or dispatched by
this session, and no artifact was added to `release-community/`. Six files remain uncommitted on top of it as of this
reading: `FINAL-REPORT.md`, `qualification-summary.md`, `owner-decisions.md`, `release-acceptance-matrix.md`,
`release-candidate.md` and `scripts/community-workflows-test.ts` — all carrying corrections made after the
last commit. `test-harness-observations.md` is committed and clean, and `release-community/` has no staged
or modified file. Nothing of another party's work was reverted, amended or rebased. This session added
`package.json` script entries plus:

- new tooling: `scripts/lib/archive-tool.ts`, `scripts/native-compliance.ts`,
  `scripts/community-zip-distribution.ts`;
- changed tooling: `scripts/community-release-artifacts.ts`, `scripts/assemble-libvips-source.ts`;
- new tests: `scripts/archive-tool-test.ts`, `scripts/native-compliance-test.ts`,
  `scripts/native-source-bundle-test.ts`, `scripts/community-zip-distribution-test.ts`;
  changed test: `scripts/community-release-artifacts-test.ts`;
- new compliance material: `build/legal/{LGPL-3.0,GPL-3.0,MPL-1.1}.txt`,
  `build/legal/notices/` (32 files), `build/legal/COMPLIANCE-MANIFEST.json`.

**No `src/` change, no `yarn.lock` change** (still `5de3efc4…`, clean staged and unstaged), no packaging
config change, no `release-community/` change. Every frozen artifact hash in §1.1 was re-verified after all
edits and still matches. `git diff --check` is clean.

### 1.4 Provenance of the current tree — measured 2026-12-09T06:57Z

| Field | Observed value |
|---|---|
| `HEAD` | `6399752ed3ed670a7adc87a9207921963afe46a0` — `docs(qualification): record case-insensitive env lookup fix` |
| Working tree | clean; `git status --porcelain` empty; nothing staged |
| `origin` (`fetch` and `push`) | `https://github.com/ramhaidar/EnvForge-Community.git` |
| Local tracking ref `origin/master` | `6399752e` — equal to HEAD, left-right `0 0` |
| Live remote `refs/heads/master` | `6399752e`, read with `git ls-remote --symref origin HEAD` at 06:57Z (read-only) |
| Repository visibility | `public`, `fork: true`, `pushed_at 2026-12-09T06:52:17Z` — read-only authenticated API call at 06:57Z |
| Changed paths since `5ba31fc5` | 26 files, 1,512 insertions, 220 deletions (§list below) |
| Application source in that range | none: `git diff --stat 5ba31fc5..HEAD -- src plugins yarn.lock configs` is empty |

The 26 paths: `.github/workflows/community-ci.yml`, `.github/workflows/community-release.yml`, `COMMUNITY-BUILD.md`, `README.md`, `docs/release/final-verdict.md`, `docs/release/qualification/DIRECT-REMEDIATION.md` (new), `docs/release/qualification/FINAL-REPORT.md`, `docs/release/qualification/session-ledger.md`, `docs/release/release-acceptance-matrix.md`, `docs/release/workflow-dry-run.md`, `package.json`, `scripts/archive-tool-test.ts`, `scripts/assemble-libvips-source.ts`, `scripts/capture-rust-vendor.ts`, `scripts/community-deps-install-test.ts` (new), `scripts/community-full-release-test.mjs` (new), `scripts/community-workflows-test.ts`, `scripts/install-community-deps.mjs` (new), `scripts/lib/archive-tool.ts`, `scripts/lib/native-source-provision.ts`, `scripts/native-compliance-test.ts`, `scripts/native-compliance.ts`, `scripts/prepare-release-output.ts`, `scripts/run-community-build.mjs`, `scripts/run-community-release.mjs` (new), `scripts/rust-vendor-test.ts`. The `package.json` hunks add four script entries (`build:win:community:release`, `deps:install`, `test:deps-install`, and the `test:community` membership change) and nothing else.

**What this means legally, stated without softening.** `PUSH=NO` was granted on 2026-12-09 and this session did not push. The remote nonetheless advanced to `6399752e`, so the tree — including `scripts/install-community-deps.mjs`, the canonical release runner and these qualification documents — is now published source on a public repository. Publishing source is distribution even without a GitHub Release, so this does not improve the K2-plugins or K1 position; it makes the existing exposure current. The plugin subtrees were already public at `ddb8ce18` and were not touched by these commits. Recorded, not reverted, per the workspace guard.

---

## 2. Gate outcome

### 2.1 Acceptance matrix — one authoritative count, enforced by test

| Status | Count |
|---|---:|
| PASS | 60 |
| NOT RUN | 5 |
| BLOCKED | 9 |
| ACCEPTED (unsigned) | 1 |
| FAIL | 0 |
| **Total rows** | **75** |

Rows 5.9–5.12 record compliance material that exists and validates; 5.13 and 5.14 record that it now
ships inside an artifact (the sixteenth build) and that the auto-update descriptors are no longer
accepted. Adding a row is not the same as closing a gate: the shipped corrected build is not published,
and K1, K2-plugins, K4, K5, K6 and K7 are untouched.

Enforced by `scripts/community-workflows-test.ts` → *"the acceptance totals match the matrix rows and
the verdict"*. The test re-derives counts from the matrix rows and cross-checks both `final-verdict.md`
and the `## Final gate counts` block in `qualification-summary.md`, so a declared number that does not
match the rows fails the suite. The summary cross-check was added after a verifier pass found that file
still quoting 69 rows / 54 PASS; a mutation back to `54` fails exactly one test.

### 2.2 Blocking gates and unexecuted gates

The table has nine rows: six are K-gates (K1, K2, K4, K5, K6, K7) plus publication authorisation, and
the last two are gates that are **not run** rather than blocked.

| Gate | Status | What is missing | Who can close it |
|---|---|---|---|
| Publication authorisation | **BLOCKED** | An actual owner decision | Owner only |
| **K1** repository licence | **BLOCKED** | `LICENSE` is BSD-3-Clause (2023, `524cc31a`); `package.json` says MIT (2020); scope unresolved | Owner / rights holder |
| **K2** native notices + `plugins/*` rights | **BLOCKED** | notices and corresponding source exist, validate, and ship inside the seventeenth build (verified again 2026-12-09: five licence texts, `COMPLIANCE-MANIFEST.json`, 32 notices under `resources/legal/licenses/`; the native-source archive holds the nine archives, `Cargo.lock` and 357 `rust-vendor/` crates), so the native half is prepared for that artifact. `plugins/*` still declares no licence in any subtree **and is public source**. The remaining replacement obligation is the format: the portable EXE re-extracts to `%TEMP%\<name>\` on every launch, so a user swap of `libvips-42.dll` lasts one session; the ZIP form was not re-tested this pass | Owner / legal |
| **K4** clean machine | **BLOCKED** | No Sandbox, no VM (proven, not assumed) | Owner + admin |
| **K5** coexistence | **BLOCKED** | No legitimate official FlyEnv build | Owner |
| **K7** protected environment | **BLOCKED** | `release` environment does not exist (`total_count: 0`) | Owner |
| **K6** name | **BLOCKED** | Four adjacent tools use `EnvForge`; no clearance claimed | Owner / counsel |
| Runner execution | **NOT RUN** | Dispatch authorisation only. Repository visibility is `public` at `6399752e` (observed 2026-12-09T06:57Z); the intended ref must be named before any dispatch, and `mode=validate` performs a real packaging build (§5) | Owner |
| Clean-install prerequisite | **PASS** | `Microsoft.VC.14.51.CRT.x64.Desktop.spectre` payload installed into the existing toolset (§7.7); `yarn deps:install` exits 0 in a fresh isolated copy and node-pty plus the window-manager addon run under Electron 39.8.10 (§0.10) | closed 2026-12-09 |
| GUI-observed tests | **PARTIAL** | First packaged sweep done 2026-12-09 on the seventeenth portable (§0.11): branding, navigation, Redis page, Tools, About, feedback export and shutdown PASS; compression with colliding names NOT PASS (undiagnosed anomaly); Redis Start/Stop and the collision modal NOT RUN (no managed library installed); plugin lifecycle NOT RUN (no fixture). Installer and clean-VM rows untouched | Owner (remaining rows) |

---

## 3. Tests executed this session

| ID | Command / action | Result | Exit |
|---|---|---|---|
| VER-01 | `sha256sum` over five frozen artifacts + `SHA256SUMS.txt` + `yarn.lock`, re-run after every edit | **PASS** — all still match §1.1 | 0 |
| VER-02 | `corepack yarn test:community` | **Not clean after the sixteenth build.** Before it the suite passed **219/219 in Bash (08:31:13 UTC) and 219/219 in PowerShell (08:32:03 UTC)** — both runs are in the session record, which is the only place they are evidenced. After it, five aggregate runs gave **219/219 once, 217/219 twice and 218/219 twice**, all failures in `image-compress-dialog-test.ts` and all fail-safe. Isolated, that file passes 25/25 three times out of three. See §12.2 — the earlier "219/219" wording in this row overstated the suite | 0 / 1 |
| VER-09 (isolated) | `tsx --test scripts/image-compress-dialog-test.ts` alone | **PASS 25/25** | 0 |
| VER-03 | `corepack yarn test:plugin-policy` | **PASS 55/55** | 0 |
| VER-04 | `corepack yarn test:community-workflows` | **PASS 28/28**, totals test included, re-run after the matrix reached 75 rows and after every totals edit | 0 |
| VER-05 | `corepack yarn test:community-release-artifacts` | **PASS 22/22** (17 originally; three packaged-compliance cases, then two auto-update-descriptor cases). This file is not part of the 219-test aggregate, so its growth does not change that total | 0 |
| VER-06a | `corepack yarn validate:release-artifacts` (default, frozen fifteenth build) | **FAIL by design** — **39** named problems: 37 from the native notice delta plus 2 from the auto-update descriptors now rejected (§12.1) | 1 |
| VER-06b | same with `--without-native-compliance` | **FAIL now** — **2** problems: the waived run skips only native compliance, so it still rejects `latest.yml` and the `.blockmap` that remain in the frozen fifteenth directory (§12.1). It passed exit 0 **before** that rule was added; the row is superseded | 1 |
| VER-10 | `tsx --test scripts/archive-tool-test.ts` | **PASS 8/8** in Bash and PowerShell; mutation kills 1 test | 0 |
| VER-11 | `tsx --test scripts/native-compliance-test.ts` | **PASS 16/16** | 0 |
| VER-12 | `tsx --test scripts/native-source-bundle-test.ts` | **PASS 6/6**; real bundle assembled, 15 members, validation clean | 0 |
| VER-13 | `tsx --test scripts/community-zip-distribution-test.ts` | **PASS 9/9** | 0 |
| VER-14 | `tsx scripts/native-compliance.ts check` | **PASS** — 29 component notices + 2 helper notices + 5 licence texts | 0 |
| VER-08 | `git diff --check`, `yarn.lock` exit-code checks (staged and unstaged) | **PASS** | 0 |
| VER-15 | `actionlint` | **NOT RUN** — not installed in this environment; the workflow structure tests pass and the pinned 1.7.12 run recorded in row 7.12 remains the only lint evidence | — |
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
| `test:community`, bash | 3 | 180/180, exit 0 (the 180-test tree, i.e. **before** the four compliance suites were added; the same command now runs 219 tests, see §3 VER-02 and §12.2) |
| `test:community`, PowerShell | 3 | 180/180, exit 0 (same pre-addition tree and same caveat) |

A/B against the pristine `HEAD` file, 10× concurrently: **10/10 runs failed** (18 stale-recovery, 16
overwrite, 2 non-overwrite failures). Barrier-removal mutation: **red**, `contender must fail … 0 !== 2`.

One residual observation stays open and is not a safety defect: under extreme contention a winner can
abort on a Windows `EPERM` sharing violation while another process reads the same lock file. It fails safe
(no overwrite, no residue) but loses liveness. Changing it requires a production-code decision.


### 4.2 VER-07 — GNU tar vs Windows tar — **fixed this session**

`test:community-release-artifacts` and `validate:release-artifacts` failed when GNU tar resolved before
Windows `tar.exe`, because GNU tar reads `D:\path` as `host:path` and tries to SSH to host `D`.

The controlling variable is **`PATH` order**, and out of the box the shell determines `PATH`. Measured in
this session: in Bash `tar --version` is `GNU tar 1.35` (Git's `usr/bin` is prepended); in PowerShell the
same command is `bsdtar 3.7.2` (`%SystemRoot%\System32` wins). So the same command passes in one shell and
fails in the other for an environmental reason, which is why the failure looked intermittent.

Fixed rather than worked around. `scripts/lib/archive-tool.ts` resolves the tool explicitly: on Windows it
prefers `%SystemRoot%\System32\tar.exe` (bsdtar), falls back to a `PATH` `tar.exe`, and **rejects GNU tar
with an actionable diagnostic** instead of silently misreading the path. All invocations use argument
arrays through `execFileSync`, never a shell, so a path containing spaces, `&` or `;` cannot be re-split.
`scripts/community-release-artifacts.ts` and `scripts/assemble-libvips-source.ts` now go through it.

TDD: the new suite failed with `ERR_MODULE_NOT_FOUND` before the module existed, passed 8/8 after, and a
mutation that disables the GNU-tar rejection kills exactly one test. With GNU tar still first on `PATH`,
`validate:release-artifacts` now exits 0 and `SHA256SUMS.txt` is byte-identical. No global `PATH` change.

One residual observation stays open and is not a safety defect: under extreme contention a winner can
abort on a Windows `EPERM` sharing violation while another process reads the same lock file. It fails safe
(no overwrite, no residue) but loses liveness.

---

## 5. Corrected false claims

Eight factual errors were found and corrected. Each was a claim that looked plausible and was wrong:

| Claim | Correction | Evidence |
|---|---|---|
| "No Redis binary on this host" | 7.4.0 is present at `D:\laragonzo\bin\redis\redis-x64-7.4.0\`, SHA-256 `79b9adb7…` | hash + version check |
| "Redis collision test needs a GUI" | Detection is fork-level and was executed headlessly | code path + REDIS-02a |
| `libimagequant` is GPLv3/commercial | **BSD-2-Clause**, `lovell` fork, `build/libimagequant.mk` in `build-win64-mxe` v8.18.7 | pinned recipe |
| "28 transitive libraries" | `versions.json` records 28 components **including** `libvips`; the authoritative inventory is the upstream `sharp-libvips` notice table, which additionally names `libnsgif` — **29 components** in total. The code now asserts 29 and the validator fails if the table stops mentioning any of them | `versions.json`, upstream notice table, `scripts/native-compliance-test.ts` |
| "`plugins/` source is not redistributed" | Source **is** redistributed by publishing the repo; only the binaries exclude it | electron-builder `files` allowlist |
| `community-release.yml` has an `APPROVED` input | Inputs are `version`, `mode` ∈ {validate, dry-run, publish}, `legal_clearance`; `validate` is the no-upload first run | actual YAML |
| The release legal resources belong in `resources/legal/` | That directory does not exist in this clone. Packaging maps `build/legal` → `resources/legal/licenses` in `configs/electron-builder.win.community.ts`, and the validator reads it from there. New notices were added under `build/legal/notices/` for exactly that reason | `configs/electron-builder.win.community.ts`, `scripts/community-release-artifacts.ts` |
| Every recipe checksum in `build-win64-mxe` is reproducible | Two are not: GitHub re-generated the auto-generated tarballs for `lovell/libimagequant` v2.4.1 and `mozilla/mozjpeg` 0826579, so the pinned checksums no longer match. Both are now flagged with a documentary reason, and the manifest records the hash this repository computed separately from the recipe value instead of quietly preferring one | archive hashes, `COMPLIANCE-MANIFEST.json` |

`workflow-dry-run.md` also separates CI-pinned `ACTIONLINT_VERSION: 1.7.7` from the local 1.7.12.

---

## 6. Independent review findings

Eleven verifier passes and one self-audit, **33 findings: 32 confirmed and fixed, 1 clean pass, 1 accepted
and then retracted on better evidence**. Round 3 found nothing; every other round found real text in the
workspace. Three findings were defects this session introduced while fixing earlier ones, and round 10 is
the one case where a finding should have been rejected: it was accepted on an incomplete audit and
produced a false accusation that seven documents carried for several minutes (§12.3). The record is kept
as it happened rather than tidied.

| Round | Findings | What they were | Note |
|---|---:|---|---|
| 1 | 5 | stale claims about the Redis binary, K11/K15, the headless collision test, "no binaries exercised", matrix 5.7 | all confirmed |
| 2 | 1 | `libimagequant` listed as an unresolved GPL obligation in the rights table | confirmed |
| 3 | 0 | — | clean pass |
| 4 | 4 | overstated VER-02, unreconciled 37/39 validator count, stale "74 rows" and "20 tests", no remote commit ID | all confirmed |
| 5 | 4 | VER-06b recorded PASS after it was superseded, 180-vs-219 aggregate counts, four-vs-five licence texts, false "probes removed" statement | all confirmed |
| 6 | 5 | §8 claiming no build was authorised, the spend recorded as a pending request, stale `HEAD`, the summary's pre-build narrative, matrix 3.1-a without caveat | all confirmed |
| 7 | 3 | §1.2 still saying "5 commits behind", two mutually exclusive uncommitted-file lists, §7.1 framing as a request | all confirmed |
| 8 | 3 | `owner-decisions.md` re-requesting the build, the CI row naming `b430b41d`, the summary's 69/54 totals | all confirmed |
| 9 | 4 | "`master` already equals local HEAD", the summary's VER-06 PASS row, the six-file status list, a dangling sentence | all confirmed; the dangling sentence was introduced by my own edit |
| 10 | 1 | "the build authorization has no record" | **accepted, then retracted** — the grant exists as an `ask_user_question` answer of 2026-12-08T08:37:51Z; the audit only searched user-role records (§12.3) |
| 11 | 3 | summary still calling the grant spent, §9 calling the build "authorized", VER-02 citing an undocumented shell pair | first two were the carry-over damage from round 10 and are reverted; the third is a documentation gap — both runs exist (bash 08:31:13, pwsh 08:32:03) |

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

## 7. Owner authorization packet — only what is still required

The register in `owner-decisions.md` carries fourteen rows; the previous draft of this section listed
thirteen. Most were dependencies rather than tasks, and the local compliance work they blocked has now
been done. What follows is the reduced set — every row of the register that is still open appears here,
including the two judgement calls in §7.6. Each row states the exact
operation, its consequence, and the approval field. **An absent field is NOT AUTHORIZED.** Do not populate
any field on the owner's behalf.

### 7.1 Build authorization — granted, spent, and quoted in §12.3

**Build checkpoint.** Rows 5.9 and 5.10 produce the notice set and the corresponding-source bundle, and
both validate. The preserved fifteenth build does not contain them — `validate:release-artifacts` fails on
it by design with 39 named problems (37 notice-delta + 2 auto-update descriptors). That gap is closed for
the sixteenth build: the owner granted exactly one build at `2026-12-08T08:37:51Z`, it ran, and its
artifacts carry the material and validate exit 0 (§12, §12.3). Nothing in this row is waiting on the
owner; what remains open is whether to distribute the result, which is row 1 of `owner-decisions.md`.

| Field | Meaning |
|---|---|
| `COMPLIANCE_BUILD=YES` | **Granted and spent.** The owner's answer of `2026-12-08T08:37:51Z` is quoted in full in §12.3; one build ran under it and its artifacts are at `D:\Mise\builds\sixteenth\`. Recorded here so it is not requested again. A **second** build needs a fresh explicit grant |
| `COMPLIANCE_BUILD=NO` | No **further** build. This is the default and the state that holds today |

What a build does **not** settle: `plugins/*` rights, K1, K6, K4, K5, K7. Those are unchanged by
rebuilding, and a new binary does not discharge a missing licence grant.

### 7.2 Rights and naming

| ID | Exact operation | Consequence if approved | Field |
|---|---|---|---|
| K1 | Send the already-drafted upstream question about licence scope; or declare BSD-3-Clause authoritative and align `package.json` and `AGENTS.md` | Sending contacts a third party. Re-declaring changes a licence field the project does not unilaterally own. Nothing is sent or changed today | `K1_SEND_QUESTION=YES` / `K1_REDECLARE=YES` |
| K2-plugins | Establish rights per `plugins/*` subtree, or approve an allowlisted exclusion manifest for a future public tree | Exclusion does not remove already-published history and does not by itself make the binaries distributable | `K2_PLUGINS_EXCLUDE=YES` |
| K6 | Commission a name search in the chosen jurisdictions, or keep the name provisional | A provisional name is not a cleared name; the report already disclaims clearance | `K6_COUNSEL=YES` |

### 7.3 Environment and observation

| ID | Exact operation | Consequence if approved | Field |
|---|---|---|---|
| K4 | Enable Windows Sandbox (administrator, reboot) or supply a disposable Windows 11 x64 VM | Enabling a Windows feature and rebooting are privileged, irreversible-in-session actions | `K4_SANDBOX=YES` / `VM=<path or host>` |
| K5 | Download an official unmodified FlyEnv build and install it inside that disposable environment only | Uses a third-party binary under its own terms; never installed on the developer host | `K5_DOWNLOAD_INSTALL=YES` |
| GUI | A GUI-automation session or a human observer for the click-driven rows | Without it those rows stay NOT RUN; process state is never substituted for a rendering result | `GUI_OBSERVER=YES` |

### 7.4 Remote and CI

| ID | Exact operation | Consequence if approved | Field |
|---|---|---|---|
| CI-commit | Commit and push the reviewed test/tooling/compliance/doc diff | Publishes source and makes the 219-test harness the remote state. **SUPERSEDED 2026-12-09 — the figures that stood here are wrong for this tree.** They read "Local `HEAD` `8b963412` is 16 commits ahead of the remote, whose `master` is `178c55c2`, and this clone's `origin` is `https://github.com/ramhaidar/FlyEnv`". Measured now: `origin` is `https://github.com/ramhaidar/EnvForge-Community.git`, `git ls-remote --symref origin HEAD` gives `ref: refs/heads/master` at `f4b378ff`, the local tracking ref agrees, and local `HEAD` `5ba31fc5` is exactly **1 commit ahead** (§0.6, §1.2 correction). The repository-name divergence this row demanded be reconciled does not exist here — it was an observation from an earlier checkout state, recorded not erased | `COMMIT_LOCAL=YES`, `PUSH=NO` (granted 2026-12-09; the commit was made, the push was refused) |
| CI-dispatch | `gh workflow run` both workflows at `master`, `mode=validate`, `legal_clearance=false` | Runs on a public repository; `validate` uploads nothing | `CI_VALIDATE_CURRENT_REMOTE=YES` |
| K7 | Create the `release` environment with a required independent reviewer, self-review prevented, tag-only deployment restriction, no unnecessary secrets | Repository settings change. No environment exists today (`total_count: 0`), so the gate is unverifiable, not merely unconfigured | `K7_CONFIGURE=YES`; `REVIEWER=<account>` |
| Publication | Publish the artifacts | The only operation this report never authorises | `PUBLISH=YES` |

Prepared but **not executed** — do not run these from this packet:

```
gh workflow run community-ci.yml --repo <owner>/<repo> --ref master
gh workflow run community-release.yml --repo <owner>/<repo> --ref master \
  -f version=4.21.1 -f mode=validate -f legal_clearance=false
```

### 7.5 Recommended defaults, not requests

| Item | Recommended default | Approval still required before |
|---|---|---|
| Residual `EPERM` under extreme contention | Accept the fail-safe refusal with the documented retry once the holding task finishes; do not redesign the lock | Any production lock change |
| Portable format | Ship the extractable ZIP as the public form; keep the self-extracting portable EXE private until DLL replaceability is accepted | Publishing either format |
| `libimagequant`, `mozjpeg` checksums | Keep the documentary exception and the two recorded hashes; do not silently prefer either | Changing a pinned pin |
| librsvg Rust crate source | Capture `cargo vendor` output for the pinned `Cargo.lock` at build time and add it to the source bundle | Claiming K2 source is complete |

### 7.6 Remaining judgement calls

| ID | Exact operation | Consequence if approved | Field |
|---|---|---|---|
| PL-fixture | Approve a benign licensed plugin fixture on a restricted HTTPS endpoint with a valid chain (no root CA install, no verification bypass, no public tunnel), a second version, and a GUI-observed run | Without it the packaged plugin lifecycle cannot be exercised at all, so PL-01…PL-10 and the K10 hostile-archive evidence stay NOT RUN. The development loopback harness is not a packaged-build substitute and must not be used to enable HTTP or smoke admission in a shipped build | `PL_FIXTURE=YES` |
| Residual-acceptance | State in writing which gates, if any, will still be open at publication, so the disclosed-limitation path is explicit | Silently lowering a gate is not permitted, and an accepted engineering limitation is **not** a legal clearance — a copyright or redistribution obligation cannot be waived by owner preference | `RESIDUAL_ACCEPTANCE=<gate list>` |

### 7.7 Spectre-mitigated MSVC libraries — authorized, installed, verified

| ID | Exact operation | Consequence | Field |
|---|---|---|---|
| Spectre-libs | Install the Visual Studio payload `Microsoft.VC.14.51.CRT.x64.Desktop.spectre` (component `Microsoft.VisualStudio.Component.VC.14.51.x86.x64.Spectre`) into the existing Build Tools toolset at `D:\Mise\visual-studio\build-tools` | `node-pty` compiles, so the isolated dependency installation completes and the completion criterion is measured instead of reported blocked. No compiler version, SDK or project setting changed | `SPECTRE_LIBS_INSTALL=YES` — executed 2026-12-09 |

**Executed, with the measurement behind the choice.** The Visual Studio 18 Release catalog offers two paths. The unversioned component `Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre` resolves to MSVC 14.52 packages and, through its dependency on `Microsoft.VisualStudio.Component.VC.Tools.x86.x64`, would upgrade the toolset. The pinned component `Microsoft.VisualStudio.Component.VC.14.51.x86.x64.Spectre` depends on `Microsoft.VC.14.51.CRT.x64.Desktop.spectre` 14.51.36254, whose VSIX payload path is `Contents/VC/Tools/MSVC/14.51.36231/lib/spectre/x64` — the installed toolset, byte for byte. That payload was taken: the SHA-256 from the catalog was verified (`d806ef64…1029d`), the 73 files were installed with elevation into `…\14.51.36231\lib\spectre\x64`, and the toolset went from 1,599 to 1,672 files with `VCToolsInstallDir` and `cl` unchanged.

**Why direct payload installation rather than `setup.exe modify`.** This instance is not registered with the Visual Studio Installer (`C:\ProgramData\Microsoft\VisualStudio\Packages\_Instances` is empty and `vswhere -all -products *` returns `[]`), so there is no instance to modify, and the bootstrapper route would pull the component's toolset dependency, i.e. an upgrade the authorization forbids. Installing the signed payload that the catalog itself points at is the only path that satisfies both "libraries match MSVC 14.51.36231 and x64" and "do not upgrade the toolchain".

**What is true now.** `yarn deps:install` exits 0 in a fresh isolated copy, `node-pty` and the window-manager addon both run under Electron 39.8.10, all eight mandatory suites pass, `yarn.lock` and `electron` are unchanged (§0.10, §3).

**Runner availability.** No provisioning step is needed in CI: the `windows-latest` image readmes for both Windows 2025 and Windows 2022 list `Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre` at `17.14.36510.44` (checked 2026-12-09 against `actions/runner-images`). The reusable prerequisite is documented in `COMMUNITY-BUILD.md` and `README.md`.

Rejected alternatives, recorded so they are not re-derived later: disabling `SpectreMitigation` for the dependency build (weakens a third-party hardening flag and would need to be defended), skipping the `node-pty` rebuild (turns off a lifecycle step the task requires preserving), and patching `node_modules` (forbidden as a permanent fix).

---

## 8. What this packet does not prove

- **No GUI interaction** was possible. Every visible-state claim is NOT RUN, never inferred from process state. A running window title is not a rendering test; a created data root is not a lifecycle test.
- **No clean machine.** ENV-01 is one launch on a developer host with developer runtimes present.
- **No runner execution.** Structural workflow assertions are not runner results. A green `actionlint` or 28 structural tests is not a Windows runner pass, and `actionlint` was not installed here this session (VER-15 NOT RUN).
- **No legal opinion.** K1, K2 and K6 are rights questions. An accepted technical limitation is not a licence. `legal_clearance` is `false` everywhere, and local compliance preparation does not change that.
- **Compliance material ships in one unpublished build only.** Rows 5.9–5.12 and §12 prove the notice set, the manifest, the source bundle, the archive tooling and the ZIP form exist, validate, and — for the sixteenth build — are verified inside both payloads. What is **not** proven is distribution: the artifact carrying them is preserved outside the repository, unpublished and unauthorized for publication, and the preserved fifteenth build predates the delta and still fails validation by design. That failure is the correct reading of a frozen historical candidate, not a regression.
- **Corresponding source is not yet complete for librsvg.** That component embeds Rust crates whose vendored sources must be captured with `cargo vendor` against the pinned `Cargo.lock` at build time. The bundle records this as outstanding rather than claiming coverage.
- **DLL replacement is proven as a mechanism, not as a swap between different builds.** An instrumented run showed the process loads the DLL from the extracted path (present → `sharp-ok …, libvips=8.18.7`, exit 0; removed → `Could not load the "sharp" module`, exit 1; restored → exit 0), but no second libvips build exists locally, so "a user's own rebuild works" is untested. The self-extracting portable EXE's temporary extraction may still defeat replacement; that is why the ZIP form exists.
- **The ZIP does not make the application portable.** Extracting a tree says nothing about data-root behaviour, and the distribution readme says so explicitly.
- **Lock exclusivity is proven for the executed contention model, not universally.** Mutual exclusion was
demonstrated deterministically (§4.1, matrix 4.10): a contender is refused while the holder owns the lock,
verified by on-disk token, byte-identical source and backup, a mirrored role round, a negative control and a
red mutation. Two limits remain: the harness forces overlap at one seam (`saveBackupImage`) rather than at
arbitrary interleavings, and under extreme load a *winning* process can abort on a Windows `EPERM` sharing
violation while another process reads the same lock. That abort fails safe (no overwrite, no destination, no
residue) but loses liveness, and it was observed once in 30 runs. Fixing it means changing production lock
code, which is outside this freeze.
- **K3 remains ACCEPTED unsigned** — checksums verify the file, not the publisher.

---

## 9. Side effects

No commit, push, tag, release, upload, workflow dispatch, environment creation, elevation, software
install, firewall/hosts/PATH change, or contact with any upstream/legal party occurred in this session.

Local writes: the qualification documents; `build/legal/` (3 new licence texts, `notices/` with 32
files, `COMPLIANCE-MANIFEST.json`); twelve new or changed files under `scripts/` (§10 enumerates them);
`package.json` script entries; one packaging build (§12) under the owner's recorded grant of
2026-12-08T08:37:51Z, whose output lives at `D:\Mise\builds\sixteenth\`;
a verified backup of the fifteenth build at `D:\Mise\preserve\fifteenth\`. Disposable probe directories
under `D:\Mise\temp\` were used for evidence; `k2probe`, `envforge-dll-proof`, `ziptest` and
`envforge-native-src-out` were removed after use, while `nsis-payload` and `portable-payload` still exist
because they hold the extracted payload trees the §12 evidence came from. Both are outside the repository
and untracked. Pre-existing temp directories not created here were left alone.
All test-owned processes closed; `0` remaining. `%APPDATA%\envforge-community` untouched.

Network reads: 31 component archives and 2 module licence files were fetched over HTTPS from the hosts
pinned in the `build-win64-mxe` v8.18.7 recipe, plus 3 licence texts from `gnu.org`/`mozilla.org`. Nothing
was uploaded. During the authorized build (§12) `release-community/` held the sixteenth build's
output; the preserved fifteenth build was backed up first and restored afterwards, with all five hashes
re-verified. The ZIP assembler still refuses to write the distribution readme into that directory without
an explicit override.

---

## 10. Files

**Added — `docs/release/qualification/` (13 documents, plus this file and `ver-09-correction.md` — 15 total)**

`baseline-verification.md` · `k1-license-evidence.md` · `k2-native-component-evidence.md` ·
`k2-distribution-evidence.md` · `k6-name-search.md` · `environment-qualification.md` ·
`clean-machine-plan.md` · `redis-qualification.md` · `plugin-qualification.md` · `ci-qualification.md` ·
`test-harness-observations.md` · `owner-decisions.md` · `qualification-summary.md`

**Modified — 7 tracked release documents**

`workflow-dry-run.md` · `libvips-compliance.md` · `redistribution-report.md` · `release-candidate.md` ·
`known-issues.md` · `final-verdict.md` · `release-acceptance-matrix.md`

**Deleted:** `scripts/.tmp-redis-collision-probe.ts`, `scripts/.tmp-mutation-image-test.ts` and `scripts/.tmp-baseline-image-test.ts` — disposable probes, removed after use, never part of the candidate.

**Added by this session (compliance):** `build/legal/LGPL-3.0.txt`, `build/legal/GPL-3.0.txt`,
`build/legal/MPL-1.1.txt`, `build/legal/notices/` (29 component notices, 2 helper notices and the upstream
`sharp-libvips` table), `build/legal/COMPLIANCE-MANIFEST.json`.

**Added by this session (tooling):** `scripts/lib/archive-tool.ts`, `scripts/native-compliance.ts`,
`scripts/community-zip-distribution.ts`.

**Added by this session (tests):** `scripts/archive-tool-test.ts`, `scripts/native-compliance-test.ts`,
`scripts/native-source-bundle-test.ts`, `scripts/community-zip-distribution-test.ts`.

**Modified by this session:** `scripts/community-release-artifacts.ts` (+ packaged native-compliance
validation, the explicit waiver flag, `validateNoUpdateFeedInReleaseDir`, native-bundle checksumming and a
`--dir=` override), `scripts/assemble-libvips-source.ts` (+ native source bundle copy into the release
directory), `scripts/community-release-artifacts-test.ts` (22 tests), `scripts/community-workflows-test.ts`
(the totals test now also cross-checks `qualification-summary.md`, §2.1), `package.json` (script entries
only — no dependency change, so `yarn.lock` is untouched).

**Modified by the VER-09 correction:** `scripts/image-compress-dialog-test.ts` — test-only harness fix;
`docs/release/qualification/test-harness-observations.md` (§VER-09 marked superseded).

Not published: nothing was committed, pushed, tagged, uploaded or dispatched. The corrected artifacts are
the sixteenth build, which exists only on this machine at `D:\Mise\builds\sixteenth\`, and the 101 MB
native source bundle that is part of it was assembled there rather than into the repository.

---

## 11. Stop statement

All independent authorised work is complete, including the one authorised packaging build (§12, grant quoted in §12.3) and the first packaged GUI sweep (§0.11, 2026-12-09, seventeenth candidate). Three candidates are preserved with matching hashes; nothing was rebuilt, committed, pushed, dispatched or published in this session. The matrix carries 101 data rows and its totals test passes.
Publication remains the owner's decision; the disposition is

**`BLOCKED FOR PUBLIC RELEASE — local technical qualification passed for tested scope; compliance/environment/approval gates outstanding`**.

No broad audit, feature work, lock redesign, production-code change or unauthorised remote operation was performed, and none should be started on the basis of this packet. What remains is rights decisions (K1, `plugins/*`, K6), environment gates (K4, K5, K7), the plugin-lifecycle fixture, the written residual-acceptance standard (§7.6), one real CI run, distribution of an authorised candidate, and two open observations that are **not** authorised to be patched: the fail-safe concurrent-write diagnostic (§12.2) and the packaged image-add anomaly (§0.11, G-08), which needs reproduction before it can even be called a defect.

The next action is the owner's answer to `owner-decisions-packet-2026-12-09.md`. No further local qualification work is executable without one of those fields.

---

## 12. Sixteenth build — the compliance packaging build

Authorized by the owner through `ask_user_question` at `2026-12-08T08:37:51Z` (`COMPLIANCE_BUILD=YES`,
with thirteen stated conditions) and executed once. §12.3 quotes the grant, checks every condition against the
record, and documents how this session briefly lost the grant and wrongly declared the build
unauthorized. Details and hashes are in `docs/release/release-candidate.md` § *Sixteenth build*; the short
version:

- Command `corepack yarn build:win:community`, exit 0, 198.61 s. Source tree at `c3e8d691` (then `HEAD`,
  5 ahead of `origin/master`; `HEAD` is now `8b963412`, and the 11 commits added afterwards touch no
  `src/` file and not `yarn.lock`, so the artifacts still correspond to the same application source),
  dirty working tree, Electron 39.8.10, `yarn.lock` byte-identical.
- Artifacts preserved at `D:\Mise\builds\sixteenth\` — outside the repository, so nothing can be staged.
- `win-unpacked/EnvForge.exe` is **byte-identical** (`0abb6a17…`) to the fifteenth build. Only packaged
  resources changed, which is the evidence that the engineering freeze held.
- The installer payload and the portable payload were opened: both contain `app-64.7z` with the same
  SHA-256 (`cb606afa…`), and inside it `resources/legal/licenses/` holds all five licence texts (`LGPL-2.1`, `LGPL-3.0`, `GPL-3.0`, `MPL-1.1`, `Apache-2.0-sharp-win32-x64`), the
  compliance manifest and `notices/` with 32 files, sizes matching `build/legal/` exactly.
- `validate:release-artifacts --dir=…` exits 0 with native compliance **required**, and checksums all four
  assets including the 101,690,353-byte native source bundle.
- The frozen fifteenth build was backed up to `D:\Mise\preserve\fifteenth\`, built over, then restored; all
  five hashes re-verified afterwards. Its helper binary was restored too, because every build regenerates
  it (`f061b22e…` → `324ce4b9…`, same size, different bytes).

### 12.1 Defect the build exposed

Both builds write `latest.yml` and `EnvForge-Community-Setup-4.21.1.exe.blockmap` beside the artifacts.
electron-builder emits them for update publishing even though the community application has no updater,
and the validator only inspected `resources/`. Uploading the release directory as it stood would have
published an update feed pointing at this build. `validateNoUpdateFeedInReleaseDir` now rejects both
names, with tests; the two files were removed from the sixteenth build. They remain in the frozen
fifteenth directory, which is why that build can no longer pass the validator even in waived mode. The
frozen directory was not cleaned to make a report look green.

### 12.2 Open observation — intermittent aggregate failure in `image-compress-dialog-test.ts`

Five aggregate runs after the build: **219/219 once, 217/219 twice, 218/219 twice**. Only one of the five was
clean, so the suite is not reliably green when the whole aggregate runs. The failing tests are both in the
image-compression harness and both **fail-safe** — the planner refuses and nothing is written:

| Runs | Failing test | Observed |
|---|---|---|
| 2 and 4 | `planBatchCompressionTasks rejects collisions … in error mode` | threw `shares filesystem identity with a selected source image` instead of `Existing destination file`: two distinct files (a copied PNG and a 16-byte sentinel) were reported as the same filesystem object |
| 2, 3, 4 and 5 | `bounded concurrency policy and streaming toFile …` | the documented residual: a winner aborted on a Windows `EPERM` sharing violation |

Run 1 (219/219) was the only clean aggregate run, which is why the earlier draft of §3 recorded a clean
pass; that wording was replaced once these runs showed it did not hold.

Isolated, `scripts/image-compress-dialog-test.ts` passes **25/25 three times out of three**, so this only
appears under the parallel load of the full suite. `src/` and that test file are **unmodified** in this
working tree (`git status` confirms both), so neither failure is caused by this session's changes; the
four compliance suites added to `test:community` raise the concurrent file count, which plausibly raises
the exposure.

The message mismatch matters beyond the test: if `fileIdentityKey` can equate two distinct files, a user
would be refused with a misleading reason. That would be a diagnostics defect in a fail-safe path, not a
data-loss defect. Confirming it needs instrumentation inside `ImagePathSafety.ts`, which is production
code under the engineering freeze and therefore needs a separate approval. Recorded, not patched.

### 12.3 Authorization provenance — the grant, and how this session lost it

The build **was** authorized. The grant is a recorded owner answer, given through `ask_user_question` at
`2026-12-08T08:37:51Z`, before the build started at 08:38:36Z:

> `COMPLIANCE_BUILD=YES`
>
> Authorize exactly one local compliance packaging build, subject to the following conditions:
> preserve the fifteenth-build artifacts and verify their original SHA-256 hashes before and after
> building; produce the sixteenth build in a separate output directory; include all 5 license texts,
> 32 notice files, the compliance manifest and the verified 97 MB native corresponding-source bundle;
> verify the actual contents of both the NSIS installer and portable distribution; run all mandatory
> regression suites and release artifact validation; record the exact source revision, working-tree
> state, artifact sizes and new SHA-256 hashes; preserve the engineering freeze, Electron 39.8.10 and
> `yarn.lock`; do not change application behavior; investigate the origin repository mismatch separately
> and do not change the remote; do not commit, push, tag, publish or upload without separate
> authorization; do not declare LGPL compliance merely because materials are packaged; continue
> resolving the remaining gates; keep the public-release verdict BLOCKED.

**This session then asserted the opposite, twice, and that assertion was wrong.** Between 09:05Z and
09:10Z this packet was rewritten to declare the build unauthorized and to record a "contract breach". The
audit behind that claim searched the session transcript for records whose role is `user` and found none,
and it classified all 18 `toolResult` records containing the string as non-owner evidence. But
`ask_user_question` answers are *stored as toolResult records*, so the audit excluded the one record type
that carries owner answers. The finding was a false accusation against the owner's own instruction, and it
was written into seven documents before being caught.

Corrected method, and the rule this packet now applies: verify a gate field against **both** user-role
messages **and** `ask_user_question` toolResult payloads, then the task-contract archive. An empty
user-role search proves nothing on its own.

Condition-by-condition compliance with the grant, checked against the record:

| Condition | Result |
|---|---|
| Preserve the fifteenth build; verify its hashes before and after | met — backed up to `D:\Mise\preserve\fifteenth\`, built over, restored, all five hashes re-verified (§12) |
| Produce the build in a separate output directory | **deviated** — the build ran in the default `release-community/` and the output was moved to `D:\Mise\builds\sixteenth\` afterwards. The end state matches the condition's purpose (frozen candidate intact, new artifacts isolated), but the letter of it was not followed; recorded rather than glossed |
| 5 licence texts, 32 notices, manifest, source bundle inside the artifact | met — verified inside the extracted payloads, not the output tree (§12) |
| Inspect both the installer and the portable | met — both `app-64.7z` payloads opened, identical hash |
| Mandatory suites and artifact validation | met with one caveat — validation exits 0 on the sixteenth; the aggregate suite is not reliably green (§12.2) |
| Record source revision, tree state, sizes, hashes | met — §12 and `release-candidate.md` |
| Freeze, Electron 39.8.10, `yarn.lock` | met — `EnvForge.exe` byte-identical to the fifteenth; lockfile hash unchanged |
| No behaviour change | met — no `src/` change |
| Origin mismatch separate; no remote change | met — `origin` untouched, mismatch recorded in §1.2 |
| No commit/push/tag/publish/upload | met by this session; another party committed the tree mid-session, recorded in §1.2 |
| No LGPL compliance declaration | met — `legal_clearance` is `false` everywhere |
| Continue resolving the remaining gates after the build | met — §7 carries the reduced packet; K1, K2-plugins, K4, K5, K6, K7 remain open |
| Verdict stays BLOCKED | met |

The grant is single-use and has been used. A second build still requires a fresh, explicit authorization.

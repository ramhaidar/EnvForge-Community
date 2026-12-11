# Build-22 review packet — EnvHarbor Community 4.21.1

Prepared 2026-12-10; updated 2026-12-11 after the authorized build. Status: **source rebrand complete and tested; build 22 packaged, verified and preserved locally; publication blocked.**

This is the single review artifact for the EnvForge → EnvHarbor migration. It reports what is done, what is proven, what is not proven, and the exact authorizations a packaging build needs. Nothing here authorizes publication.

## 1. Authorization state

| Grant | State | Used for |
|---|---|---|
| `LOCAL_REBRAND` | YES | source, config, tests, locales, docs |
| `ASSET_COPY` | YES | supplied harbor assets into `build/icons/envharbor/`, `static/envharbor/`, `src/render/assets/envharbor-256.png` |
| `LOCAL_TESTS` | YES | the suites in §6 |
| `DATA_MIGRATION_TEST` | YES (disposable data only) | `test:community-migration` |
| `BUILD_22` | YES (used once) | one isolated packaging build, §12 |
| `BUILD_22_EVIDENCE` | YES | packaged pass, §12 |
| `MIGRATION_SAFETY_FIX` | YES | the three reproduced defects in §7 |
| `COMPUTER_USE` / `DISPOSABLE_MIGRATION_TEST` | YES | UI evidence and the disposable real-shaped migration |
| `ACTIONLINT` | YES (used) | §6 |
| `REDIS_TEST_DOWNLOAD` | YES | runtime availability check, §12 |
| `COMMIT` / `PUSH` / `TAG` | **NOT GRANTED** | working tree only; `origin` untouched |
| `REMOTE_RENAME` / `CI_DISPATCH` / `PUBLICATION` | **NOT GRANTED** | not attempted |
| `LEGAL_CLEARANCE` | **NOT GRANTED / NOT OBTAINED** | EnvHarbor remains provisional |

## 2. Source state

- HEAD `7d5b26a594501b06df6e57e616b3e2b60ffb7011`, branch `master`, 11 commits ahead of the reviewed `17f4805db5c593a8cfeebebdda558284a073789b`.
- Working tree at freeze: 4 modified tracked files (`README.md`, the migration guide, the migration tool and its test), no untracked paths; `release-community/` in the working tree is an old EnvForge build output and is excluded from the snapshot.
- Exact source of the candidate: `E:\EnvHarbor-builds\source-22`, manifest file `source-22.manifest.txt` (4744 `<sha256> *<path>` entries, file sha256 `c7f2d496…`), provenance note `source-22.SOURCE-STATE.txt` (`0241f5bb…`); every entry was hashed in both the working tree and the snapshot and the two manifests diffed empty.
- `yarn.lock` sha256 `5de3efc426b49a6e04854a6ae02215d9b9fd0d8e24024b4211a44e7cb68c7e07` — unchanged. Electron resolved `39.8.10` — unchanged. Version `4.21.1` — unchanged.
- Build 21 remains at `E:\EnvForge-builds\candidate-21` under its recorded name and hashes; it was re-verified byte-identical in this pass and not rebuilt or relabelled.
- Remote read-only check: `origin` is `https://github.com/ramhaidar/EnvHarbor.git` and `refs/heads/master` matched the local HEAD at freeze. Nothing was pushed, renamed, tagged or dispatched.
- After the freeze only the five release records changed (this packet, `FINAL-REPORT.md`, the matrix, the summary, the ledger); `scripts/community-data-migration.ts`, `scripts/community-data-migration-test.ts`, `docs/guide/community-data-migration.md` and `README.md` are still byte-identical to the snapshot (re-hashed 2026-12-11), so the candidate was built from exactly the code and guide in the working tree.

## 3. Identity applied

| Field | Value |
|---|---|
| Short name | `EnvHarbor` |
| Full name | `EnvHarbor Community` |
| Wordmark | `EnvHarbor / COMMUNITY EDITION` |
| Tagline | `Your stack. Your harbor.` |
| Description | `Local development environment manager` |
| Executable | `EnvHarbor.exe` |
| App id | `org.envharbor.community` |
| Publisher | `EnvHarbor Community contributors` |
| Installed data | `%APPDATA%\EnvHarbor-Community` |
| Portable data | `EnvHarbor-Community-Data` |
| Env prefix | `ENVHARBOR_` |
| About line | `EnvHarbor Community — based on FlyEnv; not endorsed by upstream.` |

Target artifact names: `EnvHarbor-Community-Setup-4.21.1.exe`, `EnvHarbor-Community-Portable-4.21.1.exe`, `EnvHarbor-Community-4.21.1-win64-portable.zip`, `EnvHarbor-Community-libvips-8.18.7-source.tar.gz`, `EnvHarbor-Community-native-source-8.18.7.tar.gz`, `win-unpacked/EnvHarbor.exe`.

## 4. Classification outcome

Full rationale and per-string decisions: `docs/legal/branding-migration-map.md` (87 lines).

- **Class A, user-facing brand — replaced**: product name, About panel, tray, locales, guide docs, README.
- **Class B, packaging and release naming — replaced**: builder config (`productName`, `executableName`, `appId`, icon paths, NSIS and portable names), artifact patterns, SBOM identifiers, release-notes rendering, workflow artifact name, release-tooling user agents, install-wrapper env vars.
- **Class C, compatibility identifiers — preserved verbatim** (each explicitly decided, not skipped): `envforge-app-redis-<major>.conf`, image lock and recovery lock names, host-block markers, `scripts/lib/safe-output.ts` markers, `envforge-native-compliance/v1`, `envforge-libvips-corresponding-source/v1`, `envforge-native-corresponding-source/v1`, `envforge-rust-vendor/v1`, `envforge-captured-vendor`, plugin schema and IDs.
- **Class D, upstream/third-party — preserved**: upstream names, URLs, notices, pinned source origins, `FLYENV_*`, `PHPWEBSTUDY_DATA_ROOT`, helper IPC.
- **Class E, historical evidence — preserved**: every build number, candidate name, hash, and dated report, including build-21 sections of `FINAL-REPORT.md`.

Deliberately unchanged: `package.json` `name` stays `FlyEnv` (lockfile and packaging contracts), `LICENSE` and the licence field keep their recorded inconsistency, unsigned policy, updater exclusion, single-instance handling, official root protection, plugin trust and TLS.

## 5. Assets

- Supplied bundle verified before use: `sha256sum -c SHA256SUMS.txt` → 45/45 OK; ICO carries 7 PNG frames (16–256); installer BMPs are 150×57 and 164×314 at 24 bpp.
- Copied: 15 files under `build/icons/envharbor/` (8 PNG sizes, 2 mark SVGs, ICO, 2 installer SVGs, 2 installer BMPs), 4 under `static/envharbor/`, 1 About tile.
- Legacy community-only directories deleted after the last reference moved (`build/icons/envforge/`, `static/envforge/`, `src/render/assets/envforge-256.png`). Official `build/icon.ico`, `build/icons/*`, `static/32x32@*` untouched.
- The renamed Sharp generator (`scripts/generate-envharbor-icons.ts`, `yarn test:envharbor-icons`, `test:envforge-icons` kept as alias) was executed once and produced a complete set from the vectors; the shipped files were then restored from the verified copies and confirmed byte-identical. Invariants pinned by `test:community-branding-assets`: ICO frames equal their PNGs, About tile equals the 256 px ladder entry, BMP geometry and depth fixed, active tray differs from idle, community assets differ from upstream.

## 6. Evidence

All counts measured on this working tree, 2026-12-11 (re-run in full for build 22; every suite below was executed again, not copied from the review pass).

| Check | Result |
|---|---|
| `test:community` (full) | 430/430 pass |
| `test:plugin-policy` | 71/71 pass |
| `test:native-compliance` | 68/68 pass |
| `test:deps-install` | 27/27 pass |
| `test:community-workflows` | 33/33 pass |
| `test:community-release-artifacts` | 25/25 pass |
| `test:community-zip` | 46/46 pass |
| `test:release-safety` | 12/12 pass |
| `test:community-branding` | 9/9 pass |
| `test:community-branding-assets` | 11/11 pass |
| `test:community-locale-branding` | 5/5 pass over 34 locale directories |
| `test:community-runtime-root` | 3/3 pass (alias + conflict) |
| `test:smoke-runtime-root` | 4/4 pass |
| `test:community-data-isolation` | 8/8 pass |
| `test:community-migration` | 27/27 pass (disposable roots, real junctions) |
| `test:community-host-store` | 27/27 pass |
| `test:redis-process-ownership` / `test:redis-config-relocation` | 8/8 and 5/5 pass |
| `test:startup-documents` | pass |
| `test:community-build-entrypoint` / `-helper-build` / `-updater-isolation` | 2/2, 1/1, 2/2 pass |
| `tsc --noEmit` | 53 errors vs 54 baseline; no error on a changed line |
| `git diff --check` | clean |
| Electron / lockfile | resolved `39.8.10`; `yarn.lock` sha256 `5de3efc4…` unchanged |
| `actionlint` | PASS — v1.7.12 (`windows_amd64`), zip sha256 verified against the published `actionlint_1.7.12_checksums.txt`, extracted exe `54ca21be…`, both workflows exit 0 with no findings |
| `test:redis-start-host-proof` | `HOST_PROOF_OK` exit 0 on 8.12.2 and 7.4.11 (`RUNTIME_DONE` each, 10/10 starts, `false_failures=0`, collision `PORT=56395` classified, free-port recovery, restart key survival, two isolated roots incl. a relocated non-ASCII root) |

## 7. Data migration

`docs/guide/community-data-migration.md` is the offline procedure; `scripts/community-data-migration.ts` implements it (dry run by default, `--apply` copies, SHA-256 verifies, writes `MIGRATION.json`, never moves the source).

Three defects were reproduced first and then fixed (the reproduction used disposable fixtures and real Windows junctions): `collectFiles` followed a junction out of the root and copied a file from an external mock official root; a destination reached through an alias of a protected root was accepted; and a file created at a planned destination path after the dry run was silently overwritten. The tool now uses `lstat` and refuses any link or reparse point, resolves existing ancestors before comparing canonical paths (component boundaries, Windows case), refuses overlap with official/legacy/override roots, re-hashes the source before writing, refuses a destination that became non-empty or a link, copies through an owned sibling staging directory with exclusive creates and an atomic publish, verifies the exact file set and per-file hashes, and marks an in-place interruption with `MIGRATION.INCOMPLETE.json` instead of reporting success. A pre-existing source `MIGRATION.json` is carried as `MIGRATION.source.json` rather than overwritten.

Evidence: 27 tests, all on disposable directories, including the junction cases; a packaged acceptance run migrated a stopped disposable real-shaped EnvForge root (9 files: `user.json`, `mcp.json`, `server/`, `plugins/`, `logs/`, `Preferences`, `Local State`, plus a sentinel) into a new root — destination equal to source byte-for-byte plus the manifest, source unchanged, sentinel intact — and the portable build then started against that migrated root and restored the migrated window state.

Not claimed: real user data was never migrated, services were not restarted against a migrated root, and the plugin secret was not exercised across Windows accounts. Plugin files are copied byte for byte and admission is re-checked by the application on every scan (install token recomputed from the copied secret; a token-less record stays disabled in community mode), which `test:community-migration` and `test:plugin-policy` assert.

Linux fixtures: **NOT RUN** — no WSL and no POSIX host in this session; the link cases were executed on Windows with real junctions, and the non-Windows branches are covered only by the shared code path.

## 8. Not proven / open

1. Packaged rows other than branding, isolation, portable relocation and the migration smoke were not re-executed for candidate 22: image compression, Capturer save/restore, feedback export, plugin source-status panel, packaged ConPTY and the installer install/launch/uninstall run are **NOT RUN** in this pass, and the packaged Redis UI is **NOT RUN** (the Redis code path was re-proved on the host with both MSYS2 runtimes instead). §12 lists each.
2. `actionlint` ran once, from a pinned verified download; it checks syntax and expressions, not runtime behaviour of the workflows, and no workflow was dispatched.
3. Real-data migration is not executed and services were not restarted against a migrated root; the plugin secret was not exercised across Windows accounts or machines.
4. Linux/macOS fixtures for the migration tool were not available on this host.
5. EnvHarbor is a provisional name with no trademark clearance; the licence metadata is now uniform (`package.json`, `LICENSE` and `AGENTS.md` all BSD-3-Clause by the owner decision of 2026-12-11), but no licence text, notice or artwork right was reviewed legally.
6. Distribution-format ZIP route and portable ZIP naming remain an owner decision: the ZIP is locally qualified under the contracted name, which is not a decision to publish that format.
7. `FINAL-REPORT.md` §0.25, the matrix and the ledger carry the same limitation: build-22 evidence is local and incomplete for the packaged rows above.

## 9. Authorizations still required

Each item is separate and none is implied by the others, including by the completed build.

1. `LEGAL_CLEARANCE` — a name/rights opinion for EnvHarbor, the licence opinion (the three metadata files now agree on BSD-3-Clause as of 2026-12-11, so the remaining question is legal scope, not which label applies) and the licensing of the new artwork.
2. `COMMIT` — a later, separate decision on staging and committing this tree; not requested here and not performed.
3. `PUSH` / `TAG` — not granted; the remote was read only.
4. `CI_DISPATCH` — an actual validate-only workflow run is still absent; actionlint is not that run.
5. `STANDARD_USER_VM` / protected release environment — the installer rows need a disposable standard-user Windows environment; the administrator sandbox is not a substitute.
6. `PUBLICATION` — blocked regardless of 1–5, until the open matrix rows close.

## 10. Reproduce locally

```bash
corepack yarn test:community
corepack yarn test:plugin-policy
corepack yarn test:community-release-artifacts
corepack yarn test:community-migration
corepack yarn test:redis-start-host-proof <redis-runtime-dir> [...]
corepack yarn tsc --noEmit -p tsconfig.json
corepack yarn migrate:community-data --from "<legacy root>" --to "<new root>"   # dry run
```

Build 22 was produced exactly as recorded in §12 from `E:\EnvHarbor-builds\source-22`:

```bash
corepack yarn deps:install
corepack yarn build:win:community:release
corepack yarn assemble:community-zip --from release-community/win-unpacked \
  --out <candidate dir> --version 4.21.1 \
  --payload-manifest <manifest from an independent extraction> --extract <fresh dir>
```

## 11. Explicitly not done

No commit, no amend, no push, no tag, no workflow dispatch, no GitHub release, no upload, no remote rename, no change to `origin`, no elevated host change, no real user-data migration, no new network service, no legal or trademark claim, no release decision for any format.

## 12. Build 22 result — executed 2026-12-11

One packaging build, once, from the frozen snapshot, with no privileged step and no toolchain change.

| Step | Result |
|---|---|
| `deps:install` | exit 0, 114.61 s; `@electron/rebuild` rebuilt `@xpf0000/node-window-manager`, `node-pty`, `dtrace-provider` for Electron `39.8.10` x64 |
| `build:win:community:release` | exit 0, **486.41 s**, ending `release artifacts for 4.21.1 validated`; native source provisioned, Rust vendor captured on the pinned `1.100.1` toolchain, both binaries packaged |
| ZIP | exit 0, 46.94 s: `release-qualified archive … (211288926 bytes, 388 members)`, `payload identity verified by payload manifest`, `extractable distribution assembled, extracted and validated` |
| Negative admission check | a second run without `--extract` published `…listing-only.zip` and exited **1**, so the release name is earned, not assumed |

Artifacts in `E:\EnvHarbor-builds\candidate-22` (durable, never overwritten; all five hashes in `SHA256SUMS-ALL.txt`, verified 5/5, and the build's own 4/4 in `SHA256SUMS.txt`):

| Artifact | Bytes | sha256 |
|---|---|---|
| `EnvHarbor-Community-Setup-4.21.1.exe` | 156,615,822 | `5f8a522a585c01a0a413a506dbd04dbef8f5daa7219b4ec2ac0b66dcf39b280c` |
| `EnvHarbor-Community-Portable-4.21.1.exe` | 156,360,320 | `45ac96ba6825fa0b75e4e5d24672970a16a478fa5a366377f7c339a4446a6671` |
| `EnvHarbor-Community-libvips-8.18.7-source.tar.gz` | 28,065,483 | `5176aeddc85bd3b2f14a11884df07298b5b15763e633bc38d2609d9f01a97edd` |
| `EnvHarbor-Community-native-source-8.18.7.tar.gz` | 142,151,149 | `b1173db6d721723e1168c57fecabf96452aa4ed1db0dc7ed2a921b1be382e856` |
| `EnvHarbor-Community-4.21.1-win64-portable.zip` | 211,288,926 | `6247f761e95c0b2565e31ab4728d7dae0621fcc3dcd7e055070512b10cb92105` |

Artifact verification:

- Payload identity was derived independently of the build: 7-Zip extracted the hash-verified Portable (`304 files, 82 folders, 617,498,451 bytes`) and `renderTreeManifest` produced the 304-entry manifest `D:\Mise\temp\b22-payload-manifest.txt` (`d7a337e7…`), which the assembler then reported as verified. The build script's own manifest was not used for this.
- `win-unpacked` and the extracted ZIP differ by exactly one file: the distribution readme the assembler adds (`DISTRIBUTION-README.txt`); 304 files in both otherwise, and the extraction pass byte-compared every file and ran the compliance validators.
- No updater descriptor in either tree (`app-update.yml`, `latest.yml`, `.blockmap` absent).
- Metadata: Setup and Portable `FileVersion 4.21.1`, `ProductVersion 4.21.1`, `CompanyName EnvHarbor Community contributors`; `win-unpacked\EnvHarbor.exe` `ProductVersion 4.21.1.0`, `FileDescription EnvHarbor Community`.
- Legal payload present: `resources/legal/LICENSE`, `THIRD_PARTY_NOTICES.md`, `license-inventory.md`, `licenses/` with the five texts plus `COMPLIANCE-MANIFEST.json`, and 32 notices.
- Native payload present: `conpty.node`, `conpty_console_list.node`, `@img/sharp-win32-x64-0.35.5.node`, `@xpf0000/node-window-manager` `addon.node`, `fs-native-extensions`; both source bundles open and list their top-level trees.
- Preserved candidates re-verified `sha256sum -c`: fifteenth (`E:\EnvForge-builds\fifteenth-candidate`, 3/3), nineteenth (`5/5`), twentieth (`4/4` in its manifest, and the ZIP re-hashed to the recorded `5f5e55e5…`), candidate 21 (`5/5` combined and `4/4`). Sixteenth, seventeenth and eighteenth remain absent and were not recreated.

Packaged acceptance on the candidate-22 binaries:

| Area | Result |
|---|---|
| Portable relocation | **PASS** — ran from `D:\Mise\temp\b22 reloc ünï` (spaces and non-ASCII) and created `EnvHarbor-Community-Data` beside the exe, holding `user.json`, `mcp.json`, `server/`, `plugins/`, `app/`, `logs/` in one folder |
| Root isolation | **PASS** — no `%APPDATA%\EnvHarbor-Community`, no `FlyEnv`, no `PhpWebStudy` created; the pre-existing `%APPDATA%\EnvForge-Community` (56 files) kept its newest write at 2026-12-10 13:25 |
| Branding | **PASS (observed)** — window title `EnvHarbor Community`, About panel `EnvHarbor Community` / `Version 4.21.1` with the new mark and the line `EnvHarbor Community — based on FlyEnv; not endorsed by upstream.`; theme controls render under Settings → UI. Renderer document title still reads `FlyEnv` (the window title is correct); recorded as an observation, not fixed in this pass |
| Migration, disposable real-shaped root | **PASS** — a stopped 9-file EnvForge-shaped root migrated to a new root: destination `==` source byte-for-byte plus `MIGRATION.json`, source manifest unchanged before/after, sentinel intact; the portable build then started against the migrated root, restored the migrated window state (`x=360,y=120` → window origin `367,120`) and wrote into the migrated root (10 → 51 files) while the legacy root stayed byte-identical |
| Redis code path | **PASS (host)** — `HOST_PROOF_OK` on 8.12.2 and 7.4.11, see §6; packaged Redis UI **NOT RUN** in this pass |
| Process cleanup | **PASS** — every launched process stopped by PID; 0 `EnvHarbor`, 0 `redis-server` remained |
| Image compression, Capturer save/restore, feedback export, plugin source-status panel, packaged ConPTY, installer install/launch/uninstall, packaged locale enumeration | **NOT RUN** — native dialogs and a disposable standard-user environment are required; not substituted with the administrator sandbox |

Totals after this pass are unchanged: **85 rows — 70 PASS, 4 NOT RUN, 10 BLOCKED, 1 ACCEPTED (unsigned), 0 FAIL**; row 4.8 keeps its build-21 PASS and gains the host-proof re-run above, with the packaged-UI re-run recorded as NOT RUN for candidate 22.

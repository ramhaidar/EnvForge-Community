# Build-22 review packet — EnvHarbor Community 4.21.1

Prepared 2026-12-10. Status: **source rebrand complete and tested; no binary exists.**

This is the single review artifact for the EnvForge → EnvHarbor migration. It reports what is done, what is proven, what is not proven, and the exact authorizations a packaging build needs. Nothing here authorizes publication.

## 1. Authorization state

| Grant | State | Used for |
|---|---|---|
| `LOCAL_REBRAND` | YES | source, config, tests, locales, docs |
| `ASSET_COPY` | YES | supplied harbor assets into `build/icons/envharbor/`, `static/envharbor/`, `src/render/assets/envharbor-256.png` |
| `LOCAL_TESTS` | YES | the suites in §6 |
| `DATA_MIGRATION_TEST` | YES (disposable data only) | `test:community-migration` |
| `BUILD_22` | **NOT GRANTED** | no packaging build was run |
| `COMMIT` / `PUSH` / `TAG` | **NOT GRANTED** | working tree only; `origin` untouched |
| `REMOTE_RENAME` / `CI_DISPATCH` / `PUBLICATION` | **NOT GRANTED** | not attempted |
| `LEGAL_CLEARANCE` | **NOT GRANTED / NOT OBTAINED** | EnvHarbor remains provisional |

## 2. Source state

- HEAD `17f4805db5c593a8cfeebebdda558284a073789b`, branch `master`, 13 commits ahead of build-21 source `5db15714922d5c8230f376bbf3cc899f0c9317ab`.
- Working tree: 56 modified tracked files, 20 deletions, 1 rename, 12 untracked paths (assets, kit docs, migration map, migration tool and test, migration guide, About PNG).
- `yarn.lock` sha256 `5de3efc426b49a6e…` — unchanged. Electron `^39.8.10` — unchanged. Version `4.21.1` — unchanged.
- Build 21 remains at `E:\EnvForge-builds\candidate-21` under its recorded name and hashes; it was not rebuilt, relabelled or re-verified in this pass.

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

All counts measured on this working tree, 2026-12-10.

| Check | Result |
|---|---|
| `test:community` (full) | 415/415 pass |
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
| `test:community-migration` | 12/12 pass (disposable roots) |
| `test:community-host-store` | 27/27 pass |
| `test:redis-process-ownership` / `test:redis-config-relocation` | 8/8 and 5/5 pass |
| `test:startup-documents` | pass |
| `test:community-build-entrypoint` / `-helper-build` / `-updater-isolation` | 2/2, 1/1, 2/2 pass |
| `tsc --noEmit` | 53 errors vs 54 baseline; no error on a changed line |
| `git diff --check` | clean |
| Electron / lockfile | `^39.8.10`; `yarn.lock` sha256 `5de3efc426b49a6e…` unchanged |
| `actionlint` | **NOT RUN** — not installed on this host |
| `test:redis-start-host-proof` | **NOT RUN** — no MSYS2 Redis runtime on this host |

## 7. Data migration

`docs/guide/community-data-migration.md` is the offline procedure; `scripts/community-data-migration.ts` implements it (dry run by default, `--apply` copies, SHA-256 verifies, writes `MIGRATION.json`, never moves the source). It refuses a non-legacy source name, an unrelated source, an official or legacy destination, overlapping paths, a populated destination, and any interaction with a configured override root. 12 tests on disposable directories.

Not claimed: a real installation with real services has not been migrated. That stays an acceptance task for the first packaged EnvHarbor build.

## 8. Not proven / open

1. No EnvHarbor binary exists: no executable, installer, portable, ZIP or source tarball was produced.
2. Packaged branding is unproven: shell icon, NSIS header/sidebar, tray, About panel and file properties have not been seen in a running build.
3. `actionlint` was not run; workflow syntax rests on `test:community-workflows`.
4. `test:redis-start-host-proof` was not run on this host (no MSYS2 Redis runtime); the Redis rows keep their build-21 packaged evidence.
5. Real-data migration is not executed.
6. EnvHarbor is a provisional name with no trademark clearance; the repository licence inconsistency (`package.json` MIT vs `LICENSE` BSD 3-Clause) is unchanged.
7. Distribution-format ZIP route and portable ZIP naming remain an owner decision; the contracted names are recorded in §3 but nothing enforces them until a build runs.

## 9. Authorization requested for build 22

One coordinated request. Each item is separate and none is implied by the others.

1. `BUILD_22` — run one packaging build from this working tree (or a snapshot of it), producing the five artifacts in §3 under the EnvHarbor names, without publishing.
2. `BUILD_22_EVIDENCE` — permission to run the packaged acceptance pass (installer run, shell icon/NSIS/tray/About inspection, isolation, Redis rows, migration of a disposable real-shaped install) and record results in `FINAL-REPORT.md` §0.25 and the acceptance matrix.
3. `ACTIONLINT` — install or permit a one-off `actionlint` run, so workflow syntax is checked by a parser rather than only by assertions.
4. `LEGAL_CLEARANCE` — obtain a name/rights opinion for EnvHarbor, and decide the licence question (`package.json` MIT vs `LICENSE` BSD 3-Clause) plus new-artwork licensing.
5. `COMMIT` — a later, separate decision on staging and committing this tree; not requested here.
6. `PUBLICATION` — remains blocked regardless of 1–4, until the open matrix rows close.

## 10. Reproduce locally

```bash
corepack yarn test:community
corepack yarn test:plugin-policy
corepack yarn test:community-release-artifacts
corepack yarn test:community-migration
corepack yarn tsc --noEmit -p tsconfig.json
corepack yarn migrate:community-data --from "<legacy root>" --to "<new root>"   # dry run
```

Packaging, once authorized:

```bash
corepack yarn build:win:community:release
```

## 11. Explicitly not done

No packaging build, no commit, no amend, no push, no tag, no workflow dispatch, no GitHub release, no upload, no remote rename, no change to `origin`, no elevated host change, no real-data migration, no new network service, no legal or trademark claim.

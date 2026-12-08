# Baseline Verification — EnvForge Community 4.21.1

Date: 2026-12-08 (local qualification session)

## 1. Git and Toolchain Provenance

- **Repository root**: `D:\GitHub\FlyEnv`
- **Branch**: `master`
- **Current `HEAD` at session start**: `b430b41d5f141423397ef9ee3b652d70e85d6bfa` (`docs(release): list accepted engineering-freeze limitations`)
- **Frozen fifteenth-build source revision**: `ddb8ce18a01070c1eca9872f211eefaab2525925` (`docs(release): record fifteenth build and lock concurrency audit`)
- **Delta `ddb8ce18..b430b41d`**: 3 commits (`ab2cbb98`, `7ec70779`, `b430b41d`) touching only 3 release documentation files (`docs/release/gui-acceptance-report.md`, `docs/release/known-issues.md`, `docs/release/release-candidate.md` — 20 insertions, 2 deletions). Zero application source changes and zero `yarn.lock` changes.
- **`yarn.lock` status**: clean (`git diff --exit-code -- yarn.lock` exit 0; `git diff --cached --exit-code -- yarn.lock` exit 0); SHA-256 `5de3efc426b49a6e04854a6ae02215d9b9fd0d8e24024b4211a44e7cb68c7e07`.
- **`.gitignore` check**: `.gitignore:25:/release-community` ignores `release-community/EnvForge-Community-Portable-4.21.1.exe` as designed.
- **Remotes (sanitized)**:
  - `origin` → `https://github.com/ramhaidar/FlyEnv` (GitHub API resolves to `ramhaidar/EnvForge-Community`, `PUBLIC`, `isFork: true`, default branch `master`)
  - `upstream` → `https://github.com/xpf0000/FlyEnv.git`
- **Upstream fork base**: `git merge-base HEAD upstream/master` = `133368e290f945c35d6464f17880f66890f91920` (PR #995, prior to upstream v4.21.2).
- **Toolchain & OS**:
  - OS: `Microsoft Windows NT 10.0.26100.0` (Windows 11 x64), PowerShell `7.6.8`
  - Node.js: `v24.23.0`
  - Corepack: `0.36.0`, Yarn Classic: `1.22.22`
  - Go: `go1.27.4 windows/amd64`
  - Installed Electron (`node_modules/electron/package.json`): `39.8.10` (matches declared `39.8.10`)

## 2. Frozen Artifact Verification (Non-Destructive)

All five fifteenth-build artifacts match §1.2 expected sizes and SHA-256 digests:

| File | Observed bytes | Observed SHA-256 | Matches §1.2 |
|---|---:|---|---|
| `release-community/EnvForge-Community-Setup-4.21.1.exe` | 155,302,807 | `424a60a3de8d993bdd2146d3e31d71e311d824c8029e023494a9ab22523bf5ba` | Yes |
| `release-community/EnvForge-Community-Portable-4.21.1.exe` | 155,023,673 | `02e007b3badb379ad59d80c2fc0cb9c1c89ebb3aebcb7a26d74636153d0b21b3` | Yes |
| `release-community/EnvForge-Community-libvips-8.18.7-source.tar.gz` | 28,065,484 | `025ed83eb64f038eda338c7b629d51128a96ca6671a1a179ee115deeaa1cfa04` | Yes |
| `release-community/win-unpacked/EnvForge.exe` | 210,896,896 | `0abb6a1721f41bc06b6c17bdd90e972db0ec6b8b076aabeb1467065646bb9e5d` | Yes |
| `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe` | 4,242,944 | `f061b22e02982634e63b4b7cd6bd9a085ddfb973f408394bafd34f48931d0009` | Yes |

- `release-community/SHA256SUMS.txt` (321 bytes, SHA-256 `c4bdbe08870c7e0b27f0b9d1d8b0dec2ea4bbd5bc90de2201371107688e592ed`) was backed up before running `corepack yarn validate:release-artifacts`; after validation (exit 0), `SHA256SUMS.txt` was byte-identical (same SHA-256).
- **PE VersionInfo** (`Setup`, `Portable`, `win-unpacked/EnvForge.exe`): `ProductName: EnvForge Community`, `FileVersion: 4.21.1`, `CompanyName: EnvForge Community contributors`, `LegalCopyright: Copyright © 2026 EnvForge Community contributors`.
- **Authenticode signature**: `Status: NotSigned` on all three executables (K3 remains `ACCEPTED (unsigned)`).

## 3. Baseline Regression Suites (Executed on `b430b41d`)

| Command | Result | Exit |
|---|---|---:|
| `corepack yarn validate:release-artifacts` | 3 artifacts + metadata + notices + no updater + libvips bundle validated | 0 |
| `corepack yarn test:community` | 179/179 pass (`image-compress-dialog-test.ts` 24/24, `redis-port-collision-test.ts` 4/4, etc.) | 0 |
| `corepack yarn test:plugin-policy` | 55/55 pass | 0 |
| `corepack yarn test:community-workflows` | 28/28 pass | 0 |
| `corepack yarn test:community-release-artifacts` | 17/17 pass | 0 |

## 4. Candidate Preservation

- No rebuilds were performed.
- Disposable copies of `EnvForge-Community-Portable-4.21.1.exe`, `EnvForge-Community-Setup-4.21.1.exe`, and `EnvForge-Community-libvips-8.18.7-source.tar.gz` were verified by SHA-256 inside an external temporary directory (`%LOCALAPPDATA%\Temp\envforge-qualification-20261208\disposable-app\`).
- Original files in `release-community/` and `src/helper-go/dist/` remain untouched.

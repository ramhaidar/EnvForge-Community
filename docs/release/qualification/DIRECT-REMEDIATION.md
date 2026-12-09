# Direct release-tooling remediation — 2026-12-09

## Source and scope

Input: `FlyEnv-20261209-112851.zip`, including the seventeenth-build report, the uncommitted 64 MiB archive listing buffer fix and qualification documentation. The ZIP has no `.git` metadata, dependencies, native source cache or preserved executables. The recorded source identity is `5ba31fc5` plus the archive-tool change; it is not independently verified Git state. These edits are not the source from which the seventeenth candidate was built.

No application source under `src/`, `plugins/`, licence declarations, Electron version or `yarn.lock` were changed. No Windows executable was built, modified, downloaded, uploaded or published. No commit, push, dispatch, tag, remote mutation or legal approval was performed.

## Implemented

1. `build:win:community:release` invokes `scripts/run-community-release.mjs`, shared by the release workflow and the local operator. It checks the intended output before doing work, makes a unique ignored cache directory, provisions the nine reviewed source archives, verifies them offline, provisions Rust 1.100.1 via rustup, captures `cargo vendor --locked`, assembles and strictly validates native source, performs the existing binary build and installs the verified native source archive without overwriting one, and calls the strict artifact validator. `--prepare-only` stops before packaging and leaves the validated native source bundle in the unique cache directory. No external binary upload occurs in this script. Existing `build:win:community`, `:nsis`, and `:portable` remain binary/private-development entrypoints.
2. The existing Rust capture is now tied to the reviewed librsvg archive digest, the reported exact `Cargo.lock` digest `e79e2a2735a0b5b151bb4133becd3008223fabedd34a8b787a872edab9854941` and 357 crate directories (from FINAL-REPORT §0.5). It checks that Cargo did not rewrite the lockfile, stages in a disposable extraction, retains Cargo's generated source replacement config and refuses to delete a pre-existing Rust capture. The included config is intended to be copied from `rust-vendor/.cargo/config.toml` into the extracted librsvg project's `.cargo/config.toml` with `rust-vendor` alongside `Cargo.toml`. The exact Rust version is a capture-toolchain pin from the supplied report, not a claim about the original binary compiler. Actual availability, downloads and vendoring on Windows are NOT RUN. The validator checks the reviewed lock/count rather than relying only on a self-reported manifest. This is not a proof of full byte-level crate-to-binary correspondence or legal compliance.
3. The existing 64 MiB `maxBuffer` for three archive listing calls is retained. A real tar fixture produces >1 MiB plain and verbose listings. Windows path handling explicitly uses `path.win32`, so mocked Windows tests also work on Linux. The notice validator accepts recorded Windows path separators without letting arbitrary manifest paths escape the licence directory.
4. The release workflow uses the shared command, retains both source archives in publication asset lists, records their hashes in evidence, produces exactly four checksum entries (no duplicate native-source archive), and requires successful input guard execution before the build. All previous upload and publication restrictions remain. Actual GitHub Actions execution is NOT RUN.
5. The output guard now checks before rebuilding the Go helper, and before deleting transient files. Full release mode refuses even a marker-owned non-empty output: use a new isolated checkout. Previous build outputs must not be copied into this source checkout.

## Checks run here

Environment: Linux x64, Node v22.16.0, GNU tar, installed TypeScript/ts-node (no project node_modules, no rustup, no Windows). Results are not substitutes for Windows acceptance.

- `node --test scripts/community-full-release-test.mjs` — 11/11, exit 0. Tests use controlled stub child invocations and real disposable directories. They establish sequence/failure behavior, not a live download or build.
- `TS_NODE_TRANSPILE_ONLY=true TS_NODE_COMPILER_OPTIONS='{"module":"NodeNext","moduleResolution":"NodeNext"}' node --experimental-specifier-resolution=node --loader <installed-ts-node>/esm.mjs --test scripts/rust-vendor-test.ts scripts/native-source-validation-test.ts scripts/native-source-provision-test.ts scripts/release-safety-test.ts scripts/archive-tool-test.ts scripts/community-release-artifacts-test.ts scripts/native-compliance-test.ts scripts/native-source-bundle-test.ts` — 114/114, exit 0 (no skips). Includes real archive and negative controls with fixture inputs; real librsvg capture is not asserted. The initial 89-test run failed four existing Windows-path assumptions; the final run includes their corrections.
- Actual `prepare-release-output.ts --check-only --require-empty` on a disposable non-empty marker-owned directory: exit 1 as expected; release and transient sentinels unchanged.
- Both workflow YAML files parsed with PyYAML; 24 Bash blocks passed `bash -n`; canonical invocation, read permission, protected publication environment and conditional upload inspected. Not the project's real `test:community-workflows` run or actionlint.
- JavaScript syntax checks and exact original `yarn.lock`, root `LICENSE`, compliance manifest and non-script package metadata comparison passed. No application runtime tests were performed.

## Windows next steps (PowerShell 7)

Use the patch on the matching source snapshot, or extract the complete edited ZIP into a separate directory. Do not replace or delete an existing Git checkout, `.git`, or `release-community` directory. Preserve `D:\Mise\builds\sixteenth`, `D:\Mise\builds\seventeenth` and the fifteenth candidate. If `git apply --check` fails, stop: the checkout differs from the uploaded baseline. Do not force-apply it.

Run from the edited source root. If using a Git checkout, record `git status --short` and `git diff --check`. Install dependencies only if needed, using the repository wrapper (`deps:install`, which enforces the frozen lockfile and supplies the WindowsApp.lib linker input for `@xpf0000/node-window-manager`; it also checks the Spectre-mitigated MSVC libraries that `node-pty` requires). All tests and `--prepare-only` are non-publishing; the latter downloads pinned source archives and the recorded Rust toolchain and writes a fresh ignored cache. It does not launch or install EnvForge, rebuild the helper or overwrite previous candidates.

```powershell
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$log = Join-Path $env:TEMP ('envforge-qualification-' + (Get-Date -Format yyyyMMdd-HHmmss))
New-Item -ItemType Directory -Path $log | Out-Null
node --version
corepack yarn --version
rustup --version
Get-FileHash yarn.lock -Algorithm SHA256
corepack yarn deps:install 2>&1 | Tee-Object "$log/install.log"
corepack yarn test:community 2>&1 | Tee-Object "$log/community.log"
corepack yarn test:plugin-policy 2>&1 | Tee-Object "$log/plugin-policy.log"
corepack yarn test:native-compliance 2>&1 | Tee-Object "$log/native-compliance.log"
corepack yarn test:community-release-artifacts 2>&1 | Tee-Object "$log/artifacts.log"
corepack yarn test:community-workflows 2>&1 | Tee-Object "$log/workflows.log"
corepack yarn test:community-zip 2>&1 | Tee-Object "$log/zip.log"
corepack yarn test:release-safety 2>&1 | Tee-Object "$log/release-safety.log"
corepack yarn build:win:community:release --prepare-only 2>&1 | Tee-Object "$log/prepare-only.log"
Get-FileHash yarn.lock -Algorithm SHA256
Write-Host "Qualification logs: $log"
```

If rustup is unavailable, report that result and install it only with owner approval from the official Rust distribution channel. The recorded Rust 1.100.1 pin must not be silently substituted if unavailable. Return the actual command output, including any failures and the printed cache path. A successful prepare-only run should show 9/9 pinned sources both online and offline, 357 crates, the reviewed Cargo.lock hash, the validated native source archive path, and its SHA-256. The previous frozen candidates must not be revalidated in-place if the validator would rewrite their checksums.

**Do not run the full build yet just to repeat the seventeenth candidate.** Once the above passes, and if a new build is explicitly authorized, run `corepack yarn sbom` and `corepack yarn build:win:community:release` from a fresh isolated Windows x64 checkout with no pre-existing release output. This produces a new candidate, not a replacement for the seventeenth. Strict validation occurs automatically at the end. A fresh cache is intentionally used each time; no manually copied Rust payload is needed. This does not imply full qualification or permission to distribute. Do not label an old preserved binary as a build of the edited tooling. Do not push or dispatch without explicit owner authorization.

## Still blocked

Updated 2026-12-09 after the Windows dependency and aggregate pass (§0.10 of `FINAL-REPORT.md`), the packaged GUI sweep (`packaged-gui-seventeenth.md`) and the read-only provenance record (§1.4).

- **Closed since this document was written:** the actual Windows aggregate and the live Rust provisioning are no longer outstanding on this host. `corepack yarn deps:install` exits 0 in a fresh isolated copy with no `node_modules`, the window-manager addon loads, node-pty spawns `cmd.exe` under Electron 39.8.10, `test:community` is 332/332 and `test:deps-install` 25/25, and a native `--prepare-only` run with the nine pinned archives and 357 crates is reported complete in this assignment's accepted evidence. None of that is a runner result.
- **Still open, technical:** real Actions runner in validate mode (that mode performs an actual packaging build, so it needs its own authorization); clean VM/Sandbox and actual NSIS install/upgrade/uninstall; official/community coexistence; packaged Redis Start/Stop and occupied-port UI (no managed Redis library was installed in the portable data root); authorized plugin lifecycle fixture; the packaged image-add anomaly (G-08) reproduced before it is called a defect.
- **Still open, rights and environment:** BSD/MIT licence scope, plugin source redistribution rights, native corresponding-source and LGPL replacement/relinking obligations (now including the observed format fact that the portable EXE re-extracts to `%TEMP%\<name>\` on every launch, so a user DLL swap there lasts one session), Go helper redistribution, EnvForge naming clearance, and a real protected release environment. Extractable-ZIP and DLL-replacement qualification remain necessary if that format is selected for distribution. Code signing remains an accepted unsigned-release policy rather than a new blocker, unless the owner changes that decision.
- The workflow still has separate build and publish permissions and reviewer gates. The repository is observed **public** at `6399752e` with `PUSH=NO` still standing for this session, so remote commits and owner authorization must be re-established before any further remote operation. No legal clearance is granted by this patch.

Verdict: **BLOCKED FOR PUBLIC RELEASE.** The source-level corrective tooling is delivered and measured on Windows for the tested host; real runner and environment qualification are not. Preserve the application engineering freeze.

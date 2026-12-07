# Community build smoke verification

## Latest runtime finalization build & smoke (2026-12-07)

- Host: Windows 11 Pro (`Microsoft Windows NT 10.0.26200.0`, x64); working directory `D:\GitHub\FlyEnv`.
- Local Electron preflight resolved `D:\GitHub\FlyEnv\node_modules\electron\index.js` (`v39.8.10`) and `node_modules\electron\dist\electron.exe`.
- `corepack yarn plugin:runtime-smoke`: exit 0 in 29.87s. All 23 checkpoints passed (`install`, `relaunch`, `renderer-route`, `fork-version-scan`, `start-stop`, `version-list`, `update`, `hot-fork-update`, `disable`, `hot-disable`, `poison-brew-module`, `re-enable`, `hot-reenable`, `hot-reenable-version-list`, `hot-reenable-installed-list`, `uninstall`, `hot-uninstall`, `pending-cleanup`, `runtime-data-preserved`, `dedicated-write`, `dedicated-update`, `dedicated-disable-reenable`, `dedicated-uninstall-data-preserved`) with authoritative atomic JSON `storagePaths` verified in both `install` and `verify` phases.
- `corepack yarn build:win:community`: exit 0 in 182.13s (`Unsigned Windows community build completed in 174 s`, building both `nsis` and `portable` x64 targets; separate `build:win:community:nsis` and `build:win:community:portable` scripts also available).
- Final artifact sizes & SHA-256 (`Get-FileHash -Algorithm SHA256`):
  - `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe`: 4,242,944 bytes, `259D1C90FB6EF60D27605D69B76DE5C2FA8D634D103FF6813C9D1A5C2AC52047`
  - `release-community/win-unpacked/EnvForge.exe`: 210,969,088 bytes, `3E8F0D6B1E603505653C3751C4AC0E3788C9C09A04475228C2859EAC0B78F07F`
  - `release-community/EnvForge-Community-Setup-4.21.1.exe`: 155,448,364 bytes, `C2F686D4255C08639948BF1E03C8C25DC98477AD56FC16930031CD0CB17B8D61`
  - `release-community/EnvForge-Community-Portable-4.21.1.exe`: 155,142,589 bytes, `1D22BEA547766F374EEB8E9B70B6ECA825366247F6F15C034CA59BC07A51115C`
- Portable `PORTABLE_EXECUTABLE_DIR` precedence & Redis 7.4.0 relocation verification:
  - Launched `EnvForge-Community-Portable-4.21.1.exe` with `ENVFORGE_COMMUNITY_DATA_ROOT` set: `PORTABLE_A_MAIN_EXISTS=True`, `OVERRIDE_DIR_CREATED=False`.
  - Redis 7.4.0 started with canonical absolute config path (`envforge-app-redis-7.conf` in `locA`), `PING` -> `PONG`, `SET envforge_reloc_key "portable-ok"`, `SAVE`, relocated `locA` -> `locB`, reconciled `redis-7.conf` (`reconcileRelocatedRedisConfig`), started in `locB`, `PING` -> `PONG`, `GET envforge_reloc_key` -> `portable-ok`.

## Historical: Clean helper build (2026-12-06)

- Host: Windows 11 Pro 25H2 build 26200.6584 x64; working directory `D:\GitHub\FlyEnv`.
- Removed `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe` before `yarn build:win:community`; build generated it from source. Command completed exit 0 (background job `bg-1`, runtime 1m45s).
- Go helper: `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe`, 3,774,976 bytes.
- Packaged application: `release-community/win-unpacked/EnvForge.exe`, 210,969,088 bytes.
- Installer: `release-community/EnvForge-Community-Setup-4.21.1.exe`, 155,103,467 bytes.
- Build output: `Unsigned Windows community build completed in 94 s.`

- Date/time: 2026-12-06, 13:55 UTC.
- Host: Windows 11 Pro, version 25H2, build 26200.6584, x64. `[System.Environment]::OSVersion`: `Platform=Win32NT`, `Version=10.0.26200.0`, `VersionString=Microsoft Windows NT 10.0.26200.0`; `$env:PROCESSOR_ARCHITECTURE=AMD64`.
- Working directory: `D:\GitHub\FlyEnv`.

## Task 4/5 verification (2026-12-06)

- Host: Windows 11 Pro 25H2 build 26200.6584 x64, `D:\GitHub\FlyEnv`.
- Local Electron preflight resolved `D:\GitHub\FlyEnv\node_modules\electron\dist\electron.exe`; `--version` output `v39.8.10`.
- `yarn test:smoke-runner-lifecycle`: exit 0, 6/6 pass (missing binary, launch error/nonzero exit and diagnostics, result-file success, bounded timeout, owned-process cleanup/version).
- `yarn build-dev-runner`: exit 0; `electron/dev-runner.mjs` 291.6kb.
- `yarn plugin:runtime-smoke`: exit 1. Runner built; install checkpoint emitted, but smoke failed before asserting/reaching all lifecycle checks: `Electron must report actual plugin storage paths`. No complete Task 5 lifecycle pass.
- `yarn build:win:community`: exit 0 in 90.18s; Go helper generation and unsigned packaging completed. SHA-256 and sizes: helper 3,774,976 bytes, `9e4ad514e02204686b46a5052e9d0f6103701aedb5640e78357d92307bcf1a89`; `release-community/win-unpacked/EnvForge.exe` 210,969,088 bytes, `060ec724cd481383aeda6906603a4d68f2d76b995d7535d4565b0a99c18f2649`; installer 155,106,250 bytes, `5e9174ca66aa02ad49a9f3dbe276c8143016c18f201857be38f40e7e310ccaa4`. Packaged Electron version reported `v39.8.10`.
- Packaged GUI node-pty, Sharp UI/Fork, Redis module lifecycle, and official/community side-by-side tests remain unverified; see packaged-native evidence.

## Task 8 build-runner smoke (2026-12-06)

- Updated `package.json` scripts: `build-dev-runner` invokes `esbuild`; `clean:dev` and `clean` invoke `rimraf`, avoiding broken `npx` resolution on this host.
- `yarn plugin:runtime-smoke`: overall exit 1 after 90 seconds. Checkpoints: `build-dev-runner` passed and emitted `electron/dev-runner.mjs` (291.0kb); Electron runtime launch failed because the local `node_modules/electron` install reports `Electron failed to install correctly`; the smoke harness timed out waiting for its result file. No plugin lifecycle checkpoints were reached. See `scripts/community-packaged-native-smoke.md`.
- Packaged native and Redis module tests were not run; do not count these as verified technical gates.

## Build identity

| Artifact | Result |
|---|---|
| `release-community/EnvForge-Community-Setup-4.21.1.exe` | Present |
| `release-community/win-unpacked/EnvForge.exe` | Present |
| `release-community/win-unpacked/resources/helper/flyenv-helper.exe` | Present (4,130,816 bytes) |

Rebuilt with `yarn build:win:community` (exit 0; unsigned Windows community build completed). Launched `release-community/win-unpacked/EnvForge.exe` with `Start-Process` (PID `20284`), waited 5 seconds, then stopped it with `Stop-Process`; `HasExited=True` afterward.

## User data observations

`%APPDATA%` resolved to `C:\Users\FishyPasta\AppData\Roaming`.

- `%APPDATA%\EnvForge-Community`: created/present after launch. Contents observed: directories `blob_storage`, `Cache`, `Code Cache`, `DawnGraphiteCache`, `DawnWebGPUCache`, `GPUCache`, `IndexedDB`, `Local Storage`, `Network`, `Shared Dictionary`, `WebStorage`; files `bin-version-cache.json` (39 bytes), `DIPS` (4096), `DIPS-wal` (45352), `mcp.json` (857), and `user.json` (1448). Listed entries had write times around 2026-12-06 13:48:50–13:48:51 (displayed local time).
- `%APPDATA%\EnvForge-Community\logs\main.log`: created/updated by launch. Size 128 bytes; SHA-256 `08628A6E0A1C2C994A270F82B022DBE759B0E4C5C54DBAE1ABE1412178BFBAF5`; write time `2026-12-06 13:55:08 UTC`.
- `%APPDATA%\FlyEnv\logs\main.log`: pre-launch size 384 bytes, LastWriteTimeUtc `2026-12-06 13:48:50`, SHA-256 `E00340BBD183948A82F2C6569D509B4BF0B1429C6B2BD010F5DDD3BB792F983E`. Post-launch size, LastWriteTimeUtc, and SHA-256 were identical (`OFFICIAL_UNCHANGED=True`).
- `%APPDATA%\FlyEnv-Data`: absent at check time.
- `%APPDATA%\EnvForge-Community-Data`: absent at check time.

The rebuilt community executable uses its dedicated logs directory; the official FlyEnv log remained byte-for-byte and timestamp unchanged in the before/after check. The Go helper is present at the path populated by `build/afterSign.ts`.

# Community build smoke verification

## Final localization cleanup build & verification (2026-12-07)

- Host: Windows 11 Pro (`Microsoft Windows NT 10.0.26200.0`, x64); working directory `D:\GitHub\FlyEnv`.
- Targeted regression suites (`exit 0`):
  - `tsx --test scripts/community-branding-test.ts`: exit 0 (9/9 pass; adds Flutter branding, Windows startup permission branding, full English locale audit classification, and MCP namespace regression, alongside the existing helper/component/attribution checks).
  - `tsx --test scripts/community-edition-policy-test.ts scripts/community-builder-config-test.ts scripts/community-build-entrypoint-test.ts plugins/tests/community-plugin-ui-policy.test.ts`: exit 0 (15/15 pass).
  - `tsx --test scripts/startup-group-validation-test.ts scripts/language-projects-table-layout-test.ts scripts/lang-placeholders-test.ts`: exit 0 (10/10 pass).
  - `git diff --check`: exit 0.
- `corepack yarn build:win:community`: exit 0 in 151.28s (`Unsigned Windows community build completed in 144 s`, building both `nsis` and `portable` x64 targets).
- Final artifact sizes & SHA-256 (`sha256sum`):
  - `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe`: 4,242,944 bytes, `CD0F859187FFA852F498FFA587A24514AE74E42FEB5266C2F93B9D9EE4209B3C`
  - `release-community/win-unpacked/EnvForge.exe`: 210,969,088 bytes, `431412BB591AF33E469BE529AFBF864ADC2B844B597795B70027F1E0F3F1A69F`
  - `release-community/EnvForge-Community-Setup-4.21.1.exe`: 155,448,189 bytes, `26456BD30A5AF49EFE1BB171A4A60F1398FBD8574E0C285DF0140479E603F785`
  - `release-community/EnvForge-Community-Portable-4.21.1.exe`: 155,142,411 bytes, `7F59202F2CF20E2D2982C2262D434CC19420A514D64979BDB640FB8B6EE6D73A`

## Final branding consistency pass build & verification (2026-12-07)

- Host: Windows 11 Pro (`Microsoft Windows NT 10.0.26200.0`, x64); working directory `D:\GitHub\FlyEnv`.
- Targeted regression suites (`exit 0`):
  - `corepack yarn tsx --test scripts/community-branding-test.ts scripts/startup-group-validation-test.ts scripts/language-projects-table-layout-test.ts`: exit 0 (10/10 pass; covers `mcp.description`, `mcp.autoStartTip`, `mcp.allowRemoteTip`, `mcp.allowRemoteWarning`, `mcp.addToClientTip`, `mcp.stdioConfigTip`, all 18 `mcp.toolDescriptions.*` entries, audited English locale files `appLog`/`base`/`cron`/`mysql`/`podman`/`service`/`setup`/`versionmanager`, preserved official messages, upstream `About` attribution, and `package.json` BSD-3-Clause license).
  - `corepack yarn test:community-edition-policy`: exit 0 (2/2 pass).
  - `corepack yarn test:community-plugin-ui-policy`: exit 0 (8/8 pass).
  - `git diff --check`: exit 0.
- `corepack yarn build:win:community`: exit 0 in 173.64s (`Unsigned Windows community build completed in 166 s`, building both `nsis` and `portable` x64 targets).
- Final artifact sizes & SHA-256 (`Get-FileHash -Algorithm SHA256`):
  - `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe`: 4,242,944 bytes, `D88EF4F00052AAD4E19A2C4E587DBC3BEA8EF68B4ABE025DB407F99BE8FB420B`
  - `release-community/win-unpacked/EnvForge.exe`: 210,969,088 bytes, `1DC676FEF1F74A5AB42618DF4210876E733A96F58FA5BB3273661958C8216EE5`
  - `release-community/EnvForge-Community-Setup-4.21.1.exe`: 155,451,127 bytes, `7381E718A37BEDABC5F1B7B05D68011F1704B8DD297C5C39B131764A94D5AF94`
  - `release-community/EnvForge-Community-Portable-4.21.1.exe`: 155,145,281 bytes, `368AAF5CA65E781437833EB360350251A16068E9ED20E82085BC040F8560CF79`

## Latest UI polish & acceptance build & smoke (2026-12-07)

- Host: Windows 11 Pro (`Microsoft Windows NT 10.0.26200.0`, x64); working directory `D:\GitHub\FlyEnv`.
- Targeted regression suites (`exit 0`):
  - `corepack yarn tsx --test scripts/community-branding-test.ts scripts/startup-group-validation-test.ts scripts/language-projects-table-layout-test.ts`: exit 0 (8/8 pass).
  - `corepack yarn test:startup-group-runner`: exit 0.
  - `corepack yarn test:community-edition-policy`: exit 0 (2/2 pass).
  - `corepack yarn test:community-plugin-ui-policy`: exit 0 (8/8 pass).
  - `corepack yarn test:language-project-ports`: exit 0.
  - `git diff --check`: exit 0.
- `corepack yarn plugin:runtime-smoke`: exit 0 in 28.58s (23/23 checkpoints passed).
- `corepack yarn build:win:community`: exit 0 in 105.87s (`Unsigned Windows community build completed in 86 s`, building both `nsis` and `portable` x64 targets).
- Final artifact sizes & SHA-256 (`Get-FileHash -Algorithm SHA256`):
  - `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe`: 4,242,944 bytes, `7FCBF85A94E0F22AEAFB14F5C7D1461AFE561813D9C34C2AEB202176C17568E5`
  - `release-community/win-unpacked/EnvForge.exe`: 210,969,088 bytes, `5EBA1C05CA71EA92E7CD647871A7115664BE0E467FDBB6A46EE12A112F041293`
  - `release-community/EnvForge-Community-Setup-4.21.1.exe`: 155,448,495 bytes, `66351CF294627BB6C0BD70C2D171DDB852C0AA2C7E846790B8C695BE418291A8`
  - `release-community/EnvForge-Community-Portable-4.21.1.exe`: 155,142,721 bytes, `DB428085E72840287CFAF8CE996437079EC9444F34C5F321017C13EC18699950`

## Previous runtime finalization build & smoke (2026-12-07)

- Host: Windows 11 Pro (`Microsoft Windows NT 10.0.26200.0`, x64); working directory `D:\GitHub\FlyEnv`.
- Local Electron preflight resolved `D:\GitHub\FlyEnv\node_modules\electron\index.js` (`v39.8.10`) and `node_modules\electron\dist\electron.exe`.
- `corepack yarn plugin:runtime-smoke`: exit 0 in 29.87s. All 23 checkpoints passed (`install`, `relaunch`, `renderer-route`, `fork-version-scan`, `start-stop`, `version-list`, `update`, `hot-fork-update`, `disable`, `hot-disable`, `poison-brew-module`, `re-enable`, `hot-reenable`, `hot-reenable-version-list`, `hot-reenable-installed-list`, `uninstall`, `hot-uninstall`, `pending-cleanup`, `runtime-data-preserved`, `dedicated-write`, `dedicated-update`, `dedicated-disable-reenable`, `dedicated-uninstall-data-preserved`) with authoritative atomic JSON `storagePaths` verified in both `install` and `verify` phases.
- `corepack yarn build:win:community`: exit 0 in 192.03s (`Unsigned Windows community build completed in 185 s`, building both `nsis` and `portable` x64 targets; separate `build:win:community:nsis` and `build:win:community:portable` scripts also available).
- Final artifact sizes & SHA-256 (`Get-FileHash -Algorithm SHA256`):
  - `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe`: 4,242,944 bytes, `613DA1A9C4D58DCF89FB033F81809F5E67DE6E1E60EB990AD3863521ED7AE3DC`
  - `release-community/win-unpacked/EnvForge.exe`: 210,969,088 bytes, `EA0784CF99C961D119652EE4BE2E6F9545CDDD110F6239AA5D4EABBAED2AB561`
  - `release-community/EnvForge-Community-Setup-4.21.1.exe`: 155,448,744 bytes, `B7992823328BCDB19144B04FA35C8BD53D20AAFE59A90E57A6914F1E7EEE6DBE`
  - `release-community/EnvForge-Community-Portable-4.21.1.exe`: 155,142,969 bytes, `7AF1968F68208F93CB4520125CD4C2C8B5F0C9BA976F45245964C2F0ACB5C585`
- Live Windows Redis module test (`corepack yarn tsx scripts/redis-module-live-smoke.ts`, exit 0):
  - `{"ok":true,"port":50197,"pid":"14328","ping":"PONG","exited":true}` (initialized `redis-7.conf` + `redis-7.managed.json`, started via `Redis.startService`, verified `PING` -> `PONG`, stopped via `Redis.stopService`, confirmed process exit).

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
- `yarn plugin:runtime-smoke`: overall exit 1 after 90 seconds. Checkpoints: `build-dev-runner` passed and emitted `electron/dev-runner.mjs` (291.0kb); Electron runtime launch failed because the local `node_modules/electron` install reports `Electron failed to install correctly`; the smoke harness timed out waiting for its result file. No plugin lifecycle checkpoints were reached. See `docs/development/community-packaged-native-smoke.md`.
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

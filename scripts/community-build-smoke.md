# Community build smoke verification

## Clean helper build (2026-12-06)

- Host: Windows 11 Pro 25H2 build 26200.6584 x64; working directory `D:\GitHub\FlyEnv`.
- Removed `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe` before `yarn build:win:community`; build generated it from source. Command completed exit 0 (background job `bg-1`, runtime 1m45s).
- Go helper: `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe`, 3,774,976 bytes.
- Packaged application: `release-community/win-unpacked/EnvForge.exe`, 210,969,088 bytes.
- Installer: `release-community/EnvForge-Community-Setup-4.21.1.exe`, 155,103,467 bytes.
- Build output: `Unsigned Windows community build completed in 94 s.`

- Date/time: 2026-12-06, 13:55 UTC.
- Host: Windows 11 Pro, version 25H2, build 26200.6584, x64. `[System.Environment]::OSVersion`: `Platform=Win32NT`, `Version=10.0.26200.0`, `VersionString=Microsoft Windows NT 10.0.26200.0`; `$env:PROCESSOR_ARCHITECTURE=AMD64`.
- Working directory: `D:\GitHub\FlyEnv`.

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

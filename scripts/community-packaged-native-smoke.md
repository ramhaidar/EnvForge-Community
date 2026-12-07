# Packaged community native smoke

## Latest run (2026-12-07)

- Host: Windows 11 Pro (`Microsoft Windows NT 10.0.26200.0`, x64); working directory `D:\GitHub\FlyEnv`.
- Docker: unavailable (`Get-Command docker` found no command).
- Native Redis binary: `D:\laragonzo\bin\redis\redis-x64-7.4.0\redis-server.exe` (present).
- Package: `D:\GitHub\FlyEnv\release-community\win-unpacked\EnvForge.exe` (210,969,088 bytes, SHA-256 `B263B3ABCBC837CAC5FE09F45D12A6956B67283E85F7CD17BF49A0F862D29F32`) and portable `D:\GitHub\FlyEnv\release-community\EnvForge-Community-Portable-4.21.1.exe` (155,142,589 bytes, SHA-256 `9BF5822F04852BBC1018C1296E8C676061E9E5E3AC03A54FBFA8C1336B89AD95`).
- Unpacked native modules present in `release-community/win-unpacked/resources/app.asar.unpacked/node_modules`: `@img`, `7zip-bin`, `clipboardy`, `fs-native-extensions`, `node-pty`, `sharp`.

### Packaged integration checks (2026-12-07)

| Check | Result | Evidence |
|---|---|---|
| Launch packaged community app | PASS | Launched `EnvForge-Community-Portable-4.21.1.exe` in `locA` (PID `15884`) and relocated to `locB` (PID `18808`): `MainWindowTitle=EnvForge Community`, `EnvForge-Community-Data` created/persisted beside portable exe, `%APPDATA%\EnvForge-Community\logs\main.log` unchanged. |
| Full plugin runtime smoke (`yarn plugin:runtime-smoke`) | PASS | Exit 0 (29.87s); all 23 checkpoints passed (19 generic v1 + 4 API 2 dedicated exclusive runtime checkpoints) with atomic JSON `storagePaths` verified in both `install` and `verify`. |
| node-pty terminal, command output and close | NOT RUN | `node-pty` unpacked module present; interactive packaged UI terminal execution (`echo ENVFORGE_PTY_OK`) requires owner desktop interaction. |
| Sharp fixture compression and output validity | NOT RUN | `sharp` unpacked module present; interactive packaged UI/Fork image compression requires owner desktop interaction. |
| Redis module init/start/readiness/loopback/stop/logs | NOT RUN | Native Redis 7.4.0 binary present (`D:\laragonzo\bin\redis\redis-x64-7.4.0\redis-server.exe`), no Docker; interactive packaged UI/Fork module lifecycle requires owner desktop interaction. |
| Official/community concurrent side-by-side test | NOT RUN | No official FlyEnv installation found on host (`C:\Program Files\FlyEnv`, `C:\Program Files (x86)\FlyEnv`, `%LOCALAPPDATA%\Programs\FlyEnv` absent). |

## Historical (2026-12-06 UTC)
- Host: Windows 11 Pro 25H2 build 26200.6584, x64; working directory `D:\GitHub\FlyEnv`.
- Docker: unavailable (previous host check: `Get-Command docker` found no command).
- Package: `D:\GitHub\FlyEnv\release-community\win-unpacked`; executable `EnvForge.exe` (210,969,088 bytes). Installer `D:\GitHub\FlyEnv\release-community\EnvForge-Community-Setup-4.21.1.exe` (155,103,467 bytes). Go helper `D:\GitHub\FlyEnv\src\helper-go\dist\flyenv-helper-windows-amd64-v1.exe` (3,774,976 bytes), generated during the clean build.

## Packaged integration checks

| Check | Result | Evidence |
|---|---|---|
| Launch packaged community app | BLOCKED | Direct launch attempt via Node `spawn` (no test overrides) created PID 23696, but the executable exited 1 following owned PID-tree cleanup. No packaged UI/IPC session was available. Next: launch interactively from Windows desktop, inspect `%APPDATA%\EnvForge-Community\logs\main.log` and Windows Event Viewer, then rerun module/UI checks. |
| node-pty terminal, command output and close | NOT RUN | No PTY smoke was run against the packaged runtime. |
| Sharp fixture compression and output validity | NOT RUN | No Sharp UI/Fork-path smoke was run. |
| Redis module init/start/readiness/loopback/stop/logs | NOT RUN | No module-level Redis check was run. Docker is unavailable; installed native binary is `D:\laragonzo\bin\redis\redis-x64-7.4.0\redis-server.exe`. |

Existing `scripts/community-redis-smoke.md` reports a direct Redis executable test using `Stop-Process`; it does not establish graceful module-level lifecycle, so it is not counted as passing the required integration check.

## Current Task 4/5 run (2026-12-06)

`yarn plugin:runtime-smoke` exited 1 after the runner build. Error: `Electron must report actual plugin storage paths`; lifecycle checkpoints were not fully verified. Local Electron preflight and binary version were successful (`v39.8.10`). This run therefore does not pass the required runtime checkpoints.

- `node-pty` command/output/clean close: NOT RUN. Next: after successful interactive packaged launch, exercise terminal UI and capture the command transcript and process-close evidence.
- Sharp compression through actual UI/Fork path: NOT RUN. Next: use the packaged UI to compress a known fixture and verify the output file.
- Redis module init/start/PING/owned PID/logs/normal stop: NOT RUN; Docker unavailable. Native Redis 7.4.0 is installed at `D:\laragonzo\bin\redis\redis-x64-7.4.0\redis-server.exe`. Next: use the packaged Fork module and a disposable config/data root, never direct process substitution.
- Official/community concurrent test: BLOCKED pending confirmation an official FlyEnv installation is available; this session did not establish availability. Next: identify an installed official path and capture before/after data and service-port state before attempting.

## Package-manager runtime smoke

Historical Task 8 runtime attempt: runner build passed, then Electron failed to install and the harness timed out. Current Task 4/5 attempt supersedes that diagnosis: local Electron is installed and reports `v39.8.10`; the current failure is the missing storage-path assertion output.

Packaged `node-pty`, Sharp, Redis-module, and concurrent official/community path checks remain NOT RUN in this run. Do not interpret the clean package build or existing direct Redis process smoke as passing those integration checks.

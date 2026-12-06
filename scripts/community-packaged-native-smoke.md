# Packaged community native smoke

- Date: 2026-12-06 UTC.
- Host: Windows 11 Pro 25H2 build 26200.6584, x64; working directory `D:\GitHub\FlyEnv`.
- Docker: unavailable (previous host check: `Get-Command docker` found no command).
- Package: `D:\GitHub\FlyEnv\release-community\win-unpacked`; executable `EnvForge.exe` (210,969,088 bytes). Installer `D:\GitHub\FlyEnv\release-community\EnvForge-Community-Setup-4.21.1.exe` (155,103,467 bytes). Go helper `D:\GitHub\FlyEnv\src\helper-go\dist\flyenv-helper-windows-amd64-v1.exe` (3,774,976 bytes), generated during the clean build.

## Packaged integration checks

| Check | Result | Evidence |
|---|---|---|
| Launch packaged community app | NOT RUN | The clean community build succeeded, but a fresh packaged-app launch was not performed in this run. |
| node-pty terminal, command output and close | NOT RUN | No PTY smoke was run against the packaged runtime. |
| Sharp fixture compression and output validity | NOT RUN | No Sharp UI/Fork-path smoke was run. |
| Redis module init/start/readiness/loopback/stop/logs | NOT RUN | No module-level Redis check was run. Docker is unavailable; installed native binary is `D:\laragonzo\bin\redis\redis-x64-7.4.0\redis-server.exe`. |

Existing `scripts/community-redis-smoke.md` reports a direct Redis executable test using `Stop-Process`; it does not establish graceful module-level lifecycle, so it is not counted as passing the required integration check.

## Package-manager runtime smoke

`yarn plugin:runtime-smoke` was attempted on this Windows 11 x64 host and failed (exit 1) while building `electron/dev-runner.mjs`. Node reported `Cannot find module 'D:\GitHub\esbuild\bin\esbuild'`, indicating an unrelated parent-directory dependency resolution/configuration issue. The plugin lifecycle checkpoints were therefore not reached. The smoke script now resolves the active manager/Windows `yarn.cmd` safely rather than assuming `spawn('yarn', ...)`; this does not correct the host's esbuild resolution issue.

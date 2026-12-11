# Community native Redis smoke verification

## Latest module integration status (2026-12-07)

- Packaged `EnvForge-Community-Portable-4.21.1.exe` UI Start/Stop lifecycle verified with native Redis 7.4.0 (`D:\laragonzo\bin\redis\redis-x64-7.4.0\redis-server.exe`, Docker unavailable):
  - UI `Start` launched owned Redis PID `31064` with `envforge-app-redis-7.conf` on port `6379` (`redis-cli -h 127.0.0.1 -p 6379 PING` -> `PONG`).
  - UI `Stop` (`Button "Stop"`) updated UI back to `Start`, terminated owned PID `31064`, and freed port `6379`.
  - Unrelated standalone `redis-server.exe` (PID `27020`, port `16399`) remained running and responded `PONG` throughout.

## Historical: Task 4/5 module integration status (2026-12-06)

Packaged-app launch attempt (no test overrides) ended with process exit 1 after PID 23696 was tree-cleaned. Consequently no actual packaged Redis module init/start/PING/stop was performed. Docker remains unavailable. This does not change the direct-binary process-level result below; module integration remains NOT RUN. Next action: obtain an interactive packaged UI session, then invoke the Redis module with a disposable config/data path, confirm PING, module-owned PID/logs and normal `_stopService` exit.

## Current Task 8 module integration status (2026-12-06)

Required packaged app Redis module checks (`initConfig`, module start/readiness/loopback, normal module stop and clean process/log verification) were **NOT RUN** in this run. Docker is unavailable. The direct-binary `Stop-Process` smoke below remains process-level evidence only and is not a pass for module lifecycle integration. The packaged native/module integration remains blocked by the local Electron installation failure recorded in `docs/development/community-packaged-native-smoke.md`.

- Date: 2026-12-06.
- Docker: `Get-Command docker -ErrorAction SilentlyContinue` returned no command; Docker CLI unavailable in this PowerShell session.
- Redis executable: `D:\laragonzo\bin\redis\redis-x64-7.4.0\redis-server.exe` (present).
- Version command: `& $redis --version`
- Exact output: `Redis server v=7.4.0 sha=29/07/2024:0 malloc=jemalloc-5.3.0 redis bits=64 build=ffffffffc0ddc641`.

## Isolated config and process test

The Redis module source-path test was not run. Instead, tested the specified native binary directly using a uniquely named temporary directory under `$env:TEMP` and loopback TCP port `16379`.

Temporary directory: `D:\Mise\temp\flyenv-redis-smoke-03c00eb2d54540578eafd12b4e8fa067`

Config creation command wrote `redis.conf` (ASCII) with:

```ini
bind 127.0.0.1
protected-mode yes
port 16379
dir .
save ""
appendonly no
daemonize no
loglevel notice
```

The first config-init attempt used an absolute quoted `dir` path (`D:\Mise\temp\...`) and failed: Redis reported `FATAL CONFIG FILE ERROR`, line 4, `Invalid argument`. The working config uses `dir .` with the process started in its isolated temporary directory.

Start command: `Start-Process -FilePath $redis -ArgumentList @($conf) -PassThru -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden`. PID: `39740`.

- Config load: **PASS**; stdout said `Configuration loaded`.
- Process start: **PASS**; process remained alive during test.
- Port listening: **PASS**; `Get-NetTCPConnection -State Listen -LocalPort 16379` returned a listener on loopback.
- Ready: **PASS**; stdout said `Ready to accept connections tcp` and `Running mode=standalone, port=16379`.
- Shutdown: invoked `Stop-Process -Id 39740`, then `WaitForExit()`; `HasExited=True` (**PASS**). This verifies process exit after termination, not a graceful Redis shutdown command.

Captured server output:

```text
[039740] 06 Dec 20:49:29.897 * RedisWin is starting ......
[039740] 06 Dec 20:49:29.898 * RedisWin version=7.4.0, bits=64, commit=29/07/2024, modified=0, pid=39740, just started
[039740] 06 Dec 20:49:29.899 * Configuration loaded
[039740] 06 Dec 20:49:29.901 * monotonic clock: X64 clock_gettime
[039740] 06 Dec 20:49:29.906 * Running mode=standalone, port=16379.
[039740] 06 Dec 20:49:29.907 * Server initialized
[039740] 06 Dec 20:49:29.908 * Ready to accept connections tcp
```

Overall native Redis process/listen smoke: **PASS**. Redis module `initConfig`/`_startServer`/`_stopService` integration: **NOT RUN**. The failed initial absolute-`dir` config attempt is recorded above; the corrected isolated config and server test passed.

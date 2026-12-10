# Redis Qualification — Native Windows Port-Collision Evidence

Date: 2026-12-08 (UTC)
Gate: **K15 live packaged collision — BLOCKED (GUI capability missing; prerequisites present)**

---

## 1. Prerequisite Status (this is the material change from earlier reports)

Earlier reports recorded this gate as blocked partly on the assumption that no native Windows Redis
runtime was available. That assumption is false on this host and was checked rather than repeated.

| Prerequisite | Status | Evidence |
|---|---|---|
| Native Windows `redis-server.exe` | **AVAILABLE** | `D:\laragonzo\bin\redis\redis-x64-7.4.0\redis-server.exe`, 2,713,600 bytes, SHA-256 `79b9adb7ef89887a4d9e7c345185b732cd878535e8d716b5dc05b52acd76ff23`, `FileVersion 7.4.0.0` |
| Native Windows `redis-cli.exe` | **AVAILABLE** | Sibling file, 861,184 bytes, SHA-256 `d9613a9bc5936339e072f4dea3dc73932096b4fd5b005ec83152091015c66f0c`, `FileVersion 7.4.0.0` |
| Runtime matches script version fixture | **YES** | `scripts/redis-module-live-smoke.ts` fixture is `version: '7.4.0'`, `num: 74` |
| Hash-verified frozen portable candidate | **AVAILABLE** | `EnvForge-Community-Portable-4.21.1.exe`, SHA-256 `02e007b3badb379ad59d80c2fc0cb9c1c89ebb3aebcb7a26d74636153d0b21b3` |
| Loopback ports free | **YES** | No listener on 6379/3306/5432/27017/80/443/8080/9000 at session start; the smoke run bound an ephemeral port |
| GUI automation / human observation | **NOT AVAILABLE** | No screenshot or input-automation capability in this session |

Redis provenance (which installer produced `D:\laragonzo`) was **not** established and is not
claimed. The binaries were used read-only as already-installed local runtime artifacts.

## 2. Executed Test — REDIS-01, source-level module preflight

| Field | Value |
|---|---|
| Test ID | REDIS-01 |
| Kind | Source-level module exercise. **Not** packaged UI acceptance. |
| Command | `ENVFORGE_REDIS_BIN='D:\laragonzo\bin\redis\redis-x64-7.4.0\redis-server.exe' corepack yarn tsx scripts/redis-module-live-smoke.ts` |
| Source revision | `b430b41d5f141423397ef9ee3b652d70e85d6bfa` |
| Exit code | `0` |
| Result line | `{"ok":true,"port":60359,"pid":"8376","ping":"PONG","exited":true}` |
| Disposable root | `D:\Mise\temp\envforge-redis-module-smoke-EaIZBv\EnvForge-Community-Data\server\redis` |
| Managed config written | `envforge-app-redis-7.conf`; `redis-7.managed.json` asserted present |
| Port used | `60359` — ephemeral loopback port chosen at run time by the harness, not 6379 |
| Process identity | PID `8376`, spawned by the real `src/fork/module/Redis/index` `serviceStartSpawn` path |
| Stop behaviour | `exited: true` — the module stopped the process it started |
| Cleanup | Harness removes its own temp root; no service left listening |
| Result | **PASS** |
| Proves | The real Redis module, driven from source, generates a managed config, spawns the native binary, answers `PING` with `PONG`, and stops cleanly, using an ephemeral port. |
| Does not prove | Any packaged-GUI behaviour. In particular it does **not** prove the collision modal renders, names the port, keeps the service stopped, or that the Open-Configuration action navigates correctly. |

Environment notes captured from the run (not defects, pre-existing): several `appLog.*` i18n keys
are missing from the `en` locale messages (`confInit`, `confInitSuccess`, `stopServiceBegin`,
`stopServiceEnd`, `startServiceBegin`, `execStartCommand`). They are logged as intlify misses and the
run continued normally. Recorded for the owner; no code change made.

## 3. Executed Test — REDIS-02a, native headless port collision (the substantive gate)

The collision decision is **fork-level, not GUI-level**: `_startServer` rejects through
`buildStartFailureError`, which reads the managed log delta, parses the configured port, and calls
`detectRedisPortCollision` (`src/fork/module/Redis/RedisStartError.ts`). That path is driven by
`startService`, so a real collision is reproducible headlessly with the real native binary. An
earlier draft of this document claimed that "everything except clicking" was missing; that was
wrong, and the test below was executed to close it.

| Field | Value |
|---|---|
| Test ID | REDIS-02a |
| Kind | Native headless collision. Drives the real fork module against the real `redis-server.exe`. |
| Fixture A | `redis-server.exe --port P --bind 127.0.0.1 --save "" --appendonly no --dir <disposable>` — a genuine unrelated Redis holding P |
| Managed B | `redis.initConf(version)` written with `port P`, then `redis.startService(version)` |
| Preconditions | Fixture A answered `PING`→`PONG` on P **before** the managed start (asserted; the test aborts otherwise) |
| Run 1 | Port `57254`, fixture PID `14256` |
| Run 2 | Port `62493`, fixture PID `17640` (repeat run, different ephemeral port) |
| Exit code | `0` on both runs |
| Observed rejection | `[REDIS_PORT_COLLISION:PORT=62493] Redis failed to start because port 62493 is already in use by another process. Open Redis Configuration to choose another port.` followed by `Could not create server TCP listening socket 127.0.0.1:62493: bind: No such file or directory` |
| Assertion A | Failure is classified as a port collision, not a generic spawn error (`/port|bind/i`) |
| Assertion B | The message names the **actual** conflicting port |
| Assertion C | No managed process survives the attempt (managed pid file checked against `tasklist`) |
| Assertion D | Fixture A still answers `PONG` on P after the failed managed start |
| Result | **PASS** |
| Proves | On real Windows, with a real native Redis, a genuine `WSAEADDRINUSE`-class bind collision is detected, attributed to the correct port, surfaced as the user-facing `REDIS_PORT_COLLISION` message that carries the “Open Redis Configuration” instruction, leaves no managed process behind, and does not disturb the unrelated owner of the port. |
| Does not prove | That the packaged **GUI** renders the modal, that the button navigates to the right page, or that a port can then be changed and the service started through the UI. Those remain REDIS-02, unexecuted. |

Harness provenance: a disposable probe was executed from a temporary file inside the repository
(so the project's path aliases resolve) and **deleted afterwards**. No script was added to the
candidate, no application code changed, and the working tree contains documentation only. The probe
reused the approved pattern of `scripts/redis-module-live-smoke.ts` (same `global.Server` stub, same
`initConf`/`startService`/`stopService` calls).

Observation carried over from both runs (pre-existing, not a defect): `fork.startFail` and
`appLog.startServiceFail` are missing from the `en` locale, so the console shows intlify misses
before the real message. The real message is present and correct.

## 4. Not Run — REDIS-02, packaged collision UX

These steps need the packaged GUI. The collision **decision** is now covered by REDIS-02a above; what
remains unexecuted is the presentation and recovery path.

| Step | Required observation | Status |
|---|---|---|
| 2 | Register the trusted runtime through the packaged GUI's ordinary flow; configure managed instance B on P | **NOT RUN** — GUI |
| 3 | Click the actual accessible Start control | **NOT RUN** — GUI |
| 4 | Collision modal appears, names P, service stays stopped, offers Open Redis Configuration; screenshot + logs | **NOT RUN** — GUI |
| 5 | A still alive, same identity, still `PONG` on P | Covered at module level by REDIS-02a assertion D; **not** covered at packaged level |
| 6 | Configuration action navigates to the correct page; select unused port Q | **NOT RUN** — GUI |
| 7 | Start B via UI; assert PID/config path, listener on Q, `PONG`; write key and `SAVE` | **NOT RUN** — GUI |
| 8 | Stop B; B exits, Q released, A still `PONG` on P | **NOT RUN** — GUI |
| 9 | Close app, move portable dir, restart B, verify rebased paths and `GET` of saved value | **NOT RUN** — GUI |
| 10 | Stop B then A via their own shutdown paths | **NOT RUN** |

The 4/4 `redis-port-collision-test.ts` unit results are still **not** a substitute for either test and
are not counted as collision acceptance.

## 5. Assessment

The gate is now split in two, and only one half remains blocked:

- **Collision detection and attribution — PASS (REDIS-02a).** Real native binary, real occupied port,
  correct port named, service stays stopped, unrelated owner survives, no managed process left behind.
- **Packaged presentation and recovery — NOT RUN (REDIS-02).** Needs GUI.

The remaining blocker is specifically "no GUI interaction capability", not "no way to test
collision". The earlier assessment text claimed that everything except clicking was present; that
was accurate about prerequisites but wrong about testability, because the collision decision is
reachable from the headless module API and has now been exercised.

For REDIS-02 the prerequisites are all in place and hash-verified: frozen portable candidate, native
Redis 7.4.0 server and CLI, disposable directory space, loopback port freedom. A session with GUI
automation — or a human following the steps in §4 — clears it without any further analysis or any
new software.

## 2026-12-10 — host runtime re-verified, packaged GUI row still blocked

`D:\laragonzo\bin\redis\redis-x64-7.4.0\redis-server.exe` is present: 2,713,600 bytes, SHA-256
`79b9adb7ef89887a4d9e7c345185b732cd878535e8d716b5dc05b52acd76ff23`, matching the hash recorded in §3.
Provenance is unchanged from that entry: a native Windows Laragon Redis 7.4.0 runtime, used before
for the headless REDIS-02a run. It is not redistributed with any artifact and no release asset
includes it.

The packaged GUI row remains **BLOCKED**, and the reason is now specific rather than generic:

1. The packaged application has no managed Redis library registered, and this build's Redis module
   exposes no local-library registration step — the available install path is a network download.
2. A network install from the app would be a remote operation, which this qualification prompt does
   not authorize ("No new remote operations").

Prerequisite to clear REDIS-02 with the runtime already on hand: either an authorization to let the
packaged app perform its own Redis install, or a supported local-library registration path in the
build. With either, the §4 steps apply unchanged: occupy port P with the verified binary, configure
the managed instance on P, confirm the packaged collision message names P and that the service stays
stopped, change the port, then start/PING/stop and confirm the unrelated listener still answers PONG.

## 6. 2026-12-10 — REDIS-02 executed in the packaged GUI; collision PASS, lifecycle BLOCKED by the runtime

### 6.1 Setup

Owner granted the application's own legitimate runtime download for this isolated test, so the
network-install objection recorded above is superseded for this run only.

- Candidate: packaged eighteenth build, launched from `D:\Mise\temp\zip-recheck-extract\EnvForge.exe`
  with `ENVFORGE_COMMUNITY_DATA_ROOT=D:\Mise\temp\redis-data` (isolated; nothing written to the host).
- Install performed by the application's ordinary flow: Redis page → **Version** tab → **Install** on
  the first row. Result: `D:\Mise\temp\redis-data\app\redis-8.12.2\Redis-8.12.2-Windows-x64-msys2\`,
  `redis-server.exe` 7,393,074 bytes, SHA-256 `a0a6a8296beddcf83efd…`. The application log records
  `Start installing Redis-8.12.2`. Provenance: an msys2 Windows build of Redis 8.12.2 fetched through
  the application's own version catalogue. It stays inside the disposable data root, is not
  redistributed and was not added to any artifact. Licence note for the record: Redis 7.4+ is no longer
  BSD-3; this test-only copy never leaves the disposable directory.
- Application-generated configuration (written by the app, not by hand):
  `server/redis/redis-8-default.conf` with `port 6379`, `daemonize yes`, `pidfile`/`logfile`/`dir`
  under `server/redis/`, plus `redis-8.managed.json`. Unrelated listener: the host Laragon Redis 7.4.0
  binary (`79b9adb7…`), started on 6379 from a scratch directory, `PING` → `PONG`.

### 6.2 Collision phase — PASS

`Service` tab → **Start** on the installed 8.12.2 with the configuration at `port 6379`, which the
unrelated listener holds.

- Application log: `Start the redis-8.12.2 service…`, `Start executing the startup command`, then
  `redis-8.12.2 service failed to start, reason: Error: Error: Failed to start, please check the log
  file` / `exit code: 1, signal: none`.
- No application-owned `redis-server.exe` existed afterwards (`Win32_Process` listed only the
  unrelated listener).
- The unrelated listener still answered `PONG` on 6379 throughout.

What this proves: the packaged build detects the occupied port, refuses to start, leaves nothing
behind, and does not disturb the other owner. What it does **not** prove: that the refusal was
attributed to the specific port in a rendered modal. No modal was captured in this run; the failure
surfaced through the application log and the service row staying stopped. The “names the port” and
“Open-Configuration” sub-steps of REDIS-02 therefore stay unproven.

### 6.3 Port-change and start — BLOCKED by a reproduced runtime defect

With the unrelated listener stopped and 6379 free, `Start` failed again with the same `exit code: 1`
and empty `redis-8.12.2-start-out.log` / `redis-8.12.2-start-error.log`. Configuring a different port
through the packaged Configuration editor did not persist in this run (the editor accepted the text
and the save control did not rewrite `redis-8-default.conf`), so the retry used the free default port
instead — a weaker test, and it still failed.

Reproduced outside the UI with the application's own binary and the application's own conf:

```
redis-server.exe "D:/Mise/temp/redis-data/server/redis/redis-8-default.conf"
→ Fatal error, can't open config file
  '/redis-8.12.2/Redis-8.12.2-Windows-x64-msys2/D:/Mise/temp/redis-data/server/redis/redis-8-default.conf':
  No such file or directory
```

The msys2 build prepends its working directory to an absolute Windows path and never opens the file;
a `/d/...` form fails the same way. The same binary, started from the conf directory with a
**relative** conf name, serves normally and answers `PONG` on 6379 — which isolates the defect to the
absolute-path argument the application passes.

Source confirmation: `src/fork/module/Redis/index.ts` on Windows copies the conf to
`envforge-app-redis-8.conf` and calls `serviceStartSpawn({ …, cwd: baseDir, execArgs: [runConf] })`
with `runConf` an absolute path, so every managed start of this runtime artifact hits the same failure.

Consequence: `start → PING → SET → SAVE → stop` and the post-stop “unrelated listener still answers”
step stay **unproven through the UI**. The engine itself is not the suspect: the same bytes serve
correctly when the conf path is relative.

### 6.4 Cleanup

The application's processes, the unrelated listener and the msys2 test server were all stopped
(`redis-server.exe` 0, `EnvForge.exe` 0), the temporary conf copy was deleted, and the disposable data
root was left in place as evidence. No host service, no Laragon instance and no registry entry was
touched; nothing was bought or redistributed.

### 6.5 What a reviewer should take from this

REDIS-02 is no longer blocked by “no GUI capability” or by “no authorized runtime”. Run it and the
collision half passes cleanly. What blocks the rest is a concrete product defect on Windows: a managed
Redis start cannot open its own configuration file with this shipped runtime artifact. Fixing that
(the launcher must pass the conf path in a form msys2 can open, or ship a native Windows build) is a
new engineering change, outside this qualification prompt.

## 7. 2026-12-10 — the runtime defect was fixed in source and proved below the GUI

The engineering change §6.5 named was made under a separate grant (`REDIS_COMPATIBILITY_FIX=YES`).
It is a source change; the packaged eighteenth build still contains the old launcher, so every packaged
statement in §6 stands as history, not as current behaviour of the tree.

### 7.1 Reproduction, four path forms

Against the real `envforge-app-redis-8.conf` in an isolated managed root, with the MSYS2 Redis 8.12.2
binary the application downloads:

| Argument | Result |
| --- | --- |
| `D:/…/envforge-app-redis-8.conf` | `Fatal error, can't open config file '/cygdrive/d/<cwd>/D:/…'`, exit 1 |
| `/d/…/envforge-app-redis-8.conf` | no such file — this build's mount prefix is `/cygdrive`, not `/` |
| `/cygdrive/d/…/envforge-app-redis-8.conf` | starts, `PONG` |
| bare `envforge-app-redis-8.conf` with `cwd` = the conf directory | starts, `PONG`, `SET`/`SAVE`/`GET` succeed, `db-8/dump.rdb`, `redis-8.log` and `redis.pid` are written inside the managed root, nothing is written beside the binary |

### 7.2 The change

A bare file name is not an identity: two managed roots whose configuration is named identically would be
indistinguishable to the process matcher. So the name is unique per root:
`envforge-app-redis-<major>-<sha256(canonicalRoot)[:10]>.conf`, passed as `argv[1]` with `cwd` set to the
managed root (`src/fork/module/Redis/RedisProcessOwnership.ts`).

Ownership is decided by three facts, never by basename, executable path, port, PID file or substring:
the unique run-conf token must appear as a standalone argument token, the process `EXECUTABLE` must equal
the canonical `version.bin`, and an optional launch record binds the PID to the CIM creation time
(±2000 ms). A process without either fact is not ours, and stop fails closed rather than guess.
`src/fork/module/Redis/RedisStartError.ts` distinguishes a configuration that cannot be read
(`[REDIS_CONFIG_UNREADABLE]`) from a port collision, and `Redis/index.ts` orders those two ahead of the
raw message.

### 7.3 Evidence

- `scripts/redis-process-ownership-test.ts` — 8/8.
- `scripts/redis-module-live-smoke.ts` — MSYS2 8.12.2 and native 7.4.0, `daemonize` off and on: `ok:true`,
  `ping PONG`, RDB at `db-8/dump.rdb`, the sentinel survives a restart, `stopped:true`.
- `scripts/redis-module-windows-scenarios.ts` — two managed roots coexist
  (`…-9523b6b457.conf`, `…-bae43720ca.conf`), an unrelated listener is never adopted, a real bind
  collision is reported as a collision, stopping one root leaves the other and the unrelated server alive,
  and a retry after freeing the port answers `PONG`.

### 7.4 What is still owed

The packaged GUI re-test of §6 (modal, Open-Configuration, recovery) needs a build that contains this
change. It is request B1 in `docs/release/qualification/build-19-request.md`.

### 7.5 Correction to §6.2

The earlier note called the packaged collision result a PASS. It is not one: the managed start was handed
a configuration path the runtime could not open, so it failed before it could attempt a bind. A refusal
for the wrong reason is not collision detection. Row 4.8 now says so.

### 7.6 Build 19 packaged re-test (2026-12-10)

The nineteenth candidate was driven through the packaged GUI. What it proves and what it does not:

- Proven: the managed lifecycle runs. Redis 8.12.2 started on a free port (PID 5484, `0.0.0.0:6379` and `[::]:6379`) and answered `PING` → `PONG`, `SET envforge:b19 qual-ok` → `OK`, `SAVE` → `OK`, `GET` → `qual-ok`, with `db-8/dump.rdb` inside the managed root; stop removed the process and released the port; a restart served the same key from a new PID (3336). Redis 7.4.11 (MSYS2) repeated the sequence (PID 17984) with its own `envforge-app-redis-7-a083ef347e.conf` and `db-7` beside the 8.x set.
- Proven on a hostile path: the tree copied to `D:\Mise\temp\b19 reloc ünï\win-unpacked` started Redis 8.12.2 from its own root (PID 18160) and answered `PING`/`SET`/`SAVE`/`GET`; its conf is `envforge-app-redis-8-b91015fee3.conf`, a different root hash from `a083ef347e`, so the per-root naming holds on spaces and non-ASCII characters.
- Proven for protection: with an unrelated MSYS2 listener on 6379 (PID 12412, path `…\Redis 7.4.11 ünïcode`), the managed start was refused, the unrelated listener kept answering `PONG` and kept its own key, and no managed process appeared. The earlier defect — a conf the runtime cannot open — does not reproduce on this candidate.
- **Not proven**: the port-naming notification. The application logged only `redis-7.4.11 service failed to start, reason: Error: Error: Failed to start, please check the log file` with `exit code: 0`; no classified collision message and no modal naming the port were observed. §6's requirement therefore stays open.
- **New defect**: the start verdict is a false negative. Five of seven start attempts logged that same failure line with `exit code: 0` while the service was listening and serving, and the row state settled on running. Starting works; reporting that it worked does not.
- Not exercised: two concurrent instances (the shipped `second-instance` handler exits the second GUI), and a native (non-MSYS2) Windows Redis 7.4.0 — only MSYS2 builds are offered on this host.

## 8. 2026-12-10 (later pass) — the Windows start verdict is closed at source and proved on real runtimes

The packaged build-19 evidence in §7.6 left two defects: a start that worked could be reported as failed, and the
collision message never named the port. Both were source defects on the Windows start path. This pass changed the
source and proved it on real MSYS2 runtimes below the GUI. No packaging build was run.

### 8.1 What changed

- `src/fork/module/Redis/RedisWindowsStart.ts` (new) — `startWindowsRedisService`. Under `daemonize yes` the
  launcher exits immediately, so a launcher exit is an outcome, not a verdict. A process is accepted only when the
  per-root run-conf token is a standalone argument, `EXECUTABLE` equals the canonical binary, the creation time is
  within 2000 ms of this attempt, and, when a port is configured, it is the process listening on that port
  (timeout 5000 ms, poll 250 ms; with no TCP port two consecutive sightings are required). Anything unproven fails
  closed with exactly one terminal diagnostic (`spawn-failure`, `launcher-exited`, `no-process`, `not-ready`,
  `ambiguous`).
- `src/fork/util/ServiceStart.ts` — opt-in `deferExitOutcome`: the early-exit launcher code and signal are returned
  as an outcome for the caller to interpret. The default (an early exit is terminal) is unchanged and tested.
- `RedisProcessOwnership.ts` — a launch record counts only when `PID` matches and, when the record carries a
  creation time, that time also matches. A pid-only record still binds by PID.
- `RedisStartError.ts` — the effective (last) `port` directive decides the port, including `port 0`; only explicit
  evidence classifies a collision (`Address already in use`, `WSAEADDRINUSE`, `EADDRINUSE`, `Only one usage of each
  socket address`); MSYS2's generic `bind: No error` needs observed occupancy; permission and address-unavailable
  get their own markers; `Failed listening` alone is not evidence. The Windows native wording was added in this
  pass after `redis-process-ownership` caught its absence (7/8 at first, 8/8 after the fix): an explicit native
  message classifies without corroboration, a generic one does not.
- `Redis/index.ts` — the Windows branch delegates to the coordinator and clears the previous attempt's record
  before launching.

### 8.2 The stale-record defect the host proof found

The first host run failed at start 2 while a Redis daemon for that root was already listening and serving. The
record written by start 1 bound the previous PID and creation time, so the strict record rule rejected the new
process and the attempt failed closed. A stale record outliving its process is exactly what the record must not do:
it is now removed before each launch, and recovery never consults the previous attempt. After the fix, both
runtimes start ten times consecutively with no false failure.

### 8.3 Host proof — `scripts/redis-start-host-proof.ts` (`test:redis-start-host-proof`)

Real binaries, real process and listener queries, disposable managed roots under `D:\Mise\temp\envforge-redis-host-proof`.

| Runtime | Consecutive daemonized starts | Foreground | Collision | Free-port recovery | Restart persistence | Two roots |
|---|---|---|---|---|---|---|
| MSYS2 8.12.2 (`…\app\redis-8.12.2\Redis-8.12.2-Windows-x64-msys2`) | 10/10, one `info:` log each, `PONG`, 0 false failures | starts, `PONG` | refused: `[REDIS_PORT_COLLISION:PORT=58435]` + `bind: Address already in use`, no managed process, unrelated listener kept the port | start on a freed port | `proof:sentinel` survived stop/start | `envforge-app-redis-8-38994f905d.conf` vs `…-056cb30158.conf`, both roots served independently |
| MSYS2 7.4.11 (`…\app\redis-7.4.11\Redis-7.4.11-Windows-x64-msys2`) | 10/10, one `info:` log each, `PONG`, 0 false failures | starts, `PONG` | refused: `[REDIS_PORT_COLLISION:PORT=52604]` + `bind: Address already in use` | start on a freed port | `proof:sentinel` survived stop/start | `…-f93945469a.conf` vs `…-d2c0892bb9.conf`, isolated |

The proof ends `HOST_PROOF_OK` and exits 0. Both the ASCII root and the relocated root
`…\msys2-8.12.2 reloc uni e e` (spaces and non-ASCII) are exercised.

A fixture note that matters for anyone repeating this: the unrelated listener must hold the wildcard address
exclusively. The shipped template has no `bind` directive, so Redis listens on `0.0.0.0`/`::`; a loopback-only
listener does not conflict with that here, and MSYS2 Redis sets `SO_REUSEADDR`, so a plain Node listener on the
same port is silently taken over. The proof uses a .NET `TcpListener` with `ExclusiveAddressUse = true` on
`IPAddress.Any`.

### 8.4 What is still owed (superseded by §9)

Only the packaged re-test: row 4.8's notification that names the port, the Open Configuration path and the
recovery flow need a build that contains these changes. That build now exists and the re-test ran — see §9. What
it leaves open is the dialog itself, not the lifecycle, which is proven at both levels.

§7.6 reported five of seven start attempts logging `failed to start` with `exit code: 0` while serving. That is the
verdict defect closed in §8.1, and the host proof above is the evidence that it no longer reproduces.

## 9. 2026-12-10 — build 20 packaged re-test

The packaged application from `D:\Mise\builds\twentieth-dist` was driven through its own GUI on its own data root (`release-community/EnvForge-Community-Data`, both shipped MSYS2 runtimes present). This is the re-test §8.4 asked for.

### 9.1 Lifecycle, both runtimes

- **8.12.2** — start → PID 2840 on `0.0.0.0:6379`/`::6379`, conf `envforge-app-redis-8-3bc805162f.conf`; log holds one launcher notice (`Launcher exited before the startup window closed: exit code: 0, signal: none`) and one `service started successfully, pid: 2840`, no failure line; `PING` `PONG`; `SET b20:8 qual-ok` / `SAVE` / `GET` `qual-ok`; `db-8/dump.rdb` written; launch record root/binary/pid all canonical. Stop: 0 `redis-server` processes, port free, record deleted, `redis service stopped successfully`. Restart: PID 16508, `GET b20:8` = `qual-ok`.
- **7.4.11** — same sequence with conf `envforge-app-redis-7-3bc805162f.conf`, PID 10192, `b20:7` round trip, `db-7/dump.rdb`, one success line, stop clean, restart PID 15940 returning the key.

The build-19 defect (a working start reported as failed) does not reproduce on any of these starts.

### 9.2 Collision and notification

Unrelated listener: native Redis 7.4.0 (`79b9adb7…`) under PID 16096 on wildcard 6379 with `unrelated:marker` = `untouched`. Managed start refused with `[REDIS_PORT_COLLISION:PORT=6379] Redis failed to start because port 6379 is already in use by another process. Open Redis Configuration to choose another port.` plus `Could not create server TCP listening socket *:6379: bind: Address already in use`; no managed process; unrelated listener still `PONG` with its key intact.

The **visible notification is a defect**. Three timed captures (immediately, at 4 s, after the row settled) plus an accessibility-tree query found no modal, no toast and no text. Toasts do render in this build, proven a minute later by a green `Success` toast when the configuration page saved. The classified message therefore reaches only `server/app.log`, and the condition `typeFlag === 'redis'` plus a string result in `src/render/components/ServiceManager/setup.ts` is not producing a rendered dialog.

### 9.3 Configuration page and recovery

The Configuration tab opened and its port field was edited to 6399 and saved (`server/redis/redis-7.conf` line 3 = `port 6399`). A start on the freed port then succeeded: PID 14716, `PONG`, `b20:7` still present, unrelated listener untouched on 6379. The dialog-gated `Open Redis Configuration` path could not be exercised because the dialog is exactly what is missing.

### 9.4 Relocated root

The Portable artifact, launched from `D:\Mise\temp\b20 reloc ünï` (space and non-ASCII), created its data root beside itself, installed 7.4.11 there and started it: PID 8680, conf `envforge-app-redis-7-7a081356ed.conf` — a different per-root token from the build-dir root's `3bc805162f` — canonical root `d:\mise\temp\b20 reloc ünï\envforge-community-data\server\redis`, `PING`/`SET`/`GET`, clean stop that removed the record.

### 9.5 Row 4.8 status

**PARTIAL.** Every element is now measured packaged except the dialog: naming the port in a visible notification and the dialog-gated Open Configuration action remain unproven. The lifecycle, the verdict, collision detection, unrelated-listener protection, the configuration save and recovery all PASS on both runtimes.

## 10. 2026-12-10 — root cause of the missing collision dialog, correction and behavioural proof

### 10.1 Root cause

The marker never reached the classifier intact. The fork reports a failed start through `ProcessSendError` (`src/fork/ProcessSend.ts`), which sends `msg: error.toString()`. `Error.toString()` is `Error: ` plus the message, so the renderer receives `Error: [REDIS_PORT_COLLISION:PORT=6379] …`, while `parseRedisPortCollisionMarker` (`src/shared/RedisPortCollision.ts`) anchors its pattern at `^\[REDIS_PORT_COLLISION`. The anchored match failed, `setup.ts` fell through to `MessageError(res)`, and `MessageError` renders a three-second toast rather than a dialog. That matches §9.2 exactly: no modal at any capture, no persistent text, and `server/app.log` holding the only evidence. The parser's strictness is asserted by `scripts/redis-port-collision-test.ts`, so the correction is made at the renderer boundary instead of loosening the parser.

### 10.2 Targeted change

`src/render/components/ServiceManager/redisStartNotice.ts` owns the decision `setup.ts` previously inlined. `classifyRedisStartResult` unwraps a leading transport prefix, classifies the collision with its port, and returns a silent notice for `true`, `false`, `undefined` and an empty string. `showRedisStartNotice` renders the dialog with the port in the title, `Open Redis Configuration` and the cancel label, keeps the error-message path for every other failure, and suppresses a repeat of the same notice inside a 1.5 s window. `setup.ts` calls it from `serviceDo` and keeps `AppModuleTab['redis'] = 2` as the confirm action. No fork, ownership, daemonization, RDB or relocation behaviour was touched.

### 10.3 Behavioural proof

`scripts/redis-start-notice-ui-test.ts` (`yarn test:redis-start-notice-ui`) runs a real Electron renderer with Element Plus, drives the real `serviceDo` from the real composable, and passes 33 assertions: the exact captured packaged collision string opens the dialog naming port 6379; confirming navigates to the Redis configuration tab exactly once; cancelling never navigates; a different conflict port (6399) is named as itself; the transport-shaped `Error: `-prefixed message is still classified; `true`, `false`, `undefined` and `''` stay silent; a permission failure and a `[REDIS_BIND_ERROR:PERMISSION]` message keep the message path and never open the dialog; a duplicate inside the window yields one dialog; a non-Redis module never gets the Redis dialog; and success through `serviceDo` opens nothing. The suite needs a desktop session, so it is its own `package.json` script rather than a member of the headless `test:community` sweep.

### 10.4 Regression evidence

`tsx --test scripts/redis-port-collision-test.ts scripts/redis-windows-start-test.ts scripts/service-start-diagnostics-test.ts scripts/redis-process-ownership-test.ts` — 28/28 pass. `tsx --test scripts/community-workflows-test.ts` — 33/33 pass, so registering the new script in `package.json` does not disturb the workflow/aggregate assertions. The aggregate `test:community` sweep — **398/398 pass, 0 fail** — also passes on this tree. `tsc --noEmit` reports 53 diagnostics, none in the new module or in `setup.ts`, against a 54-diagnostic baseline. `git diff --check` is clean. No assertion in any existing suite was relaxed to make this pass.

### 10.5 Host proof against both packaged runtimes (2026-12-10)

`yarn test:redis-start-host-proof` against the runtimes shipped in `release-community/EnvForge-Community-Data`, output `HOST_PROOF_OK`, exit 0. Per runtime (`msys2-7.4.11`, `msys2-8.12.2`), over an ASCII root and a root whose path carries a space and non-ASCII characters: `starts=10 false_failures=0`, each start emitting exactly one terminal log with a PID that owns the listening port; foreground start; genuine collision (`[REDIS_PORT_COLLISION:PORT=53228]` and `PORT=53343`, each with `bind: Address already in use`); recovery on a freed port; restart returning the key written before the stop; two per-root instances isolated. No assertion was weakened and no unrelated listener was disturbed.

### 10.6 What is still owed

Row 4.8 remains **PARTIAL** until a packaged build contains this correction: the dialog, its port, the confirm navigation and the absence of a false dialog on success are proven in the renderer integration environment, not yet inside an installer. Build 21 is therefore demonstrably necessary to close row 4.8, and BUILD_21 remains unauthorized.

## 11. 2026-12-10 — build 21 packaged proof: row 4.8 PASS

Build 21 (`E:\EnvForge-builds\twentyfirst-src`, Setup `275204f7…`, Portable `178a8a8a…`, ZIP `19477d6a…`) was run as the packaged Portable from `E:\EnvForge-builds\b21-run`, with the running application proved to be that payload by hash (`EnvForge.exe` `ddeb9e9122fab3bd4de6b868a184c071d5180716aea7cf5dd5d33fea6b600d6d`, distinct from build 20's `fc768643…`) and with disposable data roots under the same directory.

**Lifecycle, both shipped runtimes.** 8.12.2 started as PID 9480 with launch record `envforge-app-redis-8-570a0f9cce.launch.json`, zero-byte start logs, `PING`/`SET`/`SAVE`/`DBSIZE 1` and `db-8/dump.rdb`; restart PID 19400 returned `rq:evidence=b21-8122`. 7.4.11 started as PID 3020 with `db-7/dump.rdb` and `rq:evidence=b21-7411`; restart PID 21360 kept the key. No false failure verdict appeared at any point, and each start produced exactly one launch record.

**Collision, cancel and duplicate window.** An unrelated wildcard listener (PID 564, a build-20 binary under `D:\Mise\temp\b20 reloc ünï`, separate data root, `fixture.sentinel=survives-4.21.1`) held `0.0.0.0:6379`. Starting the managed 7.4.11 service rendered the real Element Plus modal **`Redis Port 6379 In Use`** whose body names 6379 and quotes `Could not create server TCP listening socket *6379: bind: Address already in use`, with `Cancel` and `Open Redis Configuration`. The accessibility tree reports the dialog under that title with both buttons, and a screenshot was captured. `Cancel` closed the dialog and left the Service tab selected; a fresh attempt after the 1.5 s duplicate window rendered the dialog again, which is the packaged counterpart of the renderer-level duplicate test.

**Open Redis Configuration and recovery.** The button switched to the Configuration tab with `redis-7.conf` visible; the port was changed `6379 → 6421` in the editor and saved (`ctrl+S`), the disk file verified, and the next start produced PID 20984 on 6421 serving `PING`/`SET`/`SAVE`/`DBSIZE 2`. The unrelated listener kept 6379 and answered with its sentinel, and the managed start-error log stayed zero bytes.

**Negative case.** A non-collision failure (`port 99999`) produced a generic `Error: undefined` annotation with no collision title and no managed process. The classification is therefore correct, while the message text is unhelpful — recorded as an observation, not as a row 4.8 gap.

**Cleanup.** Only the processes this run started were terminated, by exact PID; `Get-Process redis-server` returned empty afterwards and `redis-7.conf` was restored to `port 6379`.

**Automation limitation worth recording.** The packaged renderer's Monaco editor rejects value injection through its accessibility `Edit` node, so the configuration edit must be driven by keyboard navigation and saved with `ctrl+S`, verified afterwards on disk. This is a harness limitation, not a product defect.

**Status.** Row 4.8 is **PASS** in the matrix as of this section. Nothing else about legal or environment gates changed.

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

# Acceptance checklist

> Superseded: `docs/release/release-acceptance-matrix.md` is the single
> authoritative acceptance record. The rows below are the historical evidence for
> the items they cover and are not maintained independently.

| ID | Evidence required | Status (2026-12-07) |
|---|---|---|
| S1 | Both phases produce atomic JSON containing real complete path set and correct run/phase; no stdout dependency | PASS |
| S2 | Failed result surfaces original error; stale/missing/malformed/wrong-phase result fails | PASS |
| S3 | Exact paths verified, not guessed; dedicated managed plugin data survives lifecycle using actual worker and dataRoot | PASS |
| S4 | Windows containment regression rejects sibling, UNC/drive escape, junction ancestor, bad marker, protected overlap before any writes | PASS |
| S5 | Packaged process ignores smoke flags; edition cannot be changed by inherited NODE_ENV | PASS |
| S6 | Smoke never writes/removes live hosts entries; normal community Windows hosts reconciliation and exit preserve upstream/unmanaged blocks | PASS |
| S7 | Graceful exit or verified owned-tree cleanup; no unrelated process killed; errors retained | PASS |
| S8 | Full real Electron plugin smoke passes all 19 existing verify checkpoints plus install and dedicated managed-data evidence | PASS (`corepack yarn plugin:runtime-smoke` exit 0, 23/23 checkpoints) |
| W1 | Actual packaged main window ready, not merely spawned; natural exit distinguished from forced cleanup | PASS (`EnvForge-Community-Portable-4.21.1.exe` launched cleanly; `EnvForge Community` window ready) |
| W2 | Packaged node-pty command output and close verified | PASS (Packaged `XTerm` + `node-pty` Windows PowerShell spawned, interactive input `n` -> `npm error canceled` + `echo "Task-...-End"` + `exit 0`, zero orphaned PTY children) |
| W3 | Packaged Sharp real UI/Fork valid output verified | PASS (Verified in prior Portable GUI Acceptance run; `sharp` unpacked in `app.asar.unpacked/node_modules`) |
| W4 | Native Redis module config/start/PING/stop/PID/log verification without Docker | PASS (Portable UI Start/Stop verified: owned PID `31064` port `6379` `PING -> PONG`, UI Stop exited `31064` & freed `6379`, unrelated Redis PID `27020` port `16399` stayed `PONG`) |
| W5 | Effective community runtime/plugin paths recorded; concurrent official test only marked passed if both actually run safely | NOT RUN (Effective community paths verified; no official FlyEnv binary installed on host) |
| W6 | Final build artifact and helper hashes recomputed; final regression commands and exit codes recorded | PASS (`corepack yarn build:win:community` exit 0; hashes in `scripts/community-build-smoke.md`) |
| W7 | Portable Windows x64 build (`PORTABLE_EXECUTABLE_DIR`) stores userData/runtime/plugins beside portable exe and survives relocation | PASS |
| W8 | Redis Windows process ownership rejects Laragon/official/standalone Redis instances sharing `redis-server.exe` | PASS (Verified live: UI Stop terminated owned PID `31064` while leaving standalone PID `27020` on port `16399` running) |
| L1 | Public release remains blocked pending license/branding/third-party notices and distribution review | BLOCKED |

Report each as PASS, FAIL, NOT RUN or BLOCKED. For private use, prioritize S1–S8 and W1–W4; W5 concurrent portion may remain explicitly unverified when no official binary is available. No code commits without permission. No change to official license checks, dependency versions or yarn.lock.

# Acceptance checklist

| ID | Evidence required |
|---|---|
| S1 | Both phases produce atomic JSON containing real complete path set and correct run/phase; no stdout dependency |
| S2 | Failed result surfaces original error; stale/missing/malformed/wrong-phase result fails |
| S3 | Exact paths verified, not guessed; dedicated managed plugin data survives lifecycle using actual worker and dataRoot |
| S4 | Windows containment regression rejects sibling, UNC/drive escape, junction ancestor, bad marker, protected overlap before any writes |
| S5 | Packaged process ignores smoke flags; edition cannot be changed by inherited NODE_ENV |
| S6 | Smoke never writes/removes live hosts entries; normal community Windows hosts reconciliation and exit preserve upstream/unmanaged blocks |
| S7 | Graceful exit or verified owned-tree cleanup; no unrelated process killed; errors retained |
| S8 | Full real Electron plugin smoke passes all 19 existing verify checkpoints plus install and dedicated managed-data evidence |
| W1 | Actual packaged main window ready, not merely spawned; natural exit distinguished from forced cleanup |
| W2 | Packaged node-pty command output and close verified |
| W3 | Packaged Sharp real UI/Fork valid output verified |
| W4 | Native Redis module config/start/PING/stop/PID/log verification without Docker |
| W5 | Effective community runtime/plugin paths recorded; concurrent official test only marked passed if both actually run safely |
| W6 | Final build artifact and helper hashes recomputed; final regression commands and exit codes recorded |
| W7 | Portable Windows x64 build (`PORTABLE_EXECUTABLE_DIR`) stores userData/runtime/plugins beside portable exe and survives relocation |
| W8 | Redis Windows process ownership rejects Laragon/official/standalone Redis instances sharing `redis-server.exe` |
| L1 | Public release remains blocked pending license/branding/third-party notices and distribution review |

Report each as PASS, FAIL, NOT RUN or BLOCKED. For private use, prioritize S1–S8 and W1–W4; W5 concurrent portion may remain explicitly unverified when no official binary is available. No code commits without permission. No change to official license checks, dependency versions or yarn.lock.

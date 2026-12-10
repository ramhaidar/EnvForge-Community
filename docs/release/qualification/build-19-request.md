# Build 19 request — one consolidated owner packet

State: request prepared 2026-12-10, then executed the same day under `BUILD_19=YES` with `COMMIT=NO`, `PUSH=NO`, `TAG=NO` and `CI_DISPATCH=NO` still in force. The execution record is in §Execution below and in `FINAL-REPORT.md` §0.19; no commit, push, tag, dispatch, upload or publication happened.

The public-release verdict is unchanged and stays **BLOCKED**. A new build would not clear the open owner
gates (K1 scope, K2 redistribution, K6 trademark, K7 release environment, standard-user VM, legal
clearance, publication authorization). It clears four product defects that a reviewer can only see in a
packaged binary.

## Why build 18 cannot answer these rows

The eighteenth candidate was built from commit `5db157149`. Every fix below was written after that commit
and exists only in the working tree, so no amount of re-testing the build-18 artifacts can show them.
Two packaged rows already recorded the defects themselves: row 4.8 (managed Redis start fails on the
shipped MSYS2 runtime) and row 4.16 (the Capturer overlay closes without restoring the main window).

## The change set

Tracked files (`git diff --stat`):

| File | Change |
| --- | --- |
| `src/fork/module/Redis/RedisProcessOwnership.ts` | +197/− | per-root unique run-conf name, canonical-path identity, launch record, fail-closed matcher |
| `src/fork/module/Redis/RedisStartError.ts` | +44 | `[REDIS_CONFIG_UNREADABLE]` family, separate from collision |
| `src/fork/module/Redis/index.ts` | +90/− | launch with bare name and `cwd`, launch record, ordered failure classification |
| `src/main/core/Capturer.ts` | +12 | `onStopped`, one-shot, fired on stop and on window-load error |
| `src/main/core/IPCHandler.ts` | +23 | restore the main window once per session |
| `scripts/redis-process-ownership-test.ts` | +174 | 8 ownership cases |
| `scripts/redis-module-live-smoke.ts` | +90/− | `daemonize` both ways, restart, persisted RDB |
| `package.json` | +5/− | registers the new Capturer test in `test:community` |

New files in the tree (`??`): `src/main/core/CapturerMainWindowRestore.ts`,
`scripts/capturer-main-window-restore-test.ts`, `scripts/redis-module-windows-scenarios.ts`,
`scripts/assemble-community-zip.ts`, `scripts/community-zip-cli-test.ts`.

The archive work is inside `scripts/assemble-community-zip.ts` and `scripts/community-zip-cli-test.ts`:
one exported pure `admissionProblems()` decides qualification, the publish filename, the success line and
the exit code. `scripts/lib/zip-safety.ts` and `scripts/lib/payload-identity.ts` are not part of this
request; they are another session's untracked work.

## Evidence that exists now

| Row | Evidence |
| --- | --- |
| 4.17 Redis start on MSYS2 | reproduction in four path forms; ownership 8/8; live smoke MSYS2 8.12.2 and native 7.4.0 × `daemonize` off/on; two-root scenarios with a real bind collision and a successful retry |
| 4.18 archive admission | `test:community-zip` and the aggregate suite, 381/381, exit 0 |
| 4.19 Capturer restore | 6/6 on the extracted state class |
| 4.20 node-pty | shipped `prebuilds/win32-x64/conpty.node` driven through the packaged Electron binary: spawn, interactive stdin, exit-code propagation, no orphan children |

Suites on the current tree: aggregate `test:community` 381/381; `community-release-artifacts` 25/25;
`plugin-policy` 71/71; `community-deps-install` 25/25; `release-safety` 12/12; `native-compliance` 19/19;
`community-workflows` 33/33. `git diff --check` clean. `tsc --noEmit` 54 errors, all present at HEAD
(the two in `Redis/index.ts` are byte-identical to HEAD; none in the new or rewritten files).

## What a build 19 would have to re-prove

1. Row 4.8 again, packaged: the collision modal renders, names the port, Open-Configuration navigates, and
   a start on a free port reaches `PONG`. This is the row that currently carries a defect-driven PARTIAL.
2. Row 4.16 again, packaged: the Capturer overlay closes and the main window comes back.
3. The application's own terminal window (node-pty through the UI), which no session has driven yet.
4. The unchanged gates: artifact validation, payload identity, notices, no updater descriptor.

## What the owner has to authorize

Exactly one decision: `BUILD_19=YES` for a Community 4.21.1 rebuild from the current working tree at the
same Electron 39.8.10 and the unchanged `yarn.lock`. Everything else in this packet stays denied until the
owner grants it separately.

Without that grant the four fixes remain source-only and the verdict stays **BLOCKED**.

## Execution record (2026-12-10)

The grant was given as `BUILD_19=YES` and the build ran once, isolated, in `D:\Mise\builds\nineteenth-src`, publishing into `D:\Mise\builds\nineteenth-dist`. Full detail is in `FINAL-REPORT.md` §0.19; the outcome per requested row:

| Requested item | Result |
|---|---|
| Row 4.8 / 4.2 packaged: collision modal naming the port, Open-Configuration navigation, start on a free port reaching `PONG` | **partly met** — the managed start, `PING`, `SET`, `SAVE`, stop, restart-on-fresh-PID and RDB persistence all pass on 8.12.2 and 7.4.11 and on a relocated root with spaces and non-ASCII characters; a real collision is refused and the unrelated listener keeps answering, but **no port-naming notification was observed** and the application logged `failed to start` with `exit code: 0` while it was in fact serving. Row keeps BLOCKED |
| Row 4.16 packaged: the Capturer overlay closes and the main window returns | **met** — capture → save (real 400×400 PNG), hide-window path and `Esc` cancel all return a fully rendered main window with no overlay residue |
| Application terminal (node-pty through the UI) | **not met** — no reachable Windows surface exposes the terminal without Docker. The packaged `conpty.node` was instead driven through the packaged Electron binary: marker echoed, exit 0, no orphan |
| Artifact validation, payload identity, notices, no updater descriptor | **met** — `sha256sum -c` 5/5, payload identity from a 304-file 7-Zip extraction with 0 problems, 388-member release-qualified ZIP, five licence texts plus 32 notices and manifest, no `app-update.yml`/`latest.yml`/`.blockmap` |

Verdict unchanged: **BLOCKED FOR PUBLIC RELEASE**. The remaining gaps are the collision notification and start verdict, the GUI terminal, the standard-user VM rows, and every owner gate (`PUSH`, `PL_ENDPOINT`, `HOST_VIRTUALIZATION`, `CI_DISPATCH`, `LEGAL_CLEARANCE`, `K7_RELEASE_ENVIRONMENT`, `PUBLICATION_AUTHORIZED`).

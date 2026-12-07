# Isolation Proxy Report

## What this is, and what it is not

This is a **proxy** for clean-machine verification. It runs the packaged portable
build with a scrubbed process environment and a fresh directory, and it proves the
application does not depend on this machine's shell environment, developer toolchain,
or previous state.

It is **not** a clean-machine test. A clean machine would not have this repository,
its `node_modules`, a Go toolchain, a developer `PATH`, or the Electron binaries this
session built. The clean-machine gate therefore stays **BLOCKED** and this report does
not clear it.

## Executed

| Step | Detail |
| --- | --- |
| Artifact | `release-community/EnvForge-Community-Portable-4.21.1.exe`, SHA-256 `42fc716ba5e0228090128d6489138fbe00747b0a0a3ba044ca9a8b5742d2d449`, 155,014,377 bytes |
| Location | `D:\tmp\envforge-proxy\C-clean-env\` (fresh directory, no prior data) |
| Environment | `env -i` with only `SystemRoot`, `WINDIR`, `TEMP`, `TMP`, and `PATH=/c/Windows/System32:/c/Windows` |
| Removed from the environment | every project variable, `NODE_OPTIONS`, `ELECTRON_*`, `GOPATH`/`GOROOT`, the developer `PATH` (no Git, Node, Go, or yarn), and all inherited proxy variables |
| Result | the app started and created `EnvForge-Community-Data\` beside the exe with `Cache`, `Code Cache`, `DIPS`, `DawnGraphiteCache`, `GPUCache`, `IndexedDB`, and the rest of the Electron profile |
| Failure mode looked for | a crash, a silent exit, or state written outside the portable root — none occurred |

The launch produced no stderr output in `portable-C.log` before the window appeared.

## What the proxy does establish

1. The packaged build does not need a developer `PATH` or any project environment
   variable to start.
2. It does not fall back to `%APPDATA%` when run from a new directory; the runtime root
   is derived from the executable location alone.
3. The build is self-contained enough to start on a directory that has never seen it.

## What it does not establish

| Gap | Why it stays open |
| --- | --- |
| No Windows Sandbox / VM | `WindowsSandbox.exe` is not installed on this host and no spare VM was available |
| Not a machine without the toolchain installed | the host still has Node, Go, Git, and the build output |
| No unprivileged user account outside this profile | the run used the same Windows user |
| No install/upgrade path | the installer was not executed (see `docs/release/upgrade-persistence-report.md`) |
| No official FlyEnv installed alongside | no legitimate install was available; a cracked copy is prohibited |

## Side-by-side, proxy result

Two independent portable copies ran concurrently from different roots (one path
containing spaces and a non-ASCII en dash), plus this third scrubbed-environment copy.
Each kept its own data root and settings store. That demonstrates community-versus-
community isolation; it does **not** substitute for community-versus-official
side-by-side, which remains BLOCKED.

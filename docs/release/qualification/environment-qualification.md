# Environment Qualification — Read-Only Discovery, Clean-Machine Readiness, Coexistence

Date: 2026-12-08 (UTC)
Host: `D:\GitHub\FlyEnv` qualification session

**Scope note.** This document records *read-only discovery* plus the two runtime tests that were
permitted on the discovery result. It does not claim clean-machine or coexistence acceptance: the
required environments were proven absent, not assumed absent.

---

## 1. Host Discovery (executed, actual output)

| Property | Observed value | Command |
|---|---|---|
| OS caption | `Microsoft Windows 11 IoT Enterprise LTSC` | `Get-CimInstance Win32_OperatingSystem` |
| Version / build | `10.0.26100`, build `26100` | same |
| Architecture | 64-bit (x86-64) | same |
| Current user | `FishyPasta` @ `DESKTOP-GISTGDI` | `WindowsIdentity::GetCurrent()` |
| Elevation | `IsAdmin: False` | `WindowsPrincipal.IsInRole(Administrator)` |
| Free disk | `C: 52.8 GB`, `D: 5.5 GB`, `E: 245.4 GB` | `Get-PSDrive` |
| PowerShell | `7.6.8` | `$PSVersionTable` |

Result: this session runs as a **standard non-admin user**. That is the correct privilege level for
per-user acceptance testing, but privileges were never raised and no elevation was attempted.

## 2. Disposable Virtualisation Availability

| Facility | Probe | Result |
|---|---|---|
| Windows Sandbox | `C:\Windows\System32\WindowsSandbox.exe` | **Absent** |
| Windows Sandbox client | `C:\Windows\System32\WindowsSandboxClient.exe` | **Absent** |
| Hyper-V management | `C:\Windows\System32\virtmgmt.msc` | **Absent** |
| Hyper-V compute service binary | `C:\Windows\System32\vmcompute.exe` | **Absent** |
| Hyper-V services | `Get-Service vmcompute,vmms,hns` | **No such services** |
| `vmcompute` registry key | `HKLM:\SYSTEM\CurrentControlSet\Services\vmcompute` | **Absent** |
| VirtualBox | `C:\Program Files\Oracle\VirtualBox\VirtualBox.exe` | **Absent** |
| VMware Workstation (x64 / x86) | both default paths | **Absent** |
| WSL | `C:\Windows\System32\wsl.exe` exists; `wsl -l -v` | **Binary present, no distribution installed** (`WSL is not installed`) |

`Get-WindowsOptionalFeature` requires elevation and failed with *"The requested operation requires
elevation"*; it was not retried with elevation. Absence was therefore established by executable,
service and registry-key presence, which is sufficient to conclude the facilities are not installed.

**Conclusion — K4 clean Windows: BLOCKED.** No disposable Windows environment exists on this host,
and enabling one (optional feature install + reboot) is an owner decision under §2.2. WSL cannot
substitute: it is not Windows-native and is not a clean machine.

## 3. Native Redis Runtime

| Path | Bytes | SHA-256 | FileVersion |
|---|---:|---|---|
| `D:\laragonzo\bin\redis\redis-x64-7.4.0\redis-server.exe` | 2,713,600 | `79b9adb7ef89887a4d9e7c345185b732cd878535e8d716b5dc05b52acd76ff23` | `7.4.0.0` |
| `D:\laragonzo\bin\redis\redis-x64-7.4.0\redis-cli.exe` | 861,184 | `d9613a9bc5936339e072f4dea3dc73932096b4fd5b005ec83152091015c66f0c` | `7.4.0.0` |

`redis-server.exe` is **not** on `PATH`; `C:\Program Files\Redis` and `C:\Redis` do not exist. The
bounded path named in the handoff (§7.1) and in `scripts/redis-module-live-smoke.ts` does exist and
matches the script's `7.4.0` version fixture. Provenance of that directory (which installer produced
it) was not established and is not claimed.

## 4. Product Installations Present

| Probe | Result |
|---|---|
| Uninstall registry `DisplayName -match 'FlyEnv|EnvForge'` (HKLM 64/32, HKCU) | **No entries** |
| `%APPDATA%\FlyEnv` | Absent |
| `%LOCALAPPDATA%\Programs\FlyEnv` | Absent |
| `%LOCALAPPDATA%\Programs\envforge-community` | Absent |
| `%LOCALAPPDATA%\envforge-community` | Absent |
| `%APPDATA%\envforge-community` | **Present** (72 items) — residue from an earlier qualification session, not an installation |
| `%USERPROFILE%\.flyenv` | Absent |
| Running `EnvForge` / `FlyEnv` / `redis` processes at session start | **None** |
| Listening ports 6379/3306/5432/27017/80/443/8080/9000 | **None** |

**Conclusion — K5 coexistence: BLOCKED.** No legitimate official FlyEnv installation exists and no
official installer was obtained. Obtaining one is an owner decision (§2.2: installing system software
and downloading an official build for a coexistence test both require separate authorization).

**Conclusion — clean-machine installed-lifecycle tests (VM-05..VM-08, VM-11): NOT RUN.** They require
the environment in §2. The full step-by-step procedure for VM-01..VM-12, COEX-01..COEX-09 and
RELOC rows is in `docs/release/qualification/clean-machine-plan.md`; findings are recorded here.

## 5. Executed Runtime Tests on the Frozen Candidate

### ENV-01 — Packaged portable launch, isolation and clean shutdown

| Field | Value |
|---|---|
| Test ID | ENV-01 |
| Candidate | `EnvForge-Community-Portable-4.21.1.exe` |
| Candidate SHA-256 | `02e007b3badb379ad59d80c2fc0cb9c1c89ebb3aebcb7a26d74636153d0b21b3` (verified in the disposable copy before launch) |
| Environment | This host, standard user, no uninstallable dependency present |
| Preconditions | Disposable copy in `D:\Mise\temp\envforge-qualification-20261208T061508Z\portable\`; `%APPDATA%\envforge-community` item count recorded before launch (72) |
| Steps | `Start-Process` the copied portable exe; wait 50 s; enumerate processes, data root, log; close then terminate only the test-owned PIDs |
| Expected | Window opens with community title; data root created beside the executable; no writes to the roaming official-style data root; clean exit |
| Actual | 1 portable wrapper (`EnvForge-Community-Portable-4.21.1`, PID 11872) plus 6 `EnvForge` children; `MainWindowTitle: EnvForge Community`; extraction dir `D:\Mise\temp\EnvForge-Community-Portable-4.21.1`; data root `...\EnvForge-Community-Portable-4.21.1\EnvForge-Community-Data` created with `app`, `Cache`, `logs`, `plugins`, `server`, `Local Storage`, `IndexedDB`, `Network`, `bin-version-cache.json`, `mcp.json`, `Preferences`, `lockfile`; **0** files under `%APPDATA%\envforge-community` modified in the window (before 72 / after 72, 0 newer than launch) |
| Log | `logs\main.log` (128 bytes): `[warn] [FlyEnv] Logger init`, `[warn] Using unvalidated locale code: en-US` |
| PE metadata (wrapper) | `ProductName: EnvForge Community`, `FileVersion: 4.21.1`, `CompanyName: EnvForge Community contributors`, `LegalCopyright: Copyright © 2026 EnvForge Community contributors` |
| Result | **PASS** (launch, title, adjacent data root, XP-03-style roaming-root avoidance, clean process exit) |
| Cleanup | All 7 owned PIDs closed, then terminated; `Remaining EnvForge processes: 0`. Disposable copy deleted. `%APPDATA%\envforge-community` left untouched. |
| Proves | The fifteenth-build portable executable starts as a standard user, creates its data root adjacent to the executable, does not write the roaming community data root, and exits without orphaned processes. |
| Does not prove | Any GUI interaction (rendering, navigation, module lifecycle), because no GUI-automation capability exists in this session. Does not prove a clean machine (developer host, developer runtimes present). |

Observation, not a defect: the `[warn] Using unvalidated locale code: en-US` line is emitted on a
default en-US start. It is logged at warn level and the application continues normally. No action
taken; recorded for the owner.

### ENV-02 — Restart / settings persistence

**NOT RUN.** Requires GUI interaction to set a marker (theme, locale) and read it back. Launch alone
does not prove persistence.

### ENV-03 — Portable relocation with persisted settings

**NOT RUN.** Same reason; the move-and-verify step needs a GUI-observable marker.

## 6. GUI-Capability Limitation (applies to every Track C5 row)

This session has no screenshot, mouse or keyboard automation capability. Consequently every test
whose pass condition is a *visible UI state* or a *click-driven lifecycle* is recorded **NOT RUN**
rather than inferred from process state:

- VM-01 onboarding and UI, VM-09 in-GUI Sharp/PTY, VM-10 module-page guidance, VM-12 SmartScreen/AV prompts.
- K5 coexistence window/tray/service isolation (COEX-01..COEX-09 in `clean-machine-plan.md`).
- C3.2 packaged port-collision modal and recovery.
- C4.2 PL-01..PL-10 packaged plugin lifecycle.
- C5.1 appearance/theme/locale/feedback/Image Compression/node-pty GUI flows.
- C5.2 per-service relocation.

Process-level facts gathered in ENV-01 must not be relabelled as GUI acceptance. A running window
title is not a rendering test, and a created data root is not a lifecycle test.

## 7. What Would Unblock Each Environment Gate

The executable procedure for every `VM-*`, `COEX-*` and `RELOC-*` row named below — preconditions,
steps, expected observation, pass criterion — is specified in
**`docs/release/qualification/clean-machine-plan.md`**. That file exists so a reviewer given an
authorized environment does not have to invent procedure; this table only names what unblocks the
environment itself.

| Gate | Exact unblocking action | Needs |
|---|---|---|
| K4 clean Windows | Enable Windows Sandbox (optional feature + reboot) or supply an existing disposable Windows 11 x64 VM | Owner authorization + admin + reboot, or an existing VM |
| VM-05..VM-08 install/upgrade/uninstall | Same environment; plus a genuine earlier EnvForge build for VM-07 | As above, plus provenance of an older artifact |
| K5 coexistence | Legitimate official FlyEnv Windows build from the verified official source, installed into the disposable environment only | Owner authorization to download and to install inside the disposable environment |
| C3.2 packaged collision | A GUI-automation or human-observed session on this host (Redis fixture and portable candidate are both already available and hash-verified) | GUI capability, or owner/human observation of the scripted steps |
| C4 packaged plugin lifecycle | An approved HTTPS registry fixture with a benign licensed plugin artifact, plus GUI capability | Owner-approved fixture hosting + TLS, plus GUI capability |
| C5 GUI/service sweep | GUI capability only; the frozen portable candidate is already available | GUI capability |

Note on C3.2 specifically: both prerequisites that §9 assumed might be missing are in fact available
here — a native Windows Redis 7.4.0 runtime (§3) and a hash-verified copy of the frozen portable
candidate. Only the GUI interaction capability is missing. This narrows the blocker from "no Redis"
to "no GUI automation", which is a materially different owner decision.

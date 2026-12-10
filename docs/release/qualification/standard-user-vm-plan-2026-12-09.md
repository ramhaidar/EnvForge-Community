# Standard-user VM — capability inventory and exact requirements (2026-12-09)

Owner authorization `STANDARD_USER_VM=YES` grants a disposable VM with a genuine standard-user account and normal UAC. This document records what the host can actually do today, measured, and what is missing. No host setting was changed and no virtualization software was installed.

## 1. Measured host capability (read-only commands only)

| Check | Result |
| --- | --- |
| Hypervisor present | `Win32_ComputerSystem.HypervisorPresent = True` |
| Container/Hyper-V compute service | `vmcompute` = Running |
| Hyper-V management service | `vmms` absent |
| Hyper-V client tools | `C:\Windows\System32\vmconnect.exe` absent |
| Windows Sandbox | `C:\Windows\System32\WindowsSandbox.exe` present, used for stages A–Z4 |
| VirtualBox | absent (`C:\Program Files\Oracle\VirtualBox\VBoxManage.exe` not found) |
| VMware Workstation | absent (`vmrun.exe` not found) |
| Windows installation media | no `.iso` under `D:\` |
| Host | Nitro AN515-55, 15.8 GB RAM, 8 logical CPUs, D: 14 GB free of 329 GB |

Consequence: the only virtualization that exists is the container/Sandbox stack. There is no way to boot a Windows installation, no way to create a second local account with a real UAC boundary, and the Sandbox account is `WDAGUtilityAccount` with `EnableLUA=0` (measured again in stage Z3 and Z4), so nothing inside a Sandbox run represents a standard user.

Turning `EnableLUA=1` on at Sandbox runtime does not help: the setting only takes effect after a restart, and a Sandbox restart discards the session, so the elevated/unfiltered token the sandbox starts with cannot be converted into a filtered one.

### 1a. Re-measured 2026-12-10 (read-only)

| Check | Result |
| --- | --- |
| Hypervisor | `HypervisorPresent = True`, VBS status 2 (running) |
| Hyper-V cmdlets | `Get-VM` not recognised; `Get-WindowsOptionalFeature -Online` refused without elevation |
| Windows Sandbox binaries | `WindowsSandbox.exe` and `WindowsSandboxClient.exe` both present |
| Host `EnableLUA` | 1 |
| Local accounts | only `FishyPasta` (administrator) is enabled; `Administrator`, `DefaultAccount`, `Guest`, `WDAGUtilityAccount` all disabled |
| Installation media | no `.iso` on `C:` or `E:` (depth 2) |
| Free space | `C:` 51.5 GB, `D:` 9.3 GB, `E:` 245.4 GB (of 1863 GB) |
| RAM | 15.8 GB total |

Consequence unchanged, and sharper: a sandbox session is still an administrator session, so it cannot represent a standard user; and no second account exists to stand in. Three approvals are needed before any VM work: an elevation step for the Hyper-V role (or authorisation to install a hypervisor), a legitimate Windows installation medium, and an elevation step to create a standard local account with UAC on. The 40 GB of guest disk fits on `E:` without freeing anything.

## 2. What a standard-user VM needs, precisely

1. **Hypervisor.** Either enable `Microsoft-Hyper-V-All` (admin + reboot of this host) or install a third-party hypervisor (elevated install). Both are privileged host operations outside the current grant.
2. **Guest media and licence.** A genuine Windows 11 x64 image: either an ISO from Microsoft's download page or Media Creation Tool; installation and activation of the guest need an entitlement that has not been established. Windows Sandbox is not a substitute because it cannot host a standard account with UAC.
3. **Disk.** A Windows 11 guest with the candidate installed, plus snapshots for the upgrade/uninstall/rollback rows, needs roughly 40 GB free. The host has 14 GB free on `D:`; free space has to be produced before a VM can be created, independently of the hypervisor decision.
4. **Guest configuration for the rows.** Local standard account (member of `Users` only, not `Administrators`), UAC at default level, SmartScreen enabled with the default reputation settings, no developer tooling (no Node.js, no Python, no Git, no Visual Studio), no prior EnvForge/FlyEnv installation, outbound HTTPS allowed.

## 3. Rows that need it (and no other environment)

| Row | Why the Sandbox cannot carry it |
| --- | --- |
| Standard-user NSIS installation | Sandbox runs as an administrator with UAC off; an elevation prompt cannot occur |
| UAC behaviour on first launch | Same |
| SmartScreen behaviour on an unsigned installer | Sandbox does not apply SmartScreen reputation to the mapped builds |
| Launch without developer dependencies | Sandbox inherits host tooling through the mapped folder and the host PATH is not representative |
| Settings and runtime-data preservation across upgrade | Needs a clean baseline machine, not a disposable session |
| Redis start/stop/port-collision recovery | Needs a stable, non-administrator service context |
| Interactive node-pty, native window manager, Sharp compression | Independently executable elsewhere, but not as a standard user |
| Official FlyEnv coexistence and independent uninstallation | Already PASS in stages Z and Z2 as administrator; the standard-user variant remains open |

## 4. What is already covered without a VM (do not re-run)

- Administrator install, upgrade, uninstall and coexistence: stages A–Z2 (Sandbox, administrator).
- Uninstall independence in both orders: stages Z and Z2.
- Packaged plugin source-status behaviour: stages Z3 and Z4 on the eighteenth candidate.
- Portable execution: portable executable launched from `win-unpacked` in Sandbox stages.

## 5. Decision needed

One decision unblocks the whole group: whether the host may take a hypervisor (Hyper-V role with its reboot, or an elevated third-party install) plus the guest media, and whether disk space may be freed on `D:`. Until that is granted, every row in §3 stays BLOCKED — not NOT RUN — because the prerequisite environment does not exist.

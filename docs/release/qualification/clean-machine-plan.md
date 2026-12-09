# Clean-Machine and Coexistence Test Plan

Date: 2026-12-08 (UTC)
Gates: **K4** (clean Windows) · **K5** (official/community coexistence) · per-service relocation
Status of every row in this document: **NOT RUN** — see `environment-qualification.md` §2 for the
facility-by-facility proof that no disposable environment exists on the qualification host.

This file exists so that a reviewer who *is* given an authorized VM or Sandbox can execute K4, K5 and
relocation without inventing procedure. Every row states its preconditions, steps, expected
observation and pass criterion. No row has a result here; results go into
`environment-qualification.md` when the environment exists.

---

## 1. Environment Provisioning

Either route is acceptable; record which was used.

| Route | Requirement | Notes |
|---|---|---|
| Windows Sandbox | Optional feature `Containers-DisposableClientVM` enabled, reboot, admin | Reverts on shutdown. Persistence checks must happen **inside one session**, or across approved snapshots. Do not claim Sandbox persistence across resets. |
| Disposable VM | Windows 11 x64, snapshot taken before any test | Preferred when an upgrade test across restarts is needed. |

### 1.1 Baseline record before any test

Capture and record: OS build and edition; installed software list; whether VC++ redistributables are
present; session privilege level (must be an ordinary user where possible); network state;
SmartScreen/Defender state (record only — never disable protections); and the **absence/presence** of
Node, Git, Go, developer dependencies, Docker, Redis and FlyEnv.

A scrubbed `PATH` on a developer machine is **not** a clean machine and must never be recorded as one.

### 1.2 Transfer protocol

1. Move only the hash-verified frozen candidates and legitimate disposable fixtures, through an
   approved channel (read-only share plus local writable scratch is preferred).
2. Recompute `Get-FileHash` **inside** the environment and compare to
   `424a60a3…` (setup) / `02e007b3…` (portable). A mismatch voids the run.
3. Transfer no production settings, no real site definitions, no secrets, no plugin tokens.
4. Prefer VM-local writable copies over host filesystem writes.

---

## 2. VM-01 .. VM-12 — Clean-Machine Lifecycle

Each row: **ID · precondition · steps · expected observation · pass criterion**.

| ID | Precondition | Steps | Expected observation | Pass criterion |
|---|---|---|---|---|
| **VM-01** Portable launch as ordinary user | Environment per §1; portable hash verified; no EnvForge process running | Launch the portable exe from a scratch directory. Note elapsed time to first window. | Main window opens; title reads `EnvForge Community`; onboarding renders; no missing-dependency dialog or crash; no console error window. | Window usable within a recorded time; zero dependency errors; log contains no fatal entry. |
| **VM-02** Adjacent data root | VM-01 running | Enumerate the extraction directory and the data root. Snapshot `%APPDATA%` and `%LOCALAPPDATA%` before/after. | `EnvForge-Community-Data` appears beside the executable. No writes into any pre-existing official or installed app data root. | Data root is adjacent; zero files created/modified under `%APPDATA%\FlyEnv*`, `%APPDATA%\envforge-community`, or an installed app root. |
| **VM-03** Portable restart | VM-01 done; set a distinguishing marker in Settings (theme **and** a non-default locale) | Full close (confirm no owned process remains by PID), relaunch from the same path. | Both markers survive; shutdown is clean; no orphaned child process. | Markers restored; owned PID count reaches zero on close; relaunch does not recover from a crash log. |
| **VM-04** Portable replace/move | VM-03 done; application fully stopped | Move the **whole** stopped directory (include spaces and, if available, a Unicode path; on another NTFS volume if present). Relaunch. | Application starts from the new path; markers survive; runtime-specific paths that are intentionally external stay external and are not rewritten. | Starts, markers intact, no stale absolute path in generated config/log/PID files; intentional external paths unchanged. |
| **VM-05** Installed setup, interactive | Setup hash verified; no prior EnvForge install | Run the installer normally. Record the wizard pages, install path, publisher metadata shown. | NSIS wizard completes; install path as chosen; publisher shows `EnvForge Community contributors`; unsigned status honestly presented, no publisher authentication implied. | Exit 0; files present at the chosen path; launch works; shortcuts and HKCU uninstall entry created; no surprise elevation. |
| **VM-06** Installed setup, silent | Setup hash verified; no prior install | `Start-Process <setup>.exe -ArgumentList '/S','/D=<test-path>' -Wait` — **`/D` last, unquoted**, no spaces-in-quotes trickery; use a path without spaces for the silent run. Record exit code. | No wizard; silent install into `<test-path>`; no elevation prompt. | Exit 0; expected files at `<test-path>`; HKCU uninstall entry present with the exact test identity and path. |
| **VM-07** Upgrade | A **genuinely different, provenance-known earlier EnvForge build** (not the same artifact) and the frozen candidate | Seed disposable settings, sites and startup groups in the earlier build; run it once; then install the candidate over it. | Version increases to 4.21.1; seeded sites/settings/groups persist and remain usable; no data loss. | Seeded content verifiably present and usable after upgrade; uninstall record updated to 4.21.1. If no earlier build is available, record **NOT RUN** — reinstalling the same artifact is a same-version reinstall, not an upgrade. |
| **VM-08** Uninstall, interactive and silent | VM-05 or VM-07 install present | Read the registered `UninstallString` and `QuietUninstallString` for the exact test identity and exact install path. Parse them safely (split into executable + args); **never** pass a registry string to `Invoke-Expression`. For silent: run the parsed `QuietUninstallString` (expected shape `… "Uninstall EnvForge.exe" /S /currentuser`). | Interactive: wizard completes. Silent: no wizard. Both exit 0. | Install directory removed; HKCU key removed; shortcuts removed; user data retained per policy; no other edition's files touched. Never use a wildcard uninstall, and never uninstall a real user installation. |
| **VM-09** Bundled native components | VM-05 or VM-06 install | In the packaged GUI: compress one PNG via Image Compression; open a real interactive terminal and send a harmless command or interactive input. | Compression produces a decodable output; original file hash unchanged. PTY echoes real shell output and exits cleanly. | Both work with **no developer dependency** present in the environment (no system Node, no build toolchain); no orphaned PTY child. |
| **VM-10** Missing runtime state | Clean environment with no runtimes installed | Open the module pages for the runtimes that are absent (Redis, Nginx, PHP, MySQL, etc.). | Pages open; guidance explains the runtime is not installed; nothing crashes; no automatic unrelated runtime installation occurs. | Pages render usable guidance; zero automatic installs; no unhandled error surfaced to the user. |
| **VM-11** Helper operation | Disposable VM only | Trigger the operation that needs the helper (the elevated-scope action). Observe the elevation prompt. Then cancel once and repeat allowing it. | Prompt is honest about scope; cancel fails cleanly with no partial privileged state; allow performs the documented operation. | Cancel leaves no privileged change; allow performs exactly the documented change; no privileged residue remains on the host. |
| **VM-12** Security prompts | SmartScreen/Defender left at default | Execute the setup and the portable exe. Record the actual prompt text and signature status. | Prompt (if any) reflects an unsigned publisher; no publisher authentication is implied by the packet. | Behaviour recorded factually. **No bypass instructions, no disabling of protections, and no claim that a checksum authenticates the publisher.** |

### 2.1 Cleanup for §2

Gracefully stop only owned processes (identify by PID, executable, creation time — not by image name).
Preserve evidence. Revert or discard the VM snapshot. Leave no privileged change on the host, and no
hosts/firewall/trust-store modification outside the disposable environment.

---

## 3. COEX-01 .. COEX-09 — Official/Community Coexistence (K5)

Precondition for all rows: a **legitimate** official FlyEnv Windows build, obtained from the verified
official source, hash- and (if present) signature-recorded, installed **only inside the disposable
environment**. A cracked binary is not an option. Do not remove or bypass official local restrictions,
do not change the official app's activation state, and do not access paid services without
authorization. Coexistence testing does not require an activated licence unless a specifically
legitimately available feature does.

| ID | Precondition | Steps | Expected observation | Pass criterion |
|---|---|---|---|---|
| **COEX-01** Official baseline | Legitimate official build available | Record exact source, version, hash, signature presence, install root, data root, observed app identity. Launch once. Snapshot settings/logs/hosts markers/plugin dirs/owned processes using disposable data only. | Official app runs; identity distinct from community. | Baseline recorded with hashes; no secret contents captured. |
| **COEX-02** Launch order A→B | COEX-01 | Start official first, then EnvForge Community (installed + portable). | Both windows/tray icons coexist; neither replaces the other. | Both usable simultaneously; distinct window titles. |
| **COEX-03** Launch order B→A | Reverse the order | Start community first, then official. | Same as COEX-02. | Both usable; single-instance behaviour does not conflate editions. |
| **COEX-04** Two community portables | Frozen portable candidate | Run two portable copies from different directories with different data roots. | Each keeps its own data root; no cross-reads. | Two independent data roots; no shared state files. |
| **COEX-05** Path separation | COEX-02 or 03 | Enumerate `userData`, `sessionData`, runtime, log and plugin paths for each edition. | Paths are distinct per edition. | Zero path collisions; no edition reads the other's data root. |
| **COEX-06** Service isolation | Both editions running; a disposable owned service is startable in each | Start a disposable service in each, using a different configured port per service. Identify processes by PID + executable + creation time + command line/config path. Stop one. | The stopped edition's service ends; the other keeps running and responding. | Other edition's service still answers; processes distinguished by identity, not name. |
| **COEX-07** Shutdown/uninstall isolation | COEX-06 | Close one edition; then uninstall it (disposable install only). | The other edition's files, registry keys, service processes and hosts markers are untouched. | Other edition fully intact; identical before/after inventory. |
| **COEX-08** Restart comparison | COEX-07 | Restart both; compare exact settings markers and recorded file hashes. | Settings unchanged; data roots remain isolated. | Marker values and hashes match the pre-restart record. |
| **COEX-09** Observable network isolation | Both running | Observe ordinary traffic behaviour (update/telemetry paths) **without** making unauthorized calls and without enabling any updater. | No unexplained outbound call attributable to the community build. | Recorded observation only. Distinguish observed behaviour from a static assumption; do not assert isolation from code reading alone. |

Real hosts edits are prohibited on the host machine — test only approved VM entries.

Evidence for every row: screenshots, logs, before/after file inventory keyed by exact path.
Existing two-EnvForge isolation evidence is **not** official/community coexistence evidence; do not
relabel `docs/release/isolation-proxy-report.md` as a K5 pass.

---

## 4. RELOC-01 .. RELOC-0n — Per-Service Relocation

For each supported native Windows runtime actually installed in the disposable environment
(Nginx, Apache, Caddy, FrankenPHP, PHP, MySQL, MariaDB, PostgreSQL, MongoDB, Redis), map to matrix
row `4.6`.

| Step | Action | Expected | Pass criterion |
|---|---|---|---|
| 1 | Create a disposable data root, config, logs, PID file and an unused port. Record original managed paths and any intentionally external paths. | Isolated fixture | All paths recorded |
| 2 | Start the service; perform a meaningful local operation (HTTP response / DB read-write / runtime version check) | Service responds locally | Real operation succeeds |
| 3 | Persist a disposable value or project; stop cleanly; close EnvForge | Data written; no owned process left | Owned PID count zero |
| 4 | Move the whole portable directory (spaces/Unicode if safe; another NTFS volume if available) | Directory moves | Move completes |
| 5 | Relaunch; inspect generated config/log/data/PID paths for stale absolute references; start the service; verify the persisted value/project | Paths rebased; data survives | No stale path; persisted data readable |
| 6 | Confirm intentionally external paths were not rewritten and unrelated services untouched | External paths unchanged | No unexpected rewrite |
| 7 | Record success or the specific defect; clean up owned fixtures only | — | Cleanup verified |

Redis-only success does not generalise. Do not claim universal transparent portability from a single
service, and do not add a new relocation architecture unless a reproducible defect is demonstrated and
the owner authorizes an engineering change.

---

## 5. Mapping to Gates and Matrix Rows

| Plan rows | Gate | Matrix row(s) |
|---|---|---|
| VM-01..VM-04 | K4 (portable half) | `4.1`, `4.2` |
| VM-05..VM-08 | K4 (installed half) | `4.1-b`, `4.6` (upgrade/uninstall) |
| VM-09 | K4 (bundled natives) | `4.7` |
| VM-10..VM-12 | K4 (guidance, helper, security prompts) | `4.5`, `4.9`-adjacent |
| COEX-01..COEX-09 | K5 | K5 blocking row |
| RELOC-01..n | relocation | `4.6` |

## 6. Developer-host pre-observations, 2026-12-09 — none of these is a row

The packaged sweep in `packaged-gui-seventeenth.md` ran on the developer host against the seventeenth portable. It gives the VM run a known-good baseline and nothing more. Rows it touches but does **not** satisfy:

| Row | What the developer host already saw | What the clean environment must still prove |
|---|---|---|
| VM-01 portable launch | Window titled `EnvForge Community`, first-run chooser rendered, no error dialog, 7 processes under the launcher | Same under a fresh OS profile with no developer tooling, no prior caches, record time-to-first-window |
| VM-02 adjacent data root | `EnvForge-Community-Data` beside the executable; `%APPDATA%\envforge-community` last written 2026-12-08, before this run | Before/after inventory of `%APPDATA%` and `%LOCALAPPDATA%` on a machine where an official build may also exist |
| VM-03 portable restart | not attempted; shutdown after a single session was clean, 0 remaining PIDs | Markers surviving a real close/relaunch cycle |
| VM-10 module-page guidance | Redis Service/Version/Configuration/Log, the Tools grid and About rendered with real text | Same on a machine with no managed runtimes installed at all, where empty-state guidance is the thing under test |
| VM-12 security prompts | not attempted — the binary was launched from a scratch directory by a standard user | SmartScreen/Defender behaviour at default settings, recorded factually |

Consequences to carry into the VM run: the packaged image-add path produced an anomaly on the developer host (G-08) that must be reproduced there before it is characterised, and Redis Start/Stop plus the occupied-port modal cannot be exercised at all until a managed Redis library exists in the environment (the Version tab offers only network `Install`).

---

## 7. What this plan cannot do

It cannot substitute for the environment. Every row above requires either Sandbox or a disposable VM,
and COEX rows additionally require an authorized legitimate official build. Until both exist, the
correct recorded state is **NOT RUN / BLOCKED**, which is what this packet reports.

No row here may be marked PASS from a developer host, from a scrubbed `PATH`, from a same-version
reinstall described as an upgrade, from two community instances described as coexistence, or from
code reading.

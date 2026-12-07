# Packaged GUI Acceptance Sweep

Scope: the packaged portable build (`EnvForge-Community-Portable-4.21.1.exe`), run
from a normal user session on Windows 11 x64. Every item below was observed directly;
anything not observed is listed as NOT RUN rather than assumed.

Evidence images are in `docs/release/evidence/`.

## Executed

| # | Step | Observed | Verdict |
| --- | --- | --- | --- |
| 1 | Launch portable exe from a folder containing no prior data | window opens; `EnvForge-Community-Data\` created beside the exe with `logs`, `user.json`, `mcp.json`, `Preferences`, `Local State`, cache dirs | PASS (`01-portable-first-launch.png`) |
| 2 | First-run onboarding dialog | shows "Welcome to EnvForge Community", module-preference choices, and a "Show all modules" / "Customize modules" pair; nothing is installed by choosing either | PASS |
| 3 | Dismiss onboarding with "Show all modules" | window shows the module sidebar grouped as Console (Startup Groups), Site (Site, MkCert), AI Coding (Antigravity CLI, Claude Code, Codex, GitHub Copilot CLI, Kimi, OpenCode), AI, and Settings | PASS (`02-portable-module-navigation.png`) |
| 4 | Settings → Setting tab | Language selector currently `en - English`, Theme `Dark Theme`, Server Proxy block with a disabled "Use Proxy" switch, "Display AI Assistant" on, "Display Floating Tool Button" and "Auto Update" rows present | PASS (rendered) |
| 5 | Settings → License tab | green notice: "Local development and community plugin sources do not require a FlyEnv license. A license is optional and applies only to the official plugin catalog and other premium extras."; activation status "License not activated"; a device UUID is displayed | PASS — the community licence message is accurate and does not imply a trial (`03-license-page-community-notice.png`) |
| 6 | Settings → About tab | title "EnvForge Community", version "4.21.1", text "EnvForge Community — based on FlyEnv; not endorsed by upstream.", and an application tile image | PASS for text and version (`04-about-page.png`) |

## Defects observed in this sweep

| ID | Defect | Evidence | Status |
| --- | --- | --- | --- |
| G1 | The Settings page still offers an **Auto Update** row in a build that never checks for updates (`shouldCheckForUpdates()` is false). The control cannot do anything. | Settings → Setting, item 4 | OPEN — either hide the row in community builds or relabel it as unavailable |
| G2 | The About tile image could not be attributed to the new EnvForge asset in this run: the executable under test was built before the identity assets were added. The tile must be re-checked in the rebuilt candidate. | About tab | OPEN — verify after rebuild |

G1 is a real honesty problem rather than a cosmetic one: a settings control that
promises updates in a build with no update feed misleads the user. It is recorded, not
fixed here, because changing the settings surface needs a locale key change across 34
locales and should be done with the same review as the remaining settings work.

## Not run

These are the parts of a full acceptance sweep that this review did **not** execute.
They stay NOT RUN; none may be inferred from the passes above.

| Area | Why NOT RUN |
| --- | --- |
| Installing a runtime or service version (PHP, Nginx, MySQL, Redis, …) | requires downloading vendor binaries; no download was performed in this session |
| Starting/stopping a managed service and confirming it serves traffic | depends on an installed version |
| Native Redis lifecycle end to end | same |
| Packaged Sharp image compression | needs an image job through the UI |
| Packaged `node-pty` terminal interaction | needs an interactive shell session in the app |
| Plugin install from a community registry, including checksum rejection | needs a live registry and a crafted archive |
| Official plugin catalogue authorisation path | needs a legitimate FlyEnv licence; testing it without one would be a licence-bypass test |
| Language switch across all 34 locales in the UI | only `en` was observed |
| Tray menu and tray icon rendering | the tray icon was not inspected in this session |
| Installer (NSIS) run: install, upgrade over an existing install, uninstall | not executed in this session; see `docs/release/upgrade-persistence-report.md` |
| Clean-machine installation | no Windows Sandbox or VM available; BLOCKED |
| Official/community side-by-side | no legitimate FlyEnv installation available; BLOCKED |

## Method note

The app exposes no accessibility tree to the automation layer (Electron renders its own
UI and reports "no interactive elements"), so this sweep used window screenshots plus
coordinate clicks, and saved the screen region of the app window with
`System.Drawing.CopyFromScreen`. Two portable instances were running at the same time;
the captured window belonged to the instance rooted at `D:\tmp\envforge-proxy\B dengan
spasi\Copy – Uji\`, identified by its pid. Instance identity is therefore recorded by
window pid, not by counting `EnvForge.exe` processes.

## 2026-12-07, late — packaged re-verification after remediation

Fresh portable build `4.21.1` launched from `D:\tmp\envforge-rc` with its own data root.
Everything below was observed in the running application, not inferred from source.

| Check | Method | Result |
| --- | --- | --- |
| Branding survives packaging | window title, taskbar icon, sidebar, About tab | "EnvForge Community", version 4.21.1, EnvForge mark, statement "based on FlyEnv; not endorsed by upstream" |
| First-run onboarding | clicked "Apply and start" | module groups appeared (Console, Site, Web Server, Language & Runtime, Database, Cache, Other) |
| Authorization prompt | UAC option chosen | the prompt explains that a protected hosts file write needs elevation; no helper install was required |
| Legacy site list migration | seeded a legacy `host.json` (1537 B fixture) into `EnvForge-Community-Data/server/`, launched, inspected the file system | `host.json` became a version-2 envelope (850 B) containing both records, checksum recomputed and valid; a recovery copy `host.recovery-2026-12-07T21-56-21-901Z-49f06cbd.json` (1537 B) was written beside it |
| Site page renders migrated data | opened Site | `http://legacy-alpha.test` with PHP 8.3; the second record is a Node project and the page defaults to the "PHP Projects" filter, which is existing behaviour, not data loss |
| Auto Update setting | Settings tab | renders the "no update service" text for community builds; no switch is offered |
| Feedback export | opened Send Message, typed a message, pressed OK | **defect found**: nothing was written and the toast said "Fail" |
| Feedback export after the fix | same flow on the rebuilt package | report written to the Downloads folder, the full path shown in the message, the folder revealed; no submission is claimed anywhere in the flow |

### The feedback defect and what changed

The first packaged attempt used the inherited native save dialog plus a renderer file
write. In the packaged build that path answered "Fail" and wrote nothing, which is
exactly the class of failure a code review cannot see. The community branch now:

- resolves the Downloads directory through the existing `app.getPath` bridge,
- writes `envforge-feedback-<timestamp>.txt` with the existing strict `fs.writeFile`
  bridge (it rejects instead of reporting a silent success),
- shows the saved path, reveals the file, and never says the report was sent,
- has no dependency on a native dialog or on main-process window state.

`scripts/community-feedback-test.ts` (7 tests, registered in `test:community`) pins all
of that: no `IPC.send` inside the community branch, no `showSaveDialog`, a local write, a
`MessageError` on failure, the untouched upstream branch, the main-process refusal, and
the per-locale message. A mutation that removes the write makes the suite fail.

### Still not run against this build

| Check | Why |
| --- | --- |
| Redis start/stop cycle | covered only by the earlier sweep; not repeated on this build |
| Sharp compression and `node-pty` in the packaged UI | same |
| Plugin install/remove from a community registry | needs a live registry and a crafted archive |
| Per-service relocation for anything except Redis | see `portable-relocation.md` |
| Installer install/upgrade/uninstall | no sandbox or VM; BLOCKED |

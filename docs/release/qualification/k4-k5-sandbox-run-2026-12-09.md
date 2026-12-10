# In-sandbox K4 and K5 run — 2026-12-09

Disposable Windows Sandbox on the developer host, driven by a `.wsb` `LogonCommand` script. Host filesystems are mapped read-only (candidate) and read-write (fixture), so nothing in the sandbox touches the archived originals.

## Environment actually used

| Property | Value |
|---|---|
| VM | `Microsoft Corporation / Virtual Machine`, machine name `4944E97D-32E8-4` |
| OS | Windows 11 Enterprise LTSC, `10.0.26100` (build 26100.1591) |
| RAM | 8,588,824,576 bytes (`.wsb` MemoryInMB 8192) |
| Processors | 8 logical |
| Hypervisor | `HypervisorPresent = True` |
| Account | `WDAGUtilityAccount`, in Administrators |
| UAC | `EnableLUA = 0` — elevation prompts do not exist in the sandbox |
| Persistence | none; the VM is discarded on close |

Two consequences follow and must not be argued away later: a row about **UAC or SmartScreen prompts cannot be produced here**, and the sandbox is **not** a non-admin Windows client.

## Evidence integrity inside the VM

Computed inside the sandbox from the mapped, read-only candidate directory:

| File | SHA-256 |
|---|---|
| `EnvForge-Community-Setup-4.21.1.exe` | `31be3e338c0ddebd49b06e690f51236fdcd95dedd5e4b7afbc683278e73393e2` |
| `EnvForge-Community-Portable-4.21.1.exe` | `9c81e731f3cc47a54851a0dd36f580ec3f0c19b0c7864c47343ea48d1e68a27d` |
| `EnvForge-Community-libvips-8.18.7-source.tar.gz` | `cfc2df6713ce205e7e9087c2d504830fac0e661432be7654ec8b4f842f4725cf` |
| `EnvForge-Community-native-source-8.18.7.tar.gz` | `5ee9d8cc41b9db80be6ed7f5fc11f6209fb7fd4beab3de558356a84c97f57703` |
| `SHA256SUMS.txt` | `37ffeed1a645270028b0e939b5d1366dcf64bf3e4d81c3165428ae18114c63fe` |
| `.envforge-build-output` | `ba90b49da9d87411df923bb5127703db3862e27ea9a192020bb78e1453f60c70` |
| `builder-debug.yml` | `a8a407408137c8b8fff73c1ddc13ee0e68e5c3c966b2206340af5d4887f2d747` |

The setup, portable and libvips hashes match the recorded seventeenth-candidate values. The native-source archive is now hashed from a second, independent location.

## K4 — installer and lifecycle rows that actually ran

| Row | Observation | Verdict |
|---|---|---|
| Silent NSIS install | `Start-Process Setup /S` exit 0 | PASS |
| Install location | `%LOCALAPPDATA%\Programs\EnvForge` (not `envforge-community`, not `Program Files`) | PASS |
| Uninstall record | HKCU `EnvForge Community 4.21.1`, version `4.21.1`, empty InstallLocation field | PASS with a defect note: the record carries no install path |
| Shortcuts | Desktop `EnvForge Community.lnk`; Start Menu `EnvForge Community.lnk` | PASS |
| Updater directory | `%APPDATA%\flyenv-updater` created on install | OBSERVATION: an updater path still carries the upstream product name |
| Launch | process alive at 30 s and 45 s; three screenshots captured (`installed-first-run.png`, `installed-second.png`, `installed-closed.png`) | PASS |
| Window close | window closes, then 0 app processes remain | PASS |
| Data root after install | `%APPDATA%\EnvForge-Community`, `%LOCALAPPDATA%\EnvForge-Community-Data` | PASS |
| Silent uninstall | `Uninstall EnvForge.exe /S` exit 0 | PASS |
| Leftovers after uninstall | `%LOCALAPPDATA%\Programs\EnvForge-Community-Data` remains; `%APPDATA%\flyenv-updater` removed | OBSERVATION: the data directory survives uninstall by design or omission, and that is not documented in the acceptance matrix |
| Portable first run | not executed | NOT RUN |
| Upgrade over an earlier version | not executed | NOT RUN |
| Non-admin user | impossible in this environment | NOT RUN |
| Redis start/stop, sharp operations, node-pty, `@xpf0000/node-window-manager` | not executed | NOT RUN |
| UAC / SmartScreen prompts | impossible with `EnableLUA = 0` and an unsigned mapped binary | NOT RUN |

## Fixture origin inside the sandbox

`certutil -addstore -f Root fixture.cer` succeeded and printed `Certificate "127.0.0.1" added to store`. The user-store variant (`certutil -user -addstore`) **hung** and was stopped at a 60 s bound; it is not needed, since the machine store is enough.

Then, over HTTPS from the same VM:

| URL | Result |
|---|---|
| `https://localhost:8443/registry.json` | 200, 791 bytes |
| `https://localhost:8443/EnvForge-Qualification-Fixture-1.0.0.flyenv-plugin` | 200, 2840 bytes (matches the recorded artifact hash) |
| `https://127.0.0.1:8443/registry.json` | trust failure — the certificate carries `DNS:localhost` only |

That last row is the transport behaving correctly, not a defect: the app must reach the fixture by the name the certificate covers.

## K5 — coexistence with the official build

Official channel only, the upstream GitHub releases API:

- release `v4.21.2`, published `2026-12-07T15:57:30Z`
- asset `FlyEnv-Setup-4.21.2.exe`, 157,099,648 bytes
- SHA-256 `bfe35bc524b27dc736734d399b23a00208ad1fee5f6430667f5a2e927d9de050`, identical to the digest the release API publishes

| Aspect | EnvForge Community 4.21.1 | FlyEnv 4.21.2 | Outcome |
|---|---|---|---|
| Install directory | `%LOCALAPPDATA%\Programs\EnvForge` | `%LOCALAPPDATA%\Programs\FlyEnv` | distinct |
| Uninstall record | `EnvForge Community 4.21.1` | `FlyEnv 4.21.2` | distinct |
| Desktop shortcut | `EnvForge Community.lnk` | `FlyEnv.lnk` | distinct |
| Start Menu entry | `EnvForge Community.lnk` | `FlyEnv.lnk` | distinct |
| Roaming data | `%APPDATA%\EnvForge-Community` | `%APPDATA%\FlyEnv` | distinct |
| Local data | `%LOCALAPPDATA%\EnvForge-Community-Data` | `%LOCALAPPDATA%\FlyEnv-Data` | distinct |
| Autostart Run entries | none | none | none created by either |
| Protocol handlers in HKCU\Classes | none | none | none registered |

Both applications ran at the same time: the official build with 13 processes (its Electron tree), ours reported alive through its process handle, and the screenshot `coexist-both-running.png` was captured while both were up. **One measurement gap to state plainly:** the script's process-name filter used `*nforge*`, which does not match `EnvForge`, so our own processes never appear in the process table it printed. The "alive" claim rests on the process handle, not on that table. Closing both left 0 app processes.

Not executed here: uninstalling one and proving the other is unaffected, and both apps managing the same service (for example Redis) on the same port.

## Portable first run

Copied first to a writable directory (`C:\qual\portable`), because the mapped candidate folder is read-only and a portable writes its data root beside itself. Copied hash `9c81e731…` identical.

| Observation | Result |
|---|---|
| Launcher process | `EnvForge-Community-Portable-4.21.1` started, alive after 30 s |
| Extraction | `%TEMP%\EnvForge-Community-Portable-4.21.1` created before launch |
| Application processes | 13 × `EnvForge` running from a path under `%APPDATA%` while the launcher stayed alive |
| Portable data root | `EnvForge-Community-Data` created beside the exe |
| Portable exe size | 155,171,251 bytes, matching the recorded candidate |

Two things this run does **not** establish, and neither may be recorded as a defect:

1. **Shutdown.** The close step killed the *launcher* process, so 6 `EnvForge` processes were still alive 5 s later. That is a harness target mistake — the window belonged to a child process — not evidence about the product. The installed build, closed through its own process handle, did reach 0 processes.
2. **Temp cleanup.** `%TEMP%\EnvForge-Community-Portable-4.21.1` was still present after that kill, which says nothing about behaviour after a normal window close.

What the run does establish is the portable's shape: a self-extracting launcher that stages the real application under `%APPDATA%` and keeps its data root beside the exe.

## Native addons, loaded by the shipped runtime

`ELECTRON_RUN_AS_NODE=1` turns the installed `EnvForge.exe` into a Node host with the application's own ABI, and each `.node` under `resources\app.asar.unpacked` was required through it. Runtime reported: Electron `39.8.10`, Node `22.22.1`, modules `140`, NAPI `10` — the pinned Electron is what actually ships.

| Addon | Result |
|---|---|
| `@img\sharp-win32-x64\lib\sharp-win32-x64-0.35.5.node` | **OK**, 309 ms, exports `metadata, pipeline, cache, concurrency, counters, simd` |
| `node-pty\prebuilds\win32-x64\conpty.node` | **OK**, 10 ms, exports `startProcess, connect, resize, clear, kill` |
| `node-pty\prebuilds\win32-x64\conpty_console_list.node` | **OK**, 8 ms |
| `fs-native-extensions\prebuilds\win32-x64\fs-native-extensions.node` | **OK**, 7 ms |
| 9 × `fs-native-extensions` prebuilds for other platforms | **FAIL** `ERR_DLOPEN_FAILED`: "not a valid Win32 application" |

Native DLLs present beside sharp, so libvips resolves from the package rather than from the system: `libvips-42.dll`, `libvips-cpp-8.18.7.dll`; plus `node-pty\prebuilds\win32-x64\conpty\conpty.dll` and a bundled `third_party\conpty\1.25.260303002\win10-x64\conpty.dll`.

**Packaging finding, not a runtime failure.** Nine of the thirteen shipped addons belong to Android, macOS, Linux and Windows-arm64. They cannot load on this platform, so the FAIL lines are expected — the finding is that a Windows x64 installer carries them at all. That is dead weight in the artifact and, for the distribution questions in `k2-distribution-formats.md`, more foreign-platform binaries inside the redistributed package.

**Not found:** no addon for `@xpf0000/node-window-manager` appears among the unpacked files, so its behaviour is untested rather than passing.

## Plugin lifecycle — source persists, catalogue request never reaches the fixture

Correction first: an earlier version of this section claimed the added source was not persisted and named `<runpath>/server/plugins.json` as the state path. Both were wrong. `pluginsRoot = join(dirname(global.Server.BaseDir!), 'plugins')` and `statePath = join(dirname(this.pluginsRoot), 'plugins.json')` with `global.Server.BaseDir = join(runpath, 'server')` resolve to `<runpath>/plugins.json` and `<runpath>/plugins/`. For the installed community build the runpath is `%LOCALAPPDATA%\Programs\EnvForge-Community-Data`, which exists before any plugin activity and carries `mcp\flyenv-mcp-stdio.mjs`.

What the packaged build actually did (stage P, `report-p.txt`):

| Step | Result |
|---|---|
| Add `https://localhost:8443/registry.json` in Sources | row appears; `plugins.json` is written afterwards |
| `plugins.json` content | `{ "version": 2, "plugins": {}, "sources": [ "https://localhost:8443/registry.json" ] }` |
| `application:plugin-sources` IPC | `{"code":0,"data":[{"url":"https://localhost:8443/registry.json","official":false}]}` |
| `application:plugin-installed` IPC | `{"code":0,"data":[]}` |
| `application:plugin-market-list` IPC | `code 0`, 13 entries, every one `official:true` from `https://oss.macphpstudy.com/plugins/registry.json` |
| Fixture access log during all of the above | only the PowerShell probe `GET /registry.json`; no request from the app |

The label is therefore cosmetic: `src/render/components/Setup/Plugins/index.vue:426-444` renders the green dot and `setup.pluginsSourceConnected` for every listed source, with no health or reachability data behind it. "Connected" describes configuration, not a verified connection.

So the state layer works, the official catalogue loads live over the network, and only the third-party entry is missing. The blocking layer is now measured rather than guessed (stage U/W, `main-trace.log`, `main-trace-w.log`): with the main process under the Node inspector and `node:http`/`node:https` wrapped, one `application:plugin-market-list` produced

```
REQ https  -> RES https :: 200          (official registry)
REQ https  -> RES https :: 200
REQ https  -> ERR https :: UNABLE_TO_VERIFY_LEAF_SIGNATURE unable to verify the first certificate
REQ https  -> RES https :: 200
REQ https  -> ERR https :: UNABLE_TO_VERIFY_LEAF_SIGNATURE unable to verify the first certificate
```

So the third-party fetch **is** attempted, through the production Axios path, and it is rejected by certificate verification: the handshake fails, the fixture server never sees a request, and the catalogue loop treats the source as unavailable. Nothing between persistence, URL policy, proxy selection and the Axios transport is broken. `NODE_EXTRA_CA_CERTS` pointed at the fixture CA, visible to the main process, changes nothing (stage V/W), and the Windows Root store addition in the VM does not reach it either — Electron's Node TLS uses BoringSSL and its own trust bundle, so a private fixture CA is not trusted without either a build-level CA injection or disabling verification, and disabling verification is out of bounds for this qualification.

Axes checked one by one:

| Axis | Result |
|---|---|
| Saved state / `listSources()` | PASS — `plugins.json` holds the URL, IPC returns it |
| URL policy (`validateFetchUrl`) | PASS — any `https:` URL allowed, loopback not blocked |
| Proxy selection | PASS — no proxy env vars, `netsh winhttp show proxy` = direct |
| Axios transport in the app's own runtime | PASS — requests issued, official registry returns 200 |
| Trust chain for the fixture CA | **FAIL** — `UNABLE_TO_VERIFY_LEAF_SIGNATURE` |
| HTTP status, JSON schema, platform filter, `apiVersion`, refresh race | NOT REACHED — the fetch never completes |
| Official catalogue (control) | PASS — 13 entries from `https://oss.macphpstudy.com/plugins/registry.json` |

Consequence for the ledger: the fixture cannot be made trusted through the app's TLS stack under the current rules, so PL-01..PL-10 stay NOT RUN with a precise prerequisite — a registry served over a chain Electron already trusts. The source-status label is a separate, real UI defect described above.

The absence of a `[PluginManager] registry unavailable` line in `logs/main.log` is **not** evidence that no fetch was attempted: that file only receives the app's own logger, and `listCatalog` warns through `console.warn`. In the instrumented runs that warning did not appear either even though the requests failed, so a failed third-party source is silent in every sink the app keeps — which is why the UI showed nothing but an empty list.

## Redis — the module page opens, but there is nothing to start yet

With the renderer drivable, `Redis` in the sidebar opens the module at `Service | Version | Configuration | Log`, and the version table lists `Redis-8.12.2 … Redis-7.0.15`, each with an **Install** action. No runtime is installed in a fresh VM, so Start never exists and port 6379 stays closed (`listening on 6379: 0`), and no `redis-server` process exists. Those zeros are the expected state of an empty install, not a failed start.

So the Redis start/stop row needs an actual Redis install first, which downloads a runtime into the disposable VM. That was not attempted here; the row stays NOT RUN.

## Where this leaves the gates

K5's core question — can the two products be installed and run on one Windows machine without colliding — is answered yes for install paths, records, shortcuts, data roots, autostart and protocol handlers. Independence on uninstall is now also answered, in both orders (`FINAL-REPORT.md` §0.15.3):

| Order | Action | Observed |
|---|---|---|
| Z | install both, uninstall Community | Community install directory removed; official directory, `FlyEnv.exe`, record `FlyEnv 4.21.2`, both shortcuts and data sentinel intact; official relaunch alive 25 s with 13 owned processes |
| Z2 | install both, uninstall Official | Official directory, executable and record removed; Community directory, `EnvForge.exe`, record `EnvForge Community 4.21.1`, shortcuts and sentinels intact; Community relaunch alive 30 s with 7 owned processes |

Both products leave their own data roots behind on their own uninstall; the official updater cache disappeared with the official product in Z2 and was present in Z where that product stayed installed. The Community installer still creates neither `flyenv-updater` nor `envforge-updater` (stage Y).

K4 is **partially** observed: install, layout, shortcuts, launch/close, uninstall, leftovers, the portable's launch shape and the native-addon loads have recorded results; upgrade (no earlier artifact exists to upgrade from), non-admin, Redis start/stop (needs a runtime install first), `node-window-manager` and any prompt row are still NOT RUN. The acceptance matrix must not be edited to look more complete than this table. Stage Z and Z2 scripts are `stage-z.ps1` and `stage-z2.ps1`, transcripts `report-z.txt` and `report-z2.txt`.

Raw transcripts and screenshots: `D:\Mise\temp\pl-fixture\report-a.txt`..`report-m.txt`, `progress-a.txt`..`progress-m.txt`, `shots\*.png`, `cdp.mjs`, `cdp-lib.mjs`, `probe-*.mjs`, `stage-*.ps1`, `check-catalog3.ts`, `fetch-probe*.ts`, `downloads\FlyEnv-Setup-4.21.2.exe`.

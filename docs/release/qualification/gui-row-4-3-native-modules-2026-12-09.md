# Packaged GUI row 4.3 — native modules and relocation, 2026-12-09

Candidate: `EnvForge-Community-4.21.1-win64-portable.zip`, SHA-256 `cbdd992799c133137a34b09e08afb5861c483757fb1dc9cba4ed663c9f282fa0`.
Launched from the sandbox extraction; `EnvForge.exe` SHA-256 `f312db234fecdd7b770dd136687edd673bbd73051a62c536a1c03ecb529134ce`.

## Sharp — verified through the packaged UI

The Image Compression page listed each selected fixture with format, dimensions and size: `png 480x320 5.45 KB` for `img\solo.png` and `png 600x400 11.58 KB` / `11.83 KB` for `img\a\shot.png` and `img\b\shot.png`. Those values are produced in the packaged main process by `ImageInfoFetchTask.getImageMetadata`, which calls `sharp(this.path).metadata()` (`src/fork/module/Image/ImageInfoFetchTask.ts`). The displayed numbers match the fixture bytes exactly, so the native Sharp binding loaded and decoded real files inside the packaged application.

Not covered: the compress pipeline (`buildSharpPipeline`) never ran, because the save location could not be committed by automation (see the 4.1 note).

## node-pty and node-window-manager — not exercised

The packaged application started, rendered and accepted input over CDP, which means the main process and preload loaded without a native-module failure. That is not a functional test of `node-pty` or `node-window-manager`: neither an interactive terminal session nor a window operation was driven through the UI. Recorded as NOT RUN; prerequisite is an interactive terminal session and a window action in the packaged app.

## Relocation — measured in the earlier sandbox run

From the Z5c run on the same candidate:

- Override root via `ENVFORGE_COMMUNITY_DATA_ROOT`: `app`, `mcp`, `plugins`, `server` created under the override root; userData recreated under `%APPDATA%\EnvForge-Community` (`True`).
- `PORTABLE_EXECUTABLE_DIR`: `EnvForge-Community-Data` created next to the executable, data root live there, userData under `%APPDATA%` (`False`).
- Copy of the extracted tree to another directory, no override: identical executable hash, application started, no data root next to the copied executable, userData under `%APPDATA%`.

The extracted ZIP therefore works from a copied path but is not self-contained; the data root moves next to the executable only under `PORTABLE_EXECUTABLE_DIR`, which is the variable the self-extracting portable sets.

## Rerun 2026-12-10 — Sharp compress pipeline now runs through the packaged UI

Same candidate. The tree extracted from the ZIP by the corrected assembler was launched on the host with `ENVFORGE_COMMUNITY_DATA_ROOT=D:\Mise\temp\row41-data`. Row 4.1's rerun committed a real `Save Location`, so the compress pipeline executed inside the packaged application for the first time in this qualification:

- `128x128` PNG `11.6 KB` → `11.32 KB`, written as `out\a\shot.png` 11,592 B.
- `804x274` PNG `191.91 KB` → `172.04 KB`, written as `out\b\shot.png` 176,167 B.
- `out\solo.png` 50,695 B from the third input.

That is the packaged Sharp binding producing real encoded output, not only metadata, so `sharp` is now demonstrated end to end through the GUI. It still says nothing about a replacement libvips build: no independently built compatible library exists here, so the LGPL replacement path stays BLOCKED.

## node-pty — shipped, not exercised; node-window-manager — not exercised

Correction to the earlier wording: the claim that the build exposes no terminal surface is not established. The packaged tree does ship `resources/app.asar.unpacked/node_modules/node-pty`, and the renderer bundle contains terminal-related strings, so the module is present. What is missing is evidence: no interactive terminal session was driven, and no window-manager operation was performed. Row 4.3 stays PARTIAL for these two items, with the precise prerequisite: a terminal surface that can be opened and typed into in the packaged app, and a window action against a disposable window.

## Rerun 2026-12-10 (second) — window-manager driven; node-pty has no reachable surface

**node-window-manager: driven, PASS.** The packaged eighteenth candidate was launched with `ENVFORGE_COMMUNITY_DATA_ROOT=D:\Mise\temp\redis-data` (host window, no Electron flag). A disposable Notepad window was opened containing exactly `envforge-capturer-marker-2026-12-10T09Z`. In the application: `Tools → Screenshot → “Hide This Window and Screenshot”`. The main window hid, a window-scoped capture came back showing the Notepad content and nothing else, and the result rendered inside an overlay window titled `FlyEnv-Capturer-Window-I3MCDmGbp2IJy9T69RHFs7p0mwGg1WHB`.

That overlay window name is created by `src/main/core/Capturer.ts`, whose production path is `windowManager.getWindows`, `getWindowAtPoint`, `getBounds` and `captureWindow` — the native module, not Electron `desktopCapturer` alone: the capture is scoped to the client window rather than to a screen region, and the chrome, the browser behind it and the desktop never appear in the result. The overlay was then exited, leaving no stray capture window. Only a disposable marker window was captured; no user window, credential or sensitive content is involved.

Two observations, reported separately from any native defect and not attributed to the module:

1. After the hide-and-capture round the application's **main window did not come back**. The process tree stayed alive (the fork server and children), but no `EnvForge Community` window remained listed, so the application had to be restarted for further work.
2. That flow wrote **no file** to disk. The capture is displayed for review; the save/download control in the overlay toolbar was not exercised, so the “saved capture” path is unproven rather than broken.

**node-pty: not driven, prerequisite missing.** The interactive terminal surface in the shipped Windows build is `XTermExec` (`src/render/util/XTermExec.ts`, `src/render/components/XTermExecDialog/index.vue`, main side `src/main/core/NodePTY.ts`). Its only non-Podman consumer is `src/render/components/Tools/ProcessControl/SudoKill.ts`, which is an elevated `kill` path that exists only on Linux/macOS. The remaining consumers are language-project run/terminal flows and module install helpers (`handleHelperTerminalInstall`), and every one of them requires an installed language runtime. This data root has none (no NodeJS, PHP or other managed runtime), and installing one is a runtime download that only Redis was authorized for. The rest of the packaged Tools page (Port Kill, Process Kill, Code Playground, Diff Compare, Image Compression, JSON Parse …) runs through fork or child processes, not `node-pty`.

So the earlier “a terminal surface that can be opened and typed into” prerequisite resolves to a concrete, narrow requirement: **install one language runtime through the app and open its project terminal** (or authorize the Podman flow). Until then the packaged `node-pty` row cannot be driven, and that inability is a missing prerequisite, not a demonstrated native failure. Row 4.3 is therefore **PARTIAL**: Sharp PASS (row 4.1), window-manager PASS (above), node-pty unexercised.

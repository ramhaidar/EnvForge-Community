# Follow-up Code Review — Modified EnvForge Community Fork

**Review type:** Static source review of the uploaded modified fork. This is not a runtime retest.

## Source identity

- Archive: `FlyEnv-20261206-205915.zip`
- SHA-256: `8d02461d0ce1b525b401b9bcb351330cea99ff3e3dcf2dc5fb13a0d461284f0d`
- Version: `4.21.1`

Line references below refer to the uploaded archive. Re-check if the agent is working from a later commit.

---

## P1-01 — Plugin installation is not pinned to the selected registry

**Files**
- `src/render/components/Setup/Plugins/controller.ts:158-177`
- `src/main/plugins/PluginManager.ts:950-1027`
- `src/main/plugins/PluginManager.ts:1030-1057`
- `plugins/tests/community-plugin-install.test.ts`

**Observed implementation**

The renderer currently sends:

```ts
source: item.official ? 'official' : item.source
```

The main-process resolver describes `input.source` as a hint, then searches:

```ts
const candidates = [...new Set([this.primaryOfficialRegistryUrl(), ...this.state.sources])]
```

It matches entries by ID, version, artifact URL, and checksum, but does not require the match to come from the exact selected source.

The `source === 'official'` sentinel is not a URL, so it does not pin the request to the trusted official registry.

**Failure scenario**

1. The user selects an item from the Official tab.
2. The official registry becomes unavailable.
3. A registered community registry publishes an entry with the same ID, version, artifact URL, and SHA-256.
4. The resolver finds the community entry while handling the official request.
5. The community entry is installed without the official license check.

The main process does classify the source it actually found, but that is not enough: it must also enforce the source the user selected.

**Required behavior**

- Renderer sends the actual `item.source` registry URL for both official and community entries.
- Catalog install requests require a source URL.
- Main process verifies that the selected URL is either:
  - a canonical URL in the fixed official allowlist, or
  - an exact URL registered in `state.sources`.
- Main process fetches only that selected registry for this install request.
- It verifies ID, version, artifact URL, SHA-256, and API version when supplied.
- The source kind is derived only from the main-process allowlist.
- A failed/unavailable official registry fails the install. It must never fall back to a community registry.
- Preserve source-sticky updates for installed records with `sourceUrl`.

**Required regression test**

Create a test where:
- the official registry is unavailable;
- a community registry contains an identical matching plugin entry and valid community license metadata;
- the install request specifies the official registry URL;
- installation fails and the community artifact is never downloaded.

Also test that an exact community-source request succeeds without a FlyEnv license, and an unregistered source fails before download.

---

## P1-02 — Official registry URL variants can be classified as community

**File**
- `src/main/plugins/PluginSourcePolicy.ts:21-45`
- `plugins/tests/plugin-source-policy.test.ts`

**Observed implementation**

`normalizeRegistryUrl()` includes `parsed.search` and `parsed.hash` in the normalized identity. The current test explicitly expects this URL to be community:

```text
https://raw.githubusercontent.com/xpf0000/FlyEnv/master/plugins/registry.json?ref=main
```

That is the same trusted host and registry path with a query string. Query/fragment variations must not turn a trusted official registry into a community source.

**Required behavior**

- Use a canonical official-registry identity based on HTTPS scheme, normalized host/default port, and exact normalized path.
- Ignore URL fragments for network identity; fragments are not sent to the server.
- Do not let query parameters change official/community classification for an allowlisted host/path.
- Preserve exact source selection separately from source classification.
- Reject credentials and unsupported schemes.
- Add tests for query strings, fragments, trailing slash, host casing, default port, lookalike domains, alternate paths, and credentials.

Do not classify by hostname alone. The path must match the allowlisted registry endpoint.

---

## P1-03 — Registry and artifact downloads do not validate redirect destinations

**File**
- `src/main/plugins/PluginManager.ts:172-196`
- `src/main/plugins/PluginManager.ts:272-291`
- `src/main/plugins/PluginManager.ts:892-895`
- `src/main/plugins/PluginManager.ts:1076-1119`

**Observed implementation**

`assertSourceTransport()` validates the initial URL. However, `proxiedFetch()` uses Axios without `maxRedirects: 0` or an explicit redirect policy. Axios follows redirects by default. The wrapper returns a new `Response` without retaining/checking the final response URL.

Consequently, the initial HTTPS check does not prove that every redirect hop remains HTTPS.

**Required behavior**

- Implement bounded, explicit redirect handling for registry and artifact requests.
- Validate every redirect target before following it.
- Reject HTTPS-to-HTTP downgrade, credentials in URLs, unsupported protocols, malformed locations, redirect loops, and excessive redirect counts.
- Permit legitimate cross-origin HTTPS redirects when required by the existing artifact hosts.
- Preserve configured proxy behavior, abort signals, response streaming, checksum calculation, size limits, and stream cleanup.
- Do not buffer large plugin archives in memory merely to implement redirect validation.

A suitable approach is Axios with automatic redirects disabled and a bounded manual redirect loop, or an equivalent fetch implementation that provides the same guarantees.

**Required tests**

- HTTPS → HTTP redirect rejected.
- HTTPS → `file:`/unsupported protocol rejected.
- Redirect containing credentials rejected.
- Redirect loop and redirect-count overflow rejected.
- Cross-origin HTTPS redirect accepted when valid.
- Registry and artifact redirects both covered.
- Aborted download closes response streams and temporary files.

---

## P1-04 — Community build still checks and links to the official FlyEnv updater

**Files**
- `src/render/store/app.ts:179,283-284,321-346`
- `src/main/core/ConfigManager.ts:198,236-237`
- `src/fork/module/App/index.ts:228-280`
- `configs/electron-builder.win.community.ts:37-38`
- `src/render/components/About/index.vue:1-50,74-85`

**Observed implementation**

The community Electron Builder config contains the comment:

```ts
// Community builds never poll the official FlyEnv update feed.
publish: []
```

But `publish: []` only configures Electron Builder publishing. It does not disable the application's separate custom updater.

The renderer:
- defaults `autoCheck` to `true`;
- calls `checkUpdate(true)` on config initialization when enabled;
- sends `app-fork:app / checkAppVersionUpdate` for manual checks.

The Fork implementation explicitly requests:

```text
https://raw.githubusercontent.com/xpf0000/FlyEnv/refs/heads/master/latest.yml
```

It then constructs download URLs under:

```text
https://github.com/xpf0000/FlyEnv/releases/download/
```

The About screen also displays FlyEnv and links to official FlyEnv pages/repository.

**Required behavior**

- Community edition must make zero requests to official FlyEnv update metadata or release URLs.
- Disable automatic update polling for the community edition even if an existing persisted user config has `autoCheck: true`.
- Manual update action must either:
  - use a separately configured community-owned feed, or
  - be hidden/disabled with clear text that community updates are published separately.
- Do not invent a community update URL.
- Add a fail-closed guard in the Fork updater as defense in depth.
- Keep official updater behavior only if a genuine dual-edition build is deliberately supported.
- Update the About screen to identify EnvForge Community, remove misleading official download/support/update links, and retain any legally required upstream attribution without implying endorsement.

**Required tests**

- Community startup with persisted `autoCheck: true` makes no updater IPC/network request.
- Community manual update action makes no request to the FlyEnv `latest.yml` URL.
- Direct invocation of the Fork update method in community mode fails closed before network access.
- If no community feed is configured, UI explains updates are distributed separately.
- Official updater path is not accidentally removed if dual-edition support is intentionally retained.

---

## P1-05 — `FLYENV_DATA_ROOT` overrides the community runtime root

**Files**
- `src/main/utils/RunPath.ts:72-87`
- `src/shared/community-data-path.ts:18-32,42-54`
- `scripts/community-data-isolation-test.ts`

**Observed implementation**

`DetermineRunPath()` checks `process.env.FLYENV_DATA_ROOT` before determining whether the running application is the community build:

```ts
if (process.env.FLYENV_DATA_ROOT) {
  return resolve(process.env.FLYENV_DATA_ROOT)
}
```

If official FlyEnv and EnvForge Community inherit the same environment variable, both can use the same runtime data root. That includes service files, plugin storage, plugin state, install secret, and plugin runtime data.

The current data-isolation test explicitly expects `FLYENV_DATA_ROOT` to be preserved. That assertion is unsafe for packaged community builds.

**Important: default plugin storage paths are already correct**

The default path derivation is:

- `src/main/utils/ServerPath.ts:127`: `global.Server.BaseDir = join(runpath, 'server')`
- `PluginManager.ts:294-299`: plugin root is derived from `dirname(global.Server.BaseDir)`, and state is derived from the plugin root's parent
- `PluginManager.ts:693`: install secret is in `dirname(statePath)`
- `PluginManager.ts:776`: plugin data is under the runtime root

Therefore, when `runpath` is `EnvForge-Community-Data`, these plugin resources are also separated. Do not rewrite `PluginManager`'s default paths unless a new runtime test proves a collision.

**Required behavior**

- Packaged community builds use a community-specific override such as `ENVFORGE_COMMUNITY_DATA_ROOT`.
- Packaged community builds do not consume generic `FLYENV_DATA_ROOT`.
- Keep `FLYENV_DATA_ROOT` available for official builds and deliberate development/test fixtures.
- If an explicit community root resolves to the official root, fail closed with a clear error.
- Determine the edition before resolving any data root.
- A packaged official executable must not become community merely because a global `FLYENV_COMMUNITY_BUILD=1` environment variable is present. Restrict environment-based edition overrides to development/test contexts or use a build-time edition identity.

**Required tests**

- Packaged community ignores generic `FLYENV_DATA_ROOT`.
- Packaged community honors `ENVFORGE_COMMUNITY_DATA_ROOT`.
- Community root equal to official root is rejected.
- Packaged official executable is not reclassified by a user-controlled community environment flag.
- Development/test override behavior remains available where explicitly required.
- Verify actual effective paths for `BaseDir`, `pluginsRoot`, `statePath`, install secret, and plugin-data directory.

---

## P1-06 — The default `build:win` can create a FlyEnv-branded binary with community behavior

**Files**
- `package.json` scripts
- `scripts/app-builder-win-local.ts`
- `configs/electron-builder.win.local.ts`
- `configs/electron-builder.win.ts`
- `configs/electron-builder.win.community.ts`
- `scripts/community-builder-config-test.ts`
- `.github/workflows/windows-version-build.yml`

**Observed implementation**

The source changes that remove local limits and automatic license behavior are unconditional. The existing `build:win` command still invokes the local FlyEnv builder, whose configuration retains:
- `productName: FlyEnv`
- `executableName: FlyEnv`
- `appId: phpstudy.xpfme.com`
- FlyEnv installer artifact names.

The community config has a distinct identity, but preserving the official builder config does not preserve official behavior after shared source code has been changed.

**Required behavior**

Treat this repository as a community-only fork unless the owner explicitly requests dual-edition support.

Preferred community-only behavior:
- `build:win` should either route to `build:win:community` or fail with a clear message directing the user to the community build.
- Official-branded release workflows must not package this modified source as FlyEnv.
- Add a test that checks every Windows packaging entry point, not just the community config.
- Preserve upstream attribution and legal notices, but do not produce an official-looking binary.

If dual-edition support is required, stop and design explicit build-time edition separation that restores the original official feature behavior. Do not use the same unconditional community policy in both editions.

---

## P2-01 — Legacy plugin reinstall diagnostics are not shown in the UI

**Files**
- `src/main/plugins/PluginManager.ts:425-427,647-671,739-742`
- `src/main/Application.ts:207-214`
- `src/main/core/IPCHandler.ts:537-562`
- `src/render/components/Setup/Plugins/index.vue`

**Observed implementation**

`PluginManager.getDiagnostics()` returns diagnostics. `Application.init()` logs them, but no Plugin Market renderer endpoint exposes these diagnostics to the user. The current renderer IPC actions expose installed plugins, market list, sources, install/update/toggle/uninstall; they do not expose PluginManager diagnostics.

A legacy plugin without an install token is correctly kept disabled and preserved, but the reinstall instruction is only in main-process diagnostics.

**Required behavior**

- Add a narrow typed IPC endpoint for safe user-facing plugin diagnostics.
- Return plugin ID and a safe, actionable reason; do not expose raw absolute paths, secrets, or stack traces.
- Show a Plugin Market warning/list for legacy plugins that need reinstall.
- Provide a clear reinstall action or instructions.
- Keep legacy files and registry state intact until the user chooses a supported action.

---

## P2-02 — Updates for legacy records without `sourceUrl` can select an arbitrary registry

**File**
- `src/main/plugins/PluginManager.ts:1247-1283`

**Observed implementation**

Updates for records with `sourceUrl` are correctly source-sticky: the code fetches that exact registry and fails if it is unavailable.

For records without `sourceUrl`, `update(id)` uses:

```ts
(await this.listCatalog()).find((candidate) => candidate.id === id)
```

If multiple registries publish the same ID, this picks the first entry from the catalog's deterministic ordering rather than asking the user to select a source.

**Required behavior**

- Preserve exact source-sticky behavior for records with `sourceUrl`.
- If a record has no source and more than one catalog source publishes the ID, fail closed and surface a source-selection requirement.
- If only one source publishes the ID, update may proceed from that source after the normal source policy and license checks.
- Never switch a plugin from official to community or vice versa without an explicit user-selected source and the relevant entitlement.

---

## P2-03 — License links need validation at the point of opening

**Files**
- `src/render/components/Setup/Plugins/index.vue:147-159,557-562`
- `src/main/plugins/PluginSourcePolicy.ts:63-83`
- `src/shared/plugin/PluginManifest.ts:94-97`

**Observed implementation**

Community policy correctly makes `licenseUrl` optional and requires HTTPS when it is present. However, `openLicense()` calls `shell.openExternal(url)` without its own protocol/credential validation. Catalog listing does not require an entry to be installable before displaying it, so an invalid `licenseUrl` can be rendered before install validation runs.

**Required behavior**

- Validate the URL immediately before calling `shell.openExternal`.
- Permit HTTPS only; reject username/password credentials and malformed URLs.
- Show a safe error message rather than opening an unsupported URL.
- Keep `licenseUrl` optional. The `license` identifier/name remains required for installable community entries.

---

## P2-04 — Community Windows build does not build the Go helper from a clean checkout

**Files**
- `scripts/run-community-build.mjs:1-35`
- `scripts/app-builder-win-community.ts:16-43`
- `configs/electron-builder.win.community.ts`
- `configs/electron-builder.win.ts`
- `build/afterSign.ts:12-30`
- `src/helper-go/build-win.ps1`
- `.github/workflows/windows-version-build.yml:36-76`

**Observed implementation**

The community builder invokes Vite/esbuild and Electron Builder, but does not build the Go helper.

The inherited Windows builder expects:

```text
src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe
```

The uploaded source archive contains `src/helper-go/build-win.ps1` and Go source, but not the generated helper under `src/helper-go/dist`.

`build/afterSign.ts` throws if the helper is missing. The reported successful build used a helper built separately, so the current build is not proven reproducible from a clean checkout.

**Required behavior**

- Automate the helper prerequisite in the community build script or make the prerequisite explicit and fail-fast.
- Prefer automation: install/use a pinned `go-winres` version, run `go mod download`, `go-winres make`, and `build-win.ps1`.
- Run `scripts/helper-version-sync-test.ts`.
- Verify the exact helper file exists before invoking Electron Builder.
- Do not rely on a stale binary left in the developer's working tree.
- Document Go and Windows build prerequisites.

---

## P2-05 — Windows plugin runtime smoke is blocked by `spawn('yarn')`

**File**
- `scripts/plugin-runtime-smoke.ts`

**Observed implementation**

The smoke script starts its build step with:

```ts
spawn('yarn', ['build-dev-runner'], ...)
```

The supplied Windows report says this fails with `ENOENT` on Windows. Targeted `community-plugin-install` tests do not replace the full Electron plugin runtime lifecycle smoke.

**Required behavior**

- Resolve and invoke the package manager in a cross-platform way.
- Use the current package-manager executable path when available, or a safe Windows-specific command resolution.
- Avoid shell interpolation of user-controlled input.
- Keep the existing Electron runner install/relaunch/update/disable/re-enable/uninstall checkpoints.
- Run `yarn plugin:runtime-smoke` successfully on Windows 11 x64 and record the full checkpoint list.

---

## P2-06 — Packaged native modules and Redis module need integration verification

**Files**
- `configs/electron-builder.win.community.ts:16-17`
- `src/fork/module/Redis/index.ts`
- `src/render/components/About/index.vue`
- `scripts/community-redis-smoke.md`

**Observed implementation**

The community config sets `npmRebuild: false` to use prebuilt node-pty binaries. The reported Redis smoke starts a Redis executable directly, not through FlyEnv's Redis module. The report explicitly says the app's `initConfig`, `_startServer`, `_stopService`, and Redis Commander flow were not run.

**Required behavior**

Test the packaged community app:
- Create a terminal and execute a simple command through node-pty.
- Compress a small image through the actual Sharp image-compression UI/Fork path.
- Use the Redis module to initialize config, start Redis, verify readiness/port, stop Redis through the app's service lifecycle, and verify clean exit.
- Run with Docker unavailable.
- Redis Commander can be an optional separate check; its failure must not invalidate core Redis start/stop.
- Record versions, paths, logs, and results. Do not claim Redis module integration passed based on a standalone `redis-server.exe` test.

---

## P2-07 — About screen still presents the app as official FlyEnv

**File**
- `src/render/components/About/index.vue:1-50,74-85`

**Observed implementation**

The About screen still displays `FlyEnv`, links to `flyenv.com`, the upstream `xpf0000/FlyEnv` repository, and the upstream license page. This conflicts with the community fork's stated independent identity.

**Required behavior**

- Display `EnvForge Community` as the product name.
- Do not link to official FlyEnv downloads or present official support as community support.
- Use a community-owned repository/support/update URL only if the project owner has configured one.
- If no community URL exists, omit the link rather than invent one.
- Retain legally required attribution, clearly phrased as “based on FlyEnv” or equivalent, without implying endorsement.
- Use an independently cleared icon/branding asset before public release.

---

## Items reviewed and intentionally not classified as defects

### Default PluginManager storage paths

The default paths are derived from the runtime root. With the community runpath set to `EnvForge-Community-Data`, plugin storage is already separate. Keep the current design unless the new effective-path integration test proves otherwise.

### Optional `licenseUrl`

`licenseUrl` is optional by design. The current policy says it must be HTTPS when supplied. Do not make it required.

### Source-sticky updates

For installed records with `sourceUrl`, `update(id)` already fetches from that source and passes the same source into the install path. Preserve this behavior.

### `publish: []`

This is not a fix for the custom updater. The custom updater must be gated independently.

### `npmRebuild: false`

Do not change this setting merely because it looks unusual. First verify packaged node-pty and Sharp. If a failure is found, fix the native packaging/build issue with evidence.

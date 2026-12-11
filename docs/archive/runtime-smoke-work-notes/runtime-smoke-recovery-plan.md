# Runtime smoke recovery plan

## Task 1 — Confine all smoke behavior to a deliberate development session (P1)

Files: `src/main/Application.ts` (152, 215, 255, 337–375); `src/main/plugins/PluginManager.ts` (125–132, 188–235, 265–308); `src/main/index.ts`.

The application currently reads FLYENV_PLUGIN_SMOKE directly for test dependency injection and automatic lifecycle execution. This is not explicitly gated by app.isPackaged. The default packaged detection in PluginManager also catches failures and returns false.

- [ ] Write failing tests for packaged startup with inherited smoke and registry override variables; assert that test behaviors are inactive and official catalog authorization and HTTPS checks remain enforced.
- [ ] Centralize an explicit development-only smoke admission policy; require !app.isPackaged and deliberate test invocation. Pass authoritative app.isPackaged from the main-process composition root into PluginManager and transport policy. Avoid permissive fallback if packaged identity is unknown in production.
- [ ] Prefer a registered independent loopback community fixture catalog for the runtime smoke, with valid license metadata and checksum, rather than a test license override. Keep loopback HTTP permitted only in development fixtures. Preserve existing official authorization regression tests with injected mock dependencies in isolated unit tests.
- [ ] Ensure packaged startup never triggers smoke install or verification, fixture registry requests, or test-specific license injection. Verify the code paths do not rely on user-controlled NODE_ENV alone.

## Task 2 — Guarantee disposable runtime roots and process ownership (P1)

Files: `src/main/utils/RunPath.ts`, `src/shared/community-data-path.ts`, `src/main/index.ts`, `scripts/plugin-runtime-smoke.ts`, `scripts/dev-runner.ts:74,123–165`, `scripts/electron-process-kill.ts`, `scripts/electron-kill.ps1`.

Observed: DetermineRunPath returns a normal development data directory via is.dev before consulting FLYENV_DATA_ROOT. The harness supplies a temp root but its managed services/plugin paths can therefore escape the fixture. Windows dev builds also enumerate all electron.exe processes and taskkill them.

- [ ] Add behavior tests for the real path-selection entrypoint (not just a pure path helper). For admitted smoke sessions, honor the designated absolute temp root before normal development path selection. Set isolated userData/sessionData/logs before config and single-instance initialization. Require marker/ownership validation; reject unsafe, empty, shared, or out-of-fixture paths.
- [ ] Record/assert runtime BaseDir, pluginsRoot, plugins.json, install-secret location (path only), and actual plugin runtime data path under the fixture before mutation. Do not assume names: trace actual storage path owners. Keep the same root across the install and verify phases.
- [ ] Replace global Electron process enumeration/termination in this runner with tracking of the owned child PID and descendants. On Windows use PID-scoped tree cleanup only if graceful exit fails; never terminate all electron.exe processes. Disable hot-reload watchers/restarts in smoke mode, or ensure they cannot create competing instances. Wait for the prior owned process to exit before phase two.
- [ ] Verify the runner does not alter an unrelated development Electron instance or existing official/community data. Keep packaged overrides edition-aware. Reject community paths equal to, nested within, or resolving through junctions into protected official paths, including known legacy/custom roots where determinable.

## Task 3 — Repair stale catalog source arguments (P1)

Files: `src/main/Application.ts:337–350`, `src/main/plugins/PluginManager.ts:1260–1299`, existing plugin tests.

The new resolver requires a registry URL, but the smoke installation still sends `source: 'official'`. The source-less legacy update fallback still uses `item.official ? 'official' : item.source`. Stored source labels are distinct from install-request source URLs; do not rewrite existing valid records merely because the label is `official`.

- [ ] Add tests that exercise both actual callers. Replace obsolete request sentinel with exact selected registry URL. For the smoke fixture use its registered community URL and license metadata. No fallback to other catalogs.
- [ ] Preserve source-sticky updates, compatibility, authorization, SHA-256, archive validation and installation tokens. Verify a source-less legacy update from one valid source works under its normal policy and ambiguous sources fail closed.
- [ ] Run `yarn test:community-plugin-install`, `yarn test:plugin-source-provenance`, `yarn test:plugin-legacy-update-source`, `yarn test:plugin-source-policy`, `yarn test:plugin-redirect-policy`, and existing migration/startup tests.

## Task 4 — Repair and preflight local Electron (P2)

Files: `package.json`, `yarn.lock` (read-only unless a separately justified dependency change is authorized), `scripts/dev-runner.ts`, `scripts/plugin-runtime-smoke.ts`.

The lockfile resolves Electron 39.8.10. First inspect require('electron'), node_modules/electron/path.txt, node_modules/electron/dist/electron.exe, ELECTRON_SKIP_BINARY_DOWNLOAD, architecture, and actual installer/download output.

PowerShell from repo root:

```powershell
node -e "console.log(require('electron'))"
Test-Path .\node_modules\electron\path.txt
Test-Path .\node_modules\electron\dist\electron.exe
Get-Item Env:ELECTRON_SKIP_BINARY_DOWNLOAD -ErrorAction SilentlyContinue
Remove-Item Env:ELECTRON_SKIP_BINARY_DOWNLOAD -ErrorAction SilentlyContinue
node .\node_modules\electron\install.js
& .\node_modules\electron\dist\electron.exe --version
```

- [ ] Expected installed binary version is v39.8.10. If repair fails, diagnose network/mirror/cache/permissions and use the existing lockfile for a targeted reinstall. Do not fetch executables from untrusted sources. Do not change Electron version just to repair a missing binary.
- [ ] Add preflight that resolves the local Electron executable from the installed package, checks existence, and checks version. Spawn that executable directly with an argument array and shell disabled; avoid ambiguous PATH resolution. Resolve build tools locally; fix the fallback duplicate `build-dev-runner` argument in packageManagerCommand or eliminate the extra package-manager layer using a local build entrypoint.
- [ ] Race result-file polling against child error/exit/close with captured stderr. In smoke mode propagate Electron child failure through dev-runner and close Vite/watchers. Return immediately on fatal launch failure; permit a successful child exit with an already-written result. Keep a bounded timeout as a fallback, not the primary error signal. Write result JSON atomically and retain useful diagnostics on failure. Always clean owned processes and fixture resources.
- [ ] Add tests for missing binary, launch failure, nonzero early exit, valid result, timeout and cleanup.

## Task 5 — Run full lifecycle and packaged integration (P2)

- [ ] Run `yarn plugin:runtime-smoke` on Windows 11 x64. Require all existing checkpoints (install, relaunch, route, Fork scan, start-stop, version-list, update/hot reload, disable/re-enable, uninstall, pending cleanup, runtime data preservation). Preserve rather than delete failing assertions.
- [ ] Run `yarn build:win:community` from a clean checkout or disposable worktree, using the existing Go helper generation. Record current artifact hash/size and actual version.
- [ ] Launch current packaged EnvForge.exe. Execute real terminal command, verify output and clean close (node-pty); compress a known fixture through the actual UI/Fork path and validate output (Sharp).
- [ ] With Docker unavailable, use actual Redis module config initialization and normal service start/stop; select the installed native Redis 7.4.0 binary if appropriate. Use a disposable config/data path and available loopback port. Verify PING/readiness, owned PID, logs and normal module stop/exit. Prior standalone Stop-Process test is not sufficient. Redis Commander is optional and separately reported.
- [ ] Run genuine concurrent side-by-side official/community test only if an official installation is available. Verify paths and before/after state; use different service ports and avoid conflicting hosts/cert operations. Never copy official plugin secrets or sensitive data. If unavailable, mark blocked.
- [ ] Update `scripts/community-build-smoke.md`, `scripts/community-packaged-native-smoke.md`, `scripts/community-redis-smoke.md`, `docs/release/release-gates.md` with dated evidence and actual exit statuses. Re-run all relevant community tests; distinguish existing failures from new regressions.

## Non-goals

No new feature work, no new license policy, no public distribution, no invented update feed, no Docker requirement, no sweeping dependency upgrades. Remaining legal/branding review and broader release gates are not cleared by a passing runtime smoke.

# Follow-up Remediation Plan

> **For agentic workers:** Use the repository's Superpowers `writing-plans` / `executing-plans` workflow where installed. Work in the order below. Each task is independently testable and should be committed separately.

**Goal:** Close the remaining plugin provenance, updater isolation, runtime path, build identity, diagnostics, and Windows reproducibility gaps in the community fork.

**Source baseline:** `FlyEnv-20261206-205915.zip`, SHA-256 `8d02461d0ce1b525b401b9bcb351330cea99ff3e3dcf2dc5fb13a0d461284f0d`.

**Target:** Windows 11 x64. Native Redis. No mandatory Docker.

---

## Task 1 — Pin every plugin install to the exact selected registry

**Priority:** P1

**Files**
- Modify: `src/render/components/Setup/Plugins/controller.ts`
- Modify: `src/main/plugins/PluginManager.ts`
- Modify: `src/main/plugins/PluginSourcePolicy.ts`
- Modify: `plugins/tests/community-plugin-install.test.ts`
- Modify: `plugins/tests/plugin-source-policy.test.ts`
- Add/modify: `plugins/tests/plugin-source-provenance.test.ts`
- Modify: `package.json` test scripts as needed.

### Required design

1. The renderer must send `item.source` exactly for both official and community entries. Remove the `item.official ? 'official' : ...` sentinel.
2. A packaged catalog install must include a source URL. The string `"official"` is not a valid source URL and must be rejected.
3. The main process must resolve exactly one selected source:
   - official only if its canonical URL matches the fixed official allowlist;
   - community only if its canonical URL is registered in `state.sources`.
4. Fetch only that source's catalog for this install request. Do not loop over all catalogs during an install.
5. Compare the selected catalog item with the request: plugin ID, version, artifact URL, SHA-256, and API version if supplied.
6. Derive `sourceKind` from the main-process source policy. Ignore any renderer-supplied `official` field.
7. Apply the official license check only to an allowlisted official source.
8. If an official source is unavailable, fail closed. Never fall back to a community registry.
9. Keep direct URL install development-only and keep packaged direct URL installs rejected.
10. Keep source-sticky update behavior for installed records with `sourceUrl`.

### URL identity

Refactor source normalization so classification and exact selection are distinct:

- Official classification must not change because of a query string or fragment on the same allowlisted HTTPS host/path.
- Fragments should not be treated as server-side resource identity.
- Host casing and default HTTPS port must normalize consistently.
- Path matching must remain exact; do not trust a hostname-only match.
- Reject credentials and unsupported schemes.
- Exact selected source identity must still distinguish separate registered community registry URLs when their query strings are intentionally meaningful.

### Tests — write first

- Official item passes the actual official registry URL, not the `"official"` sentinel.
- Community install passes its exact registered source URL.
- Official registry unavailable + identical community mirror present => official install fails and community artifact is not downloaded.
- Community registry unavailable => install fails; no other source is tried.
- Unregistered community source => rejected before fetch.
- Renderer `official: true/false` cannot reclassify a source.
- Query/fragment variant of official registry remains official.
- Lookalike domain and alternate path remain community.
- Duplicate ID in two sources remains visible as a conflict; choosing one source installs only from that source.
- Official install without license fails before artifact download.
- Community install without FlyEnv license succeeds after all community policy checks.

### Execution

- [ ] Add failing tests.
- [ ] Run `yarn test:community-plugin-install` and `yarn test:plugin-source-policy`; record expected failures.
- [ ] Implement exact-source resolver and canonical source identity.
- [ ] Update all callers, including `update(id)` fallback path.
- [ ] Run focused tests.
- [ ] Run `yarn plugin:test`.
- [ ] Commit: `fix: pin plugin installs to selected registry`.

---

## Task 2 — Validate every registry/artifact redirect and license link

**Priority:** P1 for download redirects; P2 for UI license links.

**Files**
- Modify: `src/main/plugins/PluginManager.ts` (`proxiedFetch`, registry fetch, artifact fetch).
- Modify: `src/main/plugins/PluginSourcePolicy.ts` or add a shared URL-validation helper.
- Modify: `src/render/components/Setup/Plugins/index.vue` (`openLicense`).
- Add: `plugins/tests/plugin-redirect-policy.test.ts`.
- Add/modify: `plugins/tests/plugin-source-policy.test.ts`.
- Add/modify: renderer URL-policy tests.

### Redirect policy

The current Axios wrapper follows redirects by default. Replace implicit redirect handling with a bounded policy:

- Disable Axios automatic redirects for this request path.
- Follow redirects manually with a small fixed maximum (for example five hops).
- Resolve relative `Location` headers against the current URL.
- Validate each hop before following it.
- Require HTTPS for every packaged registry/artifact hop.
- Reject downgrade to HTTP, unsupported protocols, embedded credentials, malformed URLs, redirect loops, and excessive hops.
- Permit legitimate cross-origin HTTPS redirects where the artifact host requires them.
- Preserve proxy settings, AbortSignal, streaming, byte limits, digest calculation, and cleanup.
- Cancel/close redirect response streams before following the next hop.
- Do not buffer plugin archives in memory.

### License link policy

- `licenseUrl` remains optional.
- If present, it must be HTTPS with no credentials.
- `openLicense()` must validate again immediately before `shell.openExternal`.
- Invalid URLs must not be opened; show a safe user-facing error.

### Tests — write first

- HTTPS registry redirect to HTTP => rejected.
- HTTPS artifact redirect to HTTP => rejected.
- Redirect to `file:`/unsupported scheme => rejected.
- Redirect with username/password => rejected.
- Redirect loop => rejected.
- Redirect count overflow => rejected.
- Valid cross-origin HTTPS redirect => accepted.
- Relative redirect => resolved and validated.
- Abort during redirect/download => all streams/temp files cleaned.
- `licenseUrl` absent => still installable if `license` and checksum are valid.
- `licenseUrl` HTTP or malformed => not installable and not opened.
- `licenseUrl` HTTPS => open action receives the validated URL.

### Execution

- [ ] Add failing tests.
- [ ] Implement safe redirect handling.
- [ ] Add point-of-use license URL validation.
- [ ] Run `yarn test:plugin-source-policy`.
- [ ] Run new redirect tests.
- [ ] Run `yarn test:community-plugin-install`.
- [ ] Run `yarn plugin:test`.
- [ ] Commit: `fix: validate plugin redirects and external license links`.

---

## Task 3 — Isolate community update behavior from official FlyEnv

**Priority:** P1

**Files**
- Modify: `src/render/store/app.ts`
- Modify: `src/main/core/ConfigManager.ts`
- Modify: `src/fork/module/App/index.ts`
- Modify: `src/render/components/About/index.vue`
- Modify: `src/render/components/Setup/AutoUpdate/index.vue`
- Add: `src/shared/build-edition.ts` or equivalent single edition policy.
- Add: `scripts/community-updater-isolation-test.ts`
- Modify: `package.json`.

### Required design

Use one authoritative community/official edition identity accessible to main, Fork, and renderer. Avoid independent guesses that can disagree.

For the community edition:

- Do not automatically request `https://raw.githubusercontent.com/xpf0000/FlyEnv/refs/heads/master/latest.yml`.
- Do not request or construct official FlyEnv release download URLs.
- Existing persisted `autoCheck: true` must not re-enable the official update request.
- Manual update checks must not contact official FlyEnv.
- If no community update feed is configured, disable/hide the update action and show that community updates are published separately.
- Do not invent a feed or repository URL.
- Add a fail-closed guard in `App.checkAppVersionUpdate()` so a direct IPC call cannot bypass the renderer policy.
- If the repository deliberately supports dual editions, preserve the official updater only in the official edition.
- Update About page identity and links. Use community-owned URLs only if configured. Keep legally required upstream attribution without suggesting official endorsement.

### Tests — write first

- Community startup with persisted `autoCheck: true` => zero official updater IPC/network requests.
- Community startup with default config => zero official updater requests.
- Community manual check => no request to FlyEnv `latest.yml`.
- Direct Fork updater call in community mode => rejects/returns disabled before network access.
- No community feed configured => UI does not offer a broken or official update link.
- About screen does not identify the community build as official FlyEnv or link to official download/update destinations.
- If dual-edition mode is supported, official edition still checks its official feed and community edition does not.

### Execution

- [ ] Add failing tests.
- [ ] Implement a single edition identity.
- [ ] Gate startup and manual update flows.
- [ ] Gate Fork updater independently.
- [ ] Update About and auto-update UI.
- [ ] Run new updater tests and `yarn test:community-license-lifecycle`.
- [ ] Commit: `fix: isolate community updater from FlyEnv releases`.

---

## Task 4 — Make runtime data-root overrides edition-aware

**Priority:** P1

**Files**
- Modify: `src/shared/community-data-path.ts`
- Modify: `src/main/utils/RunPath.ts`
- Modify: `src/main/index.ts` if edition detection needs to be tightened.
- Modify: `scripts/community-data-isolation-test.ts`
- Add: `scripts/community-runtime-root-test.ts`
- Modify: `package.json`.

### Required behavior

- Packaged community build uses `ENVFORGE_COMMUNITY_DATA_ROOT` if explicitly configured.
- Packaged community build ignores generic `FLYENV_DATA_ROOT`.
- Official build continues to honor `FLYENV_DATA_ROOT`.
- Development/test builds may keep the deliberate `FLYENV_DATA_ROOT` override where existing tests require it.
- If a community-specific override resolves to the official runtime root, fail with a clear error.
- Determine edition before evaluating runtime root.
- A packaged official executable must not be reclassified as community by a globally inherited `FLYENV_COMMUNITY_BUILD=1`.
- Keep current default plugin path derivation unless the effective-path test proves it wrong.

### Required path assertions

For both editions, record and compare:
- Electron `userData`
- Electron `logs`
- `global.Server.BaseDir`
- `PluginManager.pluginsRoot`
- `PluginManager.statePath`
- install secret path (`dirname(statePath)/.plugin-install-secret`)
- plugin data root (`dirname(pluginsRoot)/plugin-data`)
- managed runtime root

### Tests — write first

- Packaged community ignores `FLYENV_DATA_ROOT`.
- Packaged community honors `ENVFORGE_COMMUNITY_DATA_ROOT`.
- Packaged official honors `FLYENV_DATA_ROOT`.
- Community-specific root equal to official root is rejected.
- Packaged official executable remains official even when `FLYENV_COMMUNITY_BUILD=1` is inherited.
- Development/test override behavior remains functional.
- Plugin files/state/secret/data all resolve under the community runtime root.

### Execution

- [ ] Add failing tests.
- [ ] Implement edition-aware path selection and fail-closed collision check.
- [ ] Replace the old test assertion that requires packaged community to honor `FLYENV_DATA_ROOT`.
- [ ] Run `yarn test:community-data-isolation`.
- [ ] Run new runtime-root tests.
- [ ] Commit: `fix: isolate community runtime data overrides`.

---

## Task 5 — Prevent official-branded builds from packaging community behavior

**Priority:** P1

**Files**
- Modify: `package.json` scripts.
- Modify: `scripts/app-builder-win-local.ts` or add an explicit guard.
- Modify: `configs/electron-builder.win.local.ts` only as needed.
- Modify: `.github/workflows/windows-version-build.yml` and any official release workflow.
- Modify: `scripts/community-builder-config-test.ts`.
- Add: `scripts/community-build-entrypoint-test.ts`.

### Default decision

Treat this fork as community-only unless the project owner explicitly requires dual-edition support.

Preferred behavior:
- `yarn build:win` routes to `yarn build:win:community`, or exits with a clear message directing the developer to the community command.
- No release workflow may package this modified source under `FlyEnv` product/executable/app IDs.
- Every packaging entry point is tested, including local build, CI build, and release workflow.
- Community build continues to use its independent product name, executable, app ID, installer name, and output directory.

If dual editions are explicitly required, stop and implement a deliberate build-time edition split that restores official feature behavior for official binaries. Do not merely keep the old official builder config beside unconditional community feature policy.

### Tests — write first

- `build:win` cannot produce a FlyEnv-branded artifact from community-modified source.
- Community build command produces only community identity.
- CI/release configuration cannot upload community behavior under official FlyEnv identity.
- Official product identity constants cannot be accidentally selected by the community builder.

### Execution

- [ ] Add failing tests.
- [ ] Implement community-only build entrypoint guard or explicit dual-edition policy.
- [ ] Update CI/release workflows.
- [ ] Run `yarn test:community-builder-config`.
- [ ] Run new build-entrypoint tests.
- [ ] Commit: `build: prevent official identity for community fork`.

---

## Task 6 — Surface legacy plugin reinstall diagnostics and fail closed on ambiguous legacy updates

**Priority:** P2

**Files**
- Modify: `src/main/plugins/PluginManager.ts`
- Modify: `src/main/core/IPCHandler.ts`
- Modify: `src/render/components/Setup/Plugins/controller.ts`
- Modify: `src/render/components/Setup/Plugins/index.vue`
- Modify: `plugins/tests/community-plugin-migration.test.ts`
- Add: `plugins/tests/plugin-legacy-diagnostics-ui.test.ts`
- Add: `plugins/tests/plugin-legacy-update-source.test.ts`.

### Required behavior

- Expose only safe diagnostics (plugin ID and reason) through a typed IPC action.
- Do not expose absolute filesystem paths, install secrets, tokens, or stack traces.
- Show a visible Plugin Market notice listing legacy plugins that need reinstall.
- Preserve files and registry state until the user acts.
- Keep existing tokenless v1 protection.
- Keep valid v2 install-token verification unchanged.
- For an installed record with `sourceUrl`, preserve exact source-sticky updates.
- For a legacy record with no `sourceUrl`, if more than one registry publishes the same ID, do not choose the first entry. Fail closed and ask the user to choose a source explicitly.
- Do not silently switch official/community provenance.

### Tests — write first

- Legacy plugin diagnostics are available through the new IPC action.
- Renderer shows a reinstall-required notice.
- No secret/path/stack trace is exposed.
- User dismissal does not delete files or alter registry state.
- Valid v2 plugins continue to load without a fresh license.
- Legacy v1 plugin remains disabled until supported reinstall/migration.
- Source-less legacy update with one catalog match can proceed under policy.
- Source-less legacy update with multiple catalog matches fails closed.
- Source-sticky update with `sourceUrl` remains unchanged.

### Execution

- [ ] Add failing tests.
- [ ] Implement safe diagnostics IPC and UI.
- [ ] Implement ambiguity guard for source-less legacy update.
- [ ] Run `yarn test:community-plugin-migration`.
- [ ] Run new diagnostics/update tests.
- [ ] Run plugin startup tests.
- [ ] Commit: `feat: surface legacy plugin recovery guidance`.

---

## Task 7 — Make Windows build reproducible and complete packaged integration tests

**Priority:** P2

**Files**
- Modify: `scripts/run-community-build.mjs`
- Modify: `scripts/app-builder-win-community.ts`
- Modify: `scripts/plugin-runtime-smoke.ts`
- Modify: `scripts/community-build-smoke.md`
- Modify: `scripts/community-redis-smoke.md`
- Add: `scripts/community-packaged-native-smoke.md`
- Modify: `package.json` as needed.

### Go helper build

The clean source archive does not include the generated Windows helper binary, but the inherited packaging configuration requires it.

Preferred behavior:
- Build the helper as part of the community build on Windows x64.
- Use Go version from `src/helper-go/go.mod`.
- Pin the `go-winres` version instead of installing `@latest`.
- Run `go mod download`, `go-winres make`, and `src/helper-go/build-win.ps1`.
- Run `scripts/helper-version-sync-test.ts`.
- Verify `src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe` exists before Electron Builder.
- Fail early with actionable instructions if prerequisites are missing.
- Do not rely on a stale prebuilt helper in the working directory.

### Plugin runtime smoke

- Replace the Windows-fragile `spawn('yarn', ...)` invocation with robust cross-platform package-manager resolution.
- Prefer the active package manager executable path from the environment when available.
- If a Windows `.cmd` shim must be invoked, use a safe fixed command/argument strategy; do not interpolate untrusted values into a shell string.
- Run the full Electron install/relaunch/update/disable/re-enable/uninstall lifecycle.
- Do not substitute unit tests for the full runtime smoke.

### Packaged native tests

With Docker unavailable:
1. Launch the packaged community app.
2. Create a terminal through node-pty and execute a trivial command; verify output and clean terminal close.
3. Compress a small fixture image through the actual Sharp UI/Fork path; verify output file and image validity.
4. Use the actual Redis module:
   - initialize Redis config;
   - start service through the app module;
   - verify process readiness and loopback port;
   - stop through the app module's normal service lifecycle;
   - verify clean process exit and logs.
5. Redis Commander is optional and separately reported.

The existing direct Redis smoke using `Stop-Process` is not sufficient to claim module-level graceful shutdown.

### Execution

- [ ] Add clean-checkout helper prerequisite test.
- [ ] Automate Go helper build and version check.
- [ ] Fix Windows package-manager spawning in runtime smoke.
- [ ] Run `yarn plugin:runtime-smoke` on Windows 11 x64.
- [ ] Build `yarn build:win:community` from a clean checkout.
- [ ] Run packaged node-pty and Sharp smoke tests.
- [ ] Run actual Redis module start/stop with Docker unavailable.
- [ ] Record outputs and versions.
- [ ] Commit: `test: verify clean Windows community build and native services`.

---

## Task 8 — Update community branding and release evidence

**Priority:** P2 / release gate

**Files**
- Modify: `src/render/components/About/index.vue`
- Modify: community README and release notes.
- Modify: `docs/legal/redistribution-review.md`
- Modify: `docs/release/release-gates.md`.

### Required behavior

- About screen identifies `EnvForge Community`.
- Do not imply official FlyEnv support or endorsement.
- Do not link to official FlyEnv downloads as the community update path.
- Use a community-owned repository/support link only if configured.
- Keep required upstream attribution.
- Review inherited FlyEnv icon and installer branding assets.
- Keep the BSD/MIT discrepancy unresolved until owner/legal clarification; do not edit the license declarations by guesswork.
- Do not publish until plugin, dependency, runtime, font, icon, helper, and installer notice reviews are complete.

### Execution

- [ ] Update About branding and copy.
- [ ] Confirm all external links.
- [ ] Review inherited icon and installer assets.
- [ ] Update release checklist with actual evidence.
- [ ] Commit: `chore: clarify community identity and release notices`.

---

## Final completion rule

Do not mark the follow-up complete until:
- all P1 tasks pass;
- all applicable P2 tasks pass;
- Windows 11 x64 clean build succeeds;
- plugin runtime smoke succeeds;
- packaged terminal, image compression, and Redis module smoke succeeds;
- actual runtime/plugin paths are recorded;
- public-release legal gates are cleared or explicitly remain blocked.

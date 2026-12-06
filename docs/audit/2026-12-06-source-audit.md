# Source Audit — Uploaded FlyEnv Archive

**Audit basis:** exact uploaded `FlyEnv-master.zip`, SHA-256 `484cd8341ad6ca7292a9512af3679766f9c3c90d7e03e0849d0c726c86115d9b`.

**Version baseline:** `package.json` says `4.21.1`. This audit is static source inspection, not a runtime test. Line numbers below are from the uploaded archive.

## 1. License metadata discrepancy

| File | Finding |
|---|---|
| `LICENSE` | Starts with `BSD 3-Clause License` and contains the BSD 3-Clause conditions/disclaimer |
| `README.md:17` | License badge says BSD-3-Clause |
| `package.json` | `"license": "MIT"` |
| `AGENTS.md` | Says version `4.17.0`, Electron `39.8.7`, and MIT |
| `configs/electron-builder.win.ts` | Says build version `4.21.1`, Electron `39.8.10` |

Do not assume the package metadata or root license is authoritative for every bundled plugin or binary. Resolve this before publishing a derivative binary. See `docs/legal/redistribution-review.md`.

## 2. Existing native architecture

- `README.md:32-37` describes native runtimes/services and says Docker is optional for container reproducibility, not required for ordinary local development.
- `AGENTS.md` describes Electron main process, Fork process, Vue renderer, and Go helper architecture.
- `src/fork/module/Redis/index.ts` is an existing native Redis service module. It manages Redis configuration, logs, service lifecycle, and Redis Commander integration.
- `src/helper-go/module/redis.go` is a helper implementation for Redis log-file permissions on Unix-like systems.
- No Docker dependency should be added to this project.

## 3. Local feature limits

| Feature | Source location | Observed condition |
|---|---|---|
| Hosts/sites | `src/render/components/Host/Index.vue:131-133` | Locks add when `appStore.hosts.length > 2` and no active license |
| Hosts backend | `src/fork/module/Host/index.ts:156-189` | Fork-side add guard repeats the three-host threshold and duplicates RSA public-key validation |
| Language projects | `src/render/components/LanguageProjects/Project.ts:271-277`; `index.vue:448-450` | Locks add when the current language collection has more than two projects |
| Cron | `src/render/components/Cron/Index.vue:109-111` | Locks add when total job count is at least one |
| Cloudflare tunnels | `src/render/components/CloudflareTunnel/setup.ts:24-29,124-131` | Locks creation after one tunnel exists |
| Cloudflare DNS records | `src/render/components/CloudflareTunnel/setup.ts:114-121` | When the tunnel lock is active, blocks adding another DNS record to a tunnel that already has one |
| Startup groups | `src/render/components/StartupGroup/class/StartupGroupStore.ts:85-87`; `StartupGroup/Index.vue:84-100` | Locks creation when one group exists |
| Custom modules | `src/render/components/Setup/Module/moduleItem.vue:209-211`; `moduleItemCustomer.vue:194-196` | Locks add after three custom modules |
| Custom-module execution entries | `src/render/components/Setup/Module/module/moduleAdd.vue:429-431` | Locks add after three entries |
| Code library | `src/render/components/Tools/CodeLibrary/codeAdd.vue:120-122` | Locks new snippets after three items |

Most of these are renderer-only restrictions. The hosts guard is also enforced in the Fork process. The community build must remove the relevant UI locks, not merely hide the lock icon.

## 4. Three-day trial restrictions

### Ollama chat

- `src/render/components/AI/setup.ts:45-109,125-155` persists `trialStartTime` and starts the trial flow.
- `src/render/components/AI/AIOllama.ts:59` sends `trialStartTime` to the Fork process.
- `src/fork/module/Ollama/index.ts:351-393` checks the stored license code against the machine ID and rejects chat after three days when no valid license is present.
- The same file has unrelated Ollama runtime/version functionality. Do not remove it while removing the chat entitlement check.

### Image compression

- `src/render/components/Tools/ImageCompress/setup.ts:282-333,445-451,473-481` persists and sends the trial timestamp.
- `src/render/components/Tools/ImageCompress/BatchImage.vue:191-205` computes the UI lock.
- `src/fork/module/Image/index.ts:147-190` independently enforces the three-day trial.
- `package.json` includes `sharp`; compression is implemented locally. Preserve the compression task queue, progress reporting, backup behavior, and error handling.

### Screenshot capture

- `src/render/components/Tools/Capturer/index.vue:63-72,138-153,252-274` contains the three-day trial UI state and disabled action buttons.
- `src/render/components/Tools/Capturer/setup.ts:8-24,27-45` persists the trial timestamp and blocks config synchronization after expiry.
- No license/trial check was found in `src/main/core/Capturer.ts` during this static search. The coding agent must still test the complete IPC path and any shortcut invocation before concluding that all capture paths are unlocked.

## 5. License lifecycle

- `src/shared/license.ts:1-49` defines the RSA public key, decrypts the license code, and compares the decoded UUID with the machine ID.
- `src/fork/module/App/index.ts:46-48,121-203` contains license initialization/refresh logic and calls `api.one-env.com`.
- `src/main/Application.ts:261` automatically invokes the Fork `App.start` method during app initialization.
- `src/render/components/Setup/store.ts:22-45,63-120,125-146` stores `isActive`, calls license initialization, and shows a seven-day license-expiration popup.
- `src/main/core/IPCHandler.ts:396-407` persists and broadcasts returned license codes.
- `src/main/core/ServerManager.ts:138-141` copies the configured license into `global.Server.Licenses`.

For the community build, local feature gates must stop using this state. Avoid automatic license requests on startup. An optional explicit official-license action may remain for the official catalog.

## 6. Plugin Market and existing protections

### License restriction

- `src/main/plugins/PluginManager.ts:148-181` injects `licenseCheck`, defaulting to `verifyLicenseCode(global.Server.Licenses)`.
- `src/main/plugins/PluginManager.ts:818-845` checks the license in `installInternal` before any download. This applies to official and user-added sources today.
- `src/render/components/Setup/Plugins/index.vue:394-407,435-475` gates the install action on `SetupStore.isActive` before considering source type.
- `src/render/components/Setup/Plugins/controller.ts:153-175` sends plugin id, version, artifact URL, SHA-256, and source to the main process.
- `src/main/plugins/PluginManager.ts:753-810` already supports user-added third-party registry URLs and marks entries by source.
- `plugins/README.md:245-252` documents third-party registry URLs, SHA-256 requirements, and the active-license requirement.

### Protections that must remain

- `src/main/plugins/PluginManager.ts:526-556` checks install state and per-installation install tokens.
- `src/main/plugins/PluginManager.ts:559-575` documents the random install secret and Electron `safeStorage`.
- `src/main/plugins/PluginManager.ts:851-917` streams downloads, enforces archive size limits, computes SHA-256, checks file count/unpacked size, rejects unsafe paths, extracts to staging, and validates the extracted tree.
- `src/main/plugins/PluginManager.ts:935-1009` validates the manifest/package, commits with rollback, refreshes the plugin runtime, and cleans up.
- `plugins/README.md:218-233` explains install-token behavior and legacy state migration.
- `plugins/tests/plugin-startup.test.ts` covers legacy migration, valid install tokens, tampering, and plugin startup.
- `scripts/plugin-runtime-smoke.ts` runs an Electron plugin install/update/enable/disable/uninstall lifecycle smoke test.

### Important design issue

`PluginManager.installInternal` currently trusts renderer-supplied install fields more than a community build should. The community implementation must resolve the exact catalog entry in the main process and compare source, plugin id, version, artifact URL, and checksum before downloading. Do not accept arbitrary direct URLs in a packaged build.

`PluginManager.listCatalog()` currently de-duplicates catalog entries by plugin id. If multiple registries contain the same id, the source-selection behavior must be explicit and tested.

`plugins/registry.json` does not currently declare a per-plugin license field. Community registry metadata needs an explicit license/redistribution review before publication.

## 7. Windows packaging

- `configs/electron-builder.win.ts` declares `productName: 'FlyEnv'`, `executableName: 'FlyEnv'`, `appId: 'phpstudy.xpfme.com'`, build version `4.21.1`, and Electron `39.8.10`.
- `configs/electron-builder.win.local.ts` inherits the official identity.
- `scripts/app-builder-win-local.ts` is the local Windows build pipeline.
- `package.json` has `build:win`, `plugin:runtime-smoke`, and many script-based tests.

The community build must use a separate Electron Builder config and script. Do not change the official app identity or reuse its user-data directory.

## 8. Existing project guidance and tests

Read:
- `AGENTS.md`
- `.codex/skills/flyenv-module-boundaries/SKILL.md`
- `docs/skills/flyenv-failure-boundaries/SKILL.md`

Relevant existing test entry points:
- `yarn test:renderer-operation-boundaries`
- `yarn plugin:test`
- `yarn plugin:runtime-smoke`
- `yarn test:helper:contract`
- `yarn test:helper:go`

`AGENTS.md` has stale version/license statements and says automated tests are not configured, but `package.json` contains multiple `test:*` and `plugin:*` scripts. Use the current `package.json` scripts, not the stale testing paragraph.

## 9. Audit limitations

This is a static inspection of the uploaded archive. No application build, Windows runtime, Redis install, or automated test was run during this audit. The source may differ from a later checkout. Reconfirm the code before implementing.

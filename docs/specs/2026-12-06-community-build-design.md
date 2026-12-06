# Community Build Design

**Status:** Approved direction for a coding-agent handoff. The user approved proceeding with a separate community fork and requested specs/plans for an external coding agent.

## 1. Intent

Create a separate native local-development desktop application based on the uploaded FlyEnv 4.21.1 source. The target is Windows 11 x64. Docker must not be required for everyday development. Existing native runtimes and services must remain available, with Redis explicitly retained.

The community build should not require a FlyEnv license to use local development features. It should also support independently maintained community plugin registries without a FlyEnv license. It must not defeat or misrepresent the official FlyEnv Plugin Market's license requirement.

## 2. Approaches considered

### A. Force the official license state to active

Rejected. Setting `SetupStore.isActive` to `true`, manufacturing an activation code, or patching the official installed binary would conflate local feature access with official commercial entitlements. It would also leave backend checks and plugin provenance checks inconsistent.

### B. Build a separate community fork with an explicit policy — selected

Use the uploaded source as the base, build a separate Windows application identity, and introduce an explicit community policy for local features. Local feature gates and trial expirations are removed from the community build. Official catalog installation remains license-gated. User-added community registries can install plugins without a FlyEnv license, subject to provenance and integrity checks.

This reuses the existing application architecture and native runtime managers while avoiding an official-license bypass.

### C. Rewrite the application or replace it with another environment manager

Rejected for this project. It would discard the existing native service modules, Redis implementation, UI, configuration model, and plugin architecture, creating substantially more work and migration risk.

## 3. Goals

1. Build a separate Windows 11 x64 application with an independent app ID, executable, installer name, and user-data directory.
2. Remove all app-enforced local count limits listed in Section 5.
3. Remove the three-day trial restrictions from local Ollama chat and local image compression.
4. Make the screenshot tool's three-day UI lock disappear in the community build; verify the complete IPC path during implementation.
5. Stop local feature gates from depending on `SetupStore.isActive`.
6. Avoid automatic license/activation requests on application startup. Keep any official-license action explicit and optional.
7. Allow installation and updating from user-added community registries without a FlyEnv license.
8. Keep official catalog installation/update license-gated.
9. Preserve native Redis and other existing runtime modules. Do not introduce a Docker requirement.
10. Preserve plugin installation integrity and service lifecycle protections.

## 4. Non-goals

- Do not patch or modify an installed official FlyEnv binary.
- Do not fake official activation state or activation codes.
- Do not bypass the official Plugin Market's license requirement.
- Do not copy, proxy, or rehost official plugin artifacts without verified redistribution permission.
- Do not remove license requirements belonging to third-party software (for example, a `RUSTFS_LICENSE` setting).
- Do not remove Cloudflare, GitHub, model-provider, or other external service quotas. Only remove limits enforced by this application.
- Do not add Docker as a mandatory dependency.
- Do not rewrite the existing Redis service implementation.
- Do not automatically import the official FlyEnv data directory into the community app.

## 5. Local feature entitlement matrix

“Unlimited” means no artificial count cap imposed by this application. Normal operating-system, memory, CPU, provider, and third-party service limits still apply.

| Feature | Current source restriction | Community-build behavior |
|---|---|---|
| Local sites / hosts | Free UI and Fork paths stop adding after three existing hosts | No app-enforced host count limit |
| Language projects | Three projects per language-project collection | No app-enforced project count limit |
| Cron jobs | One total job | No app-enforced job count limit |
| Cloudflare tunnels | One tunnel | No app-enforced tunnel count limit |
| DNS records | One DNS record per tunnel | No app-enforced record count limit |
| Startup groups | One group | No app-enforced group count limit |
| Custom modules | Three custom modules | No app-enforced module count limit |
| Custom-module execution entries | Three entries per custom module | No app-enforced execution-entry count limit |
| Code library | Three snippets | No app-enforced snippet count limit |
| Ollama chat | Three-day trial when no valid license is present | Local chat is not trial-limited |
| Image compression | Three-day trial when no valid license is present | Local compression is not trial-limited |
| Screenshot tool | Three-day trial UI lock | No trial lock in the community build |

For Cloudflare, removing FlyEnv's one-tunnel/one-record limits does not change Cloudflare account or API limits.

## 6. Edition and license policy

### 6.1 Local features

Local feature access must be independent of `SetupStore.isActive` and `global.Server.Licenses`.

Introduce a small typed policy module for the community build. It should enumerate the local features and return enabled for each. It must not fabricate a license state or activation code.

`SetupStore.isActive` may remain solely for optional official catalog access. No local feature component or Fork service may use it to impose a community-build cap.

### 6.2 Official license lifecycle

The uploaded source automatically calls `App-Start` during application initialization and initializes license state from `SetupStore.init()`. In the community build:

- Remove automatic startup license/activation requests and the seven-day license-expiration popup.
- Do not transmit a machine ID to the official license service merely because the app starts.
- If optional official catalog access is retained, fetch/refresh license state only after the user explicitly opens the official-license page or chooses the official catalog action.
- Explain that local features and community plugin sources do not require an official license.
- Keep the official plugin license verification in the main process.

Do not set `isActive` to `true` as a shortcut.

## 7. Plugin-source policy

The plugin market is split by source provenance:

| Source | License required? | Install conditions |
|---|---:|---|
| Official FlyEnv catalog/origin | Yes | Existing official license verification remains in force |
| User-added community registry | No | User acknowledgement, registered source, HTTPS, exact catalog match, mandatory SHA-256, valid manifest and compatibility |
| Direct arbitrary URL in packaged build | Not allowed | Must be represented by a registered catalog entry |
| Development plugin path | Existing development-mode behavior | Preserve existing dev workflow |

The `official` classification must be derived by the main process from a trusted official-source allowlist, not from a registry-supplied `official: true` field or renderer input.

For community sources:

- A registry URL must be explicitly added by the user or configured by the community-build maintainer.
- Registry and artifact URLs must use HTTPS in production.
- A catalog entry must include a SHA-256 digest.
- The main process must resolve the exact catalog entry and verify that `id`, `version`, `source`, artifact URL, and SHA-256 match the install request. Do not trust renderer-supplied source labels or arbitrary URLs.
- The user must acknowledge that third-party plugins execute code in the application.
- Community catalog entries must include explicit license metadata. Plugins may be included only when their license or written redistribution permission has been reviewed.
- Conflicting plugin IDs across sources must be surfaced deterministically; do not silently let one source replace another.

Keep all existing PluginManager security controls: install tokens, per-installation secret, Electron `safeStorage`, checksum verification, archive size/file-count/unpacked-size limits, path traversal checks, extracted-tree validation, manifest validation, platform/architecture checks, rollback, and plugin service stop/recovery.

### Legacy plugin state

- Valid current install-token records continue to load without a fresh license.
- Legacy version-1 records without install tokens must not be silently trusted or automatically activated.
- Keep legacy files/state intact and disabled; tell the user to reinstall the plugin from a trusted community source or use the official migration path if they have a valid official license.
- Do not regenerate a missing install secret for an existing token.

## 8. Windows build identity and data isolation

Use a separate community build configuration rather than changing the official builder.

Provisional working identity:
- Product name: `EnvForge Community`
- Executable name: `EnvForge`
- App ID: `org.envforge.community`
- Installer artifact: `EnvForge-Community-Setup-${version}.exe`
- Output directory: `release-community`

These are placeholders pending a trademark/name review. The app ID and user-data directory must not collide with `phpstudy.xpfme.com` or official FlyEnv's user-data directory.

Set a dedicated community `userData` directory before `ConfigManager` is constructed. Do not share or silently migrate official FlyEnv settings, plugin secrets, plugin state, or runtime directories. Any future migration must be explicit and separately tested.

## 9. Privacy and external services

Separate license traffic from unrelated feature traffic:

- Remove automatic `App-Start` license refresh at startup in the community build.
- Keep user-initiated feedback explicitly user-initiated.
- `Ollama` model metadata and test-image URLs are separate external dependencies, not license checks; do not silently describe them as local/offline. Document or replace them only if a separate decision is made.
- Local Ollama chat, Sharp-based image compression, screenshot capture, and Redis service management should not require a FlyEnv license.
- Do not send machine identifiers to FlyEnv endpoints without an explicit user action.

## 10. Compatibility and project rules

- Baseline: uploaded source archive SHA-256 `484cd8341ad6ca7292a9512af3679766f9c3c90d7e03e0849d0c726c86115d9b`.
- Windows target: Windows 11 x64.
- Existing app stack: Electron, Vue 3, TypeScript, Vite/esbuild, Pinia, Element Plus.
- Keep the existing native service modules and Go helper.
- Do not add new runtime dependencies unless justified.
- Read repository `AGENTS.md`, `.codex/skills/flyenv-module-boundaries/SKILL.md`, and `docs/skills/flyenv-failure-boundaries/SKILL.md` before the corresponding implementation work.
- Preserve existing official build commands and output.

## 11. Definition of done

The community build is ready for a private Windows test when:

1. Every local feature in Section 5 works beyond the old threshold and after the old three-day trial window.
2. No local feature depends on official license state.
3. The official plugin catalog still rejects install/update without a valid license.
4. A user-added community source can install/update without a FlyEnv license after all provenance and integrity checks.
5. A spoofed source, unregistered source, missing checksum, checksum mismatch, unsafe archive, or incompatible plugin is rejected.
6. Current plugin install-token protections still work.
7. Official FlyEnv and the community build can run side-by-side without sharing user data.
8. Redis installs/starts/stops natively on Windows 11 with Docker unavailable.
9. The community installer is built and tested on Windows 11 x64.
10. The legal/redistribution checklist has no unresolved release blocker before public distribution.

## 12. Builder decisions

The coding agent may choose implementation details that do not change the policy above. If a source difference makes a planned change unsafe, stop and report the discrepancy rather than weakening a security control.

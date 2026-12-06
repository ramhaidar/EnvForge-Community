# Community Plugin Sources Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permit license-free installation from user-added community plugin registries while preserving the official catalog license requirement and every existing plugin integrity check.

**Architecture:** Make source provenance a main-process decision. Resolve every install/update request against a registered catalog entry; apply the official license check only to trusted official origins. Community sources require explicit user acknowledgement, HTTPS, exact catalog provenance, SHA-256, license metadata, compatibility checks, and the existing safe installation transaction.

**Tech Stack:** TypeScript, Electron IPC, Vue 3, existing PluginManager, `node:test`, `tsx`, `7zip-min-electron`, Electron `safeStorage`.

**Spec:** `docs/specs/2026-12-06-community-build-design.md`, Section 7.

## Global Constraints

- Official FlyEnv catalog installation/update remains license-gated.
- Community sources do not require a FlyEnv license.
- The main process, not the renderer, decides whether a source is official or community.
- Do not trust registry-supplied `official` fields or renderer-supplied source labels.
- Production community registry and artifact URLs must use HTTPS.
- Every community catalog artifact must include SHA-256 and explicit license metadata.
- Direct arbitrary artifact URLs are not accepted in packaged builds.
- Preserve install tokens, per-installation secrets, `safeStorage`, archive validation, rollback, compatibility, and plugin service lifecycle.
- Legacy v1 plugin records without install tokens remain disabled; do not silently auto-trust them.

## Review Focus

- Renderer supplies a forged `source: 'community'` for an official artifact — reject in Task 2.
- Registry is removed after listing but before installation — reject in Task 2.
- Community registry omits SHA-256 or license metadata — reject before download in Task 1/2.
- Same plugin ID appears in two sources — surface a deterministic conflict in Task 3.
- Existing v2 plugin has a valid install token but no current license — it must continue to load in Task 4.

---

### Task 1: Define source classification and community catalog metadata

**Files:**
- Create: `src/main/plugins/PluginSourcePolicy.ts`
- Modify: `src/shared/plugin/PluginManifest.ts:75-101,176-232`
- Create: `plugins/tests/plugin-source-policy.test.ts`
- Modify: `package.json` — add `test:plugin-source-policy`

**Interfaces:**
- Create:
  ```ts
  export type PluginSourceKind = 'official' | 'community'

  export function classifyPluginSource(
    registryUrl: string,
    officialRegistryUrls: readonly string[]
  ): PluginSourceKind

  export function canInstallFromPluginSource(
    sourceKind: PluginSourceKind,
    hasValidOfficialLicense: boolean
  ): boolean
  ```
- `canInstallFromPluginSource('official', false)` returns `false`.
- `canInstallFromPluginSource('community', false)` returns `true`.
- `FlyEnvPluginCatalogItem` gains optional `license` and `licenseUrl` fields. They are required by policy for installable community entries; legacy official catalogs remain parseable.

- [ ] **Step 1: Write failing tests**
  - `known official registry URLs classify as official`
  - `user-added registry URLs classify as community`
  - `official source requires valid official license`
  - `community source does not require official license`
  - `community catalog entry without license metadata is not installable`

- [ ] **Step 2: Run the focused test**
  - Run: `yarn test:plugin-source-policy`
  - Expected: FAIL because the policy and metadata validation are not implemented.

- [ ] **Step 3: Implement source policy**
  - Maintain a fixed official registry-origin allowlist based on the uploaded source's known endpoints:
    - `https://oss.macphpstudy.com/plugins/registry.json`
    - `https://raw.githubusercontent.com/xpf0000/FlyEnv/master/plugins/registry.json`
  - Keep any test/development override explicit; do not let an arbitrary environment variable silently reclassify a community registry as official.
  - Derive the `official` result in main-process code.
  - Add `license` and `licenseUrl` catalog metadata and validate community entries before allowing install.

- [ ] **Step 4: Run the focused test**
  - Run: `yarn test:plugin-source-policy`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git commit -m "feat: add plugin source entitlement policy"`

---

### Task 2: Verify catalog provenance in PluginManager

**Files:**
- Modify: `src/main/plugins/PluginManager.ts:148-181,753-810,818-845,851-917,1021-1033,1146-1148`
- Create: `plugins/tests/community-plugin-install.test.ts`
- Modify: `plugins/tests/plugin-startup.test.ts`
- Modify: `package.json` — add `test:community-plugin-install`

**Interfaces:**
- Preserve the existing install IPC fields where possible:
  ```ts
  type PluginInstallInput = {
    id: string
    version: string
    apiVersion: number
    url: string
    sha256: string
    source: 'official' | string
  }
  ```
- Add an internal resolver that returns a verified catalog record:
  ```ts
  resolveCatalogInstall(input: PluginInstallInput): Promise<{
    id: string
    version: string
    apiVersion?: number
    url: string
    sha256: string
    sourceUrl: string
    sourceKind: PluginSourceKind
  }>
  ```
- The resolver must compare source, id, version, artifact URL, and SHA-256 with a catalog entry fetched/validated by the main process.

- [ ] **Step 1: Write failing PluginManager tests**
  - `community source installs without an official license when the source is registered`
  - `official source install is rejected without an official license`
  - `official source install succeeds when the injected official license check succeeds`
  - `unregistered community source is rejected`
  - `renderer source label cannot reclassify an official registry entry`
  - `id, version, artifact URL, and checksum must match the catalog entry`
  - `missing community SHA-256 is rejected before download`
  - `external community HTTP registry/artifact URL is rejected`
  - `development localhost fixtures remain usable in test mode`

- [ ] **Step 2: Run tests to verify failure**
  - Run: `yarn test:community-plugin-install`
  - Expected: FAIL because `installInternal` currently applies one license check to every source and does not resolve the exact catalog record.

- [ ] **Step 3: Implement main-process source resolution**
  - Treat the fixed official registry origins as official regardless of renderer input.
  - Require community registry URLs to be present in the persisted `state.sources`.
  - Re-fetch or resolve a validated catalog entry in the main process and compare all install fields exactly.
  - Apply `licenseCheck` only to official sources.
  - Require SHA-256 for every catalog install.
  - Require HTTPS for production community registries and artifacts. Permit loopback HTTP fixtures only in test/development.
  - Reject direct arbitrary URL installs in packaged builds.
  - Make `update(id)` select the source recorded for the installed plugin; do not silently update from a different source.
  - Keep archive streaming, digest computation, size limits, unsafe-path checks, extracted-tree validation, manifest validation, install-token creation, rollback, and service stop/recovery unchanged.

- [ ] **Step 4: Run focused tests**
  - Run: `yarn test:community-plugin-install`
  - Run: `yarn plugin:test`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git commit -m "feat: allow verified community plugin sources"`

---

### Task 3: Update Plugin Market UI and registry source handling

**Files:**
- Modify: `src/render/components/Setup/Plugins/controller.ts:140-180,201-227`
- Modify: `src/render/components/Setup/Plugins/index.vue:394-407,435-475,501-520`
- Modify: `src/shared/plugin/PluginManifest.ts`
- Modify: `plugins/README.md:245-252`
- Create: `plugins/community-registry.schema.example.json`
- Create: `plugins/tests/community-plugin-ui-policy.test.ts`
- Modify: `package.json` — add `test:community-plugin-ui-policy`

**Interfaces:**
- Community catalog entries expose source identity, author, homepage, `license`, `licenseUrl`, artifact URL, and SHA-256.
- Official and community catalog tabs are distinct. The default tab is Community.
- Existing installed/source management controls remain available.

- [ ] **Step 1: Write failing UI/controller tests**
  - `community install does not route to official license page`
  - `official install still routes to optional official-license flow when unlicensed`
  - `third-party source acknowledgement is required before community install`
  - `source URL must be HTTPS in production`
  - `duplicate plugin IDs across sources are surfaced as conflicts`
  - `catalog item key includes source identity`

- [ ] **Step 2: Run tests to verify failure**
  - Run: `yarn test:community-plugin-ui-policy`
  - Expected: FAIL because the current UI gates all catalog entries on `licensed`.

- [ ] **Step 3: Implement the UI**
  - Default to the Community tab.
  - Keep the Official tab separate and license-gated.
  - Remove the global `if (!licensed.value) return` from community installation only; retain it for official entries.
  - Keep and clarify the third-party plugin execution warning.
  - Require HTTPS when adding a production community registry.
  - Display license metadata and source identity.
  - Handle duplicate plugin IDs explicitly instead of silently allowing first-source wins.
  - Do not create or publish a real community registry URL in code; use a configured URL or user-added source.

- [ ] **Step 4: Run focused and plugin tests**
  - Run: `yarn test:community-plugin-ui-policy`
  - Run: `yarn plugin:test`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git commit -m "feat: add community plugin market UI"`

---

### Task 4: Preserve install-token and legacy-state security

**Files:**
- Modify: `src/main/plugins/PluginManager.ts:526-575`
- Modify: `plugins/tests/plugin-startup.test.ts`
- Modify: `plugins/README.md:218-252`
- Create: `plugins/tests/community-plugin-migration.test.ts`
- Modify: `package.json` — add `test:community-plugin-migration`

**Interfaces:**
- Current valid version-2 install-token records continue to load.
- Legacy version-1 records without install tokens remain disabled and intact until reinstalled from a trusted source or migrated through the existing official path with a valid license.

- [ ] **Step 1: Write failing tests**
  - `valid v2 plugin loads without a fresh license`
  - `tampered v2 manifest is still rejected`
  - `legacy v1 plugin without token is not silently activated in community mode`
  - `legacy plugin files and registry state remain intact when migration is refused`
  - `reinstalling from a verified community catalog produces a valid install token`

- [ ] **Step 2: Run tests to verify failure**
  - Run: `yarn test:community-plugin-migration`
  - Expected: FAIL if community mode auto-trusts legacy state or if existing valid tokens stop working.

- [ ] **Step 3: Implement safe legacy behavior**
  - Keep valid install-token verification unchanged.
  - Do not remove the active-license migration check for the official legacy migration path.
  - In community mode, leave tokenless legacy plugins disabled and surface a reinstall notice.
  - Never delete legacy plugin files or regenerate a missing install secret as a fallback.
  - Reinstall through the verified community source path to produce a new valid token.

- [ ] **Step 4: Run focused and existing startup tests**
  - Run: `yarn test:community-plugin-migration`
  - Run the existing plugin startup test command used by the repository.
  - Run: `yarn plugin:runtime-smoke`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git commit -m "test: preserve plugin install integrity in community mode"`

## Completion check

Verify all source-policy cases in the acceptance matrix. A community install succeeding is not enough: prove that official installs still require a license and that tampered/unregistered community packages still fail closed.

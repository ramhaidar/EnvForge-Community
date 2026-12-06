# Community Local Entitlements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove app-enforced local feature caps and local-tool trial expirations from the community build without faking official license state.

**Architecture:** Add a small typed community-local-feature policy that is independent of `SetupStore.isActive`. Replace renderer and Fork entitlement checks with this policy, remove trial timestamps from local-tool operations, and keep optional official-license state separate for official plugin catalog access.

**Tech Stack:** TypeScript, Vue 3, Electron IPC, existing Pinia SetupStore, `node:test`, `tsx`.

**Spec:** `docs/specs/2026-12-06-community-build-design.md`, Sections 4–6 and 9.

## Global Constraints

- Target is Windows 11 x64.
- Docker is not required.
- All local features in the spec's Section 5 are enabled without an official license.
- `SetupStore.isActive` is not a local-feature entitlement.
- Do not manufacture an activation code or set `isActive = true`.
- Official Plugin Market install/update remains license-gated.
- Preserve hosts duplicate-name/port validation, process lifecycle, image backup/progress behavior, Ollama streaming/cancellation, and screenshot IPC behavior.
- Remove automatic license/activation requests at startup; optional official-license actions must be explicit.
- Do not change third-party software license settings such as `RUSTFS_LICENSE`.

## Review Focus

- A user with more than three existing hosts must still be blocked by genuine duplicate host/port validation — test in Task 3.
- A user with a persisted trial timestamp older than 72 hours must still be able to use local Ollama chat and image compression — test in Task 3.
- A malformed or absent official license must not disable local features — test in Tasks 1 and 3.
- Old persisted trial fields must not break config loading — test in Task 3.
- Explicit official-license access must remain possible without an automatic startup request — test in Task 4.

---

### Task 1: Add the community local-feature policy

**Files:**
- Create: `src/shared/community-edition-policy.ts`
- Create: `scripts/community-edition-policy.test.ts`
- Modify: `package.json` — add `test:community-edition-policy`

**Interfaces:**
- Produces:
  ```ts
  export type CommunityLocalFeature =
    | 'sites'
    | 'language-projects'
    | 'cron-jobs'
    | 'cloudflare-tunnels'
    | 'startup-groups'
    | 'custom-modules'
    | 'code-library'
    | 'ollama-chat'
    | 'image-compression'
    | 'screenshot'

  export function isCommunityLocalFeatureEnabled(
    feature: CommunityLocalFeature
  ): true
  ```
- This policy must not read Pinia, `global.Server.Licenses`, machine ID, or network state.

- [ ] **Step 1: Write the failing tests**
  - `all community local features are enabled without license state`
  - `policy exposes only the enumerated local feature keys`
  - Assert every enumerated feature returns `true`.

- [ ] **Step 2: Run the focused test**
  - Add package script `test:community-edition-policy` using `tsx --test`.
  - Run: `yarn test:community-edition-policy`
  - Expected: FAIL because the policy module is not implemented.

- [ ] **Step 3: Implement the policy**
  - Create the typed feature union and pure function in `src/shared/community-edition-policy.ts`.
  - Do not add a mutable “license active” flag.

- [ ] **Step 4: Run the focused test**
  - Run: `yarn test:community-edition-policy`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/shared/community-edition-policy.ts scripts/community-edition-policy.test.ts package.json`
  - `git commit -m "feat: add community local feature policy"`

---

### Task 2: Remove renderer count locks

**Files:**
- Modify: `src/render/components/Host/Index.vue:131-133`
- Modify: `src/render/components/LanguageProjects/Project.ts:271-277`
- Modify: `src/render/components/LanguageProjects/index.vue:448-450`
- Modify: `src/render/components/Cron/Index.vue:109-111`
- Modify: `src/render/components/CloudflareTunnel/setup.ts:24-29,114-131`
- Modify: `src/render/components/StartupGroup/class/StartupGroupStore.ts:85-87`
- Modify: `src/render/components/StartupGroup/Index.vue:84-100`
- Modify: `src/render/components/Setup/Module/module/moduleAdd.vue:429-431`
- Modify: `src/render/components/Setup/Module/moduleItem.vue:209-211`
- Modify: `src/render/components/Setup/Module/moduleItemCustomer.vue:194-196`
- Modify: `src/render/components/Tools/CodeLibrary/codeAdd.vue:120-122`
- Create: `scripts/community-renderer-entitlements.test.ts`
- Modify: `package.json` — add `test:community-renderer-entitlements`

**Interfaces:**
- Consume `isCommunityLocalFeatureEnabled(feature)` from Task 1.
- Local UI lock calculations must not use `SetupStore.isActive`.
- The `StartupGroupStore` creation policy must no longer take `isLicenseActive` as an input.

- [ ] **Step 1: Write failing regression tests**
  - `renderer local feature gates do not depend on SetupStore.isActive`
  - `host and language-project count thresholds are absent from community gates`
  - `cron, tunnel, DNS, startup-group, custom-module, and code-library count thresholds are absent`
  - Use the repository's existing source-level test style where component behavior cannot be isolated without mounting Vue.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `yarn test:community-renderer-entitlements`
  - Expected: FAIL on the current `isActive`/count checks.

- [ ] **Step 3: Replace local locks**
  - Use the community policy for the named feature or remove the now-constant lock branch.
  - Remove navigation that sends a user to the license page when a local feature count is exceeded.
  - Preserve all non-entitlement validation and editing flows.
  - `StartupGroupStore` must expose an add operation without a license parameter.

- [ ] **Step 4: Run focused and existing renderer tests**
  - Run: `yarn test:community-renderer-entitlements`
  - Run: `yarn test:renderer-operation-boundaries`
  - Expected: both PASS.

- [ ] **Step 5: Commit**
  - Commit only the renderer entitlement changes and tests.
  - `git commit -m "feat: remove community local feature limits"`

---

### Task 3: Remove Fork-side host and trial enforcement

**Files:**
- Modify: `src/fork/module/Host/index.ts:156-189`
- Modify: `src/fork/module/Image/index.ts:147-190`
- Modify: `src/fork/module/Ollama/index.ts:351-393`
- Modify: `src/render/components/AI/AIOllama.ts:59`
- Modify: `src/render/components/AI/setup.ts:45-109,125-155`
- Modify: `src/render/components/Tools/ImageCompress/setup.ts:282-333,445-481`
- Modify: `src/render/components/Tools/ImageCompress/BatchImage.vue:191-205`
- Modify: `src/render/components/Tools/Capturer/index.vue:63-72,138-153,252-274`
- Modify: `src/render/components/Tools/Capturer/setup.ts:8-45`
- Create: `scripts/community-fork-entitlements.test.ts`
- Modify: `package.json` — add `test:community-fork-entitlements`

**Interfaces:**
- Remove the `trialStartTime` argument from the Ollama chat IPC call and Fork method.
- Remove the final `trialStartTime` argument from the image compression IPC call and Fork method.
- Keep existing IPC operation names unless the current call contract requires a coordinated change.
- Preserve existing progress and terminal event contracts.

- [ ] **Step 1: Write failing regression tests**
  - `host add path has no license or three-host entitlement guard`
  - `host duplicate name and port validation remains present`
  - `ollama chat no longer receives or evaluates a trial timestamp`
  - `image compression no longer receives or evaluates a trial timestamp`
  - `screenshot actions remain available after an expired legacy trial timestamp`
  - `legacy persisted trial fields are ignored without breaking configuration load`

- [ ] **Step 2: Run tests to verify failure**
  - Run: `yarn test:community-fork-entitlements`
  - Expected: FAIL on the current guards and IPC parameters.

- [ ] **Step 3: Implement the minimal changes**
  - Remove the Host module's duplicated RSA-key/machine-ID entitlement block. Remove license-only imports if they have no other use.
  - Keep Host duplicate-name, protocol-port, SSL-port, and other validation unchanged.
  - Remove the Image module's license and three-day trial rejection. Remove the timestamp argument from renderer/Fork call sites.
  - Remove the Ollama chat license and three-day trial rejection. Keep Ollama streaming, cancellation, and error handling unchanged.
  - Remove local trial-start state and UI locks for Capturer. Ignore old persisted `trialStartTime` values rather than treating them as a lock.
  - Keep image backup/overwrite semantics, task-queue progress, and terminal cleanup unchanged.

- [ ] **Step 4: Run focused tests**
  - Run: `yarn test:community-fork-entitlements`
  - Run: `yarn test:renderer-operation-boundaries`
  - Run: `yarn plugin:runtime-smoke` if shared Fork/plugin IPC code was touched.
  - Expected: focused tests and relevant regressions PASS.

- [ ] **Step 5: Commit**
  - `git commit -m "feat: remove local tool trial restrictions"`

---

### Task 4: Make official-license activity explicit and optional

**Files:**
- Modify: `src/main/Application.ts:261`
- Modify: `src/render/components/Setup/store.ts:63-120,125-146`
- Modify: `src/render/components/Setup/Licenses/index.vue`
- Modify: `src/render/components/Setup/Plugins/index.vue:394-475`
- Modify: `src/fork/module/App/index.ts:121-203`
- Modify: `src/main/core/IPCHandler.ts:396-407` only if the chosen explicit flow changes the message contract.
- Modify: `src/main/core/ServerManager.ts:138-141` only if no remaining code needs the global license field.
- Create: `scripts/community-license-lifecycle.test.ts`
- Modify: `package.json` — add `test:community-license-lifecycle`

**Interfaces:**
- `SetupStore.init()` becomes local-state initialization only.
- Add or reuse an explicit action such as `loadOfficialLicenseState()` that runs only when the user opens the optional official-license page or chooses the official catalog.
- `SetupStore.isActive` remains meaningful only for official catalog access.

- [ ] **Step 1: Write failing tests**
  - `community app startup does not invoke App-Start`
  - `SetupStore initialization does not call licensesInit or show the seven-day expiration popup`
  - `explicit official-license action still refreshes official license state`
  - `local feature policy remains enabled when official license state is false`

- [ ] **Step 2: Run tests to verify failure**
  - Run: `yarn test:community-license-lifecycle`
  - Expected: FAIL on automatic startup license requests.

- [ ] **Step 3: Implement explicit-only license activity**
  - Remove the automatic `App-Start` call from community app initialization.
  - Remove automatic license initialization and the seven-day warning from `SetupStore.init()`.
  - Trigger optional official license refresh only from the explicit license/official-catalog interaction.
  - Update copy to say local development and community sources do not require a FlyEnv license.
  - Do not delete the official verification code while the official catalog remains supported.

- [ ] **Step 4: Run focused tests**
  - Run: `yarn test:community-license-lifecycle`
  - Run: `yarn test:community-edition-policy`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git commit -m "feat: make official license access optional"`

## Completion check

Re-read the feature matrix in the spec. Verify that every local gate has a task and a test. Do not report completion until the Windows build and Redis smoke test in the distribution plan have also been run.

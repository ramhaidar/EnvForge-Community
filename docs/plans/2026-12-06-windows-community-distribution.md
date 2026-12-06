# Windows Community Distribution Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce a separate Windows 11 x64 community installer that can run beside official FlyEnv, uses an isolated data directory, and keeps native Redis without Docker.

**Architecture:** Reuse the existing Windows build pipeline but add a separate Electron Builder configuration and script. Give the community app its own product/executable/app identity and explicitly isolated user-data path. Validate the packaged app and native Redis on Windows 11 x64.

**Tech Stack:** Electron 39.8.10, electron-builder, TypeScript, existing Vite/esbuild build pipeline, Go helper, existing Redis module.

**Spec:** `docs/specs/2026-12-06-community-build-design.md`, Sections 8–10.

## Global Constraints

- Target Windows 11 x64.
- Docker is not a build or runtime prerequisite.
- Preserve official `build:win` behavior and official app identity.
- Community app identity must not equal `phpstudy.xpfme.com`.
- Community user-data path must be distinct from official FlyEnv.
- Keep the existing Redis module and native service lifecycle.
- Use `EnvForge Community` only as a provisional working name pending trademark review.
- Do not publish until the license metadata and third-party redistribution review is resolved.

## Review Focus

- Both apps are installed but one overwrites the other's user-data directory — test in Task 2.
- Community installer reuses the official executable or app ID — test in Task 1.
- Redis starts only when Docker is installed — test in Task 3 with Docker unavailable.
- Official `build:win` regresses — run it or at minimum run its unchanged configuration validation in Task 1.
- Packaged app cannot find the Go helper or native dependencies — test in Task 3 on Windows 11 x64.

---

### Task 1: Add a separate community Windows build configuration

**Files:**
- Create: `configs/electron-builder.win.community.ts`
- Create: `scripts/app-builder-win-community.ts`
- Modify: `package.json` — add `build:win:community`
- Do not modify: `configs/electron-builder.win.ts`
- Do not modify: `configs/electron-builder.win.local.ts`
- Do not modify: existing `scripts/app-builder-win-local.ts`

**Interfaces:**
- New build command: `yarn build:win:community`
- New config must use:
  - `productName: 'EnvForge Community'`
  - `executableName: 'EnvForge'`
  - `appId: 'org.envforge.community'`
  - output directory `release-community`
  - artifact name `EnvForge-Community-Setup-${version}.${ext}`
- The builder script follows the existing Windows local builder's `DoFix`, language asset, esbuild, Vite, and electron-builder sequence.

- [ ] **Step 1: Add a config identity test**
  - Create `scripts/community-builder-config-test.ts`.
  - Assert the community product name, executable name, app ID, output directory, and artifact name are distinct from the official config.
  - Assert the official config values remain unchanged.

- [ ] **Step 2: Run the test to verify failure**
  - Add package script `test:community-builder-config`.
  - Run: `yarn test:community-builder-config`
  - Expected: FAIL because the community config does not exist.

- [ ] **Step 3: Implement the community build config and script**
  - Base the script on `scripts/app-builder-win-local.ts`.
  - Reuse `configs/esbuild.config.win` and the existing Vite config.
  - Build NSIS x64 first. Add portable output only if it can be done without changing official packaging behavior.
  - Keep the official builder untouched.

- [ ] **Step 4: Run the config test**
  - Run: `yarn test:community-builder-config`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git commit -m "build: add separate Windows community package"`

---

### Task 2: Isolate the community user-data directory

**Files:**
- Modify: `src/main/Launcher.ts` before `Application`/`ConfigManager` initialization, or the earliest equivalent startup point
- Create: `src/shared/community-data-path.ts` if a pure path helper improves testability
- Create: `scripts/community-data-isolation-test.ts`
- Modify: `package.json` — add `test:community-data-isolation`

**Interfaces:**
- A single helper resolves the community user-data directory from Electron's app-data root.
- The community path must be stable across upgrades and must not resolve to the official FlyEnv user-data path.

- [ ] **Step 1: Write failing tests**
  - `community data path differs from official FlyEnv data path`
  - `community data path is stable for the same Windows app-data root`
  - `community path is set before ConfigManager reads userData`

- [ ] **Step 2: Run tests to verify failure**
  - Run: `yarn test:community-data-isolation`
  - Expected: FAIL because the community data path is not configured.

- [ ] **Step 3: Set the path before app initialization**
  - Call `app.setPath('userData', dedicatedCommunityPath)` before `Application` constructs `ConfigManager`.
  - Do not copy official `user.json`, plugin secrets, `plugins.json`, runtime directories, or service config automatically.
  - Document the path in the community build README.

- [ ] **Step 4: Run focused tests**
  - Run: `yarn test:community-data-isolation`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git commit -m "build: isolate community app data"`

---

### Task 3: Build and smoke-test on Windows 11 x64

**Files:**
- Create: `scripts/community-build-smoke.md`
- Create: `scripts/community-redis-smoke.md`
- Modify: community build docs only

**Interfaces:**
- Build command: `yarn build:win:community`
- Existing Redis module entry point remains `src/fork/module/Redis/index.ts`.
- No Docker service or Docker CLI is used by the smoke test.

- [ ] **Step 1: Build on Windows 11 x64**
  - Run: `yarn install`
  - Run: `yarn postinstall`
  - Run: `yarn build:win:community`
  - Expected: successful x64 NSIS artifact under `release-community`.

- [ ] **Step 2: Verify installer identity**
  - Confirm installed product name, executable name, app ID, installer name, and user-data directory.
  - Confirm the community app does not overwrite or share official FlyEnv configuration.

- [ ] **Step 3: Run side-by-side smoke**
  - Install/launch official FlyEnv and the community build on the same Windows 11 machine.
  - Confirm both can remain installed and launch independently.
  - Confirm their user-data directories, plugin state, settings, and runtime directories are separate.

- [ ] **Step 4: Run native Redis smoke with Docker unavailable**
  - Ensure Docker Desktop/Engine is not installed or is stopped and unavailable on PATH.
  - Install or select a Redis version through the existing FlyEnv Redis module.
  - Initialize config, start Redis, verify the process/port, stop Redis, and confirm the process exits.
  - Open Redis Commander if its runtime is available.
  - Record the exact Redis version and command/output used for verification.

- [ ] **Step 5: Commit the smoke report**
  - Record actual Windows version, architecture, build artifact name, Redis version, Docker availability, and pass/fail outcomes.
  - Do not mark the plan complete if the build or smoke was not run on Windows 11 x64.

---

### Task 4: Complete release documentation and licensing gate

**Files:**
- Create or update: community README / release notes
- Update: `docs/legal/redistribution-review.md` with actual audit results
- Keep root license and notices unchanged pending review

**Interfaces:**
- Release documentation states the community build is independent and not endorsed by FlyEnv's author.
- All retained copyright/license notices are preserved.

- [ ] **Step 1: Check all distribution contents**
  - Inventory plugins, downloaded runtime archives, helper binaries, icons, fonts, screenshots, and bundled dependencies.
  - Identify license/redistribution terms for each item.

- [ ] **Step 2: Resolve license metadata discrepancy**
  - Obtain project-owner/legal clarification for root BSD 3-Clause versus `package.json`/`AGENTS.md` MIT declarations.
  - Do not guess or silently edit license declarations.

- [ ] **Step 3: Verify branding and notices**
  - Use a distinct product name and app identity.
  - Preserve required copyright and license notices.
  - Do not use FlyEnv's name to endorse/promote the fork without written permission.

- [ ] **Step 4: Record release decision**
  - Mark each checklist item as cleared, blocked, or not applicable.
  - Public release is blocked while license scope or plugin redistribution rights remain unresolved.

## Completion check

A successful build command alone is not completion. Require a Windows 11 x64 installer, side-by-side identity/data-isolation test, native Redis test with Docker unavailable, and a completed redistribution review.

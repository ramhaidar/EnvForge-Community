# EnvHarbor Community - Agent and Maintainer Guide

Permanent rules for anyone - human or agent - changing this repository. Read this file and
`docs/development/repository-structure.md` before the first edit of a session.

## Project identity

**EnvHarbor Community** is an independent, Windows-first fork of FlyEnv, an All-In-One Full-Stack
Environment Management Tool built with Electron and Vue 3. Services run natively; Docker is not a
requirement.

- **Version**: 4.21.2
- **Electron**: 45.7.0
- **Licence**: BSD-3-Clause (see `LICENSE`; metadata aligned to it by owner decision on 2026-12-11)
- **Upstream**: FlyEnv by Pengfei Xu, <https://github.com/xpf0000/FlyEnv>. This fork is not endorsed
  by upstream; `THIRD_PARTY_NOTICES.md` and `LICENSE` carry the attribution.
- **This repository**: `ramhaidar/EnvHarbor-Community`
- **Qualification scope**: Windows 11 x64, community edition, unsigned local build. macOS and Linux
  code paths exist upstream and must not be broken casually, but they are not qualified here.
- **Release status**: public binary release is blocked. `docs/release/final-verdict.md` is the
  single verdict; `docs/release/release-acceptance-matrix.md` is the single acceptance record.

## Before you edit

1. Read this file and `docs/development/repository-structure.md`.
2. Run `git status` and read it. Treat changes you did not create as a collaborator's work: never
   delete, revert, reset or overwrite them. Re-read a file before editing it.
3. Identify the module or directory that already owns the subject. Prefer an edit there.
4. Check the frozen artifacts: `yarn.lock`, `package.json` dependency versions,
   `E:\EnvHarbor-builds\candidate-22`, `E:\EnvHarbor-builds\source-22` and every other surviving
   candidate directory. A reorganized working tree is not the tree that produced candidate 22, and
   it must never be described as it.
5. Before any FlyEnv upstream update, upstream provenance investigation or release preparation tied
   to an upstream update, read `.codex/skills/envharbor-upstream-sync/SKILL.md`, then the canonical
   checkpoint `docs/development/upstream-sync.json` and its procedure
   `docs/development/upstream-sync.md`. The checkpoint, not `package.json`, says which upstream
   commits are integrated. A successful integration appends its history entry and advances
   `integratedThrough` in the same reviewed change set.

## Architecture

Electron multi-process layout; do not rename or relocate these trees.

### Main process - `src/main`

Command relay between renderer, fork process and OS. Key files: `index.ts` (entry), `Launcher.ts`
(bootstrap, single-instance lock), `Application.ts` (window and IPC control). Managers:
`WindowManager`, `TrayManager`, `MenuManager`, `ConfigManager`, `ForkManager`, `NodePTY`.

### Fork process - `src/fork`

Executes heavy and long-running commands off the main thread. `index.ts` (entry), `BaseManager.ts`
(dispatch), `module/Base/index.ts` (service base class). Each service owns `_startServer`,
`_stopService`, `fetchAllOnlineVersion`, `installSoft`. Fork modules own child processes, PID/port
state and companion shutdown.

### Renderer - `src/render`

Vue 3 application. `main.ts`, `App.vue`, `core/type.ts` (module types), `components/` (per module),
`store/` (Pinia), `util/`, `style/`.

### Shared and helper - `src/shared`, `src/helper-go`

Cross-process utilities (`ForkPromise`, `Process`, `child-process`, `utils`) and the Go helper binary
used for Windows admin work. The Go binary is the only helper; no Node helper tree exists in this
fork.

### i18n - `src/lang`

JSON translation files per language, wired through `src/lang/index.ts`. Add strings in the locale
files, never English-only text in a component, then regenerate with
`corepack yarn build:language-assets`.

## Module boundaries and operation ownership

Applies to every new or changed module, renderer IPC flow, service lifecycle, background operation,
download, installation, web panel or external process. Read
`.codex/skills/flyenv-module-boundaries/SKILL.md` before such a change.

- UI state belongs to the mounted component; it may reset when the page is destroyed.
- Shared domain state belongs to Pinia or the established module store. New module-owned state
  defaults to a module-local class bound with `reactiveBind`.
- Long-running renderer operations belong to a module-local singleton controller that owns the full
  lifecycle: preconditions, request snapshot, IPC callbacks, notices, terminal result, re-entry
  guard and cleanup. A generic loading map is not a controller.
- Entry pages bind controller state and commands; they do not own operation IPC, progress, notices,
  terminal errors or listener cleanup.
- Renderer state is never the source of truth for process liveness. Fork modules own child
  processes, PIDs, ports and companion shutdown.

New module constraints, unless the owner explicitly authorizes an exception for that module:
persist with `StorageSetAsync`/`StorageGetAsync` rather than `config.setup`; no new Pinia store; reuse
`ModuleInstalledItem.start()/stop()/restart()` with `startExtParam`/`stopExtParam`; keep module-only
types, helpers and policies inside the module directory.

Failure boundaries: read `docs/skills/flyenv-failure-boundaries/SKILL.md` before implementation and
again during review. Define success by the user's requested outcome, classify each step as required,
independent or supplementary, let a supplementary failure (for example DNS refresh after a hosts
write) report only itself, skip invalid candidates individually with a reason, propagate required
failures to dependents, and preserve completed side effects. Report partial completion honestly.

## Adding a service module

1. Add the type to `AppModuleEnum` in `src/render/core/type.ts`.
2. Create `src/fork/module/<Name>/index.ts` extending `Base`.
3. Create `src/render/components/<Name>/` with `Module.ts`, `Index.vue`, `aside.vue`.
4. Add `src/lang/*/<name>.json` and register it in `src/lang/index.ts`.
5. Add the regression tests in the owning suite and register any new script in `package.json`.

Follow the existing module patterns rather than inventing a fourth layer.

## Build and test

Qualification runs only the commands below. Never start a packaging build, a release, a tag or a CI
dispatch without explicit, current authorization.

```bash
corepack yarn install            # dependencies; yarn.lock is frozen
corepack yarn deps:install       # community dependency staging
corepack yarn electron:install   # runtime binary; Electron 42+ no longer downloads it in postinstall
corepack yarn dev                # development app
corepack yarn test:community     # main local regression set
corepack yarn test:plugin-policy # plugin admission gate; CI requires it
corepack yarn check:repo-layout  # read-only layout check
corepack yarn test:repo-layout   # fixture tests for the layout checker
corepack yarn check:upstream-sync --verify-git  # upstream provenance record and ancestry
corepack yarn test:upstream-sync                # fixture tests for that validator
```

Production packaging entrypoints (`build:win:community`, `build:win:community:release`, the ZIP
assembler) exist and are documented in `COMMUNITY-BUILD.md`. Running them is an authorized release
action, not a routine step.

Toolchain: CI pins Node 24 and yarn 1.22.22 through `corepack`; `yarn.lock` is v1. No `lint`,
`typecheck` or `test` script exists, so `CONTRIBUTING.md`'s `yarn lint` has no target; the root
`eslint.config.mjs` and `prettier.config.mjs` are the direct entry points. `test/*.test.ts` has no
runner script - `test:community` covers `scripts/*-test.ts` only. `postinstall` runs `patch-package`
and `electron-builder install-app-deps`, which is why `patches/` must stay byte-stable.

Do not run the whole test matrix to validate a documentation change. For docs or layout work,
`corepack yarn check:repo-layout` plus `git diff --check` is the narrowest gate; otherwise run the
suite that owns the paths you touched.

## Repository rules

1. **One subject, one current document.** Prefer modifying the canonical existing file over creating
   another `FINAL`, `NEW`, `FIXED`, `PLAN`, `REVIEW`, `PROMPT`, `README2` or date-stamped handoff at
   the root. One task, one bounded diff, one source of truth.
2. **No new root files without a reason.** The root is for product and tooling contracts. A new root
   entry needs a documented justification and an update to
   `docs/development/repository-structure.md`; `yarn check:repo-layout` will fail on anything
   unapproved.
3. **Placement.** Lasting guides go to `docs/guide/` or `docs/development/`; design sources to
   `docs/branding/`; rights records to `docs/legal/`; release and qualification records to
   `docs/release/` at their canonical names; superseded material to `docs/archive/<topic>/` with an
   index; tests with their established suite; generated output, logs, exports and drafts to `tmp/`.
4. **Every new file earns its place.** State its purpose, owner, canonical location and lifetime.
   New docs and tools are kebab-case; `YYYY-MM-DD` prefixes only for historical evidence whose date
   is known. No placeholder directories, no duplicate manifests, no contradictory status reports.
5. **Moving a file is a verified change.** Check references, check Git tracking, prove content
   identity, prefer `git mv`, update active consumers in the same change, validate from the
   repository root. No broad search-and-replace, no symlink workaround, no hidden duplicate. Preserve
   history and upstream attribution, and keep public CLI and script names stable.
6. **Session hygiene.** Append to the existing ledger
   (`docs/release/qualification/session-ledger.md`) only when release work genuinely warrants it.
   Routine work does not create reports. Ephemeral plans, debug traces and prompts stay outside
   tracked source. A handoff states changes, tests, limitations, the remaining decision, and stops.
   Documentation-only work never creates a release candidate.
7. **Before finishing.** Inspect the diff. Verify no unexpected file, directory or secret appeared.
   Confirm the suites that own the touched paths pass. Clean only scratch you created. No commit,
   push, tag, build or publish without explicit authority. Keep blockers visible; never work around a
   licensing, security or legal gate.
8. **Worktree lifecycle.** Isolate a risky integration in a linked worktree when that reduces risk,
   name it after its purpose, and record its branch, base commit and evidence location in the same
   request that creates it. Keep qualification evidence outside transient checkouts. After the
   integration is verified and local consolidation is explicitly authorized, fast-forward the main
   checkout (`git merge --ff-only <verified-sha>`), verify it from its own directory, preserve any
   untracked work outside the worktrees, then retire the temporary worktree with
   `git worktree remove` and no `--force`; keep the integration branch as the provenance ref and
   report what still exists. Never leave the only working copy in a temporary directory without
   saying so, and never treat local consolidation as publication authority.

## Hard constraints

- Do not change: application version, Electron version, dependency versions, `yarn.lock` bytes,
  licensing text, paid-service behaviour, TLS handling, DPAPI behaviour, process ownership rules,
  migration semantics, Redis behaviour, plugin admission, installer behaviour.
- Do not require Docker, add a package manager, or introduce a monorepo or new framework.
- Do not run a global FlyEnv to EnvHarbor replacement. Branding flows through
  `src/shared/community-branding.ts` and the classification map in
  `scripts/fixtures/branding-classification.ts`; upstream attribution, official licence text, helper
  binary names, certificate names and internal identifiers stay unchanged.
- Keep the BSD-3-Clause licence in `LICENSE`, `package.json` and this file in agreement. Changing it
  is an owner decision.
- Keep `release-community/` out of version control (it is git-ignored) and never commit build
  artifacts, logs or machine-specific paths.
- Do not run destructive cleanup: `git clean -fdx`, `git reset --hard`, recursive wildcard removal,
  cache purges, force moves. No elevation.
- Do not delete user or runtime data, credentials, evidence, legal material, upstream files or
  unknown work.
- Never kill processes by image name. Target an owned PID, or the process's own reported port.
- Do not weaken or repoint a test, gate or assertion to make a change pass.

## Security notes

Privileged operations go through the Go helper; renderer and fork code never self-elevate. Plugin
source admission is enforced app-side (`assertScannedPluginAllowed`, `computeInstallToken`); a
record without a valid token stays disabled. Release artefacts are unsigned locally; signing,
notarization and protected-environment publication are owner gates.

## Resources

- Upstream project: <https://www.flyenv.com>, <https://github.com/xpf0000/FlyEnv>
- Fork guide index: `docs/README.md`
- Community build: `COMMUNITY-BUILD.md`
- Contribution rules: `CONTRIBUTING.md`

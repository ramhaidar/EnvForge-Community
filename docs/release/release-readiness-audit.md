# EnvForge Community — Release Readiness Audit

Audit performed 2026-12-07 against `14a46df6` with the toolchain recorded in
`docs/release/release-baseline.md`. Unlike `docs/audit/2026-12-06-source-audit.md`,
which inspected an archive without executing anything, every claim below comes from
a command that was actually run in this session.

Severity: **P0** blocks any distribution · **P1** blocks public release · **P2**
must be fixed or explicitly accepted · **P3** hygiene.

Status: `FIXED` (change in the working tree, test proves it) · `OPEN` (no change
yet) · `BLOCKED` (cannot be resolved by engineering here) · `ACCEPTED` (owner
decision, recorded).

## Findings

| ID | Sev | Finding | Evidence | Status |
| --- | --- | --- | --- | --- |
| A1 | P1 | `setup.windowsPrivilege.elevated` was missing from `COMMUNITY_BRANDED_PATHS`, so 32 of 34 locales rendered "FlyEnv läuft als Administrator" while English was already neutral. | `src/shared/community-branding.ts`; reproduced by `scripts/community-locale-branding-test.ts` (30 offenders); mutation check: removing the new entry returns the test to failing | FIXED |
| A2 | P2 | `plugins/ntp-server/render/aside.vue` used a raw `<el-switch>`, bypassing the shared `ServiceSwitch` contract that every other aside follows; `scripts/renderer-operation-boundaries-test.ts` failed on it. Introduced by `e88ef474` (2026-11-22), i.e. it pre-dates the community work. | test output before fix: `AssertionError: plugins\ntp-server\render\aside.vue` | FIXED |
| A3 | P2 | `scripts/startup-documents-test.ts` had been failing since `ServerPath.ts` began calling `getPath('exe')` and `admitsPluginRuntimeSmoke`; the vm harness had no stub and its `getPath` stub threw for every non-`home` path. Documents-path regression coverage was dark. | `ReferenceError: admitsPluginRuntimeSmoke is not defined` then `Error: Failed to get 'documents' path` | FIXED |
| A4 | P2 | `scripts/shell-init-test.ts` matched `shell/flyenv.sh` with a forward slash only, so the profile-write test always failed on Windows. | `The input did not match /source "[^"]+shell\/flyenv\.sh"/` | FIXED |
| A5 | P2 | Seven community test files existed but were not registered in `package.json`: branding, hosts isolation, lang placeholders, language-projects table layout, redis config relocation, redis process ownership, startup group validation. They could not be run by any script. | `package.json` before change | FIXED (now `test:community-*`, `test:redis-*`, `test:lang-placeholders`, `test:language-projects-table-layout`, `test:startup-group-validation`; aggregate `test:community`) |
| A6 | P1 | The packaged app carried `resources/app-update.yml` with `provider: github, owner: ramhaidar, repo: FlyEnv` — a foreign update feed — while the build config declares `publish: []`. Runtime gating (`shouldCheckForUpdates()` false in community builds, early return at `src/fork/module/App/index.ts:231`) made it inert, but a foreign endpoint must not ship. | `release-community/win-unpacked/resources/app-update.yml`; `src/shared/build-edition.ts:9` | FIXED — electron-builder writes the file for the inherited publish provider, so the community config now has an `afterPack` hook that deletes it before the installer and portable targets are built. Proven by a second full build from a deleted `win-unpacked`: file absent, log shows `community build: removed foreign resources/app-update.yml` |
| A7 | P2 | Upstream release metadata is tracked at the repository root: `latest.yml`, `latest-linux.yml`, `latest-linux-arm64.yml`, `latest-mac.yml`, `latest-mac-arm64.yml`, `app-update.yml` (`owner: xpf0000`). `latest.yml` names `FlyEnv-Setup-4.21.1.exe`. This is upstream publication metadata, not EnvForge data. | `git ls-files` lines 34, 223–227 | OPEN |
| A8 | P1 | License declarations disagree: `LICENSE` is BSD 3-Clause (`Copyright (c) 2023, 徐鹏飞 (Pengfei Xu)`), while `package.json` declares `"license": "MIT"` and `AGENTS.md` repeats MIT. | `LICENSE`, `package.json` | **CLOSED 2026-12-11** — owner decision aligned `package.json` and `AGENTS.md` to BSD-3-Clause; the audit wording above records the state on 2026-12-07 |
| A9 | P1 | Third-party redistribution rights are unresolved for plugins, Sharp/libvips, Electron, the Go helper, and any official artifacts referenced by the app. | `docs/legal/redistribution-review.md` | BLOCKED — see `docs/release/license-inventory.md` |
| A10 | P3 | Two Homebrew strings embed upstream documentation URLs (`https://flyenv.com/...`) in all 34 locales: `ai.brewNotInstall`, `versionmanager.noBrewFound`. | `rg -n "flyenv.com" src/lang/*/ai.json` | FIXED - the links are kept because they are the only install guide that exists, and every one of the 48 occurrences now reads "FlyEnv upstream documentation: ..." so it cannot be mistaken for EnvForge documentation. No EnvForge URL was invented |
| A11 | P3 | `src/fork/module/App/index.ts` still contains upstream service calls. `App.start()` has **no call site**; `feedback` posted to `api.one-env.com/api/app/feedback_app`; `licensesInit`/`licensesRequest` run only when the user opens the official-licence page. | `rg -n "app-fork:app" src` -> 6 sites | PARTIALLY FIXED - community feedback now writes a local report and the main-process handler rejects submission; the official-licence calls remain reachable only from the official-licence page by design |
| A12 | P2 | `release-community/win-unpacked/` ships `LICENSE.electron.txt` and `LICENSES.chromium.html` but no project `LICENSE`/`THIRD_PARTY_NOTICES.md`. | packaged tree inspection | FIXED - `extraResources` copies `LICENSE`, `THIRD_PARTY_NOTICES.md`, `license-inventory.md` and the LGPL/Apache licence texts to `resources/legal/`, and `scripts/community-release-artifacts.ts` fails the build if any of them is missing or empty |
| A13 | P1 | An RSA **private** key was embedded in source: `src/fork/module/Host/HostFile.ts` used it with `node-rsa` to obfuscate `host.json`, while the matching public key sat beside it and decrypted the file. Both halves shipped in the client, so the scheme had no confidentiality and no authenticity. | file inspection; secret-pattern scan over tracked sources | FIXED - both key literals and `node-rsa` removed; `host.json` is now versioned plain JSON with a SHA-256 checksum; legacy encrypted files are preserved as `host.back.json` with an actionable error; regression tests in `scripts/community-host-store-test.ts` |
| A14 | P2 | The built executable reported `CompanyName: Pengfei Xu` because `package.json` carried the upstream author. | `(Get-Item EnvForge.exe).VersionInfo` | FIXED - `author`/`copyright`/`description` now name EnvForge Community contributors while the upstream copyright stays in `LICENSE`, `THIRD_PARTY_NOTICES.md` and the copyright string |
| A15 | P1 | `Host.list()` swallowed every `fetchHostList` error and resolved `{host: []}`, so an unreadable `host.json` looked like "no sites" and the next save overwrote it. | code inspection of `src/fork/module/Host/index.ts`; test that reproduces the silent empty list | FIXED - the error is surfaced as `hostError` with the recovery path, the UI shows the reason and reveals the file, and a `host.json.recovery-required` marker blocks saves until recovery is authorised |
| A16 | P1 | The release workflow interpolated `${{ inputs.* }}` directly into `run:` scripts (shell-injection surface), used `setup-node`'s `cache: yarn` before Corepack existed, and pinned actions by moving tags. | workflow inspection | FIXED - inputs go through `env:` and are quoted, the version is validated against an explicit pattern, Corepack is provisioned first, actions are pinned to commit SHAs, and `community-workflows-test.ts` fails if interpolation returns |
| A17 | P2 | The release workflow attached no SBOM/evidence and did not verify the tag or the source commit, so a published artifact could not be tied to a revision. | workflow inspection | FIXED - the build resolves `git rev-parse HEAD`, requires `v<version>` to point at it, generates a fresh SBOM, writes release evidence, validates the packaged artifacts and re-verifies checksums before publishing |

## Test execution record

Every command below was run in this session. `tsx --test` runs `node:test`.

### Community and plugin policy suites

| Command | Result |
| --- | --- |
| `tsx --test` on 20 community scripts (`test:community` aggregate) | 81 tests, 81 pass, exit 0 |
| `tsx --test` on 9 plugin policy/security tests (`test:plugin-policy`) | 55 tests, 55 pass, exit 0 |
| `tsx scripts/plugin-test.ts ai-memory` | exit 0, `plugin contract passed: ai-memory@0.1.5` |
| `tsx scripts/helper-go-test.ts test` | exit 0 |
| `tsx scripts/helper-go-test.ts vet` | exit 0 |

### Windows regression sweep (27 commands, all exit 0)

helper contract, helper version sync, renderer operation boundaries, language project
ports, startup group runner, startup documents, shell init, window presentation,
windows git bash, windows helper path args, service start diagnostics, php extension
sources (+ controller), php loaded extensions, podman list parse, podman connection,
flutter android, mcp tool groups, mcp tool metadata, mcp http stop, plugin mcp
registry, plugin mcp audit, mkcert batch, data root lease, plugin build contract,
Go helper test, Go helper vet.

Log: `tmp/release/sweep-final.log` (local, gitignored). No failures.

### Notes on the pre-fix sweep

The first sweep produced four non-zero exits; all four are now explained:

- `renderer-operation-boundaries`, `startup-documents`, `shell-init` — real defects, fixed (A2–A4).
- `plugin-test` — the script requires a plugin name argument; running it under `tsx --test`
  is a misuse, not a failure. Correct invocation passes.

## Negative and exhaustive claims

- "No other shipped locale leaks the upstream product name" — backed by
  `test:community-locale-branding`, which loads every `src/lang/<locale>/*.json`
  the way `scripts/build-language-assets.ts` does, applies the real branding
  function, and lists remaining occurrences. Coverage: 34 locales × ~50 namespaces.
  CBM coverage was not consulted for this claim because the audit walks the
  filesystem directly and does not depend on the symbol graph.
- "No community test is unregistered" — backed by comparing `package.json` script
  targets against the `scripts/*community*test.ts` file list (A5 closed the gap).

## Open blockers

| Gate | Why it is blocked | What would unblock it |
| --- | --- | --- |
| Clean-machine installation | no Windows Sandbox and no spare VM on this host | a disposable Windows 11 VM or Sandbox |
| Official/community concurrency | no licensed FlyEnv build installed; downloading an unofficial build is prohibited | a legitimate FlyEnv installer |
| License scope (A8) | requires the copyright holder's decision | owner statement |
| Third-party rights (A9) | requires per-component permission analysis by the rights holder | owner/legal review |
| Code signing | no certificate | signing identity + policy |

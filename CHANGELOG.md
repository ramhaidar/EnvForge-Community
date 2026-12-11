# Changelog

Format: date, change, evidence. Versions follow `docs/release/versioning-policy.md`.
Only changes verified in this review are listed; nothing here is a claim about
upstream history.

## 4.21.2 — publication run 48814213980: failure and correction (2026-12-11, no release)

Run [48814213980](https://github.com/ramhaidar/EnvHarbor-Community/actions/runs/48814213980) on `13626183f` built and verified the whole candidate, created `v4.21.2` at that commit, then failed before publishing. No release exists; the tag was left untouched.

| Item | Value |
| --- | --- |
| First failure | step 32, `Recheck every published byte immediately before the release` |
| Command | `node scripts/release-format-policy.mjs --list-assets --version "4.21.2"` |
| Error | `::error::release-format-policy: --version must be X.Y.Z`, exit 1 |
| Cause | pairwise argv parsing: the valueless `--list-assets` consumed `--version` as its value, so the documented invocation never worked |
| Skipped | `Publish the built bytes`, so nothing was released |
| Correction | `3357985ea`: valueless flags parse; tag guard and tag step are resume-safe; evidence records who created the tag |
| Tag / release | `v4.21.2` at `13626183f` / absent |

Steps 1-31 of the build job passed, including all required suites, the Electron `45.7.0` assertion, all nine pinned native source downloads and offline verification, SBOM generation and the release build.

## 4.21.2 — release workflow: conventional publish path (2026-12-11, not dispatched)

`community-release.yml` no longer requires a cross-run candidate promotion before publishing. One dispatch builds, tags and releases the same bytes. No workflow run, tag or publication happened at the time this section was written; run 48814213980 later created the tag (see the section above).

| Item | Before | After | Evidence |
| --- | --- | --- | --- |
| Modes | `validate`, `dry-run`, `promote` | `validate`, `publish` | `test:community-workflows`, `test:community-publish-workflow` |
| Version input | typed semver checked against `package.json` | none; read from `package.json` by `release-version-preflight.mjs` | guard step output `version`/`tag` |
| Tag | never created; promotion required the tag to already exist | created at the built commit via `gh api git/refs`, read back and compared | `Create the tag at the built commit` |
| Release | separate `promote-publish` job on downloaded artifacts | same-run `publish` job, the only `contents: write` job | `Publish the built bytes` |
| Approval | `approval` job gated `promote` | protected `release` environment on the building job | `required_reviewers` check precedes the install |
| Pre-release | none | `prerelease` input, default `true` | `--prerelease` |
| Cross-run inputs | run ID, attempt, source commit, manifest SHA | removed | no `actions/runs` lookup, no `download-artifact` |
| Artifact upload | candidate and evidence uploads | none; the retained stage is published in-run | `release-format-policy.mjs --list-assets` |

Still required before a publication: the protected `release` environment with required reviewers, a recorded clearance for `legal_clearance=true`, and a signing decision (the build is unsigned and says so). `actionlint` clean; 66 workflow and release-tooling tests pass locally.

## 4.21.2 — Electron 45.7.0 migration (2026-12-12, source only)

Branch `electron/45.7.0-migration` cut from the verified integration merge `994eb6e94`. Fork-local work: `upstream-sync.json` `integratedThrough` stays `be374583a64117bd349038aa2613ef19384aa91f` (tap v4.21.2). No packaging build, push, tag, dispatch or publication happened.

| Item | Before | After | Evidence |
| --- | --- | --- | --- |
| `electron` | 39.8.10 | 45.7.0 (exact) | 12 -> 0 advisories (OSV querybatch); 45 EOL 2027-04-27 |
| Electron pins | 39.8.10 in 6 places | 45.7.0 everywhere | builder configs, CI `EXPECTED_ELECTRON`, notices, SBOM, smoke fixtures |
| `node-abi` | 4.33.0 | 4.43.0 | `@electron/rebuild` could not map ABI 150 for 45.7.0 |
| Electron binary provisioning | postinstall download | `yarn electron:install` | Electron 42 removed the postinstall download; CI and release call it after the frozen install |
| Plugin install secret | sync `safeStorage` | async `safeStorage` | sync API deprecated in 45, removed in 46; both call sites already async |
| `shell-quote` (dev, via `concurrently`) | 1.9.0 | 1.12.0 | the only critical advisory |
| `compression` / `@vue/server-renderer` / `@xmldom/xmldom` / `glob` / `postcss-selector-parser` / `brace-expansion` | see audit | fixed inside existing ranges | 300 -> 155 advisory records, high 203 -> 90, critical 1 -> 0 |

- Native modules rebuilt at `electronVersion=45.7.0 arch=x64` (`@xpf0000/node-window-manager`, `dtrace-provider`, `node-pty`). Under the 45.7.0 binary: node 24.23.0, modules ABI 150, NAPI 10. `node-pty` ConPTY spawn echoed and propagated exit 7, `dtrace-provider` created and enabled, `node-window-manager` loaded (api 3), `sharp` encoded a 40x30 JPEG with libvips 8.18.7.
- Credential compatibility measured with disposable fixtures under this Windows user: blobs written by 39.8.10 decrypt under 45.7.0 through both the sync and the async API (3/3 each), async blobs decrypt under 39.8.10, both round-trip across processes and restarts, and a corrupted v10 blob throws instead of returning data. The `os_crypt` key lives in `<userData>/Local State` and is flushed on a graceful quit.
- Breaking changes 40-45 checked against this tree: sandboxed preload shims (the preload only requires `electron` APIs), `display-capture` permission rename (the handler grants every request), `chromeMediaSource` WebContents ids (unused), `window.open` children (no call sites; `will-navigate` is prevented), ASAR file-descriptor semantics (no raw-fd consumers), renderer `clipboard` removal (`navigator.clipboard`), ia32/ANGLE/`toBitmap` (not used), dialog `defaultPath` (behaviour-only).
- Development launch verified on 45.7.0: `yarn dev` built the runner, Vite served the renderer, the onboarding window rendered with community copy and ran for 79 s without a crash. That is a developer GUI, not a packaged binary.
- Residual: `tar` stays 7.5.24 under `app-builder-lib`/`node-gyp` (needs 8, the 7.x line accepts nothing newer), `zod` 3.25.76 cannot move to 4 without a major the consumers do not accept, `monaco-editor` pins `dompurify` 3.2.7 exactly, `postcss-selector-parser` 6.0.10 is pinned by `@tailwindcss/typography`, `minimatch`/`css-what`/`uuid`/`glob` 6-7 need majors, and `ip`/`private-ip` have no fixed release. Each stays a publication blocker until resolved or explicitly accepted.

## 4.21.2 — dependency remediation (2026-12-11, source only)

Closes the dependency deferral left open by the upstream integration, on branch `security/dependency-remediation-4.21.2` cut from the verified integration commit. The upstream checkpoint does not move: this is fork-local work. No packaging build, push, tag, dispatch or publication happened.

| Package | Before | After | Advisories before -> after | Basis |
| --- | --- | --- | --- | --- |
| `tar` (direct devDependency) | ^7.5.19, resolved 7.5.22 | ^8.0.2, resolved 8.1.7 | 23 -> 0 | upstream range adopted |
| `vite` | ^6.4.3, resolved 6.4.3 | ^6.4.5, resolved 6.4.6 | 5 -> 0 | upstream range adopted |
| `js-yaml` | 3.15.1 and 4.3.1 | 3.15.3 and 4.3.3 | 1 -> 0 | re-resolved inside existing ranges |
| `ip-address` | 10.7.2 | 10.7.7 | 1 -> 0 | re-resolved inside existing ranges |
| `brace-expansion` | 1.1.18, 2.1.4, 5.0.9 | 1.1.22, 2.1.8, 5.0.9 | 3 -> 3 | patch floor moved to 5.0.10, see residual |
| `engines.node` | >=18.0.0 | `^22.17.0 \|\| >=24.2.0` | not a vulnerability surface | upstream policy adopted |
| `electron` | 39.8.10 | unchanged | 12 -> 12 | `ELECTRON_UPGRADE=NO`; recommendation only |

- `yarn.lock` was regenerated once, deliberately: 28 insertions, 23 deletions, six resolved versions changed (`brace-expansion` 1.1.22 and 2.1.8, `ip-address` 10.7.7, `js-yaml` 3.15.3 and 4.3.3, `tar` 7.5.22 -> 7.5.24 plus the new 8.1.7 block, `vite` 6.4.6). No package was blanket-upgraded and no npm lockfile was introduced. `yarn deps:install` (frozen lockfile, native rebuild) exits 0 on the new lock.
- `package.json` `resolutions` are not used: the installed Yarn Classic ignores them here. Isolated probes requested a forced downgrade and an exact-match override; both resolved to the newest version inside the requesting range anyway. The gaps were closed by declared ranges and by re-resolution, and the result is proven in the lockfile instead of asserted.
- Residual, recorded in `dependency-bumps-deferred` `resolution.residual` and unchanged for this pass: `tar` 7.5.24 stays under `electron-builder` and `node-gyp` (22 advisories; `app-builder-lib` 26.16.1 asks for ^7.5.7 and no release in that line takes tar 8), `brace-expansion` 1.x/2.x have no fix inside their lines, `electron` 39.8.10 has 12 advisories with no 39.x fix, and the inherited advisories on `shell-quote` (critical, dev-only via `concurrently`), `@xmldom/xmldom`, `dompurify`, `zod`, `minimatch`, `glob`, `css-what`, `uuid`, `compression`, `@vue/server-renderer`, `extract-zip`, `ip`, `private-ip` and `postcss-selector-parser` are listed there with their resolved versions.
- `docs/development/upstream-sync.json` gained a `resolved` disposition: a closed deferral keeps its original reason, follow-up and inventory, and must carry `resolution` (`resolvedAt`, `audit`, `rangeChanges`, `after`, `residual`). The validator rejects a resolved entry with no evidence, and rejects one whose `after` package still reports advisories. `test:upstream-sync` re-reads the committed record against `yarn.lock` and `package.json`, so the claim cannot drift from the graph.
- Verification on this tree: `test:community` 431/431, `test:upstream-sync` 17/17, `test:repo-layout` 11/11, `test:plugin-policy` 71/71, `test:community-workflows` 34/34, `test:community-release-artifacts` 25/25, `test:archive-tool` 9/9, redis port-collision 9/9, redis process ownership 8/8, redis windows start 10/10, redis config relocation 5/5, smoke runtime-root 4/4, smoke runner lifecycle 7/7, community host store 27/27, community branding 9/9, community plugin install 12/12, `check:repo-layout` and `check:upstream-sync --verify-git --require-tag v4.21.2` exit 0, actionlint 1.7.7 exit 0, `git diff --check` exit 0, `tsc --noEmit` 53 errors equal to the same-toolchain baseline. The native build path was disturbed once by an `--ignore-scripts` install and restored by re-running `node node_modules/electron/install.js`; that is why the Electron preflight test passes again rather than being skipped.

## 4.21.2 — upstream FlyEnv v4.21.2 integrated (2026-12-11, source only)

Not a packaged candidate and not a qualification: no build was produced for this version on this pass. Application version is `4.21.2` in `package.json` and in the builder `buildVersion`.

- Upstream base moves from `133368e290f945c35d6464f17880f66890f91920` (the fork's last integrated FlyEnv commit) to `be374583a64117bd349038aa2613ef19384aa91f`, the commit behind the official `v4.21.2` tag: 22 upstream commits, 121 files. Integrated by a real merge, `c5b78802ad5255b98702606019f28565340a5ae5`, so upstream ancestry is preserved. Recorded in `docs/development/upstream-sync.json`.
- Accepted from upstream: Homebrew keep-or-clean old formula versions (`CleanupOldVersions.vue`, upgrade controller/dialog, cellar-scoped cleanup with a catalog fingerprint and Cellar identity check), MySQL and MariaDB backup hardening (`Mysql/DatabaseDump.ts`: password through `MYSQL_PWD` and a defaults file instead of argv, staged `--result-file`, database-name validation), PostgreSQL startup diagnosis from its own `pg.log`, frpc host-config editor and localized FRP workflows with plugin version 0.4.9, plugin registry checksum refresh, and the locale keys for all shipped languages.
- Held back deliberately: the upstream dependency bumps (`tar` ^7.5.19 → ^8.0.2, `vite` ^6.4.3 → ^6.4.5) and the `engines.node` policy range. `package.json` dependency ranges, `engines` and `yarn.lock` are byte-identical to the pre-merge tree and Electron stays 39.8.10, so `yarn deps:install` still installs from the frozen lock. Those two bumps are security remediations, not cosmetics: `corepack yarn audit` reports 23 advisories against the resolved `tar` 7.5.22 (patched at 8.0.0/8.0.2) and 5 against `vite` 6.4.3 (patched at 6.4.4). The `dependency-bumps-deferred` exception carries a per-package inventory (resolved version, requested version, advisories, compatibility, future action) plus observations for `ip-address`, `js-yaml`, `brace-expansion` and the Electron 39.8.10 advisories, and the validator now rejects a deferred exception with no inventory. This is an open blocker for publish mode, not for the source integration.
- Excluded on purpose: upstream release automation (`.github/workflows/release.yml`, `.github/scripts/prepare-release.rb`), upstream's version-build workflows, and upstream `README.md`, `AGENTS.md`, `RELEASE_NOTES.md`. The two community workflows stay canonical.
- New: `docs/development/upstream-sync.json` (canonical checkpoint, append-only history, explicit exceptions), `docs/development/upstream-sync.md` (procedure), `.codex/skills/envharbor-upstream-sync/SKILL.md` (reusable update workflow), `check:upstream-sync` with fixture tests and a `--verify-git --require-tag` mode used as release admission, `scripts/homebrew-keep-old-versions-test.ts`, and a repository-layout fixture that accepts a linked worktree's `.git` file.
- Workflows: `community-ci.yml` and `community-release.yml` now run the layout and provenance guards (`community-release` gates on `v<version>`), the release upload names its two executables explicitly instead of `*.exe`, and `community-ci` checks out full history so the ancestry proof has real objects. No workflow change publishes anything new, and the extractable ZIP is still not a release asset.
- Release gate defect fixed: `package.json` was missing `test:redis-port-collision`, a script `community-release.yml` has invoked since 2026-12-10, so that step would have failed with `Command not found` on any runner. The alias is added and `test:community-workflows` now asserts that every `yarn` script a workflow calls exists in `package.json`.
- Adapted, not adopted: `scripts/renderer-operation-boundaries-test.ts` asserts the fork's own `AGENTS.md` boundary rules. `scripts/homebrew-upgrade-admission-test.ts` now passes on Windows after its fixture was rebuilt from `tmpdir()`-relative native paths; the production containment rule is untouched and every assertion is unchanged. Four later scripts in `test:homebrew-upgrade` still fail locally for environment reasons that reproduce identically on `master` (`homebrew-package-runner-test.ts` needs the app's terminal process; `homebrew-upgrade-lifecycle`, `homebrew-upgrade-php-stop`, `homebrew-extension-package` fail the same way), and that command is not one of the suites `community-release.yml` runs.
- Verification on this tree: `test:community` 430/430, `test:plugin-policy` 71/71, `test:native-compliance` 68/68, `test:community-zip` 46/46, `test:community-workflows` 34/34, `test:community-release-artifacts` 25/25, `test:repo-layout` 11/11, `test:upstream-sync` 15/15, `test:archive-tool` 9/9, `test:service-start-diagnostics` 12/12, `test:postgresql-startup-diagnosis` 12/12, `test:helper` (contract, Go test, Go vet) exit 0, actionlint 1.7.7 exit 0, `tsc --noEmit` 53 errors equal to the same-toolchain `master` baseline, `git diff --check` exit 0, and `yarn deps:install` exit 0 in 75 s (frozen lockfile, `@electron/rebuild` at 39.8.10). No commit, push, tag, dispatch, build or publication happened in this pass beyond local commits on the integration branch.

## 2026-12-11 — licence metadata aligned to BSD-3-Clause (no version change)

- `package.json` `"license"` changes from `MIT` to `BSD-3-Clause`, so it agrees with `LICENSE` and the `AGENTS.md` licence line. The `MIT` value dated from the upstream initial commit of 2020-04-19 and predated `LICENSE` (2023-02-22).
- `scripts/generate-sbom.ts` now records the project package as `BSD-3-Clause` instead of `NOASSERTION`; `docs/release/sbom.spdx.json` and `docs/release/license-inventory.md` were regenerated, which also replaced the remaining `EnvForge` identifiers with `EnvHarbor`.
- `scripts/community-branding-test.ts` asserts the new value. `README.md`, `CONTRIBUTING.md`, `COMMUNITY-BUILD.md`, `AGENTS.md`, `docs/release/license-inventory.md`, `docs/release/known-issues.md`, `docs/release/final-verdict.md`, `docs/release/qualification/k1-license-evidence.md` and this changelog record the decision.
- Not a legal clearance: name and artwork rights, plugin/native redistribution and the LGPL position remain open. No commit, push, tag, dispatch or publication.

## 4.21.1 — unreleased candidate (2026-12-07)

Application version is unchanged from the baseline (`4.21.1`); this entry describes
the state of the release candidate, not a new version number.

### Branding

- Added the original EnvForge mark as vector sources plus a derived 16–512 px raster
  ladder, a 7-frame ICO, and NSIS installer graphics
  (`build/icons/envforge/`, `docs/legal/branding-assets.md`).
- Community builds now use the EnvForge icon for the executable, installer,
  uninstaller, installer header, and welcome panel
  (`configs/electron-builder.win.community.ts`).
- Tray and About page select EnvForge assets only in community builds
  (`src/main/ui/TrayManager.ts`, `src/render/components/About/index.vue`).
- Fixed the tray icon path: it referenced `static/32x32.png`, a file that never
  existed, so the tray image was empty.
- Fixed an unbranded German-and-33-more-locale string: `setup.windowsPrivilege.elevated`
  rendered the upstream product name while English was already neutral.

### Tests

- New: all-locale branding audit across 34 shipped locales
  (`scripts/community-locale-branding-test.ts`), with a mutation-checked allowlist.
- New: branding asset guard covering vectors, ladder, ICO frames, installer
  bitmaps, builder wiring, and the official build staying unchanged
  (`scripts/community-branding-assets-test.ts`).
- Registered the seven community test scripts that previously no script could run,
  plus `test:community` and `test:plugin-policy` aggregates.
- Repaired three test harnesses that had been failing silently:
  `renderer-operation-boundaries-test` (real plugin defect: raw `<el-switch>` in the
  ntp-server aside), `startup-documents-test` (missing vm stubs), `shell-init-test`
  (Windows path separator).

### Documentation

- `README.md` rewritten for a public audience; `SECURITY.md`, `CONTRIBUTING.md`,
  `THIRD_PARTY_NOTICES.md`, and the guides under `docs/guide/` added.
- `docs/release/` now holds the baseline, audit register, authoritative acceptance
  matrix, security review, relocation report, licence inventory, SPDX SBOM, and the
  redistribution report.

### Site list migration (replaces the "re-create your sites" limitation)

- The retired key's **public** half is used to decode a `host.json` written by an
  earlier build: reading the upstream format only needs the public exponent, so
  legitimate site lists migrate without restoring the private key. The private half is
  still absent from source and artifacts.
- Migration is offline, one-time and validated: every record is treated as untrusted
  input (whitelisted fields, checked types), the original bytes are copied to a unique
  `host.recovery-<timestamp>-<nonce>.json` before the rewrite, and a rejected record
  rejects the whole file rather than importing part of it.
- Writes are atomic: temp file in the same directory, `fsync`, close, rename; a failed
  replacement unlinks its temp file and leaves the previous file untouched.
- An unreadable file (empty, truncated, unknown version, bad checksum, invalid schema)
  is never reported as an empty site list: it is preserved, a `host.json.recovery-required`
  marker blocks later saves, and the UI shows the reason and reveals the recovery file.
- Downgrade rules are documented in `docs/release/host-store-migration.md`.
- `scripts/community-host-store-test.ts` grew to 19 tests with real legacy fixtures
  (`scripts/fixtures/host-store/`, fake site records only).

### Release automation

- Release workflow: inputs are mapped to environment variables instead of being
  interpolated into shell scripts, the version is validated against an explicit `X.Y.Z`
  pattern, and a `dry-run` mode builds and validates without creating a tag or release.
- Toolchain: Corepack is provisioned (pinned) before Yarn, `yarn install --immutable`,
  and the job fails if the install changes `yarn.lock` or the Electron version.
- Third-party actions are pinned to commit SHAs resolved from the GitHub API; CI runs
  `actionlint` at a pinned version.
- The build runs the community, plugin-policy, host-store, helper-contract, branding and
  Windows regression suites before packaging; a failure blocks publication.
- Source identity: the checked-out commit must equal `GITHUB_SHA`, and `v<version>` must
  resolve to that commit (publish mode fails otherwise). The pipeline never creates tags.
- Artifact validation (`scripts/community-release-artifacts.ts`): exactly the two
  expected executables, EnvForge publisher metadata, packaged notices, no
  `app-update.yml`/`latest*.yml`, then `SHA256SUMS.txt`.
- Publication re-verifies the checksums, attaches licence, notices, inventory, SBOM,
  evidence, known issues and release notes, sets `GH_REPO` explicitly, and refuses to run
  unless the `release` environment really has required reviewers.

### Licensing and notices

- Notices now ship **inside** the application (`resources/legal/`): `LICENSE`,
  `THIRD_PARTY_NOTICES.md`, `license-inventory.md`, LGPL-2.1 text and the `@img`
  Apache-2.0 text, plus a build-time check that they are present.
- libvips is recorded as **8.18.7** (LGPL-2.1-or-later) with a dynamic-linking
  replacement route; corresponding-source availability is **BLOCKED** because no
  verifiable upstream `v8.18.7` tag exists. See `docs/release/libvips-compliance.md`.
- `redistribution-report.md` no longer says owner approval can clear legal risk: it
  cannot. Plugin code is documented as not shipping in the binaries, with evidence.
- SBOM scope is stated explicitly (`docs/release/sbom-scope.md`).

### UI

- The community Auto Update setting now explains that the build has no update service
  instead of implying updates are published elsewhere
  (`base.autoUpdateUnavailable`, 34 locales).
- The two remaining upstream documentation links are labelled "FlyEnv upstream
  documentation" in all 34 locales, so they are not presented as EnvForge docs.

### Security remediation

- Removed the embedded RSA key pair from `src/fork/module/Host/HostFile.ts`. The old
  code "encrypted" `host.json` with a private key that shipped in the client and
  decrypted it with the neighbouring public key, so it provided neither confidentiality
  nor authenticity. `host.json` is now versioned plain JSON with a SHA-256 checksum;
  a file this build cannot read (legacy encrypted, tampered, unknown version) is
  preserved as a `host.recovery-*.json` copy with an actionable error instead of being lost.
  Legacy encrypted site lists are not readable: see `docs/release/known-issues.md` (K13).
- Community builds no longer post feedback to `api.one-env.com`. The renderer writes the
  report to `Downloads/envforge-feedback-<timestamp>.txt`, shows the exact path, reveals
  the file, and the success message says it was saved, not sent. The first packaged
  attempt used the native save dialog and failed there (toast "Fail", no file), so the
  export no longer depends on it. The main-process handler rejects submission outright.
- New regression suite `scripts/community-host-store-test.ts` (19 tests) covers roundtrip,
  legacy format, tamper detection, preservation of unreadable files, and the absence of
  key material in the source. `scripts/community-feedback-test.ts` (7 tests) pins the
  local-only feedback path, the untouched upstream path and the per-locale message.
- The packaged archive no longer carries `node_modules/node-rsa`: the community builder
  excludes it (the dependency stays declared so `yarn.lock` is unchanged) and the
  artifact validator now fails if the archive regains an RSA key header or that module.

### Metadata

- `package.json` author, copyright and description now identify EnvForge Community
  contributors; the upstream FlyEnv/Pengfei Xu copyright is retained in the same
  string, in `LICENSE` and in `THIRD_PARTY_NOTICES.md`.

### Not changed

- No licence file edited. `LICENSE` (BSD-3) and `package.json` (MIT) still disagree;
  the owner decided to leave that gate BLOCKED.
- No dependency, lockfile, or Electron change.
- No change to activation, plugin integrity, install tokens, safeStorage, archive
  hardening, redirect policy, or official catalogue authorisation.
- No commit, tag, push, or release.

## Baseline

The source baseline for this candidate is `FlyEnv-20261207-194554.zip`, version
`4.21.1`, Electron `39.8.10`.

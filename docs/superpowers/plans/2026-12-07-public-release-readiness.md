# EnvForge Community Public Release Implementation Plan

> **For agentic workers:** execute task-by-task in order. Each task ends with recorded evidence. Do not tick a task whose verification command did not actually run.

**Goal:** Take EnvForge Community from "private build that works" to a public-release candidate with evidenced branding, security, portability, licensing, CI, and acceptance status.

**Architecture:** Existing community layer (`src/shared/community-*.ts`, `configs/electron-builder.win.community.ts`, `scripts/community-*.ts`) is preserved. Fixes are additive and each one is pinned by a test.

**Tech Stack:** Electron 39.8.10, Vue 3 renderer, tsx/node:test script harness, electron-builder 26, Go helper, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-07-public-release-readiness-design.md`

## Global Constraints

- No `yarn.lock` change, no Electron upgrade, no Docker requirement.
- No LICENSE / `package.json` / `AGENTS.md` license-field edits (owner decision: record BLOCKED).
- No commits, tags, pushes, or releases.
- No weakening of plugin integrity, install tokens, safeStorage/DPAPI, archive hardening, redirect policy, or official license checks.
- `release-community/` stays generated and uncommitted.
- Owner decisions in force: working-tree-only (no commits); license untouched; clean-machine substituted by a *labelled* isolation proxy; original branding mark + icon set authorized.

## Task Dependency Graph

```
T1 audit ─┬─> T2 locale branding ──┐
          ├─> T3 branding assets ──┼─> T9 GUI acceptance ─> T13 RC build ─> T14 review/verdict
          ├─> T4 test registration ┤
          ├─> T5 security audit ────┤
          ├─> T6 relocation audit ──┤
          └─> T7 isolation proxy ───┘
T8 upgrade/persistence ──> T9
T10 legal evidence ──> T12 release workflow ──> T13
T11 public docs ─────> T12
```

## Review Focus

1. A locale string that exists in one locale file but is missing from another (fallback shows upstream text). Tested in T2.
2. A managed service whose config still holds an absolute path from the previous portable root after relocation. Tested in T6.
3. A packaged build where a smoke-only bypass becomes reachable through an environment variable. Tested in T5.
4. A plugin install path that trusts renderer-supplied source/url/checksum. Tested in T5.
5. A release workflow that can publish without owner approval. Tested in T12.

---

### T1 — Baseline capture and repository audit

**Files:** Create `docs/release/release-readiness-audit.md`, `docs/release/release-baseline.md`. Modify `ACCEPTANCE.md`, `docs/qa/acceptance-matrix.md`, `docs/release/release-gates.md` (reduce to pointers), create `docs/release/release-acceptance-matrix.md`.

**Acceptance criteria**
- Baseline records git rev, tree status, Node/Go/Electron versions, lockfile hash, artifact names/sizes/SHA-256.
- Audit lists findings P0–P3, each with `Confirmed` or `Hypothetical`, file:line evidence, and a reproduction command where one exists.
- Exactly one authoritative matrix exists; every row has ID, method, result, evidence, status in {PASS, FAIL, BLOCKED, NOT RUN, NOT APPLICABLE(justified)}.
- Contradictions between the three legacy gate documents are listed and resolved by the new matrix.

**Verify:** `rg -c 'BLOCKED' docs/release/release-acceptance-matrix.md` > 0 and every legacy doc contains a pointer line to the new matrix.

### T2 — Locale branding audit and fix

**Files:** Create `scripts/community-locale-branding-test.ts`. Modify `src/shared/community-branding.ts`, `package.json` (script).

**Acceptance criteria**
- Test iterates every directory under `src/lang/` that ships `index.ts`, builds the message object the renderer actually receives, applies `applyCommunityBrandingToMessages`, and fails on any residual `FlyEnv`/`flyenv` in a string leaf unless the leaf path is in the documented preservation set.
- Test also fails if a preservation entry matches nothing (stale allowlist).
- `setup.windowsPrivilege.elevated` no longer leaks in any locale.
- Placeholders, HTML tags, and locale fallback behaviour preserved: test asserts the placeholder multiset of a branded value equals the source value's.

**Verify:** `node --experimental-strip-types` … → `yarn test:community-locale-branding` exits 0; removing one allowlist entry makes it exit non-zero (mutation check, recorded).

### T3 — Branding assets and About/license clarity

**Files:** Create `build/icons/envforge/*` (PNG ladder + ICO), create `docs/legal/branding-assets.md`. Modify `configs/electron-builder.win.community.ts`, tray/About renderer components, `src/lang/en/feedback.json` + locale overrides as required by T2 rules.

**Acceptance criteria**
- Every shipped icon (app, exe, installer, portable, tray) derives from the original mark; inventory lists each file and its provenance.
- About page states independent fork status, upstream authorship, and absence of upstream endorsement.
- Community license page states: local features need no FlyEnv activation; community plugin sources need no official license; official FlyEnv services keep their own requirements and are labelled upstream.

**Verify:** build config references new assets; `yarn test:community-builder-config` exits 0; screenshots in `docs/release/evidence/`.

### T4 — Test registration and full regression sweep

**Files:** Modify `package.json`.

**Acceptance criteria**
- The 7 orphan scripts are registered (`community-branding`, `community-hosts-isolation`, `lang-placeholders`, `language-projects-table-layout`, `redis-config-relocation`, `redis-process-ownership`, `startup-group-validation`) plus `test:community` aggregator.
- Every registered community/plugin/helper test is executed; command, exit code, and failure text recorded in the audit.
- Pre-existing failures are classified (pre-dates community work or not) with evidence, not silently excluded.

**Verify:** run each `yarn test:*`; record exit codes in `docs/release/release-readiness-audit.md`.

### T5 — Security and isolation audit

**Files:** Create `docs/release/security-review.md`. Modify code only where a confirmed defect is reproduced; each fix gets a test.

**Acceptance criteria**
- Each item in brief §3.2 has a row: claim, evidence (file:line or test), verdict.
- Packaged build proven to ignore smoke-only bypasses (`S5`), proven unable to switch edition via env, proven unable to redirect official plugin source via renderer metadata or redirects.
- No protection removed.

**Verify:** cited tests exit 0; gaps listed as FAIL/BLOCKED.

### T6 — Portable relocation audit for managed services

**Files:** Create `docs/release/portable-relocation.md`; tests for confirmed defects.

**Acceptance criteria**
- For Nginx, Apache, PHP, MySQL, MariaDB, PostgreSQL, MongoDB, Redis, and other Windows services: whether stored paths are relative, owned, or absolute; what breaks on relocation.
- Confirmed defects get regression tests; services that cannot relocate transparently are documented as such.
- Externally configured paths are never rewritten.

**Verify:** relocation test suite exits 0; document names each service and its verdict.

### T7 — Isolation proxy (substitute for clean machine)

**Files:** Create `docs/release/isolation-proxy-report.md`.

**Acceptance criteria**
- Explicitly labelled proxy, never described as a clean-machine pass.
- Runs portable exe with scrubbed env, separate userData/runtime roots, no dev PATH entries; records what could and could not be excluded.
- Matrix row for clean-machine stays BLOCKED with the proxy result attached as partial evidence.

**Verify:** report exists, artifacts launched, screenshots captured.

### T8 — Upgrade, persistence, and path matrix

**Files:** Create `docs/release/upgrade-persistence-report.md`.

**Acceptance criteria**
- Two portable copies with spaces/Unicode/long paths on the same drive and a second drive: settings, plugins, tokens, DB files, startup groups, site definitions survive; external paths not overwritten.
- Uses disposable fixtures only.

**Verify:** report with per-item PASS/FAIL evidence.

### T9 — Packaged GUI acceptance

**Files:** Create `docs/release/gui-acceptance-report.md`, evidence under `docs/release/evidence/`.

**Acceptance criteria**
- Shell (start/stop/minimize/maximize/resize/sidebar/modules/dialogs/tray/themes/language persistence) exercised on the packaged portable exe.
- Module sweep distinguishes navigation-verified vs lifecycle-verified vs runtime-unavailable.
- Unlimited-feature acceptance uses disposable fixtures (>3 sites, >3 projects, multiple groups/cron/modules/snippets, repeated image compression, screenshot).
- Native components: Redis start/PONG/stop/ownership, Sharp compression, node-pty terminal.
- Plugin GUI lifecycle on an authorized HTTPS fixture; token survival across relocation.

**Verify:** screenshots per item; no claim without one.

### T10 — Legal evidence: inventory, notices, SBOM

**Files:** Create `THIRD_PARTY_NOTICES.md`, `docs/release/sbom.spdx.json`, `docs/release/license-inventory.md`, `docs/release/redistribution-report.md`; update `docs/legal/redistribution-review.md`.

**Acceptance criteria**
- Every redistributed component: name, version, source, license, notice, obligation, bundled vs downloaded, modified, review status.
- Distinguishes development-only dependencies from shipped ones.
- BSD-3 vs MIT, per-plugin rights, trademark, official mirrors recorded as BLOCKED with the exact owner question.
- Packaged artifacts inspected for notice accessibility.

**Verify:** SBOM parses; notices file lists the BSD text; installer/portable notice access recorded.

### T11 — Public repository documentation and hygiene

**Files:** Rewrite `README.md`; create `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `docs/guide/installation.md`, `docs/guide/portable.md`, `docs/guide/troubleshooting.md`, `docs/release/known-issues.md`, move handoff docs under `docs/development/`.

**Acceptance criteria**
- No invented URLs, channels, or claims; untested features not advertised.
- Hygiene audit lists tracked artifacts, personal paths, secrets, activation data; nothing deleted without owner sign-off.

**Verify:** `rg -n 'FlyEnv' README.md` shows only attribution/upstream context; hygiene table complete.

### T12 — CI and release workflows

**Files:** Replace `.github/workflows/*.yml` upstream release workflows; create `.github/workflows/community-ci.yml`, `community-release.yml`; create `docs/release/workflow-dry-run.md`.

**Acceptance criteria**
- CI: windows runner, pinned actions by SHA, `yarn --frozen-lockfile`, helper build, community test suite, plugin runtime smoke, `permissions: contents: read`, no `pull_request_target`.
- Release: build job read-only; publish job gated by environment approval; artifacts named `EnvForge-Community-Setup-<version>.exe`, `-Portable-<version>.exe`, `SHA256SUMS.txt`, SBOM, notices, notes.
- No upstream identity, feed, credential, or signing identity referenced.

**Verify:** `actionlint`/YAML parse; dry-run evidence recorded (no publish).

### T13 — Versioning proposal and release-candidate build

**Files:** Create `docs/release/versioning-policy.md`.

**Acceptance criteria**
- Policy distinguishes EnvForge versions from upstream baseline without changing `package.json` version (owner approval required).
- RC built from clean source state; records commit, toolchain, lockfile hash, duration, sizes, SHA-256, signature status (unsigned), SBOM hash, notice hash, test results.
- Tested from the transferred artifact, not the unpacked build dir.

**Verify:** hashes recomputed independently after transfer.

### T14 — Independent review and verdict

**Files:** Create `docs/release/final-verdict.md`; update authoritative matrix.

**Acceptance criteria**
- Review of all changes, security-sensitive code, portable handling, workflows, licensing evidence, distribution contents, GUI evidence, docs.
- P0/P1 fixed; P2 fixed or owner-accepted; P3 recorded.
- Verdict is exactly one of the four allowed sentences, derived from the matrix.

**Verify:** every matrix row has a status; verdict matches worst applicable row.

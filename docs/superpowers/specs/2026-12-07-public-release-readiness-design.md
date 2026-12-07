# EnvForge Community — Public Release Readiness Design

## Intent

Make EnvForge Community defensibly releasable to the public: technically verified on Windows 11 x64, factually branded, legally evidenced, and shipped through a release pipeline that cannot accidentally publish an official FlyEnv artifact.

The owner's brief is a spec, not a wish list. This document records only what the brief leaves open: how the work is sequenced, which decisions I make, and which decisions stay with the owner.

## What exists today (verified in this session)

- Repo: `D:\GitHub\FlyEnv`, branch `master`, clean working tree, 2661 commits, HEAD `14a46df6`.
- Community build already produces `release-community/EnvForge-Community-Setup-4.21.1.exe` and `EnvForge-Community-Portable-4.21.1.exe` (built 2026-12-07 19:44, ~155 MB each).
- Community configuration: `configs/electron-builder.win.community.ts` (productName `EnvForge Community`, executable `EnvForge`, appId `org.envforge.community`, `publish: []`, unsigned).
- Branding architecture: `src/shared/community-branding.ts` applies a key-path allowlist (`COMMUNITY_BRANDED_PATHS`) to i18n messages at runtime. 34 shipped locales, 72–86 `FlyEnv`/`flyenv` occurrences each.
- Existing gate documents: `ACCEPTANCE.md`, `docs/release/release-gates.md`, `docs/qa/acceptance-matrix.md`, `docs/legal/redistribution-review.md`. They already contradict each other: `ACCEPTANCE.md` marks S1–S8, W1–W4, W6–W8 PASS while `release-gates.md` leaves the equivalent checkboxes unticked.
- 65 `package.json` scripts; **7 community test scripts exist but are not registered**: `community-branding-test.ts`, `community-hosts-isolation-test.ts`, `lang-placeholders-test.ts`, `language-projects-table-layout-test.ts`, `redis-config-relocation-test.ts`, `redis-process-ownership-test.ts`, `startup-group-validation-test.ts`.
- Inherited CI: `.github/workflows/{windows,macos,linux}-version-build.yml`, all upstream release workflows (FlyEnv identity, upstream publish).
- Environment available: Node v24.23.0, Go 1.27.4, Git 2.56.0. **Not available:** Windows Sandbox (`WindowsSandbox.exe` absent), official FlyEnv installation, code-signing certificate.

### Confirmed defect, reproduced

`setup.windowsPrivilege.elevated` is **not** in `COMMUNITY_BRANDED_PATHS`. Result: 32 of 34 locales render "FlyEnv" in the Windows elevation page while the English string is already neutral. Example: `src/lang/de/setup.json:109` → `"FlyEnv läuft als Administrator..."`.

Cause is structural, not a single missing string: the allowlist is hand-maintained per locale-independent key, so any user-visible key not listed leaks upstream branding. The English-only audit test therefore passed while 32 locales failed.

## Goals

1. One authoritative acceptance matrix; every item has ID, method, result, evidence, and status. No silent PASS.
2. Multilingual branding truth: every shipped locale audited, leaks fixed at the allowlist, regression test covers all 34 locales.
3. Evidenced defect list (P0–P3) separating confirmed from hypothetical.
4. Security posture reviewed and unchanged where it is already correct; smoke-only bypasses proven unreachable in packaged builds.
5. Portable relocation verified for managed services beyond Redis, or explicitly documented as unsupported.
6. Licensing evidence produced (inventory, notices, SBOM) without editing LICENSE or `package.json` license fields.
7. Public repo surface: professional README, SECURITY/CONTRIBUTING/CHANGELOG, hygiene audit, community CI and gated release workflows.
8. Final verdict drawn from recorded results, not from intent.

## Non-goals

- No `yarn.lock` change, no Electron upgrade, no Docker requirement.
- No removal of official FlyEnv license checks, plugin install tokens, safeStorage, archive hardening, or redirect policy.
- No LICENSE / `package.json` / `AGENTS.md` license-field edits. Resolution is an owner/legal decision.
- No commits, tags, pushes, or releases without explicit authorization.
- No macOS/Linux artifacts under the EnvForge identity.
- No trademark claim; naming review is recorded as an owner decision.

## Approaches considered

**A. Audit-first, fix only evidenced defects (chosen).** Read the repo and the built artifacts, produce the P0–P3 register with evidence, then fix in dependency order. Cost: one thorough pass before any code. Benefit: every change traces to a reproduced finding, which is what a public release needs. Risk covered by the brief's own instruction: "Do not repeatedly rewrite completed architecture. Fix evidenced problems."

**B. Fix-first by phase order (rejected).** Start at Phase 2 branding and hardening while auditing. Faster feel, but it re-litigates already-verified work (S1–S8 are genuinely green) and produces changes with no defect behind them — exactly the failure mode the brief warns about.

**C. Rewrite the community layer cleanly (rejected).** A new edition abstraction would be tidier but would invalidate verified plugin, Redis, and portable behaviour, and the brief forbids rewriting completed architecture.

**D. Delegate every phase to worker agents (rejected for this environment).** No subagent tool is installed in this session; the Herdr orchestration path requires a live Herdr terminal. Work is executed inline by me, sequentially, with each task independently verified before it claims completion.

## Decisions I am making (correctable)

- **D1 — Branding fix strategy.** Keep the existing runtime allowlist architecture. Add the missing entries found by an exhaustive audit, and add a test that applies `applyCommunityBrandingToMessages` to every shipped locale and fails on any residual `FlyEnv`/`flyenv` in user-visible leaves outside an explicit, documented preservation set. Preservation set holds category B/C/D strings (upstream license text, `one-env.com` support/feedback URLs, helper binary names, IPC/compat keys) with a reason per entry. This converts a hand-maintained list into a tested invariant without a global find-and-replace.
- **D2 — Acceptance matrix location.** `docs/release/release-acceptance-matrix.md` becomes authoritative; `ACCEPTANCE.md`, `docs/qa/acceptance-matrix.md`, and `docs/release/release-gates.md` are reduced to pointers plus their historical evidence, so no future reader sees two contradictory PASS tables.
- **D3 — Test registration.** Register the 7 orphan test scripts under `test:*` names and add a single `test:community` aggregator. No assertions weakened; unrelated pre-existing failures documented rather than silenced.
- **D4 — Legal deliverables are evidence, not opinions.** Produce `THIRD_PARTY_NOTICES.md`, an SPDX-JSON SBOM generated from the actual lockfile and build output, and a license inventory. Fields that cannot be resolved (BSD-3 vs MIT, per-plugin rights, trademark, official artifact mirrors) stay BLOCKED with the exact question written down for the owner.
- **D5 — CI.** Inherited upstream release workflows are replaced: upstream publish/signing/feed steps removed so community source can never emit a FlyEnv-branded release. `community-ci.yml` (no publish permission, `pull_request` not `pull_request_target`) and `community-release.yml` (build job without write scope; separate publish job gated on owner approval + legal clearance).
- **D6 — Artifacts.** `release-community/` stays gitignored and uncommitted; GUI acceptance runs against the already-built portable exe plus a rebuild of the release candidate; hashes recorded after signing decision (unsigned → labelled unsigned, checksums published).

## Environment limits that force BLOCKED

These cannot be satisfied by any amount of work in this session, and will be recorded as BLOCKED with the exact missing prerequisite:

- **Clean-machine gate** — no Windows Sandbox and no disposable VM on this host.
- **Official/community concurrency (W5)** — no legitimate official FlyEnv binary installed; downloading an unofficial build is prohibited.
- **Trademark clearance** — requires a search and legal opinion, not engineering.
- **BSD-vs-MIT resolution** — requires the copyright holder.
- **Code-signing** — no certificate; artifacts ship unsigned unless the owner supplies one.

BLOCKED is reported as BLOCKED. It is never converted to PASS.

## Sequencing

Phase 1 audit and gate consolidation come first because every later task consumes its findings. Branding (Phase 2) then proceeds independently of hardening (Phase 3), which proceeds independently of packaging/CI work (Phases 5–7). Phase 4 GUI acceptance runs against packaged artifacts and depends on Phase 2/3 fixes landing. Phase 8 verification depends on all of it. The detailed task graph, per-task acceptance criteria, and evidence requirements live in the implementation plan.

## Success test

The final verdict is one of the brief's four allowed sentences, and it is derived from the acceptance matrix: every row PASS with an evidence path, or the row is FAIL/BLOCKED/NOT RUN and the verdict says so.

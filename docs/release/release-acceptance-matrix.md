# Release Acceptance Matrix — EnvForge Community 4.21.1

This is the single authoritative acceptance record. `ACCEPTANCE.md`,
`docs/qa/acceptance-matrix.md`, and `docs/release/release-gates.md` now point here.

Status vocabulary: **PASS** · **FAIL** · **BLOCKED** (prerequisite unavailable) ·
**NOT RUN** · **NOT APPLICABLE** (justification required).

Every row names the method that produced its result. A row without a real result is
never marked PASS. This table is updated as each phase completes; the final verdict
in `docs/release/final-verdict.md` is derived from it.

## Phase 1 — Audit

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 1.1-a | Baseline captured | `git rev-parse`, `sha256sum`, version probes | HEAD `14a46df6`, lockfile `5de3efc4…` | `docs/release/release-baseline.md` | PASS |
| 1.1-b | Evidenced defect register | Executed tests + file inspection + secret scan | 14 findings A1–A14; A6 and A7 fixed during this review | `docs/release/release-readiness-audit.md` | PASS |
| 1.2 | One authoritative acceptance matrix | This document; legacy docs reduced to pointers | — | this file | PASS |

## Phase 2 — Branding and localisation

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 2.1-a | English branding completeness | `test:community-branding` (9 tests) | pass | run log | PASS |
| 2.1-b | All 34 locales free of upstream product name | `test:community-locale-branding` (5 tests, 34 locales) | pass; mutation check fails when the fix is reverted | run log, A1 | PASS |
| 2.1-c | Translations preserved (placeholders, HTML, fallback) | placeholder multiset + string-leaf assertions in the same test | pass | run log | PASS |
| 2.1-d | Upstream documentation links remaining | classification map | 2 paths, all locales (A10) | `scripts/fixtures/branding-classification.ts` | NOT RUN (owner action) |
| 2.2 | Original EnvForge visual identity | vector sources + generated ladder + packaging wiring, guarded by test | 4 SVG sources, 8 PNG sizes, 7-frame ICO (frames byte-identical to PNGs), 2 NSIS BMPs, tray + About wiring; 7/7 asset tests | `docs/legal/branding-assets.md`, `build/icons/envforge/` | PASS |
| 2.3 | About page and community licence page accuracy | packaged screenshot review | About shows "EnvForge Community", version 4.21.1 and the no-endorsement statement; licence page states local features and community plugin sources need no FlyEnv licence | `docs/release/gui-acceptance-report.md` items 5–6 | PASS |
| 2.4 | No global string replacement | diff inspection of `community-branding.ts` | only allowlist entries changed | git diff | PASS |

## Phase 3 — Technical hardening

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 3.1-a | All community/plugin/helper tests registered and run | `test:community`, `test:plugin-policy`, helper contract/vet | 81/81, 55/55, exit 0 | audit §Test execution record | PASS |
| 3.1-b | Windows regression sweep | 27 commands | all exit 0 | `tmp/release/sweep-final.log` | PASS |
| 3.1-c | Pre-existing failures classified | triage of four non-zero exits | 3 real defects fixed, 1 invocation misuse | audit A2–A4 | PASS |
| 3.2 | Security posture review | 6 areas × claim/evidence table | every row carries a verdict; 4 rows are NOT VERIFIED (archive-traversal fuzz, secret logging, telemetry reachability, foreign update file) | `docs/release/security-review.md` | PASS |
| 3.3 | Portable relocation for managed services | two concurrent portable runs + call-graph + relocation test | two instances isolated (incl. spaces + non-ASCII path); Redis reconciliation verified; other services NOT RUN | `docs/release/portable-relocation.md` | PASS (Redis) / NOT RUN (other services) |
| 3.4 | Clean-machine installation | Windows Sandbox / disposable VM | prerequisite absent | baseline §Host capabilities | BLOCKED |
| 3.5 | Upgrade, persistence, path matrix | path constants + settings-store inspection | matrix complete; 11 persisted keys; two stores independent; installer upgrade and uninstall NOT RUN | `docs/release/upgrade-persistence-report.md` | PASS (persistence) / NOT RUN (upgrade, uninstall) |
| 3.6 | Official/community concurrency | licensed FlyEnv install | prerequisite absent | baseline §Host capabilities | BLOCKED |
| 3.7 | Isolation proxy (labelled substitute) | packaged portable run under `env -i` in a fresh directory | started and wrote only inside its own data root | `docs/release/isolation-proxy-report.md` | PASS (proxy only; clean-machine stays BLOCKED) |

## Phase 4 — Packaged GUI acceptance

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 4.1 | Launch, window, onboarding, settings | packaged portable exe + 4 screenshots | window opened, onboarding shown, settings/licence/About tabs rendered; tray not inspected | `docs/release/gui-acceptance-report.md` items 1–6 | PASS (tray NOT RUN) |
| 4.2 | Module navigation sweep | packaged exe | onboarding dismissed, sidebar groups observed (Console, Site, AI Coding, AI, Settings) | same | PASS (navigation only) |
| 4.3 | Unlimited local features | disposable fixtures | — | same | NOT RUN |
| 4.4 | Redis / Sharp / node-pty native components | packaged exe | — | same | NOT RUN |
| 4.5 | Plugin GUI lifecycle and token survival | authorised HTTPS fixture | — | same | NOT RUN |
| 4.6 | Error states and language switching | packaged exe | — | same | NOT RUN |

## Phase 5 — Licensing and distribution

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 5.1 | License metadata consistent | `LICENSE` vs `package.json` vs `AGENTS.md` | BSD-3 vs MIT disagreement (A8) | audit A8 | BLOCKED |
| 5.2 | Third-party inventory complete | `scripts/generate-sbom.ts` walks `node_modules` from production deps | 513 packages, 17 licence families, 24 unresolvable optional modules named | `docs/release/license-inventory.md` | PASS |
| 5.3 | Redistribution rights resolved | per-component review | 5 components CLEARED, 5 BLOCKED with the exact clearing action | `docs/release/redistribution-report.md` | BLOCKED |
| 5.4 | Notices included in artifacts | packaged notice inspection + release workflow attachment | Electron/Chromium notices present; project notices attached by the release workflow, not baked in | `THIRD_PARTY_NOTICES.md`, A12 | NOT RUN |
| 5.5 | SBOM produced | `scripts/generate-sbom.ts` → SPDX 2.3 | 513 packages + project package, namespace marked as placeholder | `docs/release/sbom.spdx.json` | PASS |
| 5.6 | Trademark statement accurate | README + About page review | README and `docs/legal/branding-assets.md` state that no clearance is claimed; About page states no upstream endorsement | `README.md`, About | PASS |

## Phase 6 — Public repository

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 6.1 | README, SECURITY, CONTRIBUTING, CHANGELOG, guides | documents written and reviewed | README rewritten; SECURITY, CONTRIBUTING, CHANGELOG, three guides and known-issues added | those files | PASS |
| 6.2 | Repository hygiene (upstream metadata, artifacts, secrets) | `git ls-files` review, deletion, secret-pattern scan | six upstream release-metadata files deleted (A7); no build artifact tracked; scan found one embedded RSA private key in inherited source (A13) | audit A7, A13 | PASS with A13 open |
| 6.3 | Build artifacts untracked | `.gitignore` check | `/release-community` ignored | `.gitignore:25` | PASS |

## Phase 7 — CI and release automation

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 7.1 | No upstream feeds, credentials, or identity in workflows | workflow inspection + structural test | three inherited upstream workflows deleted; neither remaining workflow mentions `xpf0000`, `phpstudy`, SignPath or `FlyEnv-Setup` | `.github/workflows/`, audit A7 | PASS |
| 7.2 | Community CI workflow | structural test; NOT executed on a runner | `community-ci.yml` read-only, no secrets, notices verified — 8/8 tests pass, live run NOT RUN | `docs/release/workflow-dry-run.md` | PASS (structural) / NOT RUN (live) |
| 7.3 | Gated release workflow | structural test; NOT executed on a runner | manual-only, `APPROVED` + `legal_clearance` gate, build job read-only, publish behind protected environment | `docs/release/workflow-dry-run.md` | PASS (structural) / NOT RUN (live) |
| 7.4 | Signing decision recorded | no certificate available | unsigned, checksums only | baseline | BLOCKED |
| 7.5 | No secrets or private logs in workflows | structural test asserts no `secrets.` in CI and none in the build job | pass; the only secret is `GITHUB_TOKEN` in the gated publish job | `community-workflows-test` | PASS |

## Phase 8 — Release candidate

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 8.1 | Versioning policy proposed, version unchanged | policy document | proposal written; `package.json` still 4.21.1 | `docs/release/versioning-policy.md` | PASS |
| 8.2 | Release candidate built and hashed | two full builds; second from a deleted win-unpacked | Setup `2470ae27…`, Portable `42fc716b…`, EnvForge.exe `74109fbf…`, helper `a1b0b821…`; A6 verified absent | `docs/release/release-candidate.md` | PASS |
| 8.3 | Independent review and verdict | review of every row against its evidence | verdict: BLOCKED — not release-ready | `docs/release/final-verdict.md` | PASS |
| 8.4 | No private key material in the built artifacts | binary search of the asar and the unpacked tree for the removed key fragments | all three fragments return -1; only third-party documentation examples contain a PEM header | `docs/release/release-candidate.md` | PASS |

## Summary at time of writing

| Status | Count |
| --- | --- |
| PASS | 6 |
| NOT RUN | 25 |
| BLOCKED | 4 |
| FAIL | 0 |

The verdict cannot be better than the worst required row, so it is currently not
"ready". This table is refreshed at the end of the review.

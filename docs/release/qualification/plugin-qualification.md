# Packaged Plugin Lifecycle Qualification

Date: 2026-12-08 (UTC)
Gate: **C4 packaged plugin lifecycle — BLOCKED on approved HTTPS registry fixture + GUI capability**

---

## 1. Prerequisite Assessment

| Prerequisite | Status | Basis |
|---|---|---|
| Approved benign community plugin with an explicit applicable license | **NOT AVAILABLE** | No such artifact is identified in the repository or on this host. `plugins/registry.json` carries no per-plugin license field (recorded in `k2-distribution-evidence.md` §1). |
| Independently authorized HTTPS registry | **NOT AVAILABLE** | No approved fixture host exists. Publishing artifacts, exposing a local server through a tunnel, and installing a root CA are all unauthorized acts under handoff §2.2 / §10.1. |
| Pinned artifact hashes and version compatibility | **NOT AVAILABLE** | No fixture artifact exists to hash. |
| GUI automation or human observation | **NOT AVAILABLE** | This session has no screenshot/input automation. |
| Packaged build with HTTPS enforcement intact | **AVAILABLE** | Frozen portable candidate, SHA-256 `02e007b3badb379ad59d80c2fc0cb9c1c89ebb3aebcb7a26d74636153d0b21b3` |

Two independent blockers, not one: no fixture and no GUI capability. Neither is an application defect.

## 2. Explicit Non-Substitution Statement

`scripts/plugin-runtime-smoke.ts` is a **development harness**. It uses a loopback HTTP registry and a
special unpackaged smoke admission path. Its historical 23-checkpoint pass is:

- not evidence that a packaged build admits an HTTPS registry correctly;
- not evidence that packaged consent, install, update, relocate or uninstall work;
- not permission to enable HTTP, smoke admission flags or any bypass in a packaged build.

The packaged build's HTTPS-only policy, source provenance checks, redirect policy, archive integrity
checks, token handling and DPAPI protection were **not** relaxed. No flag, hosts entry, certificate or
policy was changed during this session.

## 3. Test Results — PL-01 .. PL-10

| ID | Check | Status | Reason not executed |
|---|---|---|---|
| PL-01 | Source registration (authorized HTTPS source admitted, correct origin displayed) | **NOT RUN** | No approved fixture host; GUI required |
| PL-02 | User consent (third-party native-code risk notice, consent required) | **NOT RUN** | No fixture to install; GUI required |
| PL-03 | Install (expected ID/version/hash/license, no official activation) | **NOT RUN** | No fixture; GUI required |
| PL-04 | Use (fixture frontend/backend actually functions) | **NOT RUN** | No fixture; GUI required |
| PL-05 | Persistence across restart | **NOT RUN** | No fixture; GUI required |
| PL-06 | Update to approved second version | **NOT RUN** | No second approved fixture version; GUI required |
| PL-07 | Enable/disable | **NOT RUN** | No fixture; GUI required |
| PL-08 | Move portable root, token still usable, data persists | **NOT RUN** | No fixture; GUI required |
| PL-09 | Uninstall (files/state removed per policy, no unrelated changes) | **NOT RUN** | No fixture; GUI required |
| PL-10 | Official separation (no fake activation, no unauthorized service access) | **NOT RUN** | Requires an authorized official catalog context; none obtained |

Not tested as a pass criterion, per handoff §10.2: cross-machine DPAPI decryption. Not tested at all:
printing any installation token, secret file content or encryption key — none was read or logged.

## 4. Outstanding Security Evidence (§10.3)

| Item | Status | Note |
|---|---|---|
| Hostile-archive rejection (escaping relative paths, absolute/drive paths, unsupported link entries) with an external sentinel | **NOT RUN** | Requires a fixture archive plus an authorized transport to feed it through the packaged installer path. Source-level policy tests are a different path. |
| Integrity-mismatch rejection | **NOT RUN** | Same prerequisite. |
| Redirect / source-policy enforcement | **NOT RUN** | Requires an authorized fixture transport. |
| Temporary-extraction cleanup and no writes outside the test root | **NOT RUN** | Requires the install path to be driven. |
| Secret logging with synthetic canary values | **NOT RUN** | Requires a working fixture plugin that emits the canary. No real secret was inspected, and none was searched for. |
| Foreign-updater absence in the frozen package | **ALREADY COVERED** | Established by `corepack yarn validate:release-artifacts` (exit 0, "no updater" check) against the verified candidate, as recorded in `baseline-verification.md` §3. |

No attempt was made to enable the upstream updater or contact its endpoints to prove isolation.

## 5. Exact Requirements to Unblock

A single owner decision can unblock all of §3 and §4 provided the fixture is benign and licensed:

1. A restricted, independently authorized **HTTPS** registry endpoint serving a pinned plugin fixture,
   with its TLS trust chain already valid on the test machine (no root CA install, no verification
   bypass, no public tunnel), and
2. A benign fixture artifact: no credential handling, no external service dependency, no hosts edits,
   no privileged action, no broad filesystem access, with an explicit license and a pinned SHA-256, and
3. A second fixture version for PL-06, and
4. GUI automation or human observation to drive PL-01..PL-10.

Given (1)–(4) the ten steps are already specified in handoff §10.2 and need no further analysis.

If the owner has no such registry, the correct outcome for this gate is an explicit owner decision that
packaged plugin lifecycle acceptance is deferred, recorded as a disclosed gap — not a silent lowering
of the gate and not an inference from the developer-harness result.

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

## 6. Fixture specification — two versions, benign, licensed (prepared, not built or hosted)

Nothing here has been created, published or hosted. This is the exact artefact set a single owner grant would authorise, written so that no design work remains once the grant exists.

**Content.** A plugin named `EnvForge Qualification Fixture`, id `org.envforge.qualification.fixture`, licence `MIT-0` (no attribution burden, unambiguously redistributable), authored wholly for this test. Frontend: one page that renders a fixed string and its own version. Backend: one command returning that string plus `process.platform` and the plugin's own directory path. No credentials, no network calls, no filesystem access outside its own directory, no hosts edits, no privileged operations, no native binary in v1.

| Version | `version` | Delta from the previous | Used for |
|---|---|---|---|
| 1 | `1.0.0` | — | PL-01 admission, PL-02 consent, PL-03 install, PL-04 use, PL-05 restart persistence, PL-07 enable/disable, PL-08 relocation, PL-09 uninstall |
| 2 | `1.1.0` | new rendering string, a settings key with a defined default, and a one-way settings migration | PL-06 update |

**Manifest per version.** `id`, `name`, `version`, `license: MIT-0`, the module entry, the command entry, and a `sha256` for the artefact. Both versions are pinned by full SHA-256 and recorded in the packet before hosting; no version is reused with different bytes.

**Hosting.** A restricted HTTPS origin the owner controls, with a certificate chain already trusted by the test machine. Explicitly excluded: a public tunnel, a self-signed or installed root CA, any TLS verification bypass, any proxy that rewrites the manifest, and any secret embedded in the fixture. The registry base URL is configuration, not a hardcoded default.

**What each run must record.** The origin string displayed at admission, the consent text shown before install, the installed id/version/hash against the pinned values, evidence that no official activation occurred, the state root touched, what survives a restart and a portable move, and the exact file/state residue after uninstall. PL-06 additionally records the pre-update version and that the migration ran once.

**Boundaries that stay in force.** The developer loopback harness result already recorded is not a substitute for any PL row. No fixture may be published to a public registry, and no third-party plugin from the public catalog may be used as a stand-in, because that would be an unlicensed distribution and an unauthorised dependency on an upstream service.

## 7. Status update — 2026-12-09 late (sandbox stages P–W)

The earlier reading in this file and in `FINAL-REPORT.md` §0.13 was that the added source never persisted and the catalogue was never fetched. Both parts are wrong. Measured evidence:

1. **The state file is `<runpath>/plugins.json`**, not `<runpath>/server/plugins.json`. For the installed build the runpath is `%LOCALAPPDATA%\Programs\EnvForge-Community-Data`, and the file is written on a successful add.
2. **The source persists and the app returns it.** `application:plugin-sources` → `{"code":0,"data":[{"url":"https://localhost:8443/registry.json","official":false}]}`.
3. **The catalogue loads.** `application:plugin-market-list` → `code 0`, 13 entries, all official, fetched live from `https://oss.macphpstudy.com/plugins/registry.json`.
4. **The third-party fetch is attempted and refused at TLS.** With `node:https` wrapped in the main process: `REQ https -> ERR https :: UNABLE_TO_VERIFY_LEAF_SIGNATURE unable to verify the first certificate`. `NODE_EXTRA_CA_CERTS` and the VM root store do not reach Electron's BoringSSL trust store, and verification must not be disabled.
5. **The "Connected" chip is unconditional.** `src/render/components/Setup/Plugins/index.vue:426-444` renders it for every configured source, and a failing source surfaces no error.

Consequence: PL-01..PL-10 remain NOT RUN with exactly one prerequisite — a registry served over a certificate chain Electron already trusts. Nothing else in the path is in doubt.

### Source-status change — applied at source level (2026-12-09, owner-authorised)

The change is implemented, tested and now verified in a packaged binary (§ following). A per-source status now comes from the same registry round that produces the catalogue: `connected` only after a schema-valid response, `failed` with a classified code (certificate, network, timeout, http, schema, blocked, unknown) and a sanitized detail line, `unknown` before the first attempt. `src/shared/plugin/PluginSourceStatus.ts` holds the contract, `PluginManager.listCatalogReport()` produces it, the additive `application:plugin-market-report` IPC delivers it, and `index.vue` renders label plus detail instead of a colour-only `Connected`. No protocol change, no registry repoint, no weakening of TLS, checksum or consent checks; the persisted state schema is untouched. Tests: `plugins/tests/plugin-source-status.test.ts` 16/16 (written first and observed failing three assertions), `test:plugin-policy` 71/71, `test:community` 332/332, all exit 0. The seventeenth candidate predates the change, so it still shows the false `Connected`; the eighteenth candidate built from `5db157149` carries it, and the packaged status row passed there — while PL-01..PL-10 stay open because they need a trusted HTTPS fixture, not a fixed status row.

### Packaged retest — the status row now passes in a packaged binary (2026-12-09)

The eighteenth candidate was built from commit `5db157149` (setup `e838a966…`) and driven through its packaged renderer in two fresh Sandboxes. The corrected behaviour is observed in the shipped binary, not just in source:

- **Not checked before connectivity** — a source pointing at an unroutable host renders `Not checked yet` at 400, 1200, 3000 and 6000 ms after being added.
- **Connected only on success** — the official source reports `state: connected`, `itemCount: 13`, and renders `Connected`.
- **Unavailable on failure** — a refused connection renders `Unavailable connect ECONNREFUSED ::1:8443; connect ECONNREFUSED 127.0.0.1:8443` (`code: network`); the same source behind the self-signed fixture chain renders `Unavailable unable to verify the first certificate` (`code: certificate`); an unroutable host renders `Unavailable connect ETIMEDOUT 10.255.255.1:443`.
- **Refresh and restart** — refresh moved the failing source from `network` to `certificate` while the official source stayed `connected`, and after a full application restart the failing source came back `failed/certificate`. No sample in any phase rendered `Connected` for a failing source.

This closes the packaged status row. It does **not** unblock PL-01..PL-10: those still need an authorized source served over a chain Electron trusts, because the packaged runtime rejects the self-signed fixture (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`, and it honours neither the Windows Root store nor `NODE_EXTRA_CA_CERTS`). Evidence: `report-z3b.txt` (phases A/B/C) and `report-z4.txt` (phase D) in `D:\Mise\temp\pl-fixture\`.

### TLS chain fact — 2026-12-09 final pass

`certs/fixture.cer` and `certs/fixture-ca.pem` are the same single self-signed certificate (fingerprint `BD:C7:28…73:35`, SAN `DNS:localhost`, no `basicConstraints`), so this is an untrusted-root case, not an incomplete chain. Node 24 trusts it with `NODE_EXTRA_CA_CERTS` (`OK 200`); Electron 39.8.10's main-process `node:https` returns `UNABLE_TO_VERIFY_LEAF_SIGNATURE` both with and without that variable. The remaining prerequisite is therefore a registry on a publicly trusted chain, not a fixture certificate repair.

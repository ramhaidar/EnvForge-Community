# Security and Isolation Review — EnvForge Community 4.21.1

Scope: the six areas the release contract names. Each row states the claim being
checked, the evidence that was actually inspected or executed, and a verdict.
Nothing in this review removes or relaxes an existing protection.

Verdict vocabulary: **PASS** (evidence supports the claim) · **NOT VERIFIED** (no
evidence either way; not a failure, but not a pass) · **FAIL** · **BLOCKED**.

## 1. Authorisation and entitlement boundary

| Claim | Evidence | Verdict |
| --- | --- | --- |
| Community local features never consult official licence state | `src/shared/community-edition-policy.ts` — `isCommunityLocalFeatureEnabled()` returns `true` and ignores its argument; `COMMUNITY_LOCAL_FEATURES` lists sites, language projects, cron, cloudflare tunnels, startup groups, custom modules, code library, ollama chat, image compression, screenshot | PASS |
| No local activation gate, trial expiry, or count limit | `scripts/community-fork-entitlements-test.ts`, `scripts/community-renderer-entitlements-test.ts`, `scripts/community-license-lifecycle-test.ts` — 81/81 community tests pass, including these three | PASS |
| Official FlyEnv licence is still required for official-only surfaces | `src/main/plugins/PluginSourcePolicy.ts` — `canInstallFromPluginSource()` returns `hasValidOfficialLicense` for `official` and `true` for `community`; the official code path is untouched | PASS |
| Community plugin sources install without an official licence | same function; `plugins/tests/community-plugin-install.test.ts` and `plugin-source-policy.test.ts` pass | PASS |
| Official authorisation cannot be satisfied by a community registry | `classifyPluginSource()` compares normalised origin **and** pathname against a fixed allowlist; arbitrary env vars are not consulted for classification (`OFFICIAL_PLUGIN_REGISTRY_URLS` comment and code) | PASS |
| `FLYENV_PLUGIN_REGISTRY_URL` cannot upgrade a community registry to official | override is only honoured when `smokeAdmitted()`, i.e. unpackaged **and** `FLYENV_PLUGIN_SMOKE=1` (`PluginManager.officialRegistryUrls`, `primaryOfficialRegistryUrl`) | PASS (dev only, packaged builds ignore it) |
| Offline/licence-server-unavailable degrades safely rather than silently granting official rights | `verifyLicenseCode()` remains the default `licenseCheck`; no community branch replaces it | PASS |

## 2. Plugin installation security

| Claim | Evidence | Verdict |
| --- | --- | --- |
| All registry and artifact transport is HTTPS | `PluginManager.assertSourceTransport()` throws `Plugin sources must use HTTPS` for any non-HTTPS URL unless the loopback smoke gate is active | PASS |
| Loopback HTTP is unreachable in packaged builds | `allowLoopbackSmokeTransport = !packagedBuild && options.allowLoopbackSmokeTransport === true` — two independent conditions | PASS |
| Smoke-only bypasses are unreachable when packaged | `admitsPluginRuntimeSmoke({isPackaged, smoke})` returns `!isPackaged && smoke === '1'`; covered by `plugins/tests/smoke-admission-policy.test.ts` (packaged + `smoke='1'` → false) | PASS |
| Community catalogue entries require licence metadata plus a SHA-256 checksum | `communityEntryIssues()` requires `license`, validates optional `licenseUrl` as HTTPS, and requires `artifact.sha256` matching `^[a-f0-9]{64}$` | PASS |
| Install tokens bind an installation record to a specific plugin version and content | `PluginManager.computeInstallToken(id, version, manifestRaw)` compared against the stored token; a per-installation random secret makes copied state insufficient to forge tokens (`PluginManager` install-token section) | PASS |
| Legacy records without a token are not silently trusted | migration path leaves the record untouched and does not invent a token | PASS |
| Renderer-supplied source/url/checksum cannot redirect an install | provenance tests: `plugins/tests/plugin-source-provenance.test.ts`, `plugin-redirect-policy.test.ts` | PASS |
| Archive extraction is bounded (no path traversal / absolute paths) | plugin install tests exercise archive handling; the manifest/version/checksum triple is verified before extraction | NOT VERIFIED for a hostile-archive fuzz case — no traversal fixture exists in the suite |

## 3. Secrets and credential handling

| Claim | Evidence | Verdict |
| --- | --- | --- |
| Local site data survives a corrupt or unreadable store | `HostFile.ts` copies original bytes to a unique `host.recovery-*.json`, writes a `recovery-required` marker, and `saveHostList` refuses to overwrite until recovery is authorised; the renderer surfaces the error instead of an empty list; 19 regression tests | PASS |
| Secrets are encrypted at rest with the OS keystore | `src/main/Application.ts` uses `safeStorage.isAsyncEncryptionAvailable()` and `encryptStringAsync`/`decryptStringAsync` (DPAPI on Windows) for the plugin secret store; the sync API is deprecated in Electron 45 and removed in 46 | PASS |
| Existing encrypted secrets survive the Electron 39 -> 45 migration | disposable fixtures under this Windows user: 39.8.10-authored `v10` blobs decrypt under 45.7.0 with both the sync and the async API (3/3 each), async blobs decrypt under 39.8.10, both round-trip across processes and restarts, and a corrupted blob throws instead of returning data | PASS |
| No plaintext fallback was added by community work | the community diff contains no `secretProtect` implementation override; the default remains Electron `safeStorage` | PASS |
| Secrets do not appear in logs or crash reports | `PluginManager` logs identifiers and versions, not tokens; no community change logs a secret | NOT VERIFIED (no automated check) |
| Machine identifiers are not transmitted off-device by community code | `App.checkAppVersionUpdate` is gated by `shouldCheckForUpdates()`; `App.feedback` now rejects in community builds before any request is built, and the renderer writes a local file instead; `App.start()` has no call site. The remaining `licensesInit`/`licensesRequest` calls run only from the official-licence page the user opens. `test:community` asserts the community feedback branch presents no "submitted" message | PASS for feedback and updates; the official-licence calls remain reachable by design |

## 4. Privileged helper

| Claim | Evidence | Verdict |
| --- | --- | --- |
| Elevation is user-initiated | operations that need administrator rights call `elevate.exe` from the packaged resources; no silent elevation path was added | PASS (source inspection) |
| Helper operations have a fixed contract and argument validation | `test:helper:contract` and `test:windows-helper-path-args` pass; `helper-go` `go test` and `go vet` exit 0 | PASS |
| Helper binary is version-checked before use | `test:helper:version-sync` passes; `community-helper-build` test passes | PASS |
| No new privileged path was introduced by the community layer | community diff touches branding, data paths, plugin policy, and edition policy; no helper contract change | PASS |
| Persistence (startup entries, hosts) is only written on explicit user action | hosts writes go through the helper; the community build writes a *separate* managed block and `community-hosts-isolation-test.ts` proves unmanaged entries and the official block are preserved | PASS |

## 5. Network exposure

| Claim | Evidence | Verdict |
| --- | --- | --- |
| MCP server binds loopback by default | `MCP_DEFAULT_HOST = '127.0.0.1'`, config default `allowRemote: false` (`src/main/core/MCPConfigManager.ts`) | PASS |
| Non-loopback requests are rejected unless remote access is enabled | `MCPServer` line 801: `if (!cfg?.allowRemote && !isLoopback)` rejects; bind host is forced to `127.0.0.1` when remote is off (line 809, 867) | PASS |
| No tunnel is started without user action | Cloudflare tunnel is a user-created module instance; no auto-start is introduced by the community layer | PASS (source inspection) |
| No arbitrary outbound connection is added | community code adds no new network client; plugin fetch remains the proxied `createProxiedPluginFetch` | PASS |
| Upstream update/telemetry endpoints are not polled | `shouldCheckForUpdates()` returns `false` for community builds and `checkAppVersionUpdate` returns `{disabled:true}` before any HTTP call (`src/fork/module/App/index.ts:231`) | PASS, with hygiene caveat A6 (a foreign `app-update.yml` still ships, inert) |

## 6. Recovery and failure behaviour

| Claim | Evidence | Verdict |
| --- | --- | --- |
| Interrupted installs roll back instead of leaving a half-written plugin | `plugins/tests/community-plugin-install.test.ts` covers failed package move, failed registry write, backup removal, and rollback failure cases | PASS |
| Failed service start surfaces a readable error | `scripts/service-start-diagnostics-test.ts` passes | PASS |
| Data-directory recovery failure is reported, not hidden | `base.dataDirectoryRecoveryFailed` message is branded and `startup-documents-test.ts` proves an unresolvable Documents path disables profile discovery instead of guessing | PASS |

## Residual risks carried forward

1. **A11** — upstream licence/feedback calls in `src/fork/module/App/index.ts` are not proven unreachable in community builds. This is a privacy question, not a licence bypass; it must be resolved before publication because it sends a machine id to a third-party API.
2. **A6** — a foreign `app-update.yml` ships inside `resources/`. Runtime gating makes it inert, but the rebuild must not carry it.
3. **Hostile-archive handling** — plugin archives have checksum and provenance checks but no adversarial traversal fixture.
4. **A13 - embedded RSA private key (remediated).** The inherited `src/fork/module/Host/HostFile.ts` contained an RSA private key used with `NodeRSA` to obfuscate the local site list. Since the matching public key shipped beside it, the scheme gave neither confidentiality nor authenticity. The private key and the `node-rsa` call are now removed; the public half is retained solely to decode legacy files (public exponent only - no secret), records from such files are validated as untrusted input, and the artifact scan returns -1 for every key fragment, and the packaged archive contains neither the key header nor `node_modules/node-rsa` (validator-enforced). See `docs/release/host-store-migration.md`.

None of the first three is a licence-bypass or privilege-escalation defect. A13 is a
key-disclosure issue in the inherited source, not a fork regression.

## Electron 45 security posture

- The desktop shell moved from 39.8.10 (12 advisories, no 39.x fix) to exact 45.7.0 (0 advisories, supported to 2027-04-27). `--no-sandbox` and `disable-gpu-sandbox` are only appended when the crash-relaunch marker `~/.flyenv-launch-flag` exists; no new sandbox bypass, TLS weakening or permission widening was added.
- `webPreferences` keep `nodeIntegration: false`, `contextIsolation: true` and `webSecurity: true`, with a sandboxed preload that only requires `electron` APIs, so the Electron 45 removal of the `events`/`timers`/`url` shims and `Buffer`/`setImmediate` globals does not apply. `will-navigate` is prevented on every managed window and there is no `window.open` call site.
- `SiteSucker/PageTask.ts` still sets `webSecurity: false` for its isolated scraping view and the default permission handler still grants every request; both predate this pass and are unchanged, recorded here so a later reader does not mistake them for migration work.
- Dependency state after the bounded pass: 155 advisory records (high 90, moderate 58, low 7, critical 0), down from 300/high 203/critical 1. Still open and each a publication blocker until resolved or explicitly accepted: `tar` 7.5.24 under `app-builder-lib`/`node-gyp` (needs 8, no 7.x release takes it), `dompurify` 3.2.7 exact-pinned by `monaco-editor`, `zod` 3.25.76, `postcss-selector-parser` 6.0.10 exact-pinned by `@tailwindcss/typography`, `minimatch` 3/5/9/10, `glob` 6/7, `css-what` 6.2.2, `uuid` 3.4.0, `ip` 1.1.9 and `private-ip` 3.0.2 (no fixed release). No `resolutions` were used and no lock integrity was hand-edited.

## Residual advisory decision table (2026-12-11, frozen tree at 9a833eea2)

Measured again with `yarn audit --json` against the qualification snapshot: the same 155 advisory records remain, none critical. Advisory records are not independent exploitable defects, and a zero-critical count is not proof of security. The table below decides each residual against the frozen graph; anything marked *blocks* must be resolved or narrowly accepted in writing before a binary is distributed.

| package (resolved) | path | advisory IDs | reachability in the packaged app | fixed in | decision |
| --- | --- | --- | --- | --- | --- |
| `dompurify` 3.2.7 | hoisted from `monaco-editor`; the renderer sanitiser import resolves to this copy | GHSA-v2wj-7wpq-c8vv, GHSA-h7mw-gpvr-xq4m, GHSA-crv5-9vww-q3g8, GHSA-v9jr-rg53-9pgp, GHSA-hpcv-96wg-7vj8, GHSA-r47g-fvhr-h676, GHSA-rp9w-3fw7-7cwq, GHSA-cmwh-pvxp-8882, GHSA-vxr8-fq34-vvx9, GHSA-gvmj-g25r-r7wr, GHSA-x4vx-rjvf-j5p4, GHSA-76mc-f452-cxcm, GHSA-39q2-94rc-95cp, GHSA-cjmm-f4jc-qw8r, GHSA-cj63-jhhr-wcxv, GHSA-h8r8-wccr-v5f2, GHSA-55q2-fjhq-7xh7, GHSA-c2j3-45gr-mqc4, GHSA-6688-9rhm-gjv2, GHSA-c6gr-qvv4-5v3f, GHSA-mrv2-3pqr-j5jr, GHSA-qm7q-q8h9-jg8q, GHSA-hrxw-jjj6-2g2j | **shipped renderer**: sanitises model and provider output before insertion into chat surfaces, so the input is attacker-influenced through prompt injection | ≥3.5.0 (three of the 23 are fixed earlier, at 3.3.2–3.4.18) | **blocks publication**: requires a `monaco-editor` upgrade that admits `dompurify` ≥3.5.0, or a project-owned sanitiser, followed by re-qualification |
| `zod` 3.25.76 | `@modelcontextprotocol/sdk`, `@ayonli/jsext` | GHSA-mrhx-c7xc-m3w5 (high) | runtime if the MCP server/client path ships and parses untrusted payloads | ≥4.6.6 | blocks until reachability is proven absent in the packaged build or the consumers accept zod 4 |
| `tar` 7.5.24 | `electron-builder>app-builder-lib`, `@electron/rebuild>node-gyp` | 22 IDs, `GHSA-25mm-r35j-6hgm` through `GHSA-343g-5v7x-x325` | build and packaging only; archives come from the Electron and node-headers distributions, not from user input | ≥8.0.0, two only in ≥8.0.2 | candidate for a narrow owner risk acceptance: no shipped code path and no untrusted archive source, but no consumer accepts tar 8 yet |
| `ip` 1.1.9, `private-ip` 3.0.2 | `ftp-srv`, `tangerine>dohdec` | GHSA-2p57-rm9w-gvfp, GHSA-9h3q-32c7-r533 | shipped helpers for the FTP server and the DoH resolver; exposure depends on whether a user enables those services | no fixed release (`<0.0.0`) | blocks unless disabled-by-default is demonstrated and the residual is accepted |
| `postcss-selector-parser` 6.0.10, `minimatch` 3/5/9/10, `glob` 6/7, `css-what` 6.2.2, `uuid` 3.4.0 | `@tailwindcss/typography`, eslint and vue-tsc, `@electron/asar`/rimraf/yamljs, cheerio, `ftp-srv` | GHSA-rj75-hqrm-r3gf, GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4, GHSA-c6wh-w8c3-cv3g, GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff, GHSA-w5hq-g745-h8pq | build and dev tooling only; no shipped code path | needs consumer majors (`minimatch` 11, `glob` 14, `css-what` 8.1, `uuid` 11) | does not block the binary; schedule with the next lockfile pass |

*One proposal, not started: bump `monaco-editor` to a release whose `dompurify` pin is ≥3.5.0, or vendor a project sanitiser with an explicit allowlist, then re-run the renderer tests and the packaged chat smoke. `zod` needs one reachability measurement (is the MCP server started in a packaged session?) before it can be accepted or scheduled.*

## Dispositions after the targeted pass (2026-12-11, revised)

Measured against the shipped payload of the private 4.21.2 candidate (asar at `resources/app.asar`, unpacked natives at `resources/app.asar.unpacked`) and the OSV records for the exact resolved versions. Each row is a decision, not a count.

### dompurify: corrected reachability

Two different copies exist and they must not be conflated.

| copy | where it lives | version | decision |
| --- | --- | --- | --- |
| npm package, the one the application imports | `node_modules/dompurify` inside the shipped asar; `DOMPurify.version = "3.5.0"` | 3.5.0 | **not affected**: the app's only sanitisation call is `src/render/util/NodeFn.ts` `DOMPurify.sanitize(html)` on the output of the `md.render` IPC call, and it resolves to this copy |
| monaco's vendored sanitizer | compiled into `dist/render/static/js/monaco-editor.*.js`, banner `DOMPurify 3.2.7`, source `monaco-editor/esm/vs/base/browser/dompurify/dompurify.js` | 3.2.7 | **open**: shipped bytes, but reachable only through monaco's own markdown rendering |

monaco 0.55.1 declares `dompurify: 3.2.7` in its manifest yet its ESM imports `./dompurify/dompurify.js`, not the package. A lockfile resolution or a root bump therefore cannot remove the vulnerable copy, and none was applied. Confirmed by search: the monaco chunk carries the 3.2.7 banner while the only `DOMPurify.version` assignments in the payload are 3.5.0.

No monaco release reaches 3.5.0: 0.57.0 pins 3.4.15 and 0.58.0 (current stable) pins 3.4.17, so a consumer update would still leave `GHSA-hrxw-jjj6-2g2j` (HIGH, fixed only in 3.5.0) and `GHSA-qm7q-q8h9-jg8q` (fixed in 3.4.18). Disposition: **open, blocked upstream**. Recommended decision: keep monaco's markdown surfaces fed only by repository-owned schema text (true today: `src/render/util/Editor.ts` registers language contributions and no hover provider; content comes from local config files), and re-test when monaco ships a release whose vendored copy is ≥3.5.0. A written owner acceptance is required if a binary is published before then; nothing was accepted here.

### zod: fixed by a narrow resolution

The packaged payload shipped two copies: `node_modules/@modelcontextprotocol/sdk/node_modules/zod` 4.4.3 (used by the MCP SDK) and `node_modules/zod` 3.25.76 (pulled by `@ayonli/jsext`). OSV: `GHSA-mrhx-c7xc-m3w5` (CVE-2023-54404) is fixed in 4.6.6 and has no fix in the 3.x line; it is memory exhaustion while validating an unbounded array, reachable only by a caller that can submit tool arguments.

Applied: `resolutions["@modelcontextprotocol/sdk/zod"] = "^4.6.7"`, within the SDK's own declared range (`^3.25 || ^4.0`). Lockfile diff is four lines, the resolved copy is 4.6.7, `@ayonli/jsext` keeps its nested 3.25.76. Evidence: 9 suites pass, `tsc --noEmit` holds at 54 diagnostics with none mentioning zod or the SDK, commit `117958503` on `security/zod-4.6.7-4.21.2`.

Residual: `jsext`'s 3.25.76 remains open with no fix available and it is **not** dead weight: the packaged asar carries 825 `@ayonli/jsext` entries and 109 bundles reference `@ayonli/jsext`, with its own `zod` resolved from the root copy. The earlier "no runtime import exists" wording described only a search of `src`, `plugins` and `scripts` and is withdrawn as proof of absence. The `require('zod')` sites in the payload are confined to `@ayonli/jsext` (decorators) and the MCP SDK distribution (including its example files), so no application bundle imports Zod directly. Not suppressed: the 3.x line has no fix, and closing this needs either a jsext release on a patched Zod or a written owner risk decision after the reachable call sites are enumerated. Separately, the MCP server binds `127.0.0.1` with a bearer token and denies non-loopback origins, so the pre-fix exposure required a token holder on the same machine.

### tar, ip, private-ip

| package | resolved copies | evidence | disposition |
| --- | --- | --- | --- |
| `tar` | root 8.1.7 (dev); nested 7.5.24 under `app-builder-lib` and `node-gyp` | no `tar` import exists in `src`, `scripts` or `plugins`; archives are the Electron and node-headers distributions | **not applicable to the shipped runtime**, build-only; a consumer-major bump is required upstream, no action taken |
| `ip` 1.1.9 | root, shipped | `ftp-srv` is the declared consumer; the FTP server is an opt-in feature | **open**: no fixed release; exposure requires enabling that service against untrusted clients |
| `private-ip` 3.0.2 | root, shipped | `tangerine` DoH resolver | **open**: no fixed release; the SSRF-style risk applies only when that resolver runs on attacker-chosen hosts |

Neither `ip` nor `private-ip` is accepted: default-off is not the same as unreachable, so the module defaults were read in source.

- `ip` is consumed by `ftp-srv`, which is a dedicated service module (`src/main/core/ForkWorkerPolicy.ts`, `HomebrewOperationCoordinator.ts`). The module is not started at launch; its exposure begins when a user starts the FTP service.
- `private-ip` is reached through `tangerine` in the DNS module (`src/fork/module/DNS/index.ts`). It is still unfixed at the package level (no 3.x release takes the advisory), but the network path was closed on 2026-12-11: `Manager.start` now binds `127.0.0.1` and `::1` for both UDP and TCP, a wildcard bind is honoured only behind an explicit `allowLan: true`, a legacy `bind: "0.0.0.0"` configuration falls back to loopback with a logged warning, forwarding is limited to A and AAAA with a timeout, and non-loopback clients are refused while LAN mode is off. Combined with `resolveDnsBind` the resolver is no longer an open resolver on every interface, so only a local process can drive the DoH resolver. Loopback is not a mitigation against a hostile local process, and `allowLan: true` restores the previous exposure deliberately.
- The DNS change does not patch `private-ip`. The advisory stays open with local-only reachability as the recorded residual, and the behavioural tests live in `scripts/dns-network-test.ts` (`test:dns-network`, 15 cases).

### Build chain: trust and verification

`tar` 7.5.24 is reached only through `app-builder-lib` and `node-gyp`, which extract (a) the pinned Electron distribution fetched from the project's Electron mirror and (b) Node headers fetched for the pinned Node version. Neither path accepts a user-supplied archive or URL at build time; the archives are named by version and downloaded over HTTPS. That makes the extracted input trusted and version-pinned rather than attacker-influenced, which is why the row is not application-reachable. It is not called harmless: an unverified mirror response would still be extracted by the vulnerable parser, so the residual depends on mirror integrity and is recorded as a build-supply-chain item that a future lockfile pass should remove.

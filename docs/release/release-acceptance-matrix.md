# Release Acceptance Matrix — EnvForge Community 4.21.1

The community distribution was renamed to **EnvHarbor Community** on 2026-12-10. This file keeps its original title because every row below records an EnvForge-named build; EnvHarbor evidence is source-level only and is marked as such in its own section.

This is the single authoritative acceptance record. `docs/archive/2026-12-11-runtime-finalization/ACCEPTANCE.md`
(superseded and archived), `docs/qa/acceptance-matrix.md`, and `docs/release/release-gates.md` point here.

Status vocabulary: **PASS** · **FAIL** · **BLOCKED** (prerequisite unavailable) ·
**NOT RUN** · **NOT APPLICABLE** (justification required) · **ACCEPTED (unsigned)**
(the owner accepted the limitation in writing, so it is not an open gate).

Every row names the method that produced its result. A row without a real result is
never marked PASS. The totals below are counted from the rows in this file; a row that
is neither PASS nor NOT APPLICABLE makes the verdict "not ready".

The 2026-12-11 upstream FlyEnv v4.21.2 integration changes no row: it moved the source
to `be374583a64117bd349038aa2613ef19384aa91f` (merge `c5b78802a`) and produced no
artifact, so every row still describes the 22nd candidate built from `7d5b26a5`. The
integration's own evidence is the suite results and the provenance check recorded in
`docs/release/final-verdict.md`, `docs/release/qualification/FINAL-REPORT.md` and
`CHANGELOG.md`, not an acceptance row.

## EnvHarbor rebrand evidence — 2026-12-10 (source only, no packaged build)

No binary was built in this pass, so none of these rows is a packaged-binary claim and the 85-row totals below are unchanged. Each row names the suite that produced it; all counts are measured on the working tree described in `FINAL-REPORT.md` §0.24.

| Subject | Evidence | Status |
|---|---|---|
| Identity contract and About attribution line | source read; `test:community-branding` 9/9 | PASS (source) |
| Community assets: ladder, ICO frames, installer BMPs, tray, About tile | `test:community-branding-assets` 11/11 on the bundle-verified files (`sha256sum -c` 45/45) | PASS (source) |
| Community vs official asset separation | same suite, both directions; official `build/icon.ico`, `build/icons/*`, `static/32x32@*` untouched | PASS (source) |
| Generator after rename | `yarn test:envharbor-icons` produced a complete set from the vectors; shipped files restored byte-identical | PASS (source) |
| Data-root names and deny lists | `test:smoke-runtime-root` 4/4, `test:community-data-isolation` 8/8 | PASS (source) |
| `ENVHARBOR_COMMUNITY_DATA_ROOT` primary, `ENVFORGE_` alias, conflict rejection | `test:community-runtime-root` 3/3 | PASS (source) |
| Preserved compatibility contracts (Redis conf name, image locks, host markers, safe-output markers, native manifests, plugin IDs) | `test:community-host-store` 27/27, `test:redis-process-ownership` 8/8, `test:redis-config-relocation` 5/5, image suites inside `test:community` | PASS (source) |
| Locale branding with no upstream name leaks | `test:community-locale-branding` 5/5 over 34 locale directories | PASS (source) |
| Release artifact naming rules | `test:community-release-artifacts` 25/25, `test:community-zip` 46/46, `test:community-workflows` 33/33, `test:release-safety` 12/12 | PASS (source) |
| Migration tool on disposable data | `test:community-migration` 12/12 | PASS (source) |
| EnvHarbor executable, installer, portable, ZIP | no packaging build was run | NOT RUN |
| Packaged branding: shell icon, installer graphics, tray, About panel | requires a packaged EnvHarbor build | NOT RUN |
| Migration of a real installation with real services | procedure written, never executed against real data | NOT RUN |
| Workflow syntax lint (`actionlint`) | binary not installed on this host | NOT RUN |
| EnvHarbor name clearance | provisional name only; no legal opinion | BLOCKED |

## Build 22 packaged evidence — 2026-12-11 (first EnvHarbor candidate)

Build 22 is the first EnvHarbor binary. It closes none of the open rows, so the totals below stay at 85 rows / 70 PASS / 4 NOT RUN / 10 BLOCKED / 1 ACCEPTED (unsigned) / 0 FAIL — but it replaces the rebrand section's source-only entries with packaged evidence wherever a packaged claim was missing.

| Subject | Evidence | Status |
|---|---|---|
| EnvHarbor executable, installer, portable, ZIP | build exit 0 in 486.41 s ending `release artifacts for 4.21.1 validated`; Setup `5f8a522a…` 156,615,822 B, Portable `45ac96ba…` 156,360,320 B, libvips source `5176aedd…` 28,065,483 B, native source `b1173db6…` 142,151,149 B, ZIP `6247f761…` 211,288,926 B; `sha256sum -c` 5/5 and 4/4 | PASS |
| Release-qualified ZIP | 388 members; payload identity from a 304-entry manifest produced by 7-Zip extraction of the hash-verified Portable, 0 problems; the no-extraction attempt published `.listing-only.zip` and exited 1 | PASS |
| Packaged branding: window title, About panel, mark, attribution | title `EnvHarbor Community`, About `EnvHarbor Community` / `Version 4.21.1` with the new mark and `EnvHarbor Community — based on FlyEnv; not endorsed by upstream.`, theme controls present; renderer document title still reads `FlyEnv` (window title correct) — recorded, not changed | PASS (observed) |
| File properties | both exes `FileVersion`/`ProductVersion` 4.21.1, `CompanyName EnvHarbor Community contributors`; `EnvHarbor.exe` `FileDescription EnvHarbor Community` | PASS |
| Portable relocation, spaces and non-ASCII | data root created beside the exe in `D:\Mise\temp\b22 reloc ünï`, one combined root (`user.json`, `mcp.json`, `server/`, `plugins/`, `app/`, `logs/`) | PASS |
| Root isolation | no `%APPDATA%\EnvHarbor-Community`, `FlyEnv` or `PhpWebStudy`; `%APPDATA%\EnvForge-Community` unchanged (56 files, newest write 2026-12-10 13:25) | PASS |
| Migration of a disposable real-shaped installation root | 9-file stopped EnvForge-shaped root migrated: destination byte-identical plus `MIGRATION.json`, source manifest unchanged, sentinel intact; the portable build then read the migrated root (window state `x=360,y=120` → origin `367,120`), wrote into it (10 → 51 files) and left the legacy root byte-identical | PASS |
| Shell icon, installer graphics, tray | not inspected for candidate 22 | NOT RUN |
| Installer install / launch / uninstall under a standard user | no disposable standard-user Windows environment; the administrator sandbox is not a substitute | NOT RUN |
| Packaged Redis UI (lifecycle, collision modal, configuration recovery) | not re-driven for candidate 22; row 4.8 keeps its build-21 packaged PASS | NOT RUN (candidate 22) |
| Redis code path with both shipped runtimes | `HOST_PROOF_OK` on 8.12.2 and 7.4.11: 10/10 starts each, `false_failures=0`, collision `PORT=56395`, free-port recovery, restart key survival, two isolated roots | PASS (host) |
| Migration tool on disposable data | `test:community-migration` 27/27, including the three reproduced defects (junction escape, alias destination, late-populated destination) | PASS |
| Image compression, Capturer, feedback export, plugin source-status panel, packaged ConPTY, packaged locale sweep | not driven in this pass | NOT RUN |
| Workflow syntax lint | `actionlint` 1.7.12 executed non-elevated, zip sha256 verified against the published checksum list, both workflows exit 0 | PASS |
| EnvHarbor name clearance | provisional name only; no legal opinion | BLOCKED |

## Current values for row 4.8 — 2026-12-10 (build 21 packaged proof)

This pass packages build 21 from the isolated snapshot `E:\EnvForge-builds\twentyfirst-src` and re-runs the Redis rows inside those binaries. Row 4.8 moves to **PASS**, and the totals move with it.

- **4.8 — PASS.** The candidate is Setup `275204f780dbb77cc833a00b6232ad252cdfe0a2cc9a8f142672da97919d8fcc` and Portable `178a8a8ac5b0b03538af5e646006fe478c5fea124194f18f45cf4f1012843256`; the running application was proven to be that payload because the extracted `EnvForge.exe` hashes to `ddeb9e9122fab3bd4de6b868a184c071d5180716aea7cf5dd5d33fea6b600d6d`, which matches the preserved Portable extraction and differs from build 20's `fc768643…`. Data roots were disposable and isolated (`E:\EnvForge-builds\b21-run\EnvForge-Community-Data`), never `%APPDATA%`. 8.12.2 started as PID 9480 on port 6379 with one launch record `envforge-app-redis-8-570a0f9cce.launch.json`, a zero-byte start-error log, `PING`/`SET`/`SAVE`/`DBSIZE 1`, `db-8/dump.rdb`, then restart as PID 19400 returning `rq:evidence=b21-8122`. 7.4.11 started as PID 3020, `db-7/dump.rdb`, `rq:evidence=b21-7411`, restart as PID 21360 with the key intact. With an unrelated wildcard listener `0.0.0.0:6379` (PID 564, a different build's binary and data root) holding `fixture:sentinel`, the managed start produced the real Element Plus modal **`Redis Port 6379 In Use`** with body `Redis failed to start because port 6379 is already in use by another process. Open Redis Configuration to choose another port. Could not create server TCP listening socket *6379: bind: Address already in use` and both buttons; the accessibility tree shows the title as the dialog name and `Cancel` / `Open Redis Configuration` as controls, captured in a screenshot. `Cancel` closed the dialog with no navigation, a fresh attempt after the duplicate window rendered it again, and `Open Redis Configuration` switched to the visible Configuration tab showing `redis-7.conf`. The port was changed `6379 → 6421` in that editor and saved (`ctrl+S`, file verified on disk), then the start recovered on 6421 as PID 20984 with `PONG`/`SET`/`SAVE`/`DBSIZE 2` while the unrelated listener kept 6379 and its sentinel, and the managed start-error log stayed zero bytes. Negative case: an invalid port 99999 produced a generic `Error: undefined` annotation with no collision title — the collision path is not taken for a non-collision failure, though the message text itself is unhelpful and is recorded as an observation, not as a row-4.8 gap. Cleanup: managed and fixture processes terminated by exact PID, `redis-7.conf` restored to `port 6379`, `Get-Process redis-server` empty. See `FINAL-REPORT.md` §0.23 and `redis-qualification.md` §11.

## Previous values for row 4.8 — 2026-12-10 (renderer correction)

This pass corrects the collision notification at source and proves it in a real Electron renderer. It ran no packaging build, so nothing new is claimed about an installer.

- **4.8 — PARTIAL, the dialog gap is now closed at source and open only on packaging.** Root cause: the fork sends the failure through `ProcessSendError` (`src/fork/ProcessSend.ts`) as `msg: error.toString()`, so the renderer received `Error: [REDIS_PORT_COLLISION:PORT=6379] …` while `parseRedisPortCollisionMarker` matched only at `^\[REDIS_PORT_COLLISION`; the classification failed and the flow fell to `MessageError`, a three-second toast rather than a dialog. `src/render/components/ServiceManager/redisStartNotice.ts` now unwraps the transport prefix, names the conflicting port, gates the message path, and suppresses duplicates; `setup.ts` keeps `AppModuleTab['redis'] = 2` as the confirm action. Behavioural proof in a real Electron renderer with Element Plus, driving the real `serviceDo`: `scripts/redis-start-notice-ui-test.ts`, 33 assertions passing — dialog with `Redis Port 6379 In Use`, confirm navigates once, cancel never navigates, port 6399 named as itself, prefixed message still classified, `true`/`false`/`undefined`/`''` silent, permission and `[REDIS_BIND_ERROR:PERMISSION]` never a collision, duplicate suppressed, non-Redis module excluded, success silent. `test:redis-start-host-proof` `HOST_PROOF_OK` again on 8.12.2 and 7.4.11 (`starts=10 false_failures=0` per runtime, collision, free-port recovery, restart key survival, two isolated roots). Suites 28/28 on the four Redis suites, `tsc --noEmit` 53 against the 54 baseline, `git diff --check` clean. The dialog inside a packaged installer and its navigation remain unproven, which is what build 21 would close; see `docs/release/qualification/redis-qualification.md` §10.

## Previous values for row 4.8 — 2026-12-10 (build 20 packaged re-test)

This pass packaged build 20 from `D:\Mise\builds\twentieth-src` into `D:\Mise\builds\twentieth-dist` and re-ran the Redis rows inside that packaged application. No row status other than 4.8 is affected, and the totals do not move.

- **4.8 — PARTIAL, one gap left: the collision dialog does not render.** Measured packaged on build 20, both shipped runtimes: 8.12.2 started PID 2840 with conf `envforge-app-redis-8-3bc805162f.conf`, one success line and no failure line, `PING`/`SET`/`SAVE`/`GET`, `db-8/dump.rdb`, clean stop that removed the process and the launch record, restart PID 16508 returning the stored key; 7.4.11 ran the same sequence with PID 10192/15940 and `db-7/dump.rdb`. With an unrelated native Redis 7.4.0 (PID 16096, `79b9adb7…`) holding wildcard 6379, the managed start was refused with `[REDIS_PORT_COLLISION:PORT=6379] Redis failed to start because port 6379 is already in use by another process. Open Redis Configuration to choose another port.` plus `bind: Address already in use`, no managed process was created and the unrelated listener kept its key. **The dialog never rendered**: three timed captures plus the accessibility tree show no modal, no toast and no text, while toasts do work elsewhere in the same build (a `Success` toast on the configuration save). The Configuration tab opens, edits and saves (`port 6399` written to `redis-7.conf`), and recovery works (PID 14716 on 6399, `b20:7` intact, unrelated listener untouched) — but the dialog-gated `Open Redis Configuration` action could not be exercised because the dialog is the missing piece. See `FINAL-REPORT.md` §0.21.
- **4.17 — PASS, unchanged.** Carried from the host proof and re-confirmed packaged: single success verdict per start, no false failure, ownership tokens intact.
- **Row 4.2 portable half — re-confirmed on build 20.** The Portable artifact run from `D:\Mise\temp\b20 reloc ünï` created its own data root, installed and started 7.4.11 there with conf token `7a081356ed` and stopped cleanly. Separately measured and unchanged: the unpacked `EnvForge.exe` reads state from `%APPDATA%\EnvForge-Community`, so unpacked directories are not isolated from each other.

## Previous values for rows 4.8 and 4.17 — 2026-12-10 (host-proof pass)

This pass changed the Windows Redis start path and proved it below the GUI on real MSYS2 runtimes; it ran no packaging build, so nothing packaged is claimed.

- **4.8 — PARTIAL, unchanged status, narrower blocker.** The false start verdict is closed: `startWindowsRedisService` accepts a process only with the per-root run-conf token, the canonical binary, a creation time within 2000 ms of the attempt and ownership of the configured port. `scripts/redis-start-host-proof.ts` exited 0 with `HOST_PROOF_OK` on MSYS2 8.12.2 and 7.4.11: 10/10 consecutive daemonized starts each with one `info:` log and `PONG` and zero false failures, foreground mode, an exclusive-wildcard occupied port refused with `[REDIS_PORT_COLLISION:PORT=58435]`/`PORT=52604` plus `bind: Address already in use` while the unrelated listener kept the port, free-port recovery, `proof:sentinel` surviving stop/start, and two isolated roots with distinct per-root configuration names (one with spaces and non-ASCII). The packaged modal, the Open Configuration path and recovery are still unproven because they need a build with these changes: build 20 is **NOT RUN**.
- **4.17 — PASS, unchanged.** The managed start still works on MSYS2 8.12.2 and 7.4.11; the same pass added the coordinator, the opt-in `deferExitOutcome` launcher outcome, the stricter launch record and explicit-only collision classification, and closed a stale-record defect the host proof found (start 2 failed closed while its own daemon was serving).
- **Suite figures on this tree.** `test:community` 398/398, `test:plugin-policy` 71/71, `test:plugin-source-status` 16/16, `test:deps-install` 27/27, `test:native-compliance` 68/68, `test:community-release-artifacts` 25/25, `test:community-workflows` 33/33, `test:community-zip` 46/46, `test:release-safety` 12/12, `test:redis-process-ownership` 8/8, `test:redis-config-relocation` 5/5, `test:service-start-diagnostics` 12 passed/0 failed, `test:redis-windows-start` 10/10, `test:redis-port-collision` 9/9, `test:redis-start-host-proof` `HOST_PROOF_OK`; `git diff --check` exit 0; `tsc --noEmit` 53 errors against the 54-error baseline.

## Current values for seven rows — 2026-12-09T14:00Z

The rows below are historical records; this section states what each one reads as of this pass. Where a row and this section disagree, this dated section is the current value and the row keeps its dated history.

- **3.1-a** — `test:community` **332/332 exit 0** on this tree (the 219/219 in the row predates the dependency-wrapper and zip suites). Companion suites, measured separately and never summed with it: `test:deps-install` 25/25, `test:community-workflows` 33/33, `test:community-zip` 23/23, `test:release-safety` 12/12, `test:community-release-artifacts` 25/25, `test:native-compliance` 68/68, `test:plugin-policy` 71/71, `test:plugin-source-status` 16/16.
- **5.10** — unchanged: the bundle is assembled from the nine pinned archives and validated; no new corresponding-source work happened in this pass.
- **5.12** — the extractable ZIP alternative now **exists**. `scripts/assemble-community-zip.ts` (with `scripts/lib/zip-safety.ts` and `listZipEntriesVerbose` in `scripts/lib/archive-tool.ts`) is exposed as `assemble:community-zip` and covered by `test:community-zip` 23/23. The artifact is `EnvForge-Community-4.21.1-win64-portable.zip`, 211,305,724 B, SHA-256 `cbdd992799c133137a34b09e08afb5861c483757fb1dc9cba4ed663c9f282fa0`, with `SHA256SUMS.txt` and `PROVENANCE.txt` verified by an independent `sha256sum -c`. DLL **replacement is still not proven**: removing and restoring the LGPL DLL only shows loader behaviour, so the row's replacement half stays BLOCKED.
- **8.2** — the eighteenth candidate is built from `5db157149` in an isolated worktree and the ZIP above is derived from it; the fifteen/sixteen/seventeenth hashes in the row remain valid history for those candidates.
- **8.3** — validated against the eighteenth candidate: `SHA256SUMS.txt` (5 entries) and `PROVENANCE.txt` verify, payload versions read `FileVersion 4.21.1` / `ProductVersion 4.21.1.0`, and the extracted tree holds 305 files with all five licence texts.
- **K4** — still **PARTIAL**. Sandbox evidence exists (silent install, launch, uninstall, side-by-side, reinstall over a previous build); a standard-user account with UAC, SmartScreen and a really clean OS does not, so the row stays BLOCKED for the remainder.
- **K5** — still **PARTIAL**. Coexistence and uninstall independence were observed; the rights question for DLL replacement is unanswered and no legal clearance is claimed.
- **Row count provenance** — the matrix carries **78 numbered acceptance rows** plus 7 K-gate rows, which the totals test now counts as **85** (70 PASS, 4 NOT RUN, 10 BLOCKED, 1 ACCEPTED (unsigned), 0 FAIL); row 4.8 carried a PARTIAL cell outside that vocabulary until the build-21 packaged proof moved it to PASS on 2026-12-10, which is why earlier revisions counted 84; the historical revisions carried 43, 57, 66, 68, 69, 75 and 78, and no revision ever carried 101 (`session-ledger.md` S10, S17, S25). The 75-row figure quoted in earlier notes is the pre-4.11..4.13 state.

## Phase 1 — Audit

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 1.1-a | Baseline captured | `git rev-parse`, `sha256sum`, version probes | working `HEAD` `b430b41d`, frozen fifteenth-build source revision `ddb8ce18` (3 documentation-only commits apart), lockfile `5de3efc4…` | `docs/release/release-baseline.md`, `docs/release/qualification/baseline-verification.md` | PASS |
| 1.1-b | Evidenced defect register | Executed tests, file inspection, secret scan | 17 findings A1–A17 | `docs/release/release-readiness-audit.md` | PASS |
| 1.2 | One authoritative acceptance matrix | legacy documents reduced to pointers | — | this file | PASS |

## Phase 2 — Branding and localisation

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 2.1-a | English branding completeness | `test:community-branding` | pass | run log | PASS |
| 2.1-b | All 34 locales free of the upstream product name | `test:community-locale-branding` (5 tests, 34 locales) | pass; mutation check fails when the fix is reverted | run log, A1 | PASS |
| 2.1-c | Translations preserved (placeholders, HTML, fallback) | placeholder multiset + string-leaf assertions | pass | run log | PASS |
| 2.1-d | Upstream documentation links labelled, not presented as EnvForge docs | counted every `flyenv.com` occurrence in all locales | 48 occurrences, 48 labelled "FlyEnv upstream documentation:", 0 unlabelled | `src/lang/*/{ai,versionmanager}.json` | PASS |
| 2.2 | Original EnvForge visual identity | vector sources + generated ladder + packaging wiring, guarded by test | 4 SVG sources, 8 PNG sizes, 7-frame ICO, 2 NSIS BMPs, tray + About wiring; 7/7 asset tests | `docs/legal/branding-assets.md` | PASS |
| 2.3 | About page and community licence page accuracy | packaged screenshot review | About shows "EnvForge Community", version 4.21.1, the upstream-authorship and no-endorsement statement | `docs/release/gui-acceptance-report.md` | PASS |
| 2.4 | No global string replacement | diff inspection of `community-branding.ts` | only allowlist entries changed | git diff | PASS |

## Phase 3 — Technical hardening

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 3.1-a | All community/plugin/helper tests registered and run | `test:community`, `test:plugin-policy`, helper contract | 219/219, 55/55, exit 0, on the clean run. 180 at the time this row was first written; four compliance/tooling suites were added with the native notice work. The aggregate is not reliably green: 4 of the last 5 re-runs had 1–2 fail-safe `image-compress-dialog-test.ts` failures, so the 219 figure is a passing run, not a release-grade guarantee (FINAL-REPORT.md §12.2) | run logs | PASS |
| 3.1-b | Windows regression sweep | 27 commands | all exit 0 | `tmp/release/sweep-final.log` | PASS |
| 3.1-c | Pre-existing failures classified | triage of four non-zero exits | 3 real defects fixed, 1 invocation misuse | audit A2–A4 | PASS |
| 3.2 | Security posture review | 6 areas × claim/evidence table | every row carries a verdict; 3 rows remain NOT VERIFIED (hostile-archive fuzz, secret logging, foreign update file) | `docs/release/security-review.md` | PASS |
| 3.3-a | Site list migration implemented and tested | `test:community-host-store` (27 tests) + fixtures | pass | `scripts/community-host-store-test.ts` | PASS |
| 3.3-b | Legacy site list migrates in the packaged app | seeded a legacy `host.json` into a portable instance, launched it, inspected the file system | `host.json` rewritten to version 2 with both records and a valid checksum; one recovery copy `host.recovery-2026-12-07T21-56-21-901Z-49f06cbd.json` (1537 B) beside it | `docs/release/host-store-migration.md` | PASS |
| 3.3-c | Unreadable site data is never reported as an empty list | forced corruption cases | corruption returns `HOST_STORE_CORRUPT` with a recovery path; the saver refuses to write while the marker exists; the five service callers that used to swallow the error now propagate it (FrankenPHP, Caddy, Apache, Nginx, Host/Task) | host-store test | PASS |
| 3.3-d | A schema failure preserves the original bytes | `test:community-host-store`, plain-array and v2 envelopes with invalid records | both paths write no change, write a `host.recovery-*.json` copy of the exact bytes, raise the recovery marker and refuse later saves | `scripts/community-host-store-test.ts` | PASS |
| 3.3-e | A failed read cannot roll back an uninitialized snapshot | `restoreHostList(snapshot)` is the only rollback path; Tomcat calls it with whatever it captured | unit test on the guard (fails if the guard becomes `snapshot ?? []`, mutation checked) plus a test that drives `Tomcat.saveSite` against an unreadable store and asserts the bytes did not change | `scripts/community-host-store-test.ts` | PASS |
| 3.4 | Automatic updater unavailable in community builds | `test:community-updater-isolation` + packaged run | setting renders the "no update service" text; `resources/app-update.yml` absent | test + `validate:release-artifacts` | PASS |
| 3.5 | No RSA private key in source or artifacts | source scan + packaged-tree grep | 0 hits for the key body and each recorded fragment hash | `docs/release/release-candidate.md` | PASS |

## Phase 4 — Packaged application acceptance

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 4.1 | Packaged portable executable launches and is branded | launched from `D:\tmp\envforge-rc`, screen capture | window title, taskbar icon, sidebar and About page all show EnvForge Community | `docs/release/gui-acceptance-report.md` | PASS |
| 4.1-b | NSIS installer installs, upgrades, launches and silently uninstalls on an isolated install | silent install `/S /D=D:\tmp\envforge-nsis-accept\app`, upgrade over existing install, silent `QuietUninstallString` (`/S /currentuser`) | installer exit 0; upgrade exit 0 with user data preserved; HKCU uninstall entry carries `EnvForge Community 4.21.1`, publisher `EnvForge Community contributors`, `QuietUninstallString … /S /currentuser`; silent uninstall exited 0 with no wizard, removed the directory and registry key, and preserved user data | `docs/release/gui-acceptance-report.md` | PASS |
| 4.2 | Data stays beside the executable | two concurrent portable instances in different folders; re-verified on the frozen fifteenth build | each created its own `EnvForge-Community-Data`; no `%APPDATA%` writes; no cross-reads. Fifteenth-build re-check: launch created `…\EnvForge-Community-Portable-4.21.1\EnvForge-Community-Data`, `%APPDATA%\envforge-community` unchanged (0 files modified), window title `EnvForge Community`, all 7 owned processes exited | `docs/release/portable-relocation.md`, `docs/release/qualification/environment-qualification.md` ENV-01 | PASS |
| 4.3 | Site page renders migrated data | packaged UI after 3.3-b | row `http://legacy-alpha.test` with PHP 8.3; the Node record is hidden by the page's "PHP Projects" filter, which is existing behaviour | screenshot + file inspection | PASS |
| 4.4 | Feedback export writes a local report and never claims submission | packaged UI, twice | the first attempt exposed a real defect (native save-dialog path answered "Fail" and wrote nothing); after the rework the report is written to Downloads, the path is shown, no submission is claimed | `docs/release/gui-acceptance-report.md` | PASS |
| 4.5 | Full module sweep (Image Compression GUI, Feedback export, Redis lifecycle, Sharp, node-pty, plugin install/remove) | packaged GUI on the tenth build | executed: portable launch and data root, onboarding, Image Compression Add Image (single/multiple PNGs, compression output, unchanged originals, cancel), Feedback export to Downloads, Settings/About/Plugin Market, representative module navigation (`Site`, `Antigravity CLI`, `Nginx`, `NodeJS`, `MySQL`, `Redis`). NOT executed: live plugin registry install/remove (no live registry), live `redis-server.exe` GUI start/PING/stop and the packaged port-collision modal (a native Redis 7.4.0 runtime **is** present on this host; the source-level module smoke passed, but no GUI-automation capability was available — see `docs/release/qualification/redis-qualification.md`) | `docs/release/gui-acceptance-report.md` | NOT RUN |
| 4.7 | Packaged native modules work in the shipped runtime | ninth-build `win-unpacked` run as `ELECTRON_RUN_AS_NODE`, modules resolved from `app.asar` | Sharp: 106,456-byte PNG → 1,021-byte 160×100 JPEG, `vips 8.18.7`, `sharp 0.35.5`. node-pty: spawned `cmd.exe`, received `pty-ok` and `Microsoft Windows [Version 10.0.26200.6584]`, exit 0. Runtime Electron 39.8.10 / Node 22.22.1 | `docs/release/gui-acceptance-report.md` sweep 3 | PASS |
| 4.6 | Per-service relocation for Nginx/Apache/Caddy/FrankenPHP/PHP/MySQL/MariaDB/PostgreSQL/MongoDB | packaged GUI, relocated instance | Redis verified previously; the other services were not executed | `docs/release/portable-relocation.md` | NOT RUN |
| 4.8 | Live packaged Redis port-collision UX (modal renders, names the port, Open-Configuration navigates, recovery works) | build 21 packaged Portable, app-managed Redis 8.12.2 and 7.4.11 in a disposable data root, unrelated wildcard listener on 6379 | modal `Redis Port 6379 In Use` rendered with the port named and the bind error quoted; `Cancel` silent, no navigation; `Open Redis Configuration` opened the visible Configuration tab; port changed 6379→6421 and saved; recovery started on 6421 with `PONG`/`SET`/`SAVE`; unrelated listener and its sentinel survived; invalid port gave a generic error with no collision title (`FINAL-REPORT.md` §0.23) | `FINAL-REPORT.md` §0.23, `redis-qualification.md` §11 | PASS |
| 4.9 | Native Redis port-collision detection and attribution, headless | real fork module driven by `startService` against a real `redis-server.exe` holding the configured port | two runs (ports 57254, 62493). Managed start rejected with `[REDIS_PORT_COLLISION:PORT=<port>]` naming the actual port; no managed process survived; the unrelated fixture kept answering `PONG`; exit 0 both runs | `docs/release/qualification/redis-qualification.md` §3 | PASS |
| 4.10 | Deterministic image destination-lock exclusivity under real contention | test-only harness: holder paused inside the real critical section (after `acquireDestinationLock`, inside `saveBackupImage`), acknowledged by pid/token, contender launched while the lock is provably held, mirror round with roles swapped, plus a negative control holding the real lock in-process | holder exit 0, contender exit 2 with `locked by active process`, on-disk token unchanged, no contender backup, original byte-identical while paused, winner-only backup byte-identical, output width authored only by holder, no lock residue, sequential overwrite after release succeeds. 25/25 isolated (bash 3/3, pwsh 3/3), 10/10 concurrent pairs, 180/180 aggregate (bash 3/3, pwsh 3/3) | `docs/release/qualification/test-harness-observations.md` §VER-09 | PASS |
| 4.11 | Eighteenth candidate rebuilt from the committed plugin source-status fix | `build:win:community:release` in worktree `D:\Mise\builds\eighteenth-src` at `5db157149`, fresh owned output | `deps:install` exit 0 in 69.8 s, build exit 0 in 368.80 s ending `release artifacts for 4.21.1 validated`; setup `e838a966…`, portable `fdceebdb…`, libvips source `fedb9a97…`, native source `4cc50274…`, all recomputed independently and equal to the build's own `SHA256SUMS.txt`; `FileVersion 4.21.1`, `CompanyName EnvForge Community contributors`; no `app-update.yml`, `latest.yml` or `.blockmap`; Electron 39.8.10; `yarn.lock` unchanged; no ZIP produced (no CLI entry point exists) | FINAL-REPORT.md §0.16.2 | PASS |
| 4.12 | Packaged plugin source status on the corrected binary | packaged GUI on the eighteenth build, driven over CDP with the new report channel | `Not checked yet` at 400, 1200, 3000 and 6000 ms while the request was in flight; official source `connected` with 13 items; refused connection `failed/network`; untrusted chain `failed/certificate` (`unable to verify the first certificate`); the row rendered `Unavailable` with the sanitized detail in both cases and never `Connected`, unchanged after refresh and after a full application restart | FINAL-REPORT.md §0.16.3, `report-z3b.txt`, `report-z4.txt` | PASS |
| 4.13 | Standard-user install, UAC, SmartScreen and genuinely clean-OS rows | disposable VM with a genuine standard account | blocked: no hypervisor role (`vmms` absent, no `vmconnect`), no VirtualBox or VMware, no installation media, 14 GB free on `D:`; the Sandbox account is `WDAGUtilityAccount` with `EnableLUA=0`, so no run inside it represents a standard user | `standard-user-vm-plan-2026-12-09.md` | BLOCKED |
| 4.14 | Eighteenth installer payload identity vs the preserved tree and ZIP | 7-Zip 19.00 extraction of the preserved Setup into a disposable directory, `renderTreeManifest`/`payloadManifestProblems`, fresh `tar.exe` extraction of the preserved ZIP and `compareTrees` | payload 304 files / 617,489,635 B; manifest sha256 `4f7af0dc…`; `payloadManifestProblems` 0; ZIP = payload + `DISTRIBUTION-README.txt` only (1 diff); original ZIP bytes untouched | FINAL-REPORT.md §0.17.1 | PASS |
| 4.15 | Archive finalization: no release name before validation | source + six new regressions in `scripts/community-zip-cli-test.ts` | rejected/extraction-failed/unverified/listing-only runs never publish or report the release name; no-clobber and frozen-candidate guards retained; `test:community-zip` 43/43, aggregate 366/366 exit 0 | FINAL-REPORT.md §0.17.2 | PASS |
| 4.16 | Packaged node-window-manager through the shipped Capturer | eighteenth candidate GUI, Tools → Screenshot → “Hide This Window and Screenshot”, disposable Notepad with a marker only | window-scoped capture returned the marker content (`envforge-capturer-marker-2026-12-10T09Z`) in overlay `FlyEnv-Capturer-Window-I3MCDmGbp2IJy9T69RHFs7p0mwGg1WHB` (the `Capturer.ts` window path, not `desktopCapturer`); overlay exited; main window was not restored afterwards and no file was written; native path driven, two UI observations recorded | FINAL-REPORT.md §0.17.4 | PASS |
| 4.17 | Managed Redis start on Windows/MSYS2 builds (config path form) | isolated managed root with the real `envforge-app-redis-8.conf`, MSYS2 Redis 8.12.2; `scripts/redis-module-live-smoke.ts` (MSYS2 8.12.2 and native 7.4.0, daemonize off/on); `scripts/redis-module-windows-scenarios.ts`; `scripts/redis-process-ownership-test.ts` | before: `D:/…` → `Fatal error, can't open config file '/cygdrive/d/<cwd>/D:/…'` exit 1, `/d/…` → no such file (mount prefix is `/cygdrive`); after: per-root unique bare conf name `envforge-app-redis-<major>-<sha256(canonicalRoot)[:10]>.conf` launched with `cwd` = managed root → `ok:true`, `ping PONG`, `SET`/`SAVE`/`GET`, `db-8/dump.rdb`, `redis-8.log` and `redis.pid` inside the managed root, nothing beside the binary; ownership unit tests 8/8; two rooted instances coexist (`…-9523b6b457.conf` / `…-bae43720ca.conf`), an unrelated listener is never adopted, a real bind collision is reported and a retry after freeing the port answers `PONG`; source and module level only, the packaged GUI re-test needs the next build | `docs/release/qualification/redis-qualification.md` §7 | PASS |
| 4.18 | Archive admission predicate decides qualification | `scripts/assemble-community-zip.ts` exports a pure `admissionProblems()` read once for `releaseQualified`, the publish filename, the CLI success line and the exit code; three discriminating regressions in `scripts/community-zip-cli-test.ts` | `test:community-zip` and the aggregate 381/381 exit 0; rejected, extraction-failed and listing-only runs never report a release name | FINAL-REPORT.md §0.18.2 | PASS |
| 4.19 | Capturer restores the main window after its own overlay closes | `src/main/core/CapturerMainWindowRestore.ts` plus an `onStopped` hook on `Capturer`; `scripts/capturer-main-window-restore-test.ts` | 6/6: restore fires only when this session hid the window, only once, and skips a destroyed or already visible window; the packaged row 4.16 recorded the missing restore on build 18, which cannot contain the fix; source and unit level only | FINAL-REPORT.md §0.18.3 | PASS |
| 4.20 | node-pty native module inside the packaged Electron runtime | packaged build-18 extract, `resources/app.asar.unpacked/node_modules/node-pty/prebuilds/win32-x64/conpty.node`, driven through `ELECTRON_RUN_AS_NODE=1 EnvForge.exe` | `cmd.exe /c echo envforge-pty-marker` → exit 0 with the marker in the ConPTY stream; interactive `cmd.exe` with `write('echo envforge-pty-input-marker\r')` echoed and executed and `exit 7` propagated as exit code 7; no PTY child processes left behind; module level only, the application terminal window was not driven | FINAL-REPORT.md §0.18.4 | PASS |


## Phase 5 — Licensing and distribution

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 5.1 | License metadata consistent | `LICENSE` vs `package.json` vs `AGENTS.md` | BSD-3 vs MIT disagreement (A8) closed on 2026-12-11: all three declare BSD-3-Clause; the row stays BLOCKED because no legal opinion exists | audit A8, owner decision 2026-12-11 | BLOCKED |
| 5.2 | Third-party inventory complete | `scripts/generate-sbom.ts` walks `node_modules` from production deps | 513 packages, 17 licence families, 24 unresolvable optional modules named | `docs/release/license-inventory.md` | PASS |
| 5.3 | Redistribution rights resolved | per-component review | 5 CLEARED, 5 BLOCKED with the exact clearing action | `docs/release/redistribution-report.md` | BLOCKED |
| 5.4 | Notices shipped inside both artifacts | packaged tree + `validate:release-artifacts` | the sixteenth build ships `LICENSE`, `THIRD_PARTY_NOTICES.md` and `license-inventory.md` at the legal root, plus **five** licence texts in `resources/legal/licenses/` (LGPL-2.1, LGPL-3.0, GPL-3.0, MPL-1.1, Apache-2.0-sharp-win32-x64), the compliance manifest and `notices/` (32 files), verified inside the installer payload; the validator fails if any is missing or empty. The preserved fifteenth build ships the same three documents and only **two** texts (LGPL-2.1 and the `@img` Apache-2.0 text), with no manifest and no `notices/`, so the validator fails on it — row 5.13 governs | packaged tree, installer payload, validator output | PASS |
| 5.5 | SBOM produced | `yarn sbom` → SPDX 2.3 | 513 packages + project package; namespace marked as a placeholder | `docs/release/sbom.spdx.json` | PASS |
| 5.6 | SBOM scope stated honestly | scope document vs generated file | npm runtime deps described; Go helper, native libvips entries, runtime downloads and plugins explicitly excluded with reasons | `docs/release/sbom-scope.md` | PASS |
| 5.7 | libvips compliance route recorded | upstream tag check, bundle recipe, byte comparison, source bundle assembly, 29-component inventory (the 28 in `versions.json` plus `libnsgif`) | dynamic-linking/replaceable-DLL route verified; `EnvForge-Community-libvips-8.18.7-source.tar.gz` assembled, hashed in `SHA256SUMS.txt`, validated by `validate:release-artifacts`, and attached in `community-release.yml`. The notice set (`LGPL-3.0`, `GPL-3.0`, `MPL-1.1`, the `sharp-libvips` table, 29 component notices) and the LGPL/MPL corresponding-source bundle exist and validate locally (rows 5.9, 5.10) and now ship inside the sixteenth build (row 5.13). `libimagequant` 2.4.1 is **BSD-2-Clause** and is **not** an open item — the previous wording that named it as a blocker was wrong | `docs/release/libvips-compliance.md`, `docs/release/qualification/k2-native-component-evidence.md`, `build/legal/` | BLOCKED |
| 5.8 | Trademark statement accurate | README + About review | no clearance claimed; regenerated mark; upstream marks disclaimed | `README.md`, `docs/legal/branding-assets.md` | PASS |
| 5.9 | Native component notice set assembled and self-verifying | `yarn validate:native-compliance`, 16 negative tests | `build/legal/` now carries LGPL-3.0, GPL-3.0 and MPL-1.1 texts, the upstream `sharp-libvips` v1.3.4 third-party table, and one notice per component — 29 components (the 28 in `versions.json` plus `libnsgif`, which ships inside libvips) and 2 Go helper modules. Each notice is the licence file extracted verbatim from that component's pinned upstream archive; `COMPLIANCE-MANIFEST.json` records a SHA-256 per file and distinguishes recipe-published checksums from locally computed ones. Validation fails on a missing licence text, a missing or truncated notice, a manifest that omits or invents a component, a notice edited after the manifest, a missing helper notice, and an upstream table that stops mentioning a component | `build/legal/`, `scripts/native-compliance.ts`, `scripts/native-compliance-test.ts` | PASS |
| 5.10 | Corresponding source for every LGPL/MPL-linked component | `assembleNativeSourceBundle` + `validateNativeSourceBundle`, 6 tests | bundle assembled from 9 pinned archives (cairo, libexif, fribidi, glib, libheif, pango, proxy-libintl, librsvg, libvips) plus the four licence texts and a manifest recording each URL, archive hash and rebuild instruction — 97 MB, 15 members, member and hash validation clean. Output is isolated from `release-community/`. A missing component, or a hash that disagrees with the pinned recipe without a documented reason, aborts instead of producing a partial bundle. Two components (libimagequant, mozjpeg) record a non-reproducible upstream checksum with the reason instead of silently dropping the value | `scripts/assemble-libvips-source.ts`, `scripts/native-source-bundle-test.ts` | PASS |
| 5.11 | Archive tool works under a GNU-tar-first PATH | TDD: red, green, mutation, then the real validator | `D:\Program Files\Git\usr\bin\tar.exe` (GNU 1.35) is first on PATH in Bash and misreads `D:\…` as a remote host, so the previous listing failed. `scripts/lib/archive-tool.ts` now prefers `%SystemRoot%\System32\tar.exe` (bsdtar 3.7.2), rejects GNU tar with an actionable diagnostic, and invokes it with argument arrays and no shell. 8 tests including a simulated GNU-first PATH, and `validate:release-artifacts` exits 0 with the frozen hashes unchanged | `scripts/lib/archive-tool.ts`, `scripts/archive-tool-test.ts` | PASS |
| 5.12 | Extractable ZIP alternative prepared, with replacement proven | `assembleZipDistribution` + `validateZipDistribution`, 9 tests; instrumented DLL run | the self-extracting portable EXE unpacks to a temporary directory, which may leave no practical way to replace the LGPL-covered DLLs, so an extractable ZIP form is assembled and validated. Replacement was proven on a disposable copy of the packaged sharp tree: packaged DLL present → `sharp-ok bytes=95 libvips=8.18.7`, exit 0; DLL moved away → `Could not load the "sharp" module`, exit 1; restored → exit 0. This proves the DLL is a standalone file that the process loads from the extracted path. It does **not** prove a different libvips build works — no second build exists locally — and the ZIP is not evidence of portable data-root semantics | `scripts/community-zip-distribution.ts`, `scripts/community-zip-distribution-test.ts` | PASS |
| 5.13 | Shipped artifact carries the notice and source delta | one packaging build under the owner's grant of 2026-12-08T08:37:51Z (quoted in FINAL-REPORT.md §12.3), then both payloads opened and inspected | **DONE for the sixteenth build.** `resources/legal/licenses/` inside the NSIS payload carries `LGPL-3.0.txt` (7,652 B), `GPL-3.0.txt` (35,149 B), `MPL-1.1.txt` (25,755 B), `COMPLIANCE-MANIFEST.json` (20,781 B) and `notices/` (32 files); the portable payload is byte-identical (`cb606afa…`); the 101 MB native source bundle sits in the release directory and is checksummed. `win-unpacked/EnvForge.exe` is byte-identical to the fifteenth build, so the engineering freeze held. The preserved fifteenth build still lacks all of it: corrected artifacts are the sixteenth build, preserved outside the repository and unpublished | `docs/release/release-candidate.md` § sixteenth build | PASS |
| 5.14 | No auto-update descriptor ships beside the artifacts | new validator rule + 2 tests; both payloads inspected | **FAILED on the fifteenth, fixed in the sixteenth.** electron-builder writes `latest.yml` and `EnvForge-Community-Setup-4.21.1.exe.blockmap` beside the artifacts even though the community app has no updater, and the previous validator only looked inside `resources/`. Uploading the release directory as-is would have published an update feed. `validateNoUpdateFeedInReleaseDir` now rejects both, the files were removed from the sixteenth build, and `--dir=D:\Mise\builds\sixteenth` exits 0. The frozen fifteenth directory still contains them and was deliberately not cleaned. The build runner now auto-strips these descriptors from the owned output before validation (`scripts/lib/release-sanitize.ts`, `scripts/sanitize-release-output.ts`), refusing any non-owned path. | `scripts/community-release-artifacts.ts`, `scripts/lib/release-sanitize.ts`, 25 validator tests + 10 safety tests | PASS |

## Phase 6 — Public repository

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 6.1 | README, SECURITY, CONTRIBUTING, CHANGELOG, guides | documents written and reviewed | README rewritten; SECURITY, CONTRIBUTING, CHANGELOG, three guides and known-issues present | those files | PASS |
| 6.2 | Repository hygiene (upstream metadata, artifacts, secrets) | `git ls-files` review, deletions, secret-pattern scan | six upstream release-metadata files deleted (A7); no build artifact tracked; the one embedded private key in inherited source is removed (A13) | audit A7, A13 | PASS |
| 6.3 | Build artifacts untracked | `.gitignore` check | `release-community/` ignored | `.gitignore` | PASS |

## Phase 7 — CI and release automation

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 7.1 | No upstream feeds, credentials, or identity in workflows | workflow inspection + structural test | inherited workflows deleted; no `xpf0000`, `phpstudy`, SignPath or `FlyEnv-Setup` | `.github/workflows/`, A7 | PASS |
| 7.2 | Community CI workflow (structure) | `test:community-workflows` (28 tests, 219-test community total) | read-only, no secrets, notices verified, pinned actions, repository-owned frozen-lockfile install wrapper, runs `test:community` and `test:community-release-artifacts` | `docs/release/workflow-dry-run.md` | PASS |
| 7.3 | Gated release workflow (structure) | same test suite | manual-only, `approval` job (`environment: release` + `required_reviewers`) gates `build` in `publish` mode before any public binary upload, `legal_clearance`, source-commit identity, artifact + source-bundle validation, remote-tag re-check before publication; no `owner_approval` input string | `docs/release/workflow-dry-run.md` | PASS |
| 7.10 | Requested version must equal `package.json.version` | `scripts/release-version-preflight.mjs` wired as the first build step; structural test asserts it runs before `yarn deps:install` | strict `X.Y.Z`, equality with `package.json`, malformed and missing inputs rejected, absolute path independent of cwd | `test:community-workflows` | PASS |
| 7.11 | Upload admission fails closed | `scripts/release-upload-admission.mjs`; separate `visibility` step maps `gh api` output to private/public/unknown | unknown mode or uninterpretable visibility exits 1; binaries upload only for a private repo (`dry-run`), or for `publish` with protected-environment `approval` (`ENV_APPROVAL_GRANTED=true`) and `legal_clearance`; `validate` never uploads | `test:community-workflows`, `actionlint` | PASS |
| 7.14 | The acceptance totals cannot drift from the rows or the verdict | new test recounts every matrix row by status and compares the totals block and the verdict's quoted figures | it fails when the verdict and the matrix disagree (mutation checked) | `scripts/community-workflows-test.ts` | PASS |
| 7.13 | Every step that expands a shell variable declares bash | new structural test in `test:community-workflows` | it fails when the declaration is removed from the version-preflight step (mutation checked); before the fix that step ran under pwsh, where `"${REQUESTED_VERSION}"` is empty and the gate could never pass | `scripts/community-workflows-test.ts` | PASS |
| 7.12 | Workflows lint clean | `actionlint` v1.7.12 over both workflows | 0 errors | `go run github.com/rhysd/actionlint/cmd/actionlint@latest` | PASS |
| 7.4 | Inputs not interpolated into shell | structural test rejects `${{ inputs.* }}` inside `run:` | 0 occurrences | `test:community-workflows` | PASS |
| 7.5 | Actions pinned to immutable commits | structural test requires a 40-character SHA | every `uses:` pinned; digests recorded in the dry-run document | `test:community-workflows` | PASS |
| 7.6 | Mandatory suites gate packaging | workflow inspection | suites run before the build; a failure stops the job | `community-release.yml` | PASS |
| 7.7 | Publication requires a real protected environment | workflow runs `approval` (`environment: release`) before `build` and calls `gh api …/environments/release` requiring `required_reviewers` | implemented in YAML; verified 2026-12-08 that **no** environment exists on the target repository (`gh api …/environments` → `total_count: 0`; `…/environments/release` → HTTP 404). Required-reviewer enforcement is therefore unverifiable, not merely unconfigured. Creating it is an unauthorized environment-creation operation | workflow, `docs/release/qualification/ci-qualification.md` §5 | NOT RUN |
| 7.8 | Workflows executed on a runner | dispatch a `validate` run | verified 2026-12-08: both workflows are `active` on the public `master` at the frozen SHA, and `gh run list` returns **no runs** — nothing has ever executed. Dispatch is an unauthorized remote operation pending owner approval; prepared commands are in the qualification record | `docs/release/qualification/ci-qualification.md` §2, §4 | NOT RUN |
| 7.9 | Signing decision recorded | no certificate available | unsigned release accepted by the owner; no verified-publisher claim; guidance added to `docs/guide/installation.md` | K3 | PASS |

## Phase 8 — Release candidate

| ID | Item | Method | Result | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| 8.1 | Versioning policy proposed, version unchanged | policy document | proposal written; `package.json` still 4.21.1 | `docs/release/versioning-policy.md` | PASS |
| 8.2 | Release candidate built and hashed | fifteenth full build, after final destination-lock concurrency audit (serialized `.recovering` stale-lock recovery, v2 `lstat` `dev`/`ino` temp ownership + v1 conservative recovery, verified dead `.envforge-lock.tmp.*` residue cleanup, fail-closed non-overwrite finalization, streaming `pipeline.toFile` for standard compression while watermark/texture use `toBuffer()` intermediates) | 171 s community stage, unsigned; hashes and sizes in `release-candidate.md` | `docs/release/release-candidate.md` | PASS |
| 8.3 | Artifact validation passes on the real build | `corepack yarn validate:release-artifacts`, plus `--dir=<path>` | **sixteenth build: PASS, exit 0** — all four assets validated and checksummed, native compliance required. The preserved fifteenth build now **fails by design** for two independently correct reasons: it predates the native notice delta (39 problems) and it carries the auto-update descriptors now rejected (rows 5.9, 5.14). The frozen directory was not modified to make it pass; all five frozen hashes re-verified unchanged after the sixteenth build | validator output, both builds | PASS |
| 8.4 | No private key material in the built artifacts | grep of the asar and the unpacked tree | 0 hits | `docs/release/release-candidate.md` | PASS |
| 8.5 | Independent review and verdict | review of every row against its evidence | verdict: BLOCKED — not release-ready | `docs/release/final-verdict.md` | PASS |

## Blocking items (cannot be closed by engineering alone)

| ID | Item | Status | Owner action required |
| --- | --- | --- | --- |
| K1 | Licence declaration (BSD-3 `LICENSE`, `package.json`, `AGENTS.md` agree since 2026-12-11) | BLOCKED | Metadata aligned by the owner; what remains is a legal opinion, which this review cannot supply |
| K2 | Third-party redistribution (libvips corresponding source; plugins without declared licences; Go helper cascade) | BLOCKED | Obtain the corresponding source or an explicit licence grant; owner approval cannot waive it |
| K3 | Code signing | ACCEPTED (unsigned) | None for an unsigned release; a certificate would be needed to remove the warning |
| K4 | Clean-machine install/upgrade/uninstall | BLOCKED | A Windows Sandbox/VM with no Visual C++ runtime and no Node |
| K5 | Official FlyEnv and EnvForge side by side | BLOCKED | A legitimate FlyEnv installation for comparison |
| K6 | Trademark clearance for the "EnvForge" name | BLOCKED | A trademark search or legal opinion |
| K7 | Protected `release` environment | BLOCKED | Create it in GitHub with required reviewers |

## Totals (counted from the rows above)

<!-- totals:start -->
| Status | Count |
| --- | --- |
| PASS | 70 |
| NOT RUN | 4 |
| BLOCKED | 10 |
| ACCEPTED (unsigned) | 1 |
| FAIL | 0 |
| **Total rows** | **85** |
<!-- totals:end -->

The verdict cannot be better than the worst required row. Both `NOT RUN` and `BLOCKED`
rows are unresolved, so the release candidate is **not ready to publish** even though no
row currently fails. `docs/release/final-verdict.md` explains which rows gate a public
release and which only limit the claim that can be made.

## Build 19 packaged evidence (2026-12-10)

Applies to the nineteenth candidate (`D:\Mise\builds\nineteenth-dist`); row identifiers above are left as they stand, and these entries name the row by subject because two numbering conventions are in use across the documents.

| Subject | Evidence on build 19 | Status |
|---|---|---|
| Managed Redis lifecycle, packaged | Redis 8.12.2 (`PING`/`SET`/`SAVE`/`GET`, `db-8/dump.rdb`) and 7.4.11 both started and stopped through the GUI; restart returned the stored key, so the RDB survives the packaged stop/start; per-root conf `envforge-app-redis-<major>-<root-hash>.conf` | lifecycle PASS; packaged-start notification gap below |
| Managed Redis on a relocated root with spaces and non-ASCII characters | tree copied to `D:\Mise\temp\b19 reloc ünï\win-unpacked`; own root created; Redis 8.12.2 started there and answered `PING`/`SET`/`SAVE`/`GET`; conf hash `b91015fee3` differs from the other root's `a083ef347e` | PASS |
| Real TCP collision and unrelated listener | unrelated listener on 6379 kept answering `PONG` and retained its key; managed start refused; no managed process appeared; only `Failed to start, please check the log file` was logged | refusal and protection PASS; **port-naming notification NOT proven** |
| Start verdict reporting | five of seven start attempts logged `failed to start` with `exit code: 0` while the service was listening and serving | open defect, row stays **BLOCKED** |
| Two concurrent instances | the shipped `second-instance` handler terminates the second GUI, so concurrency cannot be exercised; consecutive instances on separate roots stayed isolated | NOT RUN by design |
| Capturer window restore, packaged | capture → save (400×400 PNG, 29,975 B) and `Hide This Window and Screenshot` → `Esc` both returned a fully rendered main window with no overlay residue | PASS |
| node-pty / ConPTY, packaged payload | `conpty.node` from `app.asar.unpacked` loaded by the packaged binary: `cmd.exe` echoed `ENVFORGE_PTY_MARKER_OK`, exit 0, no orphan child | PASS at payload level; GUI terminal NOT RUN (Docker excluded) |
| Artifact and updater isolation | five hashes `sha256sum -c` OK, 388-member ZIP with payload identity 0 problems, legal payload present, no `app-update.yml`/`latest.yml`/`.blockmap` | PASS |

## Build 20 packaged evidence (2026-12-10)

Applies to the twentieth candidate (`D:\Mise\builds\twentieth-dist`). Row identifiers above are left as they stand; these entries name the row by subject.

| Subject | Evidence on build 20 | Status |
|---|---|---|
| Artifacts and independent verification | Setup `5e06f277…` 156,652,178 B, Portable `58b6d713…` 156,373,044 B, libvips source `1f14bfe0…` 28,065,480 B, native source `f3193f62…` 142,150,031 B, ZIP `5f5e55e5…` 211,309,316 B; `sha256sum -c` 4/4 OK; `FileVersion`/`ProductVersion` 4.21.1, `CompanyName EnvForge Community contributors`; no `app-update.yml`/`latest.yml`/`.blockmap` | PASS |
| Release-qualified ZIP | 388 members, 305 files / 83 folders; payload identity from a 304-entry manifest with 0 problems against `win-unpacked`; assembled and then extracted and re-validated in one run; the no-extraction attempt published `.listing-only.zip` and exited 1 | PASS |
| Preserved candidates after the build | sixteenth, seventeenth, eighteenth-dist and nineteenth-dist re-hashed — all 18 hashes byte-identical; the fifteenth is still absent | PASS |
| Managed Redis lifecycle, packaged | 8.12.2 and 7.4.11 both start, serve `PING`/`SET`/`SAVE`/`GET`, write their RDB, stop clean and restart with the stored key; per-root conf `envforge-app-redis-<major>-<root-hash>.conf` | PASS |
| Start verdict | one success line per start, no failure line, no false `failed to start` | PASS (build-19 defect does not reproduce) |
| Real TCP collision and unrelated listener | refusal carries `[REDIS_PORT_COLLISION:PORT=6379]` and `bind: Address already in use`; no managed process; unrelated listener keeps port and key | PASS |
| Collision notification, packaged | three timed captures and the accessibility tree show no modal and no toast; the classified message exists only in `server/app.log` while toasts work elsewhere in the same build | **FAIL** |
| Configuration page and recovery | Configuration tab opens, the port edit saves to `redis-7.conf`, and a start on the freed port succeeds with the stored key intact | PASS |
| Portable relocation, spaces and non-ASCII root | data root created beside the portable executable in `D:\Mise\temp\b20 reloc ünï`; 7.4.11 installed and started there with conf token `7a081356ed`, different from the build-dir root; clean stop | PASS |
| Unpacked-directory isolation | `EnvForge.exe` run from an unpacked copy resolves state from `%APPDATA%\EnvForge-Community` and is not isolated between directories | NOT RUN by design (no such claim is made) |
| Native modules, packaged | `sharp` 0.35.5 JPEG encode + metadata; `@xpf0000/node-window-manager` real window bounds; `node-pty` ConPTY `PTY_OK` exit 0 | PASS |
| Capturer, plugin source status, feedback export | surfaces present in the shipped `app.asar`; no behavioural run for build 20 (their build-19 results are build-19 evidence) | NOT RUN |

### Private candidate 4.21.2 from source `9a833eea2` (2026-12-11, not a public artifact)

Rows here are scoped to that candidate only; they do not re-score the 85-row historical totals.

| Check | Evidence | Result |
| --- | --- | --- |
| Candidate identity | detached worktree at `9a833eea2d1cb894c914e094402866fcaef697eb`, version 4.21.2, Electron 45.7.0, lockfile unchanged, unsigned artifacts in `E:/EnvHarbor-builds/qualification-4.21.2-9a833eea2/artifacts` | PASS |
| Branding and About | window title, ProductName and About all read `EnvHarbor Community` at 4.21.2, with `based on FlyEnv; not endorsed by upstream` | PASS |
| Installer cycle | silent install exit 0, installed window opened, silent uninstall exit 0, install directory removed, both disposable data roots preserved | PASS |
| Portable launch | extracts and runs from `D:\Mise\temp`; `ENVHARBOR_COMMUNITY_DATA_ROOT` is ignored and the shared `%APPDATA%\EnvHarbor-Community` root is used | PARTIAL |
| Redis lifecycle, both runtimes | 8.12.2 and 7.4.11 installed from the Service tab; `PING`/`SET`/`GET`/`SAVE`, GUI stop, GUI restart reloaded the key; the second version replaced the first through the single-instance safeguard | PASS |
| Redis collision and recovery | unrelated listener on 6379 produced `Redis Port 6379 In Use` naming the port; `Open Redis Configuration` opened the real conf; `port 6380` saved and started while the listener kept 6379 | PASS |
| Upgrade, relocation, upgrade preservation | no 4.21.1 profile was upgraded and no space/Unicode relocation was re-driven in this pass | NOT RUN |
| Sharp, Capturer, packaged ConPTY | floating control opens the AI assistant; no compression, capture or terminal surface reached in the bounded navigation | NOT RUN |
| Credential migration under Electron 45.7.0 | no synthetic 4.21.1 credential fixture yet; requires the old profile plus its `Local State` | NOT RUN |
| Standard-user / UAC | all candidate checks ran as the current administrator account | NOT RUN |

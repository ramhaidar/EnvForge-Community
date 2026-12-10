# Owner authorization packet — 2026-12-09

One packet. Every field defaults to **NO**, no field implies another, and nothing below has been requested incrementally. The only local work left is what one of these answers unblocks.

## 1. Where the work actually stands

Measured 2026-12-09T06:57Z. HEAD `6399752ed3ed670a7adc87a9207921963afe46a0`, working tree clean, `origin/master` equal to HEAD, live remote read read-only returning the same SHA, repository observed `public` with `fork: true`. This session performed no commit, push, tag, dispatch, build or publication, and reverted nothing.

- Local technical qualification for the tested host: `test:community` 332/332, `test:deps-install` 25/25, companion suites as recorded in `FINAL-REPORT.md` §0.10; matrix/verdict/summary totals agreement re-run today, 33/33.
- **The only remaining technical gap is a real runner.** The canonical command is in place and the §0.8 sequence defect is fixed at source level; nobody has executed it in GitHub Actions.
- New today: first packaged GUI sweep of the seventeenth candidate (`packaged-gui-seventeenth.md`). Branding, first-run chooser, navigation, Redis/Versions/Configuration pages, Tools, About, feedback export and clean shutdown PASS. The image-add path produced an anomaly (a second add never appears) that needs reproduction before it is called a defect; Redis Start/Stop and the occupied-port modal could not run because the portable has no managed Redis library; this build has no terminal surface for node-pty.
- Legal clearance is **not** granted, and the source tree is public, which is itself distribution.
- **Earlier grants are spent.** `COMPLIANCE_BUILD=YES` (2026-12-08T08:37:51Z) produced the sixteenth build and is consumed. `COMMIT_LOCAL` and `PUSH` for `5ba31fc5` were granted and the push decision for it was **NO**; the remote nevertheless advanced through another party's commits. None of that authorizes anything below.

## 2. Decisions still open

| # | Field | Exact scope requested | Default | Prerequisite | Consequence of YES | Consequence of keeping NO |
|---|---|---|---|---|---|---|
| 1 | `COMMIT_LOCAL` | **Not requested.** There is nothing to commit: the tree is clean and these documents are the only new work. If you later want today's report reconciliation committed, that is a new, separate grant naming these paths | NO | A reviewed path list | The reconciliation becomes history instead of an unstaged edit | The corrected reports stay local; the published copies still carry the superseded top-level text |
| 2 | `PUSH` | Push `6399752e`-based local work to `origin` **only if** you want today's corrections published | NO | `COMMIT_LOCAL`, and a decision on publishing source that is not legally cleared | Today's reconciliation is published; the public tree continues to be distribution of uncleared source | Remote keeps whatever another party pushes; the earlier NO stands |
| 3 | `CI_DISPATCH` | One `workflow_dispatch` of `community-release.yml` at a named ref, `mode=validate`, `legal_clearance=false`. Verified in code 2026-12-09: validate mode hard-codes `allow_binaries=false` on every repository, so it can never upload an artifact, and it does **not** consume the protected `release` environment — only the publish path does. No publish, no tag, no release | NO | The intended ref and repository. The `release` environment is **not** a dispatch prerequisite (this corrects the earlier packet) | Produces the only missing evidence: whether the canonical command survives a real runner (toolset, Spectre prerequisites, native provisioning, Rust capture, assembly, packaging) | Runner execution stays NOT RUN and no CI claim can be made |
| 4 | `BUILD_18` | One isolated packaging build of the **current** HEAD on a clean checkout, separate from CI | NO | Its own grant; a new output directory. The seventeenth candidate predates the installation and orchestration tooling, so it cannot validate that tooling | Shows that `build:win:community:release` produces a candidate end to end from a clean checkout, and yields an artifact produced by the tooling now in the tree | The newest tooling remains unexercised in a full build; no such artifact exists and none is claimed |
| 5 | `LEGAL_CLEARANCE` | (a) Rule on K1: accept BSD-3-Clause as authoritative and align `package.json`, or obtain upstream clarification. (b) Rule on `plugins/*` redistribution. (c) Accept or revise the LGPL replacement position, including that the portable re-extracts to `%TEMP%` on each launch. (d) Decide whether to contact the rights holder, and with what exclusion plan | NO | Your decision; for upstream contact a concise question already drafted in `k1-license-evidence.md` §3 | The gates that block publication close, on the record | Nothing publishable; the current public tree remains an open exposure |
| 6 | `PUBLICATION_AUTHORIZED` | Publish a release (GitHub Release, binaries, notes) | NO | `LEGAL_CLEARANCE`, a real CI run, K4, K5, K7 and signature policy per your existing acceptance | Release becomes possible | Public release remains blocked, which is the current and correct state |
| 7 | K4 + K5 environment | Enable/obtain Windows Sandbox or a disposable VM (both need admin on this host), and obtain a legitimate official FlyEnv build | NO | Admin action you authorize; a lawful official download | VM-01..VM-12, COEX-01..COEX-09 and RELOC rows become executable; install/upgrade/uninstall and coexistence can be measured | Those rows stay NOT RUN; the developer host cannot substitute |
| 8 | PL fixture + observation | Authorize building and hosting the two-version MIT-0 fixture on a restricted HTTPS origin you control, and drive PL-01..PL-10 in the packaged app | NO | The origin, a trusted certificate chain, and a decision on who observes (you, or computer-use with your approval) | Plugin lifecycle becomes measurable; no public tunnel, no CA install, no TLS bypass | PL-01..PL-10 stay NOT RUN as a disclosed gap |
| 9 | K7 environment + reviewer | Create the protected `release` environment and name the independent reviewer | NO | Repository admin; a named person | The protection the workflows already require exists, so a dispatch can be reviewed | K7 stays BLOCKED regardless of the other fields |

## 3. What I recommend first

`CI_DISPATCH` (row 3) and `LEGAL_CLEARANCE` (row 5) are the two independent blockers on different axes; either can be decided without the other. Dispatch closes the only technical gap and needs no build of my own. Clearance is the only thing that can ever make publication lawful. `BUILD_18` is worth authorizing **only** if you want a candidate built by the tooling now in the tree — not to close a gap, and not as a substitute for CI: a local build proves the command works on this host, which the prepare-only run already partly shows, while CI is the thing that has never run.

Rows 7, 8 and 9 are the environment programme. They are sequential in cost, not in logic: K7 is repository administration, K4/K5 need a machine, and PL needs a host plus a fixture. If you intend to run them, authorize them together so the VM work is done once.

## 4. What the answer cannot change

No answer here licenses a source change, a rebuild of a preserved candidate, a change to a frozen artifact, a secret in chat, or a bypass of TLS, signing or registry identity. Unsigned releases remain your accepted policy; signing is not reopened as a gate. The application engineering freeze holds.

## 5. Superseded — read this instead of §1–§3 (2026-12-09 late)

The packet above was written before the in-sandbox runs. Where it says the VM or the fixture is not authorised, or that only a runner gap remains, it is out of date. Current state:

**Done and evidenced in-sandbox.** Silent install, launch, shutdown, silent uninstall; side-by-side with official v4.21.2; plugin market reachable and driven over the debug port; catalogue loads live (13 official entries); third-party source persists; reinstall over the sixteenth build preserves user data; inert sentinels under both updater caches survive repeated install/uninstall; 13-platform `fs-native-extensions` inventory recorded.

**Not a product defect.** The fixture plugin never installs because the private fixture CA is not trusted by Electron's BoringSSL trust store (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`), and verification must not be disabled. The earlier "source never persists" conclusion was wrong and is corrected in `FINAL-REPORT.md` §0.14.

**Real UI defect, needs a decision.** `src/render/components/Setup/Plugins/index.vue:426-444` shows **Connected** for every configured source regardless of reachability, and a failing source surfaces no error. A status-display fix is specified in `plugin-qualification.md` §7; it is production source and is not applied.

The consolidated request list is §6 below; several entries in §2 are now answered and §6 supersedes them.

## 6. Current request list — 2026-12-09T11:00Z

The plugin source-status correction is implemented and tested in the working tree but is **not** committed, pushed or built, and the preserved seventeenth candidate cannot prove it. Every field below still defaults to NO.

| # | Field | Exact scope | Why it is needed | Default |
|---|---|---|---|---|
| 1 | `COMMIT_LOCAL` | Commit the six modified paths plus two new files (`FINAL-REPORT.md` §0.15.1 lists them) on `master` | The fix exists only as uncommitted work; a lost work tree loses it | NO |
| 2 | `PUSH` | Push that commit to `ramhaidar/EnvForge-Community` `master` | Without it the remote tree still shows the false `Connected` behaviour | NO |
| 3 | `BUILD_18_LOCAL` | One isolated packaging build of the current tree into a new output directory | The status fix is a renderer/main change; only a packaged candidate can close the packaged status row and the UI half of PL-01..PL-10 | NO |
| 4 | `PL_ENDPOINT` | Serve the two MIT-0 fixture plugins from an HTTPS origin with a publicly trusted chain (owner-controlled host, no tunnel, no production change) | `FINAL-REPORT.md` §0.15.2: Electron honours neither `NODE_EXTRA_CA_CERTS` nor the Windows Root store, so a private CA cannot work without a verification bypass | NO |
| 5 | `VM_STANDARD_USER` | A disposable VM with a normal user account, UAC enabled, no developer prerequisites | K4's remaining rows (standard user, UAC, SmartScreen, really clean OS); the Sandbox account is administrator with `EnableLUA=0` | NO |
| 6 | `CI_DISPATCH` | One `gh workflow run community-release.yml -R ramhaidar/EnvForge-Community -f version=4.21.1 -f mode=validate` | The only remaining runner evidence; it performs a real packaging build, so it is also a build authorisation | NO |
| 7 | `LEGAL_CLEARANCE` | K1 scope ruling, `plugins/*` rights, K6 name | Unchanged and unblockable by engineering | NO |

## 7. Consolidated decisions after the eighteenth build — 2026-12-09T12:00Z

Items 1 and 3 of §6 were executed under the authorization of this pass and are no longer requests: the fix is committed locally as `5db157149` (nothing pushed), and the eighteenth candidate was built from it in an isolated worktree, then verified in the packaged GUI (FINAL-REPORT.md §0.16). One fixture-hosting decision, one VM-capability decision, one dispatch decision and one legal decision remain. Each is a single field; nothing else in the qualification queue is waiting on the owner.

| # | Field | Exact scope | Why it is needed | Default |
|---|---|---|---|---|
| 1 | `PUSH` | Push `5db157149` to `ramhaidar/EnvForge-Community` `master` | The remote tree still carries the false `Connected` code; every published artifact and every CI run built from it would ship the defect. Not authorized | NO |
| 2 | `PL_ENDPOINT` | Serve the two MIT-0 fixture plugins from an HTTPS origin on a publicly trusted chain, owner-controlled, no tunnel, no production change | The only remaining prerequisite for PL-01..PL-10. The packaged runtime rejects the local self-signed chain, and weakening TLS is not permitted | NO (rows 4.12 and PL-01..PL-10 stay as recorded: 4.12 PASS on the status contract, PL-01..PL-10 BLOCKED) |
| 3 | `HOST_VIRTUALIZATION` | Either enable `Microsoft-Hyper-V-All` (admin, host reboot) or install a hypervisor (elevated), plus obtain genuine Windows 11 x64 guest media, plus free roughly 40 GB on `D:` (currently 14 GB) | Without it there is no standard-user account with UAC and no clean OS, so row 4.13 and the K4 remainder stay BLOCKED. `STANDARD_USER_VM=YES` grants the VM, not the host change or the media | NO — requirements are in `standard-user-vm-plan-2026-12-09.md` |
| 4 | `CI_DISPATCH` | One `gh workflow run community-release.yml -R ramhaidar/EnvForge-Community --ref master -f version=4.21.1 -f mode=validate -f legal_clearance=false` | The only runner-execution evidence. It builds a real candidate from the remote tree, so item 1 should land first | NO |
| 5 | `LEGAL_CLEARANCE` | K1 scope ruling, `plugins/*` rights, K6 name, and the rights question in K5 | Unblockable by engineering | NO |
| 6 | `PUBLICATION_AUTHORIZED` | Release creation, asset upload, signing key acquisition | Not requested until the gates above close | NO |

Not requested, and not needed to continue: further builds (the build authorization is consumed after this one successful packaging build), further commits of the documentation edits (they remain uncommitted in the working tree until a docs commit is authorized), and any re-run of the suites already green at this tree state.

## 8. Legal preparation — decision-ready, no engineering judgement

K1, K2, K6 and K7 stay open because they are owner or legal decisions, not because work is missing. The material below is what each one needs to be answerable in one step.

**K1 — licence declaration conflict.** Current state is exactly two facts: `LICENSE` is BSD 3-Clause with the upstream copyright `Copyright (c) 2023, 徐鹏飞 (Pengfei Xu)` retained, and `package.json` declares `"license": "MIT"`. The options are: (a) declare MIT and add the upstream BSD-3 text as a bundled notice rather than the repository licence — smallest change, but it silently drops the upstream licence from the primary position; (b) declare BSD-3-Clause everywhere, keeping `LICENSE` as it is and changing `package.json` plus the README/AGENTS wording; (c) dual-license. Engineering cannot choose; what it can state is the consequence: (b) is the only option that keeps the file the upstream project shipped and therefore the least exposed, and it is a two-line change (`package.json` `license`, plus the README/AGENTS sentence) once ruled.

**K2 — third-party redistribution.** The corresponding-source side is now materially stronger than when K2 was written: the eighteenth candidate ships `EnvForge-Community-native-source-8.18.7.tar.gz` (142,150,084 B, 21,423 entries, manifest plus `Cargo.lock` plus 21,406 vendored crate files) and `EnvForge-Community-libvips-8.18.7-source.tar.gz` (three pinned archives with their licence texts), and the payload carries the five licence texts, `COMPLIANCE-MANIFEST.json` and 32 notices. Two things remain outside engineering's power: a written ruling on the `plugins/*` directory (what the repository may distribute as its own work, and on what terms) and the DLL-replacement rights question in K5. A grant or ruling on those two points is the whole of K2.

**K6 — the name.** A trademark search and clearance opinion for "EnvForge" is an owner action with a cost; the repository already disclaims upstream marks and claims no clearance, so nothing in the tree changes until an opinion exists.

**K7 — protected `release` environment.** A repository settings change on `ramhaidar/EnvForge-Community` (environment with required reviewers). It is a few clicks in the GitHub UI, requires repository admin rights, and cannot be done from this session.

## 9. After the ZIP build and the packaged GUI rows — 2026-12-09T14:00Z

What changed since §7. Nothing here is a new request; every field still defaults to NO and the verdict is unchanged.

**Closed by evidence.** The extractable ZIP exists: `EnvForge-Community-4.21.1-win64-portable.zip`, 211,305,724 B, SHA-256 `cbdd992799c133137a34b09e08afb5861c483757fb1dc9cba4ed663c9f282fa0`, with `SHA256SUMS.txt` and `PROVENANCE.txt` verified by an independent `sha256sum -c`. It extracts (305 files, all licences present), launches from the extracted tree, and its executable hash matches the host. Data-root behaviour is measured, not assumed: `ENVFORGE_COMMUNITY_DATA_ROOT` puts `app`, `mcp`, `plugins`, `server` under the override root while userData stays in `%APPDATA%`; `PORTABLE_EXECUTABLE_DIR` is what actually moves the data root next to the executable; a plain extracted launch writes `%APPDATA%\EnvForge-Community`. The ZIP is therefore extractable and relocatable, not self-contained.

**Packaged GUI row 4.1 — PARTIAL.** Tools → Image Compression is reachable in the packaged app; Add Image opens the native Open dialog; cancel leaves the table empty; a single file adds one measured row; two files sharing the basename `shot.png` are kept as two distinct rows with their own sizes. Not closed: the compress run itself, because the Windows folder picker's confirm does not commit under automation here, so `Save Location` stayed empty and the app correctly wrote nothing. Recorded in `gui-row-4-1-image-compress-2026-12-09.md`. No product defect claimed.

**Packaged GUI row 4.2 — NOT RUN.** The candidate ships no Redis runtime, so the row needs the app to fetch a third-party runtime inside the VM, and the collision test needs an unrelated listener. No evidence exists and none is claimed.

**Packaged GUI row 4.3 — PARTIAL.** Sharp is proven through the packaged UI: the row metadata the app displayed matches the fixture bytes and is produced by `sharp().metadata()` in the packaged fork task. node-pty and node-window-manager were not exercised. Relocation was measured. Recorded in `gui-row-4-3-native-modules-2026-12-09.md`.

**Remote state, re-verified read-only.** `refs/heads/master` on `ramhaidar/EnvForge-Community` is `ea5fb897dd6a1b24122ec3ff6146ee3675287cc4`, an ancestor of local `5db15714922d5c8230f376bbf3cc899f0c9317ab`. The status fix is therefore still local only, and every remote build still carries the unconditional `Connected` behaviour.

**CI command, re-verified against the workflow.** `gh workflow run community-release.yml -R ramhaidar/EnvForge-Community --ref master -f version=4.21.1 -f mode=validate -f legal_clearance=false` is valid: `mode` accepts `validate`, `version` is validated by the guard job, and `legal_clearance` is declared. In `validate` mode no tag is created (`publish` is gated on `mode == 'publish'`), no release is created (the `publish` job is skipped), and the artifact step is gated on `scripts/release-upload-admission.mjs`, which returns `allow_binaries=false` for `validate` unconditionally. A validate dispatch still performs a real packaging build from the remote tree, so it remains a build authorisation.

| # | Field | Exact scope | Why it is needed | Default |
|---|---|---|---|---|
| 1 | `PUSH` | Push `5db157149` to `ramhaidar/EnvForge-Community` `master` (remote is at `ea5fb897`) | Remote code still shows every plugin source as Connected; every remote build inherits it | NO |
| 2 | `PL_ENDPOINT` | Serve the two MIT-0 fixture plugins from an owner-controlled HTTPS origin on a publicly trusted chain | Only remaining prerequisite for PL-01..PL-10; verification must not be weakened | NO |
| 3 | `HOST_VIRTUALIZATION` | Enable `Microsoft-Hyper-V-All` (admin, reboot) or install a hypervisor, obtain genuine Windows 11 x64 media, free ~40 GB on `D:` | Row 4.13 and the K4 remainder stay BLOCKED without a standard-user, UAC-enabled clean OS | NO — see `standard-user-vm-plan-2026-12-09.md` |
| 4 | `CI_DISPATCH` | One validate-mode dispatch as above | Only runner-execution evidence; builds from the remote tree, so item 1 should land first | NO |
| 5 | `LEGAL_CLEARANCE` | K1 scope ruling, `plugins/*` rights, K6 name, K5 DLL rights question | Unblockable by engineering | NO |
| 6 | `K7_RELEASE_ENVIRONMENT` | Create the `release` environment on `ramhaidar/EnvForge-Community` with required reviewers | The publish path needs an approval gate owned by repository admin | NO |
| 7 | `PUBLICATION_AUTHORIZED` | Release creation, asset upload, signing key acquisition | Not requested until the gates above close | NO |

Not requested, and not needed to continue: further builds, a docs commit (the documentation edits remain uncommitted in the working tree until a docs commit is authorised), another GUI automation pass for row 4.1 with a manual save-folder step, or any re-run of suites already green at this tree state.

## 10. After the ZIP tooling corrections — 2026-12-10

Same shape as §9: no new request, every field still defaults to NO, verdict unchanged.

**Row 4.1 is now PASS, and the earlier PARTIAL was an automation limit.** Setting the folder picker's own `Folder:` field and pressing its `Select Folder` button as a real click commits, so `Save Location` filled and the packaged app compressed for the first time in this qualification: `11.6 KB → 11.32 KB` and `191.91 KB → 172.04 KB`, with three output files on disk (50,695 B, 11,592 B, 176,167 B) and the sources byte-identical afterwards. The two `shot.png` inputs land in separate subdirectories because the tool mirrors the source layout; that is measured behaviour, not a naming guarantee.

**Row 4.3 stays PARTIAL.** Sharp is now verified end to end, not only by metadata. Correction to the earlier wording: the build does ship `resources/app.asar.unpacked/node_modules/node-pty`, so "no terminal surface" was never established — no terminal session and no window action were driven, and that is the exact prerequisite.

**Row 4.2 stays BLOCKED.** The host runtime is present and hash-verified (`redis-server.exe`, 2,713,600 B, `79b9adb7…`), so "no runtime" is no longer the reason. The build exposes no local-library registration for Redis, and an app-driven network install is a remote operation this pass does not authorise. Either authorisation clears it.

**ZIP assembler.** Three defects fixed with tests (validate before extract; identical duplicates and skipped entries; destination protection and honest provenance), 38 tests in `test:community-zip`. A disposable recheck produced a 211,305,724-byte, 388-member ZIP, SHA-256 `6e4c40a4…`, with payload identity explicitly UNVERIFIED; the preserved artifact `cbdd9927…` was not touched. Neither ZIP is a release asset until the gates below open.

### Proposed release asset list — exact, and not yet authorised

| Asset | Bytes | SHA-256 | Condition before it may be published |
|---|---:|---|---|
| `EnvForge-Community-Setup-4.21.1.exe` | 156,645,808 | `e838a9667ec3830175e3c889abf7e9beac99f4d5f50694baf5679f93bbb19d00` | K1, K2, K6 closed; `PUBLICATION_AUTHORIZED` |
| `EnvForge-Community-Portable-4.21.1.exe` | 156,366,674 | `fdceebdb30c0e5afdda7e375de7d85af0d39d7a686fdf13159dead0f19f8293e` | same, plus the self-extractor's corresponding-source and notices obligations |
| `EnvForge-Community-4.21.1-win64-portable.zip` | 211,305,724 | `cbdd992799c133137a34b09e08afb5861c483757fb1dc9cba4ed663c9f282fa0` (preserved) or `6e4c40a4662dbfa981b06200e80efa6bb6162341345024267bd15e3ab23f695b` (disposable recheck, payload identity UNVERIFIED) | same as Setup, plus a payload manifest captured from a verified extraction if the recheck build were ever published |
| `EnvForge-Community-libvips-8.18.7-source.tar.gz` | 28,065,483 | `fedb9a970b6d788b951c3e88ab68dcc7d4b84e843f4d6bc2b5d760788d30f70c` | publish together with the binaries it corresponds to |
| `EnvForge-Community-native-source-8.18.7.tar.gz` | 142,150,084 | `4cc502745805c9060b9868eaa0d200e3bf173ce5b0fa61adef084a0adf85ccdf` | same |
| `SHA256SUMS.txt`, `PROVENANCE.txt` | — | generated from the published set | must cover exactly the files published, no extras, no omissions |

Not assets, and not to be uploaded: the `D:\Mise\builds\*` working directories, the fifteenth–seventeenth candidates, any Redis runtime, `node_modules`, and any ZIP assembled during a check. Shipping the two source bundles does not by itself settle LGPL compliance; replacing a DLL with identical bytes is not evidence of practical replacement.

## 11. After the Windows Redis start-path closure — 2026-12-10 (later pass)

Same shape again: no new request beyond the one below, every consent field still defaults to NO, verdict unchanged at **BLOCKED FOR PUBLIC RELEASE**.

**Row numbering correction.** Redis is row **4.8** in the matrix; the "row 4.2" references in §0.19.4 and §10 point at "data stays beside the executable" and are wrong. 4.8 is the live port-collision UX row, and it now reads **PARTIAL** with a single remaining blocker.

**What changed.** The two defects build 19 recorded are closed at source: the false start verdict (a working start reported as failed) and the collision message that never named the port. A new coordinator decides the outcome from evidence — per-root run-conf token, canonical binary, creation time within 2000 ms, ownership of the configured port — and emits exactly one terminal diagnostic otherwise. Collision classification is explicit-only and now recognises the native Windows wording as well as the MSYS2 one, with generic `bind: No error` needing observed occupancy. The host proof also found and closed a stale launch record that made the second start fail closed while its own daemon was serving.

**Evidence.** `scripts/redis-start-host-proof.ts` exited 0 with `HOST_PROOF_OK` on MSYS2 8.12.2 and 7.4.11: 10/10 consecutive daemonized starts per runtime with one `info:` log and `PONG` each and zero false failures, foreground mode, an exclusive-wildcard occupied port refused with `[REDIS_PORT_COLLISION:PORT=58435]` / `PORT=52604`, the unrelated listener keeping the port, start on a freed port, `proof:sentinel` surviving stop/start, and two isolated roots with distinct per-root configuration names including one with spaces and non-ASCII. All fifteen mandatory suites pass at this tree; `git diff --check` exits 0; `tsc --noEmit` reports 53 errors against the 54-error baseline.

**The one request.** A build that contains these changes (**build 20**), so row 4.8's packaged re-test can run: collision modal naming the port, Open Configuration navigation, and recovery to a working start. Build 20 is **NOT RUN** and unauthorized; no commit, push, tag, dispatch, upload or publication happened.

### Two different things, kept apart

The seven fields in §9 are **owner consent**. They unlock work but create no rights. The K-items are **legal evidence**: K1's scope ruling, `plugins/*` rights, the K6 name decision and the K5 DLL-rights question cannot be granted by consent, and an owner risk acceptance is not a licence. A field marked YES without the matching evidence stays a blocked release, and `LEGAL_CLEARANCE` stays NO in every document until the evidence exists.

## 12. After the collision-dialog root cause — 2026-12-10

Same shape again: no re-request of anything already granted, every consent field still defaults to NO, verdict unchanged at **BLOCKED FOR PUBLIC RELEASE**.

**What changed.** Build 20 left exactly one gap in row 4.8: the collision dialog never rendered. The cause is now proven at source. The fork reports a failed start through `ProcessSendError`, which sends `msg: error.toString()`, so the renderer received `Error: [REDIS_PORT_COLLISION:PORT=6379] …` while `parseRedisPortCollisionMarker` matches only at `^\[REDIS_PORT_COLLISION`; classification failed and the flow fell to `MessageError`, a three-second toast that no timed capture or accessibility query could see. `setup.ts` was not the root cause and no longer decides anything about Redis: `redisStartNotice.ts` unwraps the transport prefix, names the port in the dialog title, keeps the message path for every other failure, suppresses duplicates, and keeps `AppModuleTab['redis'] = 2` as the confirm action.

**Evidence.** `yarn test:redis-start-notice-ui` drives the real `serviceDo` in real Electron with Element Plus: 33 assertions pass, covering the exact captured packaged string, the port in the title, confirm navigation, cancel silence, a second conflict port, the `Error: `-prefixed form, `true`/`false`/`undefined`/`''`, permission and `[REDIS_BIND_ERROR:PERMISSION]`, duplicate suppression, a non-Redis module and success. `yarn test:redis-start-host-proof` exited 0 with `HOST_PROOF_OK` on both shipped runtimes (`starts=10 false_failures=0` each, collision, free-port recovery, restart key survival, two isolated roots). The four Redis suites pass 28/28, `git diff --check` exits 0, `tsc --noEmit` reports 53 against the 54 baseline.

**Build 21 is demonstrably necessary** to close row 4.8 and is **not** requested for speculation: the remaining work is the packaged modal itself. `BUILD_21=NO` stays in force, so it is queued, not started.

**Decisions this pass cannot take.** The standard-user VM question needs three separate approvals, none of which is a consent field that already exists: authorisation to add the Hyper-V role (an elevation step), authorisation for a legitimate Windows installation medium (~5 GB; no ISO is present on C: or E:), and authorisation to create a standard local account with UAC on (also elevation). The Windows Sandbox present on this host runs sessions as an administrator and therefore cannot satisfy the requirement. Legal items are unchanged and remain decision-ready in §8: K1's scope ruling, `plugins/*` rights, K2's format-specific LGPL obligations, K5 DLL rights, the K6 name decision, the trusted HTTPS plugin fixture and K7's protected environment.

## 13. Build 21 is done and row 4.8 is closed — 2026-12-10

Nothing is re-requested here, every consent field still defaults to NO, and the verdict is unchanged at **BLOCKED FOR PUBLIC RELEASE** because what remains is legal and environment work, not engineering.

**What build 21 produced.** One packaging build from the isolated snapshot, exit 0, artifacts preserved in `E:\EnvForge-builds\candidate-21` and independently re-hashed: Setup `275204f780dbb77cc833a00b6232ad252cdfe0a2cc9a8f142672da97919d8fcc` 156,656,865 B, Portable `178a8a8ac5b0b03538af5e646006fe478c5fea124194f18f45cf4f1012843256` 156,377,666 B, libvips source `32a77f4e95c38674b32917b711d4a3375ef1e42b21cde267ea3b40821c0213b3` 28,065,478 B, native source `8fdf90eca5dfe69d0c66bccf9140018776a0dc9fd805d6357d9f970fc68ae8ac` 142,150,090 B, release-qualified ZIP `19477d6a0e827450b2be41f1de8961f13f9e012370a74fe7b308093c63d582f2` 211,310,599 B (388 members, payload identity from a 304-file manifest derived by 7-Zip from the hash-verified Portable, extraction validated). Electron 39.8.10 and `yarn.lock` are untouched.

**The row 4.8 gap is closed.** Run as the packaged Portable, proved by `EnvForge.exe` `ddeb9e91…`: both shipped runtimes start, serve `PING`/`SET`/`SAVE`, write their RDB and return the key after restart; an unrelated wildcard listener on 6379 produced the real modal `Redis Port 6379 In Use` naming the port; `Cancel` was silent; `Open Redis Configuration` opened the Configuration tab; the port change to 6421 was saved and the start recovered there while the unrelated listener and its sentinel survived. Row 4.8 is **PASS** and the matrix now reads **85 rows — 70 PASS, 4 NOT RUN, 10 BLOCKED, 1 ACCEPTED (unsigned), 0 FAIL**, verified by `test:community-workflows` 33/33. One observation, not a blocker: a non-collision failure (invalid port) shows a generic `Error: undefined`; it is recorded for a future separately authorized change.

**What was not proved in this pass, stated plainly.** Image compression, the Capturer flow, feedback export and Win32 ConPTY through a GUI terminal were not exercised behaviourally; image compression was blocked by the native file dialog being undrivable from automation, not by a product failure. No Sandbox install was available. Candidates 16, 17 and 18 remain MISSING / NOT REVERIFIABLE; builds 15, 19 and 20 re-verify byte-identical, and the missing three neither qualify nor disqualify candidate 21.

**The decisions still needed, unchanged in number and in kind.** (1) GitHub: name the exact repository and the reviewed commit before any push; a validate-only run against that commit with `legal_clearance=false` and no upload is prepared but **not run**. (2) Legal: K1's scope ruling, `plugins/*` rights, K2's format-specific LGPL obligations, K5 DLL rights, the K6 name decision, the trusted HTTPS plugin fixture, and K7's protected release environment with an independent reviewer kept separate from CI authorization. (3) Environment: the standard-user VM question needs three separate approvals (Hyper-V role, a legitimate installation medium, a standard local account with UAC on) and none of them is covered by an existing consent field. (4) Publication stays **not authorized**: no commit, push, tag, dispatch, upload or publication was performed, `LEGAL_CLEARANCE` and `PUBLICATION_AUTHORIZED` are false, and no build 22 is started.

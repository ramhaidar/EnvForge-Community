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

The consolidated request list is in the session answer, not in this file, because several entries there are now answered.

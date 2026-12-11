# Owner decisions — upstream FlyEnv v4.21.2 integration (2026-12-11)

Local only. Nothing was pushed, tagged, dispatched, built, uploaded or published. The
work is six commits on `integration/flyenv-v4.21.2` in the linked worktree
`D:\GitHub\EnvHarbor-v4.21.2-int`, based on `master` `7836e0bfcbf2f08e2682ce6a626142b801d4edf9`.

## 1. What state the fork is in now

| Fact | Value |
| --- | --- |
| Upstream before | `133368e290f945c35d6464f17880f66890f91920` (fork's last integrated FlyEnv commit, 43 commits past the `v4.21.1` tag) |
| Upstream now | `be374583a64117bd349038aa2613ef19384aa91f` = official tag `v4.21.2`; `git merge-base --is-ancestor` confirms it is an ancestor of `HEAD` |
| How | real merge `c5b78802ad5255b98702606019f28565340a5ae5`, ancestry preserved, not a squash |
| Delta | 22 upstream commits, 121 files; branch total vs `master`: 135 files, +2491/−382 |
| Version | `package.json` and the three builder `buildVersion` entries read `4.21.2` |
| Frozen | `yarn.lock` byte-identical to `master`, Electron `^39.8.10`, dependency ranges and `engines` unchanged, Redis native path untouched, fork identity intact |
| Commits | `c5b78802a` merge · `0e1f10c58` skills → `.codex/skills` · `a43b35ea4` layout checker accepts a linked worktree · `4c967d9b1` Homebrew cleanup + boundary tests · `f68348a2d` provenance record, validator, workflow guards, docs · `b9b76e443` record lists the reviewed commits |

Accepted from upstream: Homebrew keep-or-clean old versions with Cellar-scoped cleanup,
MySQL/MariaDB backup hardening that keeps the password out of argv, PostgreSQL startup
diagnosis from `pg.log`, frpc host-config editor with plugin 0.4.9, locale keys.

Not taken, on purpose: the upstream dependency and `engines` bumps, upstream release
automation (`.github/workflows/release.yml`, `.github/scripts/prepare-release.rb`), the
version-build workflows, and upstream `README.md` / `AGENTS.md` / `RELEASE_NOTES.md`.

## 2. Evidence

All measured on this tree, all exit 0 unless stated.

| Check | Result |
| --- | --- |
| `test:community` | 430/430 |
| `test:plugin-policy` | 71/71 |
| `test:native-compliance` | 68/68 |
| `test:community-zip` | 46/46 |
| `test:community-workflows` | 34/34 (new guard: every workflow `yarn` script exists in `package.json`) |
| `test:community-release-artifacts` | 25/25 |
| `test:repo-layout` | 11/11 |
| `test:upstream-sync` | 15/15 |
| `test:archive-tool` | 9/9 |
| `test:service-start-diagnostics` | 12 passed, 0 failed |
| `test:postgresql-startup-diagnosis` | 12 passed, 0 failed |
| `test:homebrew-keep-old-versions` (new) | pass |
| `test:helper` (contract + Go test + vet) | exit 0 (`helper-go/module` ok, `utils` ok; main package skipped, non-admin run) |
| actionlint 1.7.7 via `go run` | no findings |
| `yarn deps:install` | exit 0 in 75 s, frozen lockfile, `@electron/rebuild` at 39.8.10 |
| `tsc --noEmit` | 53 errors, exactly the same-toolchain `master` baseline of 53 |
| `git diff --check` | clean |
| `check:upstream-sync --verify-git --require-tag v4.21.2` | clean |
| `check:repo-layout` | ok, 1 warning (`node_modules` residue, git-ignored) |
| `test:homebrew-upgrade` | admission script passes; 4 later scripts in the chain fail identically on `master` (transport needs the app process) |
| `corepack yarn audit` | 386 advisories in the dev tree; applicable build-tooling rows are in section 2a |
| `test:redis-port-collision` | 9/9 after the missing alias was added; the step previously failed with `Command not found` |

`test:homebrew-upgrade` is not named by `community-release.yml`, and it is still not fully green:
the admission script now passes after its fixture was made platform-native, but four later
scripts in that chain fail for reasons this integration did not create. `homebrew-package-runner-test.ts`
cannot run under plain `tsx` (`Terminal process is unavailable`: the transport needs the app
process), and `homebrew-upgrade-lifecycle-test.ts`, `homebrew-upgrade-php-stop-test.ts` and
`homebrew-extension-package-test.ts` fail identically on `master` in `D:\GitHub\FlyEnv`. Nothing
in the release gate depends on them; the coordinator behaviour they cover is exercised by
`test:homebrew-keep-old-versions` and the admission script, both passing.

## 2a. Security finding from the deferred dependency work

`corepack yarn audit --json` against this tree reports advisories that affect the versions
actually resolved here, not hypothetical ones:

| Package | Resolved | Advisories | Patched in | Upstream asks for |
| --- | --- | --- | --- | --- |
| `tar` | 7.5.22 | 23 (22 high, 1 moderate) | 8.0.0, two only in 8.0.2 | ^8.0.2 |
| `vite` | 6.4.3 | 5 (1 high, 3 moderate, 1 low) | 6.4.4 | ^6.4.5 |
| `electron` | 39.8.10 | 12 (5 high, 4 moderate, 3 low) | 41.10.4 / 42.11.x, no 39.x fix | none in this release |
| `js-yaml` | 3.15.1, 4.3.1 | 1 high | 3.15.2 | not in this delta |
| `brace-expansion` | 1.1.18, 2.1.4, 5.0.9 | 3 (2 high, 1 moderate) | 2.1.5 / 2.1.6 / 2.1.7 | not in this delta |
| `ip-address` | 10.7.2 | 1 moderate | 10.7.4 | not in this delta |

`tar` and `vite` are build and packaging tooling, so they are not inside the shipped binary;
they are inside the pipeline that produces it. That makes this a **blocker for `mode=publish`**,
not a blocker for integrating the source. Two consequences are recorded rather than assumed:
the `dependency-bumps-deferred` exception in `docs/development/upstream-sync.json` now carries a
per-package inventory (resolved version, requested version, advisories, compatibility, required
future action) so no later sync can read the checkpoint as a clean security state, and the
`electron` row is why `ELECTRON_UPGRADE=NO` must be revisited before a public release rather
than treated as a settled pin.

## 3. What is still not proven

- **Runner execution**: `community-release.yml` has never run on GitHub Actions for any
  version, so the new provenance gate and the native toolchain there are unproven.
- **No 4.21.2 artifact**: `LOCAL_PACKAGING_BUILD=NO` was honoured, so nothing was packaged
  from this source. The 22nd candidate in `E:\EnvHarbor-builds\candidate-22` is 4.21.1
  source and remains the newest packaged binary.
- **Rights**: preparing a release is not redistribution rights. `LEGAL_CLEARANCE`,
  `PUBLICATION_AUTHORIZED`, `TAG`, `CI_DISPATCH` and `PUSH` are all still false; the
  verdict stays **BLOCKED FOR PUBLIC RELEASE** and the acceptance matrix does not move
  (85 rows — 70 PASS, 4 NOT RUN, 10 BLOCKED, 1 ACCEPTED unsigned, 0 FAIL).

## 4. Decisions needed

1. **Dependency remediation (now a security gate).** Decide when `tar` ^8.0.2 and `vite` ^6.4.5
   land with a regenerated `yarn.lock`. They are deferred by the current brief, but the audit
   table above shows the deferral keeps 28 advisories open in build tooling. Recommended: one
   dedicated dependency change before any `mode=publish` run, which also settles the `engines`
   range and the `electron` 39.8.10 pin in the same package.
2. **Push the branch.** `integration/flyenv-v4.21.2` exists only in this worktree. A push is
   what makes the work reviewable and lets `community-release.yml` run in `validate` mode on
   the fork. Recommend authorizing a branch push only, with no tag, no dispatch and no
   release.
3. **Runner evidence.** If the branch is pushed, a `mode=validate` run on the fork is the
   cheapest next fact: it exercises the frozen install, the native toolchain, the provenance
   gate and the full release command without uploading or publishing. `mode=dry-run` uploads
   unsigned artifacts to the workflow, which is a distribution act; it needs an explicit
   decision separately.
4. **Dependency debt inventory.** The upstream bumps (`tar` ^8.0.2, `vite` ^6.4.5, the
   `engines` policy range) are deferred, not rejected; the per-package inventory lives in
   `dependency-bumps-deferred`, and `ip-address`, `js-yaml`, `brace-expansion` and `electron`
   are recorded there as observations outside this delta. Decision 1 above is the actionable
   half of this item.
5. **Packaging authorization**, if a 4.21.2 binary is wanted before a runner run: that is a
   local build, which the brief withheld. Say so explicitly and it becomes possible.

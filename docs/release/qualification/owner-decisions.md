# Owner Decisions Required

Date: 2026-12-08 (UTC)
Frozen candidate: EnvForge Community 4.21.1, setup `424a60a3…`, portable `02e007b3…`

Nothing in this packet authorizes publication. Every row below is an **open** decision unless it is
marked as already decided; none of the open ones can be closed by further engineering alone. Rows are
ordered by what blocks the most. `COMPLIANCE_BUILD=YES` was **granted by the owner on 2026-12-08T08:37:51Z
and spent** on one build; §12.3 of `FINAL-REPORT.md` quotes it and checks every condition. It is recorded
here so it is not requested again.

| # | Exact request | Why it is needed | Blocks | Responsible | Can other tracks proceed meanwhile? |
|---|---|---|---|---|---|
| 1 | **Publication itself.** Authorize or refuse a public release of this candidate. | No agent may authorize publication. This is the only decision that actually gates release. | Everything public | Owner | Yes — all evidence work is independent |
| 2 | **K1 licence scope.** ~~Adopt BSD-3-Clause as authoritative and align `package.json`/`AGENTS.md`, or send the drafted upstream question and wait.~~ **DECIDED 2026-12-11: the owner adopted BSD-3-Clause and the alignment is applied** (`package.json`, `AGENTS.md`; `LICENSE` untouched, see `k1-license-evidence.md` §6). The upstream question was not sent. A legal opinion on scope for modified source and compiled binaries is still absent. | `LICENSE` (BSD-3, created 2023-02-22 in `524cc31a`) and `package.json` (`"MIT"`, written 2020-04-19 before any `LICENSE` existed) disagree. The git history supports BSD-3, but only the copyright holder can settle scope for modified source and independently compiled binaries. | Public source repo, Go helper, both binaries | Owner (+ upstream if the owner prefers confirmation) | Yes |
| 3 | **K2 plugins/source.** Establish rights for `plugins/*` or exclude un-cleared subtrees from the public source branch. | No `plugins/*` subtree has a `LICENSE` and `plugins/registry.json` has no licence field. Absence from `app.asar` does **not** remove source redistribution. | Public source repo only | Owner / legal | Yes |
| 4 | **K2 native notices/source delta.** **Prepared locally and validated** — `build/legal/` now carries `LGPL-3.0.txt`, `GPL-3.0.txt`, `MPL-1.1.txt`, the `sharp-libvips` `THIRD-PARTY-NOTICES.md`, 29 per-component notices plus 2 helper notices and `COMPLIANCE-MANIFEST.json`; the LGPL/MPL corresponding-source bundle carries 9 pinned archives and validates. **Built under the grant of 2026-12-08T08:37:51Z and shipped: no decision outstanding.** The sixteenth artifacts carry the notice set, the manifest and all five licence texts, verified inside both payloads and validating exit 0 (§12, §12.3). One deviation from the grant's letter is recorded: the build ran in the default directory and was moved afterwards rather than produced in a separate directory. Remaining open item is `cargo vendor` capture for librsvg, an engineering task rather than a decision. Whether to publish is row 1. | The preserved fifteenth build predates this material and fails validation by design; the sixteenth carries it. | Nothing | Engineering (no owner action) | Yes |
| 5 | **K2 portable distribution format.** Decide whether the portable build ships as the self-extracting `.exe` or as an extracted directory/ZIP whose `libvips-42.dll` the user can actually replace. | DLL replaceability is the LGPL mechanism relied on. A single-file self-extracting wrapper makes end-user replacement impractical even though the DLLs are separate inside the extracted tree. | Setup + Portable binaries | Owner | Yes |
| 6 | **K6 name.** State the intended jurisdictions and distribution scope, and choose: retain `EnvForge` provisionally (private/internal only), commission counsel review, or rename. | Four active developer tools already use `EnvForge` in adjacent space, including a Windows environment-variable manager and a PyPI `envforge`. No registry hit was found, but a search is not clearance. A rename is a compatibility project (exe, app ID `org.envforge.community`, data dir, registry keys). | Public release under this name | Owner | Yes |
| 7 | **K4 clean environment.** Authorize enabling Windows Sandbox (optional feature + reboot, needs admin) or supply an existing disposable Windows 11 x64 VM. | Proven absent, not assumed: no `WindowsSandbox.exe`, no Hyper-V binaries/services/registry key, no VirtualBox, no VMware, no WSL distribution. Clean-machine acceptance cannot be faked on this developer host. | K4; VM-01..VM-12; per-service relocation | Owner (and admin) | Yes |
| 8 | **K5 coexistence.** Authorize downloading a legitimate official FlyEnv Windows build and installing it *inside the disposable environment only*. | No legitimate official build is present. Coexistence evidence cannot come from two community instances, and a cracked binary is not an option. | K5 | Owner | Yes |
| 9 | **CI dispatch.** Authorize `workflow_dispatch` of `community-ci.yml` and `community-release.yml` at ref `master`, `mode=validate`, `legal_clearance=false`. Scope: dispatch only — no commit, push, tag, release, visibility change or binary upload. **Two facts must be settled first, and neither is:** (a) **which repository** — this register has named `ramhaidar/EnvForge-Community` throughout, while this clone's `origin` fetch and push URLs are both `https://github.com/ramhaidar/FlyEnv`; no remote was added, renamed or re-pointed; (b) **which commit** — the remote `master` is `178c55c2e4bb027fbdb8d0fbf2c6755d31ae18f4` (verified by `git ls-remote`), while local `HEAD` is `8b963412d34f1b742f9df6ebea4e81ee60ea49d1`, **16 commits ahead and unpushed**. | The frozen source revision `ddb8ce18` and the session-start commit `b430b41d` are both ancestors of the remote `master`, so the **frozen** tree is already public and needs no transfer. The corrected harness, the compliance tooling and the new notices are **not** public: a remote run of `mode=validate` would exercise the old tree, not this one. `b430b41d` was recorded as local `HEAD` earlier in the session and is no longer `HEAD`; it is cited here only as a public ancestor. Dispatch is nevertheless an explicitly unauthorized remote operation. | Runner execution | Owner | Yes |
| 10 | **K7 protected environment.** Authorize creating and configuring a `release` environment on that repository with a required reviewer other than the dispatching account, self-review prevented, deployment restricted to tags. | Verified 2026-12-08: `environments` → `total_count: 0`, `environments/release` → HTTP 404. The gate cannot engage at all until the environment exists. Creating it is an unauthorized environment-creation operation. | K7; publish path | Owner | Yes |
| 11 | **Packaged plugin lifecycle fixture.** Approve a benign licensed plugin fixture on a restricted HTTPS endpoint with a valid chain (no root CA install, no verification bypass, no public tunnel), plus a second version, and a GUI-observed run. | Without an approved fixture the packaged lifecycle cannot be exercised at all. The development loopback harness is not a packaged-build substitute and must not be used to enable HTTP or smoke admission in a shipped build. | PL-01..PL-10; K10 hostile-archive evidence | Owner | Yes |
| 12 | **GUI-observed run.** Provide a GUI-automation session or a human observer for the click-driven tests. | This session has no screenshot or input capability, so every visible-state test is recorded NOT RUN. For Redis the prerequisites are already present and hash-verified — only the clicking is missing. | REDIS-02 collision modal, ENV-02/03, C5 sweep, PL-01..PL-10 | Owner | Yes |
| 13 | **Acceptance standard for the residual gaps.** If any gate will remain open at publication, state in writing which gates you are consciously accepting, so the disclosed-limitation path is explicit. | Silently lowering a gate is not permitted. An accepted engineering limitation is also **not** a legal clearance — a copyright/redistribution obligation cannot be waived by owner preference. | Verdict wording | Owner | N/A |
| 14 | **Lock liveness under extreme contention.** Choose one: (a) accept the current fail-safe behaviour as a documented limitation, (b) authorise a future candidate whose only change is in `attachTempOutputToLock`, or (c) ask for a further analysis run first. | One observation in 30 corrected-harness contention runs: a *winning* process aborted with a Windows `EPERM` sharing violation while a concurrent process was reading the same lock file (`rename '…envforge-lock.tmp.<pid>.<uuid>' -> '…envforge-lock'`). Actual behaviour: no overwrite, no destination written, no temp or lock residue, and the other worker was refused for the normal lock reason — i.e. it fails **safe** and loses liveness. Mutual exclusion itself is proven (matrix 4.10); what is unproven is that a winner always completes under extreme load. | Nothing at present — no mandatory gate depends on it. It matters only if the release claim asserts liveness. A fix is a production-code change, which the freeze forbids without your approval. | Owner (production-change authorisation) | Yes — every other track is independent |

## Draft upstream question (do not send without owner action)

Neutral, short, names the exact conflict and asks only about scope:

> Subject: License metadata in `xpf0000/FlyEnv` (`LICENSE` BSD-3-Clause vs `package.json` MIT)
>
> Hello,
>
> In `xpf0000/FlyEnv` at commit `133368e290f945c35d6464f17880f66890f91920`, the root `LICENSE`
> is BSD 3-Clause (`Copyright (c) 2023, 徐鹏飞 (Pengfei Xu)`), while `package.json` declares
> `"license": "MIT"`. The `package.json` value dates from the first commit in 2020, before
> `LICENSE` existed.
>
> Could you confirm whether BSD 3-Clause is the intended licence for modified source and for
> independently compiled binary redistributions, and whether the `package.json` value is simply
> historical?
>
> Thank you.

No message was sent. No maintainer response was invented.

## Already settled — no owner action

| Item | Status |
|---|---|
| K3 code signing | ACCEPTED unsigned by prior written owner decision; `Status: NotSigned` re-confirmed on all three executables; no publisher authentication claimed anywhere |
| Image-compression lock design, hard-link requirement, `.recovering` manual recovery, crash-residue preservation | ACCEPTED engineering-freeze limitations; not reopened |
| Cross-machine DPAPI plugin-token portability | Disclosed limitation; explicitly not used as a pass criterion |

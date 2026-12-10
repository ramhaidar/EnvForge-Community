# CI Qualification — Read-Only GitHub Discovery and Prepared Dispatch

Date: 2026-12-08 (UTC)
Gate: **Runner execution — NOT RUN (owner authorization for `workflow_dispatch` not obtained)**
Gate: **K7 protected environment — BLOCKED (no `release` environment exists; creation unauthorized)**

---

## 1. Authentication and Tooling (read-only)

| Item | Observed |
|---|---|
| `gh` CLI | `D:\Program Files\GitHub CLI\gh.exe`, version `2.97.0 (2026-07-31)` |
| Auth method | `GH_TOKEN` environment variable, account `ramhaidar`, active |
| Git protocol | `https` |
| Token scopes present | `repo`, `workflow`, `admin:org`, `admin:public_key`, `read`-implied set, plus others |

No token value was printed at any point. No token was requested. No scope was added or removed.

## 2. Target Repository Facts

| Item | Observed value |
|---|---|
| Repository | `ramhaidar/EnvForge-Community` |
| Visibility | **PUBLIC** |
| Fork | `isFork: true` (fork of `xpf0000/FlyEnv`) |
| Default branch | `master` |
| Remote `master` SHA | **`b430b41d5f141423397ef9ee3b652d70e85d6bfa`** |
| Local `HEAD` SHA | **`b430b41d5f141423397ef9ee3b652d70e85d6bfa`** (identical) |
| Remote branches | `master` only |
| Tags | **none** |
| Releases | **none** |
| Workflows | `Community CI` (id `444711076`, active), `Community Release` (id `444711077`, active) |
| Workflow runs | **none** (`gh run list` returned no entries) |
| Environments | **`total_count: 0`** |
| `environments/release` | `HTTP 404 Not Found` |

### 2.1 Material consequence of the SHA equality

The frozen source revision is **already published** on the public `master` branch at exactly the local
`HEAD`. Therefore:

- No source transfer is required to run CI. There is nothing to stage, commit or push.
- The documentation-only working-tree state (untracked `docs/release/qualification/`, untracked
  `.pig/`) does **not** need to be committed to qualify `ddb8ce18`/`b430b41d`.
- No visibility change is needed, which matters because a fork cannot be made private anyway.
- The remaining blocker is one specific authorization: permission to dispatch a workflow. Not source
  disclosure, not repository creation, not credential handling.

This is a narrower blocker than previously recorded and should be presented to the owner as such.

## 3. Workflow Triggers as Actually Configured

| Workflow | Triggers | Consequence for qualification |
|---|---|---|
| `community-ci.yml` | `pull_request`, `workflow_dispatch` | A commit to `master` will **not** trigger it. A `pull_request` from a branch would, but creating a branch/PR is unauthorized. `workflow_dispatch` is the only authorized-shape route. |
| `community-release.yml` | `workflow_dispatch` only, inputs `version`, `mode`, `legal_clearance` | Manual dispatch only. `validate` is the no-upload mode. `publish` requires legal clearance plus the protected `release` environment. |

`workflow_dispatch` requires the workflow file to exist on the dispatched ref. It exists on `master`
at the local SHA, so `--ref master` is dispatchable in principle.

## 4. Not Run — Runner Execution

No workflow was dispatched. Dispatch is an explicitly unauthorized operation under handoff §2.2
("Any GitHub Actions dispatch"). Nothing was dispatched, cancelled, re-run, approved or configured.

Prepared commands, ready to execute verbatim if the owner authorizes dispatch on `ramhaidar/EnvForge-Community` at ref `master`:

```bash
gh workflow run community-ci.yml --repo ramhaidar/EnvForge-Community --ref master
gh workflow run community-release.yml --repo ramhaidar/EnvForge-Community --ref master \
  -f version=4.21.1 -f mode=validate -f legal_clearance=false
```

Post-dispatch verification that would be required (read-only):

```bash
gh run list --repo ramhaidar/EnvForge-Community --limit 5
gh run view <RUN_ID> --repo ramhaidar/EnvForge-Community --json headSha,status,conclusion,url,jobs
gh run view <RUN_ID> --repo ramhaidar/EnvForge-Community --log-failed
gh api repos/ramhaidar/EnvForge-Community/actions/runs/<RUN_ID>/artifacts
gh api repos/ramhaidar/EnvForge-Community/releases
gh api repos/ramhaidar/EnvForge-Community/tags
```

Explicitly not prepared and not to be run without separate authorization: `mode=dry-run`,
`mode=publish`, `legal_clearance=true`, any tag creation, any release creation, any dispatch against
`xpf0000/FlyEnv`.

### 4.1 What a `validate` run would and would not prove

Would prove: the runner resolves the pinned action SHAs; Corepack/Yarn Classic provisions; Go is
available at the declared version or the step fails honestly; the frozen lockfile installs; the
community, plugin-policy, workflow and release-artifact suites execute on a hosted Windows runner;
SBOM regenerates; the helper builds; the installer and portable build and validate; the upload
admission reports `allow_binaries=false`; **zero** artifacts are uploaded and the publish job is
skipped.

Would not prove: bit-for-bit reproducibility against the local frozen candidate (runner output hashes
would be a separate qualification build and must be recorded as such, never substituted for
`424a60a3…`/`02e007b3…`); nor protected `publish` behaviour; nor that required-reviewer enforcement
works, because no environment exists (below).

## 5. K7 Protected Release Environment

| Requirement | Status | Evidence |
|---|---|---|
| `release` environment exists | **NO** | `environments` → `total_count: 0`; `environments/release` → `404` |
| Required reviewers configured | **NO** | no environment to configure |
| Prevent self-review | **NO** | not configurable yet |
| Deployment branch/tag restriction | **NO** | not configurable yet |
| Workflow approval job gated by the environment | **Unexecuted** | gate cannot engage without the environment; static YAML referencing an environment is not enforcement evidence |

Creating the environment is an environment-creation operation, explicitly unauthorized under
handoff §2.2. It was not created. Existing-gate conclusions must not be inferred from the workflow
YAML: a job that names a nonexistent environment is not protected, and the two-job approval design
would require two separate real approvals.

## 6. Residual Action

One owner decision, two parts, on one already-public repository:

1. **Dispatch authorization** (unblocks Runner execution): authorize `workflow_dispatch` of
   `community-ci.yml` and `community-release.yml` at ref `master` with `mode=validate`,
   `legal_clearance=false`, on `ramhaidar/EnvForge-Community`. Scope requested: dispatch only — no
   commit, no push, no tag, no release, no visibility change, no binary upload.
2. **Environment authorization** (unblocks K7): authorize creation and configuration of a `release`
   environment with at least one required reviewer other than the dispatching account, self-review
   prevented, deployment restricted to tags, and no secrets added merely for approval testing.
   Verification of protection rules would then use the authenticated API, not the existence check.

Neither action requires a token to be pasted in chat; the existing `GH_TOKEN` auth covers both if the
owner authorizes the operations themselves.

## Exact validate-mode invocation (prepared, not dispatched)

Workflow: `.github/workflows/community-release.yml`, input `mode` defaults to `validate` and the `release`
environment is only attached to the publish path, so a validate run needs no protected-environment approval
and executes no upload step.

```
gh workflow run community-release.yml -R ramhaidar/EnvForge-Community --ref <ref> \
  -f version=4.21.1 -f mode=validate
```

Before that call the owner must settle two facts, because the answer changes what the run proves:

1. **Repository.** The register names `ramhaidar/EnvForge-Community`; this clone's `origin` is
   `ramhaidar/FlyEnv`, and the workflow must exist on the target ref.
2. **Ref.** The remote default branch is behind local `HEAD` (16 commits at the last check), so a run on the
   remote default exercises an older tree. A branch or tag containing the preserved candidate's source must be
   pushed for the run to be evidence about this candidate — and pushing is separately unauthorised.

Verification after the run uses the authenticated API, not the UI: `gh run list -R <repo>` then
`gh run view <run-id> -R <repo> --log-failed`. A validate run proves the workflow's build/validate path on a
GitHub-hosted runner; it does not prove a clean-OS install, a notarised or signed binary, or publication
readiness. No dispatch was performed and none is authorised by this document.

## 7. Re-verified 2026-12-09T11:00Z (read-only)

Identity is settled: `origin` and `origin/master` are `ramhaidar/EnvForge-Community` at `ea5fb897`, equal to local HEAD, so the earlier 16-commit divergence no longer applies. The local plugin source-status correction is **not** in that tree, so a run now would prove the workflow, not that fix.

`.github/workflows/community-release.yml` verified from the file, not from memory:

| Fact | Value |
|---|---|
| Trigger | `workflow_dispatch` only |
| Inputs | `version` (required, semver, must match `package.json`), `mode` (choice `validate`/`dry-run`/`publish`, default `validate`), `legal_clearance` (boolean, default `false`) |
| Workflow permissions | `contents: read` |
| Protected environment | `environment: release` on the approval job (`mode == 'publish'`) and on the publish job only, so `mode=validate` needs no protected environment |
| Artifact upload | `actions/upload-artifact`, gated on `scripts/release-upload-admission.mjs` (`allow_binaries`), workflow artifacts only |
| Release creation | `gh release create` sits in the publish job, which requires `mode == 'publish'`, the approval job and `contents: write` |

Exact command, not executed:

```
gh workflow run community-release.yml -R ramhaidar/EnvForge-Community --ref master -f version=4.21.1 -f mode=validate -f legal_clearance=false
```

Disclosure: `mode=validate` builds and validates a real candidate, so the authorisation is a build authorisation as well as a dispatch authorisation, and it does not exercise the status fix.

# K7 — Protected `release` environment: read-only inspection and exact configuration

Date: 2026-12-09. Inspection only. Nothing was created, changed or dispatched.

## 1. Identity, re-verified (not carried forward)

| Item | Observed 2026-12-09T07:14Z | Method |
|---|---|---|
| Repository | `ramhaidar/EnvForge-Community` | local `origin` URL |
| `HEAD` (local) | `6399752ed3ed670a7adc87a9207921963afe46a0` | `git rev-parse HEAD` |
| Remote `refs/heads/master` | `6399752e` | `git ls-remote --symref origin HEAD` |
| Visibility | `public`, `fork: true`, `pushed_at 2026-12-09T06:52:17Z` | `gh api repos/ramhaidar/EnvForge-Community` |
| Caller permissions | `admin: true`, `maintain: true`, `push: true` | same response |
| Owner plan | `pro`, account `ramhaidar` | `gh api user` |
| Environments | `total_count: 0` | `gh api repos/.../environments` |
| Workflows on `master` | `Community CI` (444711076), `Community Release` (444711077), both `active` | `gh workflow list -R ramhaidar/EnvForge-Community` |
| Releases / tags | none | `gh release list -R …`, `gh api …/tags` |

**Trap worth recording.** `gh` in this working directory resolves to `xpf0000/FlyEnv` (the upstream), because the CLI's default repository is set to it. A bare `gh workflow list` therefore showed upstream workflows and upstream releases (`v4.21.2`, `Publish FlyEnv Release` runs) — none of which belong to the fork. Every remote command for this programme must pass `-R ramhaidar/EnvForge-Community`.

## 2. What the workflows actually require

Read from `.github/workflows/community-release.yml` at `6399752e`:

- Workflow-level `permissions: contents: read` (line 40-41). `contents: write` appears only in the `publish` job (line 379).
- `approval` job: `if: needs.guard.outputs.mode == 'publish'`, `environment: release` (lines 100-109).
- `build` job: `runs-on: windows-latest`, `timeout-minutes: 150`, `contents: read` (lines 130-137).
- `publish` job: `mode == 'publish' && approval success && build success`, `environment: release`, `contents: write` (lines 368-379).

**Consequence for dispatch.** `environment: release` is referenced only by the `publish` path. A `mode=validate` dispatch does **not** consume the protected environment, so the absent environment does **not** block a validate run. K7 is a publication prerequisite, not a dispatch prerequisite. The earlier packet's wording is corrected here.

## 3. Restrictions verified in code, not assumed

- `mode=validate` makes `scripts/release-upload-admission.mjs` emit `allow_binaries=false` **unconditionally**, before any visibility branch is reached, and `allow_evidence=false`. The `upload-artifact` step is `if: steps.admission.outputs.allow_binaries == 'true'` (line 350), so no artifact is uploaded in validate mode on any repository, public or private.
- `dry-run` on a private repository **does** upload binaries (`allow_binaries=true`). Validate is therefore the only mode that satisfies "no binary artifact upload".
- The tag check is skipped for non-publish modes and the pipeline never creates a tag (lines 170-172).
- `publish` requires `legal_clearance=true` and a successful `release`-environment approval (lines 83-90, 346).
- No `release` creation, no `gh release` call, exists outside the `publish` job.

## 4. Exact configuration to prepare (not applied)

| Setting | Value | Why |
|---|---|---|
| Environment name | `release` | The name the workflow references; nothing else will match |
| Required reviewers | one named person, **not** `ramhaidar` (the owner approves publication elsewhere; the reviewer must be independent) | "Prevent self-review" only helps if the reviewer differs from the person who dispatches |
| Prevent self-review | **enabled** | Otherwise the dispatcher can approve their own publish job |
| Deployment branches and tags | `Selected branches and tags` → `master` (and `v*` tags only if you intend to publish from tags) | Restricts which refs may consume the environment |
| Allow administrators to bypass | **disabled** | Default is enabled, which silently defeats the gate |
| Wait timer | none | It delays, it does not review |
| Secrets | none created | The workflow needs no environment secret |

Plan check, from GitHub's own documentation (fetched 2026-12-09): on Free/Pro/Team, **required reviewers and wait timers are available only for public repositories** — this repository is public and the plan is Pro, so every setting above is available. Deployment branch rules are available for public repositories on all plans.

Exact commands, deliberately not executed:

```bash
# 1. create the environment (owner, repo admin)
gh api -X PUT repos/ramhaidar/EnvForge-Community/environments/release

# 2. require an independent reviewer and forbid self-review
gh api -X PUT repos/ramhaidar/EnvForge-Community/environments/release \
  -F 'reviewers[][type]=User' -F 'reviewers[][id]=<reviewer-user-id>' \
  -F 'prevent_self_review=true'

# 3. restrict to master and forbid admin bypass
gh api -X PUT repos/ramhaidar/EnvForge-Community/environments/release \
  -F 'deployment_branch_policy[protected_branches]=false' \
  -F 'deployment_branch_policy[custom_branch_policies]=true'
gh api -X POST repos/ramhaidar/EnvForge-Community/environments/release/deployment-branch-policies \
  -f name=master -f type=branch
# (admin bypass is a repository setting: Settings → Actions → General → "Allow administrators to bypass")
```

## 5. Prepared dispatch command (NOT run)

```bash
gh workflow run community-release.yml \
  -R ramhaidar/EnvForge-Community \
  --ref master \
  -f mode=validate \
  -f legal_clearance=false \
  -f version=4.21.1
```

Input names and their accepted values are read from the workflow's `workflow_dispatch` block; confirm `version` accepts `4.21.1` (`package.json` at the dispatched commit) before use. Even though validate mode uploads nothing, it **does** perform a real packaging build on `windows-latest`; that build is what would count as build 18 if the owner authorizes it.

## 6. Still missing for K7

1. A named independent reviewer (owner decision; appointing one is explicitly not mine).
2. The owner's approval of the settings above, since applying them changes repository configuration.
3. Nothing else: the plan supports every required control.

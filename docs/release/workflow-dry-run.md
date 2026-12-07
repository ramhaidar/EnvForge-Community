# Workflow Dry Run — Evidence and Limits

## What was done

| Step | Result |
| --- | --- |
| Removed the three inherited upstream workflows (`windows-version-build.yml`, `macos-version-build.yml`, `linux-version-build.yml`) | deleted in the working tree; they published FlyEnv-branded artifacts and depended on SignPath and upstream secrets |
| Added `.github/workflows/community-ci.yml` | read-only, `pull_request` + `workflow_dispatch`, no secret reference |
| Added `.github/workflows/community-release.yml` | `workflow_dispatch` only, approval + legal gate, build job read-only, publish job behind a protected `release` environment |
| Structural validation | `scripts/community-workflows-test.ts` — 8 tests, all passing (`yarn test:community-workflows`) |

The structural test asserts, against the parsed YAML, that:

1. Only the two community workflows exist.
2. No workflow is triggered by `push`, `release`, or `pull_request_target`.
3. CI is `permissions: contents: read` and contains no `secrets.` reference.
4. CI checks `LICENSE`, `THIRD_PARTY_NOTICES.md`, the licence inventory and the SBOM.
5. The release workflow is manual-only and requires the literal input `APPROVED`
   plus `legal_clearance: true`.
6. The build job has `contents: read`, consumes no secret, and names no signing
   identity.
7. The publish job needs both `guard` and `build`, runs in the protected `release`
   environment, and is the only job with `contents: write`.
8. No workflow mentions `xpf0000`, `phpstudy`, SignPath, or `FlyEnv-Setup`.

## What was not done, and why

- **No run on GitHub Actions.** This repository has no remote configured for this
  review and no publication was authorised, so neither workflow was executed on a
  hosted runner. That is a **NOT RUN**, not a pass.
- **No `actionlint`.** The tool is not installed on this host and no network install
  was performed. Schema-level correctness was therefore checked by parsing the YAML
  and asserting properties, not by a workflow linter.

## What would close the gap

1. Push the branch to a private remote and open a pull request: `community-ci.yml`
   exercises itself, `yarn install --immutable`, the Windows test jobs, and the
   notices job.
2. Configure the `release` environment with required reviewers, then run
   `community-release.yml` with `owner_approval=APPROVED`,
   `legal_clearance=true`, and a version that matches `package.json`. Confirm the
   `guard` job fails when either input is wrong, and that `build` produces
   `SHA256SUMS.txt` plus the four notice files.
3. Only after that, run it once with a throwaway version and delete the draft
   release, so the real publication path is proven end to end without publishing
   anything the owner has not authorised.

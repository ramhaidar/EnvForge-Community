# Candidate digest promotion

Superseded for publication. `community-release.yml` no longer uses cross-run promotion: `publish` mode builds, tags the built commit and releases those bytes in one run, so a run ID, attempt and reviewed manifest are no longer required before a release. The mechanism below still exists in `scripts/release-candidate-*.mjs` with its tests, and nothing in the release workflow calls it.

Publication must attach the exact bytes that were packaged and qualified. This document describes the superseded rule and the one architecture decision that blocked a live run under it.

Nothing here is legal advice, and a workflow boolean is not evidence of rights.

## What exists

Four local pieces share one source of truth, `scripts/release-format-policy.mjs`: which asset names exist, which formats are publishable, which are held and which are blocked.

| Script | Role | Tests |
| --- | --- | --- |
| `scripts/release-format-policy.mjs` | Format decisions, required/retained asset names, `inspectStage` | exercised by the suites below |
| `scripts/release-candidate-stage.mjs` | Assembles a fresh stage holding exactly the retained set and writes its `SHA256SUMS.txt` | `test:release-candidate-stage` (7) |
| `scripts/release-candidate-promotion.mjs` | `verifyCandidate` for the producer, `verifyPlan` for the final writer | `test:release-candidate-promotion` (24), `test:release-candidate-final-writer` (7) |
| `scripts/release-candidate-metadata.mjs` | Refuses a wrong run or artifact through the API | `test:release-candidate-metadata` (12) |

All four run together as `yarn test:release-tooling`, and both `community-ci.yml` and `community-release.yml` invoke that script, so the policy, the stage, the verifier and the promotion workflow cannot drift apart silently. (Cross-run publication through this mechanism is superseded by the single-run workflow in `docs/release/workflow-dry-run.md`.)

## Candidate manifest

The manifest is reviewed and its own digest recorded independently, so a manifest is never the
sole authority. Schema version 1:

```json
{
  "schemaVersion": 1,
  "repository": { "id": 1485756000, "fullName": "ramhaidar/EnvHarbor-Community" },
  "workflow": {
    "path": ".github/workflows/community-release.yml",
    "ref": "refs/heads/integration/flyenv-v4.21.2",
    "runId": "<run>",
    "runAttempt": 1
  },
  "source": {
    "commit": "<40-hex reviewed source commit>",
    "version": "4.21.2",
    "platform": "windows-x64",
    "upstreamCheckpoint": "be374583a64117bd349038aa2613ef19384aa91f"
  },
  "builtAt": "<iso8601>",
  "retentionDays": 90,
  "assets": [
    { "name": "EnvHarbor-Community-Setup-4.21.2.exe", "format": "installer", "size": 175866943, "sha256": "<64-hex>" }
  ],
  "approvals": {
    "formats": {
      "installer": { "approved": true, "by": "<reviewer>", "at": "<iso8601>", "reference": "<record>" },
      "source-archive": { "approved": true, "by": "<reviewer>", "at": "<iso8601>", "reference": "<record>" },
      "evidence": { "approved": true, "by": "<reviewer>", "at": "<iso8601>", "reference": "<record>" }
    },
    "rights": { "cleared": true, "reference": "<rights record>" },
    "security": { "disposition": "complete", "openMaterialCount": 0, "reference": "<security record>" },
    "environment": { "name": "release", "protected": true, "requiredReviewers": 2, "observedAt": "<iso8601>" },
    "owner": { "authorized": true, "reference": "<authorization record>" }
  }
}
```

## Gates

The verifier refuses the candidate when any of these fail, and every refusal names a reason code:

1. the manifest bytes match the independently reviewed digest (`manifest_digest_mismatch`);
2. schema, repository id and full name are the canonical ones (`repository_id_mismatch`, `repository_name_mismatch`);
3. workflow path, ref, run id and attempt are the authorized ones, never "latest run" (`run_id_mismatch`, `run_attempt_mismatch`, `workflow_path_mismatch`);
4. source commit, version, platform and upstream checkpoint equal the reviewed values (`source_commit_mismatch`, `version_mismatch`, `upstream_checkpoint_mismatch`);
5. the candidate is inside its retention window (`candidate_expired`);
6. asset names are safe, unique, and free of path separators or dot segments (`asset_name_has_separator`, `asset_duplicate`);
7. every asset name maps to a policy format, and the declared format has to match that mapping so an asset cannot be relabelled (`asset_format_not_allowlisted`, `asset_format_name_mismatch`);
8. every required format carries a complete approval record (`format_not_approved`, `format_approval_incomplete`);
9. no held format travels: the self-extracting Portable EXE is refused while its replacement obligation is undemonstrated (`format_held_pending_obligation`, `format_not_publishable`), and the extractable ZIP is refused outright while its release-qualified assembly path and format approval do not exist (`format_blocked:zip`). Renaming the ZIP does not help: the name is still unknown and the required set is still incomplete. No requirement to build a ZIP exists;
10. the required set is present: the installer, both corresponding-source archives and the evidence files (`required_asset_missing`);
11. the artifact directory contains exactly the manifest set, with matching sizes and SHA-256 (`artifact_missing`, `artifact_digest_mismatch`, `unexpected_file_in_artifacts`);
12. rights are cleared, the security disposition is complete with no open material advisory, the `release` environment is demonstrably protected, and the owner authorization reference exists (`rights_not_cleared`, `security_disposition_incomplete`, `environment_not_protected`, `owner_authorization_missing`).

## Use

```
node scripts/release-candidate-promotion.mjs \
  --manifest <candidate.json> --expected-manifest-sha256 <reviewed hex> \
  --artifacts <extracted artifact dir> \
  --expect-repository-id 1485756000 --expect-repository ramhaidar/EnvHarbor-Community \
  --expect-run-id <run> --expect-run-attempt <n> \
  --expect-commit <sha> --expect-version 4.21.2 --expect-checkpoint be374583a64117bd349038aa2613ef19384aa91f
```

Add `--plan-out promotion-plan.json --digest-out plan.digest --upload-list-out upload-list.txt` to write the plan, its stable digest and the publishable set. Exit 0 prints the plan, and exit 1 prints the reasons and changes nothing.

The stage is assembled before any upload, and the strict directory check inspects that fresh stage rather than the raw build tree:

```
node scripts/release-candidate-stage.mjs --version 4.21.2 --source release-community \
  --stage release-stage --evidence-stage release-stage-evidence
node scripts/release-format-policy.mjs --check-stage release-stage --version 4.21.2
```

`release-community/` stays intact: `run-community-release.mjs` expects `.envforge-build-output` and `community-release-artifacts.ts` requires `win-unpacked/resources`. The internal complete build checksums over that tree are recorded separately and are not the distribution list. The distribution `SHA256SUMS.txt` lists only the retained binary and source bundles, never itself and never a held or blocked format, and the independently approved manifest stays the authority for every file.

## Final writer

The publishing job does not trust the plan it downloads. It runs the verifier from the trusted checkout, never from the downloaded candidate, against the transported plan and the downloaded bytes:

```
node "${GITHUB_WORKSPACE}/scripts/release-candidate-promotion.mjs" \
  --verify-plan promotion-plan.json --artifacts candidate \
  --expect-plan-digest "${PLAN_DIGEST}" \
  --expect-manifest-sha256 "${CANDIDATE_MANIFEST_SHA256}" \
  --expect-commit "${SOURCE_COMMIT}" --expect-version "${RELEASE_VERSION}" \
  --upload-list-out upload-list.txt
```

`verifyPlan` recomputes the plan digest, re-derives every format from the policy, re-reads each byte, and refuses a plan that smuggles a held or blocked format even when its digest matches (`plan_digest_mismatch`, `plan_manifest_digest_mismatch`, `plan_format_held`, `plan_format_blocked`, `plan_source_commit_mismatch`, `artifact_digest_mismatch`). `release-candidate-final-writer-cli-test.ts` exercises the real CLI in the checkout/download layout the workflow uses, with dummy bytes and approvals labelled TEST ONLY.

## Format allowlist

`installer` is proposed (not legally cleared); `source-archive` and `evidence` are eligible subject to their own gates, so those travel. `portable-exe` is held because its replacement mechanism is undemonstrated, and `zip` is blocked until a release-qualified assembly path and format approval exist. This is a technical gate, not a legal conclusion, and it does not weaken any existing approval requirement.

## Promotion wiring (implemented locally, unexecuted)

`community-release.yml` now has a `promote` mode that publishes a previously qualified candidate without rebuilding:

- Inputs: `candidate_run_id`, `candidate_run_attempt`, `candidate_source_commit`, `candidate_manifest_sha256`. They are refused outside `promote`, and `promote` requires `legal_clearance` and the protected `release` environment like `publish`.
- `promote-verify` (read-only: `contents: read`, `actions: read`) reads `repos/{repo}/actions/runs/{id}` and its artifact list through the authenticated API, then `scripts/release-candidate-metadata.mjs` refuses a wrong repository id or name, workflow path, run id, attempt, non-successful or non-dispatch run, wrong source commit, fork or pull-request run, missing or ambiguous artifact, expired artifact, empty artifact and malformed digest. It downloads that run's `envharbor-windows-unsigned` artifact only, and runs this verifier against `docs/release/qualification/candidates/run-<id>.json` and the reviewed manifest digest.
- `promote-publish` (the only write-scoped promote job) downloads the verified set, proves the environment protection through the API, verifies the remote tag peels to the candidate commit, rechecks `SHA256SUMS.txt` and every file name, and refuses an existing release rather than overwriting or merging assets. `--verify-tag` is kept and `--clobber` is never used.
- Only formats in `PUBLISHABLE_FORMATS` (`installer`, `source-archive`, `evidence`) are published; the blocked ZIP and the held Portable EXE stay out until their own approvals and, for the ZIP, a release-qualified assembly path exist. The upload list is written by `--upload-list-out` so the publishing job never guesses a file name, and `verifyPlan` re-derives it from the bytes actually downloaded.
- Partial-publication recovery is manual and non-destructive: a release that already exists stops the job, so an operator inspects it instead of the pipeline clobbering or rebuilding.

## BLOCKED: end-to-end promotion needs an authorized retention architecture

Live promotion is BLOCKED and this pass does not make it available. The repository is public (`ramhaidar/EnvHarbor-Community`, id 1485756000); `scripts/release-upload-admission.mjs` refuses candidate binary retention in dry-run on a public repository unconditionally, while `promote` requires a candidate artifact from the same repository and workflow. Nothing in this document relaxes that gate, sets `legal_clearance` true, creates a repository, transfers binaries or changes visibility. Validate stays build-only, dry-run stays evidence-only on the public repository under current permissions, and promote stays the sole publication mode and never rebuilds.

Preferred path after actual rights clearance for every retained format and explicit owner authorization: implement protected, reviewed candidate retention on the existing public repository, treating public artifacts as distribution. A private store is the alternative only under a separately authorized architecture with explicit trusted source identity, access controls and provenance; it is not a URL change to the current verifier. Neither path is implemented here.

What remains unproven in any case: no workflow was executed on this revision, so live GitHub behaviour (cross-run artifact download, environment protection, real API payload shape) is NOT RUN. The `release` environment still has to exist with required reviewers, and rights clearance is still absent, so the path is inert in practice.

# Candidate digest promotion

Publication must attach the exact bytes that were packaged and qualified. The current
`community-release.yml` already keeps the build artifact inside one run, so publishing does not
rebuild today; what it cannot express is "promote the bytes from this specific authorized run,
after review, without trusting the newest artifact". This document specifies the local half of
that rule and what is still missing.

Nothing here is legal advice, and a workflow boolean is not evidence of rights.

## What exists

`scripts/release-candidate-promotion.mjs` is a local verifier. It reads only the files it is
pointed at, performs no network access, uploads nothing and prints a promotion plan on success.
Tests live in `scripts/release-candidate-promotion-test.ts` (21 cases, `yarn test:release-candidate-promotion`).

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
      "portable-exe": { "approved": true, "by": "<reviewer>", "at": "<iso8601>", "reference": "<record>", "obligationDemonstrated": false }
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
7. every format is on the allowlist and has a complete approval record (`format_not_allowlisted`, `format_not_approved`);
8. the self-extracting portable stays held until its replacement obligation is demonstrated (`format_held_pending_obligation`);
9. the required set is present: installer, extractable ZIP, both corresponding-source archives and the evidence files (`required_asset_missing`);
10. the artifact directory contains exactly the manifest set, with matching sizes and SHA-256 (`artifact_missing`, `artifact_digest_mismatch`, `unexpected_file_in_artifacts`);
11. rights are cleared, the security disposition is complete with no open material advisory, the `release` environment is demonstrably protected, and the owner authorization reference exists (`rights_not_cleared`, `security_disposition_incomplete`, `environment_not_protected`, `owner_authorization_missing`).

## Use

```
node scripts/release-candidate-promotion.mjs \
  --manifest <candidate.json> --expected-manifest-sha256 <reviewed hex> \
  --artifacts <extracted artifact dir> \
  --expect-repository-id 1485756000 --expect-repository ramhaidar/EnvHarbor-Community \
  --expect-run-id <run> --expect-run-attempt <n> \
  --expect-commit <sha> --expect-version 4.21.2 --expect-checkpoint be374583a64117bd349038aa2613ef19384aa91f
```

Exit 0 prints the plan, including the manifest digest and a stable digest over the plan itself, so
the promoted set can be recorded and compared later. Exit 1 prints the reasons and changes nothing.

## Format allowlist

`installer` and `zip` are the recommended evaluation set; `source-archive` and `evidence` always
travel. `portable-exe` remains held because its replacement mechanism is undemonstrated. This is a
technical gate, not a legal conclusion.

## Promotion wiring (implemented locally, unexecuted)

`community-release.yml` now has a `promote` mode that publishes a previously qualified candidate without rebuilding:

- Inputs: `candidate_run_id`, `candidate_run_attempt`, `candidate_source_commit`, `candidate_manifest_sha256`. They are refused outside `promote`, and `promote` requires `legal_clearance` and the protected `release` environment like `publish`.
- `promote-verify` (read-only: `contents: read`, `actions: read`) reads `repos/{repo}/actions/runs/{id}` and its artifact list through the authenticated API, then `scripts/release-candidate-metadata.mjs` refuses a wrong repository id or name, workflow path, run id, attempt, non-successful or non-dispatch run, wrong source commit, fork or pull-request run, missing or ambiguous artifact, expired artifact, empty artifact and malformed digest. It downloads that run's `envharbor-windows-unsigned` artifact only, and runs this verifier against `docs/release/qualification/candidates/run-<id>.json` and the reviewed manifest digest.
- `promote-publish` (the only write-scoped promote job) downloads the verified set, proves the environment protection through the API, verifies the remote tag peels to the candidate commit, rechecks `SHA256SUMS.txt` and every file name, and refuses an existing release rather than overwriting or merging assets. `--verify-tag` is kept and `--clobber` is never used.
- Only formats in `PUBLISHABLE_FORMATS` (`installer`, `source-archive`, `evidence`) are published; the extractable ZIP and the held Portable EXE stay out until their own approvals exist. The upload list is written by `--upload-list-out` so the publishing job never guesses a file name.
- Partial-publication recovery is manual and non-destructive: a release that already exists stops the job, so an operator inspects it instead of the pipeline clobbering or rebuilding.

What remains unproven: no workflow was executed, so the live GitHub behaviour (cross-run artifact download, environment protection, real API payload shape) is NOT RUN. The `release` environment still has to exist with required reviewers, and rights clearance is still absent, so the path is inert in practice.

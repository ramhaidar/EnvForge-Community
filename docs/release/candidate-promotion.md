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

## What is not implemented

- The workflow is unchanged. Wiring the verifier into the `publish` job is a separate, authorized
  change and needs its own validation; a local edit could not be proven without running the
  workflow, which this assignment forbids.
- The planned minimal wiring: keep `guard`, `approval` and `build` exactly as they are; in `publish`,
  download the artifact by an explicitly recorded run id and attempt, run this verifier against the
  reviewed digest, and only then attach the verified files. The environment protection check, the
  remote tag check and the `--verify-tag` refusal stay in place; nothing gains permission to create
  tags or rebuild.
- No environment, reviewer, retention or repository setting was created or modified.

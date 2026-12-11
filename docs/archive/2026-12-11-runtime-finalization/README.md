# Archived runtime-finalization handoffs (2026-12-11)

These four documents were the working handoff set for finishing the community runtime before the
release-qualification records existed. They are archived, not deleted: they contain the task
history, the reproduction notes and the reasoning that produced the hardened runtime behaviour.

| File | What it was |
| --- | --- |
| `ACCEPTANCE.md` | A PASS table for S1-S8 / W1-W4 / W6-W8. It says in its own text that it is superseded by the release acceptance matrix. |
| `AGENT_PROMPT.md` | The prompt that started a continuation session, with the guardrails of that moment. |
| `PLAN.md` | The ordered task list for that session, including unchecked items. |
| `REVIEW.md` | The review of the session's results, including unresolved startup and evidence gaps. |

## Status

Superseded. The current status records are:

- `docs/release/release-acceptance-matrix.md` - the single authoritative row set.
- `docs/release/final-verdict.md` - the current verdict and open gates.
- `docs/release/known-issues.md` - the defects and limitations that still apply.

Nothing here is an instruction. Commands quoted in these files describe the tree as it was, refer
to paths that have since moved (`scripts/community-build-smoke.md` is now
`docs/development/community-build-smoke.md`), and must not be executed as current procedure.

## Unique content worth keeping

- `REVIEW.md` records that the packaged native smoke exited 1 after an owned process-tree cleanup,
  and that the underlying startup reason was never established. That is the origin of the
  packaged-GUI rows that the matrix still marks NOT RUN.
- `PLAN.md` records the ordering constraint that a build must not be attempted before the
  dependency installation wrapper is proven, which later became `scripts/install-community-deps.mjs`
  and the `deps:install` script.

Both points are already reflected in the current records; they are listed so a future reader can
tell which archived note a current limitation came from.

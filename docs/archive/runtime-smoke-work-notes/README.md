# Archived runtime smoke work notes

Two working documents from the period when the community runtime smoke path was being repaired.
They were at `docs/` root and are archived here because their task lists are closed or superseded.

| File | What it was |
| --- | --- |
| `runtime-smoke-recovery-plan.md` | A P1-ordered plan to confine smoke behaviour to a deliberate development session, with file and line references into `src/main`. |
| `verification-checklist.md` | A short checklist of runtime-smoke invariants (no unrelated process killed, one owned temporary root, immediate useful failure). |

Status: superseded. The invariants they list are now enforced by tests and scripts rather than by a
manual checklist:

- package and runtime-root isolation: `test:community-data-isolation`, `test:community-runtime-root`
- smoke runner behaviour: `test:smoke-runner-lifecycle`, `test:smoke-runtime-root`
- process ownership: `test:redis-process-ownership`, `test:service-start-diagnostics`

The file and line references inside the archived plan point at `src/main` as it was and were never
updated; do not treat them as current locations. The smoke walkthroughs themselves live in
`docs/development/community-*-smoke.md`.

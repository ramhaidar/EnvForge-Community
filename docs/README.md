# Documentation index

EnvHarbor Community is an independent fork of FlyEnv. This page is the single entry point for the
repository's written material; each route names the folder that owns that subject.

## Users

| Need | Go to |
| --- | --- |
| Install, run, move the app | [guide/installation.md](guide/installation.md), [guide/portable.md](guide/portable.md) |
| Use the interface | [guide/ui-guide.md](guide/ui-guide.md) |
| Fix a problem | [guide/troubleshooting.md](guide/troubleshooting.md) |
| Move data from an EnvForge or FlyEnv-shaped root | [guide/community-data-migration.md](guide/community-data-migration.md) |

## Contributors

| Need | Go to |
| --- | --- |
| Where a file belongs, and the rules for adding one | [development/repository-structure.md](development/repository-structure.md) |
| Fork scope, security rules, required test commands | [../CONTRIBUTING.md](../CONTRIBUTING.md) |
| Permanent agent and maintainer rules | [../AGENTS.md](../AGENTS.md) |
| How the community build is produced | [../COMMUNITY-BUILD.md](../COMMUNITY-BUILD.md) |
| Tooling groups, smoke walkthroughs | [development/](development/) |
| Which upstream FlyEnv commits are integrated, and the update procedure | [development/upstream-sync.md](development/upstream-sync.md), [development/upstream-sync.json](development/upstream-sync.json) |

## Release status and records

These paths are canonical. Scripts, tests and workflows read several of them, so they keep their
established names.

| Record | Go to |
| --- | --- |
| Current verdict and gate state | [release/final-verdict.md](release/final-verdict.md) |
| Acceptance matrix (single authoritative row set) | [release/release-acceptance-matrix.md](release/release-acceptance-matrix.md) |
| Full qualification narrative | [release/qualification/FINAL-REPORT.md](release/qualification/FINAL-REPORT.md) |
| Session ledger | [release/qualification/session-ledger.md](release/qualification/session-ledger.md) |
| Open defects and limitations | [release/known-issues.md](release/known-issues.md) |
| Gate checklist | [release/release-gates.md](release/release-gates.md) |
| Licence inventory and SBOM | [release/license-inventory.md](release/license-inventory.md), [release/sbom.spdx.json](release/sbom.spdx.json), [release/sbom-scope.md](release/sbom-scope.md) |
| Redistribution and compliance | [release/redistribution-report.md](release/redistribution-report.md), [release/libvips-compliance.md](release/libvips-compliance.md) |
| Test evidence images | [release/evidence/](release/evidence/) |

## Design and legal

| Subject | Go to |
| --- | --- |
| EnvHarbor identity, palette, asset rules | [branding/design-system.md](branding/design-system.md) |
| Editable wordmarks, banners, previews | [branding/assets/](branding/assets/), [branding/previews/](branding/previews/) |
| Which asset ships where | [legal/branding-assets.md](legal/branding-assets.md) |
| Rename and migration map | [legal/branding-migration-map.md](legal/branding-migration-map.md) |
| Redistribution and branding review | [legal/redistribution-review.md](legal/redistribution-review.md) |

## History and archives

| Material | Go to |
| --- | --- |
| Superseded runtime-finalization handoffs | [archive/2026-12-11-runtime-finalization/](archive/2026-12-11-runtime-finalization/) |
| Superseded runtime smoke work notes | [archive/runtime-smoke-work-notes/](archive/runtime-smoke-work-notes/) |
| Upstream-derived documents kept for provenance | [archive/upstream/](archive/upstream/) |
| Branding-kit provenance and its original checksum list | [branding/archive/](branding/archive/) |
| Historical plans, specs and design notes | [superpowers/](superpowers/), [plans/](plans/), [specs/](specs/) |
| Upstream technical background | [deepwiki/](deepwiki/) |
| Task records | [task/](task/) |
| Reviews, audits, QA records | [review/](review/), [audit/](audit/), [qa/](qa/) |

Archived material is history. It records what was true when it was written and it is not an
instruction, a current status, or a promise. Where an archived document conflicts with
`release/final-verdict.md` or `release/release-acceptance-matrix.md`, the release records win.

## Where new material goes

`development/repository-structure.md` holds the placement table and the rules for adding files.
Read it before creating a document, and prefer editing an existing canonical document over adding
another one.

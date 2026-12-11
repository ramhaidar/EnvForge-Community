# Repository structure

How this repository is laid out, which folder owns what, and the rules for adding a file. Read this
before creating a document, a script or an evidence folder.

The layout was reorganised on 2026-12-11. Production code, build contracts, plugin sources and the
release records were not rewritten; historical material was moved into indexed archives and root
clutter was removed or relocated.

## Top level

| Path | Owns | Notes |
| --- | --- | --- |
| `src/` | Production TypeScript: `src/main` (Electron main), `src/fork` (background process and service modules), `src/render` (Vue 3 UI), `src/shared`, `src/helper-go` | Module boundaries are contracts. Do not rename or relocate these trees. |
| `plugins/` | Plugin sources and `plugins/tests/` | Each plugin keeps its own tests. Redistribution rights for `plugins/*` are still an open gate. |
| `configs/` | Application and build configuration templates | |
| `build/` | Packaging source: `afterPack` and other hooks, `build/icons/envharbor/`, installer artwork, `build/legal/` notices | `build/legal/` is the verified native-compliance payload; it is not documentation. |
| `static/` | Runtime resources shipped with the app: templates, shell scripts, tray icons, `static/mcp/` | Changing a file here changes the shipped product. |
| `public/` | Renderer public assets served by Vite | |
| `patches/` | Patch-package patches for dependencies | Must stay byte-stable; `yarn.lock` is frozen. |
| `scripts/` | Supported tooling: build runners, validators, generators, and the `scripts/*-test.ts` suites | Flat on purpose. Grouping convention below. |
| `test/` | Test source and host fixtures (`test/*.test.ts`, `test/fixtures/`) | Source, not generated output. |
| `docs/` | All documentation and evidence | See the map below. |
| `tmp/` | Local scratch, git-ignored | Not for evidence you intend to keep. |
| `.github/` | Workflows and repository metadata | Release admission logic lives here; changing it needs owner authority. |
| `.codex/skills/` | Project skills used by agent sessions | Active discovery path; keep filenames and structure. |

Root configuration that must stay at the root because tooling resolves it there: `package.json`,
`yarn.lock`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.mjs`, `prettier.config.mjs`,
`eslint.config.mjs`, `ide.config.js`, `.editorconfig`, `.gitattributes`, `.gitignore`, `icns.sh`,
`icons.linux.sh`, `.flyenv`.

## Documentation map

| Folder | Contents |
| --- | --- |
| `docs/README.md` | Index. Start here. |
| `docs/guide/` | Current user guides: installation, portable use, UI, troubleshooting, data migration. |
| `docs/development/` | How to work on this repository: structure (this file), the community build, smoke walkthroughs, upstream contributor orientation, and the upstream sync checkpoint (`upstream-sync.json`) with its procedure (`upstream-sync.md`). |
| `docs/branding/` | Design sources: `design-system.md`, `assets/`, `previews/`, `kit-readme.md`, and `archive/` for kit provenance. |
| `docs/legal/` | Rights, licence and branding evidence. |
| `docs/release/` | Canonical release records: verdict, acceptance matrix, gates, known issues, licence inventory, SBOM, compliance reports. |
| `docs/release/qualification/` | Qualification narrative, session ledger, per-topic evidence records. |
| `docs/release/evidence/` | Test evidence images, grouped by honest label (`historical-envforge/` currently). |
| `docs/archive/` | Superseded handoffs, work notes and upstream-derived documents, each with an index. |
| `docs/superpowers/`, `docs/plans/`, `docs/specs/`, `docs/task/`, `docs/review/`, `docs/audit/`, `docs/qa/`, `docs/deepwiki/`, `docs/skills/` | Historical plans, specs, reviews, audits and upstream background. History, not instructions. |

Canonical release paths that scripts, tests or workflows read. Do not move, rename or consolidate
these: `docs/release/final-verdict.md`, `docs/release/release-acceptance-matrix.md`,
`docs/release/known-issues.md`, `docs/release/release-gates.md`,
`docs/release/license-inventory.md`, `docs/release/sbom.spdx.json`,
`docs/release/qualification/FINAL-REPORT.md`, `docs/release/qualification/session-ledger.md`.

## Rules for adding files

1. **Edit before you add.** A subject has one current document. Improve the existing canonical file
   instead of creating `FINAL`, `NEW`, `FIXED`, `PLAN`, `REVIEW`, `PROMPT`, `README2` or a
   date-stamped handoff at the root.
2. **One purpose, one owner, one location.** Every new file must answer: what it is for, who reads
   it, where it canonically lives, and how long it should survive. If you cannot answer, it belongs
   in `tmp/` or nowhere.
3. **The root is for product and tooling contracts, not documents.** A new root file needs a stated
   reason and an update to this guide. `yarn check:repo-layout` fails on an unapproved root entry.
4. **Placement.**
   - lasting guides: `docs/guide/` or `docs/development/`
   - design sources: `docs/branding/`
   - rights and licence records: `docs/legal/`
   - release and qualification records: `docs/release/` (canonical names above)
   - superseded material: `docs/archive/<topic>/` with a `README.md` index
   - tests: next to the owning suite (`scripts/*-test.ts`, `plugins/tests/`, `test/`)
   - generated output, logs, exports, screenshots you are drafting: `tmp/` (git-ignored)
5. **Naming.** New documentation and tooling use kebab-case. `YYYY-MM-DD` prefixes are for historical
   evidence only, and only when the date is actually known. Existing public names and case-sensitive
   contracts are kept as they are; `package.json` script names are a public interface.
6. **No placeholder directories** and no blanket `.gitkeep`. An empty folder is not a plan.
7. **No duplicate status reports.** If a limitation changes, edit the record that already states it
   (matrix row, known-issues entry, verdict) instead of writing a new document that restates it.
8. **Evidence, not decoration.** A screenshot or log cited as evidence is labelled with the candidate
   and date it came from, and lives under `docs/release/evidence/` or with the candidate artifacts
   outside the repository. Old branding stays old: never present an EnvForge image as EnvHarbor.
9. **Nothing sensitive is committed.** No credentials, tokens, private keys, DPAPI dumps, user data or
   machine-specific paths. `.pig/` and `.superpowers/` are tracked metadata, not a place for secrets.

## Moving a file

1. Check who reads it: `rg -n '<path>'` across Markdown, HTML, package scripts, workflows, shell and
   `new URL(...)`/`resolve(...)`/`readFile(...)` call sites.
2. Verify content identity (`git mv` keeps the blob; `cmp` for copies).
3. Update active consumers in the same change; leave historical quotes alone.
4. Validate from the repository root: `yarn check:repo-layout`, then the suites that read the path.
5. If a move cannot be proven safe, revert that move only and record the exception here.

## Scripts and tests convention

`scripts/` stays flat for this pass because package scripts, subprocesses and source-assertion tests
name the files directly. Going forward:

- New tooling goes under `scripts/<domain>/` only when it is self-contained and its entrypoint is
  registered in `package.json`; otherwise it belongs beside the existing coherent module.
- Shared helpers go in `scripts/lib/`.
- New tests belong next to the established suite for their subject, or in `test/<domain>/` when they
  are host-level. There is no second parallel `tests/` tree.
- Every new runnable script is registered as a `package.json` script and listed in the relevant
  `docs/development/` page.

## Local checks

| Command | Purpose |
| --- | --- |
| `corepack yarn check:repo-layout` | Read-only layout check: unapproved root entries, banned residual folders, missing canonical records. Never deletes or fixes anything. |
| `corepack yarn test:repo-layout` | Fixture tests for that checker. |
| `corepack yarn check:upstream-sync [--verify-git] [--require-tag v<version>]` | Read-only validation of the upstream provenance record; `--verify-git` adds local object and ancestry proof. |
| `corepack yarn test:upstream-sync` | Fixture tests for that validator. |
| `corepack yarn test:community` | The main local regression set for community behaviour and records. |
| `git diff --check` | Whitespace and conflict-marker check. |

## What not to do

- Do not rename `src/main`, `src/fork`, `src/render`, `plugins/`, `build/`, `static/` or the resource
  paths the app resolves at runtime.
- Do not move or rewrite the canonical release records, the SBOM, the licence inventory or the
  compliance manifests to make the tree look tidier.
- Do not reorganise 150 script files or production source for aesthetics.
- Do not delete a historical file, a screenshot or an evidence image because it is old.
- Do not use `git clean`, `git reset --hard`, recursive wildcard deletes or cache purges to tidy up.

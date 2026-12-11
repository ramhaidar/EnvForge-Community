# K1 License & Provenance Evidence — EnvForge Community 4.21.1

Date: 2026-12-08  
Status: **BLOCKED** (metadata discrepancy remains unresolved pending owner/upstream clarification; files untouched).

## 1. Primary Evidence Table

| Evidence ID | Component / Scope | Source URL and Immutable Revision | Exact Observed Declaration | Date | What It Establishes | What It Does Not Establish |
|---|---|---|---|---|---|---|
| K1-E1 | Upstream root `LICENSE` | `https://github.com/xpf0000/FlyEnv/blob/master/LICENSE` (commit `c82bcf90875a56f3ebbe15b4036568a69f94cb57`, SHA `1385f85edd4cf6bf101676f226cb00292c2724a7`) | `BSD 3-Clause License`, `Copyright (c) 2023, 徐鹏飞 (Pengfei Xu)` | 2025-04-23 (originally created 2023-02-22 in `524cc31a`) | Upstream explicitly grants source and binary redistribution with or without modification under BSD-3-Clause conditions (retain notice/conditions/disclaimer; no endorsement). | Does not explain why `package.json` still says `"MIT"`. |
| K1-E2 | Upstream GitHub API license metadata | `https://api.github.com/repos/xpf0000/FlyEnv` & `/license` | `"spdx_id": "BSD-3-Clause"`, `"name": "BSD 3-Clause \"New\" or \"Revised\" License"` | 2026-12-08 (observed) | GitHub's primary repository license detection recognizes `LICENSE` as `BSD-3-Clause`. | Does not override per-file or `package.json` metadata. |
| K1-E3 | Upstream `package.json` `"license"` field | `upstream/master:package.json` (and `557f417f520d6f4dd2ac59aa9e6d4f02a524dccd`) | `"license": "MIT"` | 2020-04-19 (first commit, never updated when `LICENSE` was added in 2023-02-22) | `"MIT"` in `package.json` dates from the initial 2020 commit before `LICENSE` was created in 2023. | Does not prove whether upstream intended MIT or simply forgot to update `package.json`. |
| K1-E4 | Fork `AGENTS.md` | `D:\GitHub\FlyEnv\AGENTS.md` | `- **License**: MIT` | Inherited from upstream | Secondary AI-agent documentation repeating `package.json`'s stale MIT label. | Not a legal grant. |
| K1-E5 | Fork `LICENSE` & `README.md` | `b430b41d5f141423397ef9ee3b652d70e85d6bfa` | `LICENSE` = BSD-3-Clause (`Copyright (c) 2023, 徐鹏飞 (Pengfei Xu)`); `README.md` explicitly discloses the `LICENSE` vs `package.json` inconsistency. | 2026-12-08 | Fork preserved upstream `LICENSE` verbatim and documented the conflict honestly. | Does not resolve the conflict. |
| K1-E6 | Fork new contributions & branding | `build/icons/envforge/*`, `scripts/community-*.ts`, `docs/legal/branding-assets.md` | Original work created for this fork; `package.json` `copyright` attributes both EnvForge Community contributors (2026) and FlyEnv / Pengfei Xu (2023). | 2026-12-07..08 | Fork-authored code/assets are controlled by the fork owner and can be licensed consistently once K1 is settled. | Does not govern upstream-authored files. |
| K1-E7 | Go helper (`src/helper-go`) | `src/helper-go/go.mod`, `flyenv-helper-windows-amd64-v1.exe` | No separate `LICENSE` file in `src/helper-go/`; inherits repo license. Uses `github.com/Microsoft/go-winio v0.6.2` (MIT) and `golang.org/x/sys v0.10.0` (BSD-3-Clause). | 2026-12-08 | Go helper dependencies are permissive (MIT, BSD-3-Clause); helper's own source inherits the repo license question. | Does not settle repo license. |
| K1-E8 | Subdirectory `LICENSE` files | Repo scan excluding `node_modules`, `dist`, `release-community` | No other `LICENSE` files found in `src/` or `plugins/`. | 2026-12-08 | No hidden copyleft/proprietary `LICENSE` files in tracked source subtrees; `plugins/` lacks per-plugin license files. | Does not establish rights for `plugins/` third-party assets/code. |

## 2. Plausible Interpretations & Assessment

1. **Interpretation A (Strongly supported by Git history): BSD-3-Clause is the intended upstream license; `package.json: "MIT"` is stale.**
   - *Supporting evidence*: `package.json` `"license": "MIT"` was written in the very first commit (`557f417f`, 2020-04-19) when no `LICENSE` file existed. When the author (`徐鹏飞`) explicitly created `LICENSE` on 2023-02-22 (`524cc31a`), they chose `BSD 3-Clause License`. GitHub's API reports `BSD-3-Clause`, and `README.md` uses BSD-3-Clause.
   - *Contrary evidence*: `package.json` and `AGENTS.md` were never updated from `MIT` to `BSD-3-Clause` upstream.
2. **Interpretation B: Dual-licensed (MIT OR BSD-3-Clause).**
   - *Supporting evidence*: Both strings appear in the repo.
   - *Contrary evidence*: No document or commit states dual licensing; standard practice treats `LICENSE` as authoritative and `package.json` as stale metadata.

## 3. Recommendation & Proposed Non-Applied Change

- **Can BSD-3-Clause be relied on?** On the available primary evidence (`524cc31a`, `c82bcf90`, GitHub API), the upstream author explicitly granted source and binary redistribution under **BSD 3-Clause** (provided notice, conditions, disclaimer, and non-endorsement are respected — which EnvForge Community already satisfies). However, because `package.json` still declares `"MIT"`, the fork should **not** silently alter `package.json.license` without either owner authorization (accepting `BSD-3-Clause` as authoritative and aligning `package.json`) or upstream confirmation.
- **Proposed non-applied diff** (only if owner/upstream confirms BSD-3-Clause):
  - `package.json`: `"license": "BSD-3-Clause"`
  - `AGENTS.md`: `- **License**: BSD-3-Clause`
  - Keep `LICENSE` unchanged (`BSD 3-Clause License`, `Copyright (c) 2023, 徐鹏飞 (Pengfei Xu)`).

## 4. Draft Neutral Message to Upstream (DO NOT SEND WITHOUT OWNER ACTION)

> Subject: Clarification on repository license metadata (`LICENSE` BSD-3-Clause vs `package.json` MIT)
>
> Hello Pengfei Xu,
>
> In `xpf0000/FlyEnv` (observed at commit `133368e290f945c35d6464f17880f66890f91920`), the root `LICENSE` file specifies **BSD 3-Clause** (`Copyright (c) 2023, 徐鹏飞 (Pengfei Xu)`), while `package.json` declares `"license": "MIT"`.
>
> Could you please confirm whether BSD 3-Clause is the intended license for modified source and independently compiled binary redistributions of the open-source codebase, and whether `package.json` `"MIT"` is simply historical metadata?
>
> Thank you!

## 5. Scope determination — what each declaration actually covers (2026-12-09)

The question is not which label is nicer; it is what each artefact on disk can be read as granting. Observed on the current tree:

| Declaration | Where it lives | Files it can plausibly bind | Grant it actually makes |
|---|---|---|---|
| `BSD 3-Clause License`, `Copyright (c) 2023, 徐鹏飞` | root `LICENSE` only, unchanged since `c82bcf90` | Conventionally the whole repository as the author distributed it, except where a file or subtree carries its own notice | Source and binary redistribution, with or without modification, if notice, conditions and disclaimer are retained and no endorsement is implied |
| `"license": "MIT"` | `package.json` line 114 only | Nothing by itself: package metadata is a claim about the package, not a licence text | No grant on its own. No `MIT` licence text exists in the tree, so a redistributor relying on it cannot reproduce the terms they would have to ship |
| `- **License**: MIT` | `AGENTS.md` | Repository documentation for AI agents | None. It is a restatement of the stale metadata |
| Fork-authored files | `build/icons/envforge/*`, `scripts/community-*`, these documents | Fork's own work | Controlled by the fork owner; can be licensed consistently once K1 is settled |

No file in `src/`, `plugins/` or `scripts/` carries an `SPDX-License-Identifier` header (searched, zero hits), and no subtree has its own `LICENSE` (K1-E8). So there is exactly one operative licence text in the tree, and it says BSD-3-Clause.

**Determination, stated at the confidence the evidence supports.** On the primary evidence, modified source and compiled binaries from this repository may be redistributed under **BSD-3-Clause** with the notice retained, and the `MIT` string is metadata the author never updated — the history is unambiguous about that (MIT written in 2020 with no `LICENSE` file present; BSD-3 chosen by the author in 2023). What the evidence cannot do is bind the author to that reading without their word, because a redistributor who relies on BSD-3 while the author says MIT has no better position either way: both are permissive, both require attribution, and neither permits removing the copyright notice. The difference that remains is which notice a downstream recipient is entitled to receive.

Two ways to settle it, both non-destructive: obtain the author's confirmation with §4's message, or record an owner decision that accepts BSD-3 as authoritative while leaving `package.json` untouched. Aligning `package.json` to `BSD-3-Clause` would be a declaration change that makes the tree self-consistent and is **not** applied here; it is not needed to make the acceptance matrix pass, and doing it silently is exactly the failure mode this gate exists to prevent.

**Message readiness.** §4's message is written but has one stale detail: it quotes `133368e2` as the observed commit. Before sending, replace that with the current upstream head and confirm the author's address through the repository, not through guesswork. Sending it is an owner action.

## 6. Resolution — owner decision applied (2026-12-11)

The owner ruled for Interpretation A and authorised the change recorded in §3: BSD-3-Clause is authoritative, and the fork aligns its own metadata with it. Applied on 2026-12-11, in the working tree only (no commit, push or tag):

| File | Before | After |
|---|---|---|
| `package.json` | `"license": "MIT"` | `"license": "BSD-3-Clause"` |
| `AGENTS.md` | `- **License**: MIT` | `- **License**: BSD-3-Clause` |
| `LICENSE` | `BSD 3-Clause License`, `Copyright (c) 2023, 徐鹏飞 (Pengfei Xu)` | unchanged |
| `scripts/generate-sbom.ts` | project package `NOASSERTION` with a disagreement comment | `licenseDeclared`/`licenseConcluded` `BSD-3-Clause` |
| `docs/release/sbom.spdx.json`, `docs/release/license-inventory.md` | regenerated | project package `BSD-3-Clause`; `EnvForge` identifiers replaced by `EnvHarbor` |
| `scripts/community-branding-test.ts` | asserts `MIT` | asserts `BSD-3-Clause` |

What this closes is the contradiction between three files. What it does not close: no legal opinion was obtained, the upstream copyright holder was not contacted, and name/artwork rights, plugin and native redistribution (K2) and the LGPL position stay open. `LEGAL_CLEARANCE` is still false and publication remains blocked.


# K2 — Distribution formats and their compliance obligations

Date: 2026-12-09. Investigation and scoped proposals. **No permission is granted by this document**, nothing was deleted, no attribution was removed, and no file in the repository or in any candidate was changed.

## 1. What actually ships in the seventeenth candidate

| Component | Licence position | Evidence in the artifact |
|---|---|---|
| `libvips-42.dll`, `libvips-cpp-8.18.7.dll` | LGPL-2.1-or-later (dynamic linking) | present in `app.asar.unpacked/node_modules/@img/sharp-win32-x64/lib/` |
| sharp (`sharp-win32-x64-0.35.5.node`) | Apache-2.0 | `Apache-2.0-sharp-win32-x64.txt` |
| glib, pango, cairo, fribidi, rsvg, heif, exif, plus 20+ transitive libraries | per-library (LGPL, MIT, BSD, MPL pieces) | 32 notice files under `resources/legal/licenses/notices/`, 5 licence texts, `COMPLIANCE-MANIFEST.json` with a SHA-256 per file, and the upstream `sharp-libvips-THIRD-PARTY-NOTICES.md` with its own recorded hash |
| librsvg Rust crates (357) | MPL-2.0 / MIT / Apache-2.0 mix | `Cargo.lock` + `rust-vendor/` inside the native-source archive |
| Electron 39.8.10 | MIT | upstream notices |
| node-pty, `@xpf0000/node-window-manager` | MIT | `THIRD_PARTY_NOTICES.md` |
| Go helper (`flyenv-helper-windows-amd64-v1.exe`) | no separate `LICENSE` in `src/helper-go/`; `go-winio` MIT and `golang.org/x/sys` BSD-3-Clause | `helper-go-winio.txt`, `helper-go-x-sys.txt` |
| `plugins/*` | **no licence declared in any subtree** | none, and the subtree is public source |

## 2. Format-by-format verdict

The LGPL obligation that decides most of this is not "ship the source"; it is that a recipient must be able to **replace the library and keep using the program**. Corresponding source is the companion requirement, not a substitute.

| Format | Notices | Corresponding source | Library replacement | Verdict |
|---|---|---|---|---|
| **NSIS installed build** | satisfiable — files land in a writable install directory | satisfies, source archives ship beside the installer | satisfies: the user can drop a rebuilt `libvips-42.dll` into the install directory and relaunch | **The one format whose obligations are fully satisfiable as currently built** |
| **Portable self-extractor** | satisfiable | satisfies | **partially**: observed 2026-12-09, the EXE re-extracts to `%TEMP%\EnvForge-Community-Portable-4.21.1\` on every launch, so a swapped DLL survives only the session that replaced it, and the extraction directory is rebuilt from the EXE | Acceptable as a convenience artifact, but it is **not** by itself a clean answer to the replacement obligation. Documenting the extraction path and stating that replacement requires either the installed build or repacking the portable is the honest position |
| **Extractable ZIP** | satisfiable | satisfies | satisfies fully: a plain directory tree the user owns, with no self-extractor to overwrite swaps | **Preferred distribution format for the compliance story.** Not yet produced or verified; the workflows build NSIS + portable only, and producing a ZIP is a packaging decision, not a compliance defect |

## 3. The plugins question, separated from the binary question

Excluding `plugins/*` from a binary artifact does not remove the exposure. The repository is public, so the plugin source is already distributed — distribution happens at `git push`, not at release. Two consequences:

1. `plugins/*` needs its own rights determination regardless of what ships in the EXE. Nothing in the repository states a licence for those subtrees; `THIRD_PARTY_NOTICES.md` does not cover them.
2. A remediation plan that consists only of "exclude plugins from the installer" would leave the larger exposure untouched.

## 4. Scoped corrections supported by evidence (proposed, not applied)

| Correction | Supported by | Risk if applied without owner sign-off |
|---|---|---|
| Record the portable extraction path and the replacement procedure in the shipped `known-issues.md` / release notes | observed `%TEMP%` extraction this session | none technical; it publishes where the app extracts |
| Declare a licence for `plugins/*` (fork-authored subtrees) or remove them from the public tree | no licence found in any subtree; `LICENSE` covers the repo root | **requires owner decision** — declaring a licence the owner does not hold is exactly what must not happen |
| Add a `LICENSE`/`NOTICE` line for the Go helper inside `src/helper-go/` | existing `go.mod` dependencies are known permissive | small, but it is a rights declaration |
| Produce a ZIP artefact in the release workflow | format analysis above; existing build path | new packaging surface, needs a build and a validator run |
| Add SPDX identifiers to fork-authored files | zero SPDX headers today | mass edit; no compliance gain while K1 is unsettled |

## 5. What remains a decision, not an investigation

K1 (which declaration governs), the `plugins/*` rights position, and whether the LGPL replacement answer is "installed build or repacked portable" or "ship a ZIP". Everything else in K2 is now specified well enough to act on once those three are answered.

## 6. ZIP assembler — inspected 2026-12-09, no CLI exists (superseded later that day)

**Current state, 2026-12-09T14:00Z.** A CLI now exists and the ZIP has been produced. `scripts/assemble-community-zip.ts` is exposed as `assemble:community-zip` in `package.json`, uses `scripts/lib/zip-safety.ts` for entry checks and `listZipEntriesVerbose` from `scripts/lib/archive-tool.ts` for the listing, and is covered by `test:community-zip` (23/23, exit 0). The artifact is `EnvForge-Community-4.21.1-win64-portable.zip`, 211,305,724 B, SHA-256 `cbdd992799c133137a34b09e08afb5861c483757fb1dc9cba4ed663c9f282fa0`, produced from the eighteenth candidate with `SHA256SUMS.txt` (5 entries) and `PROVENANCE.txt`, both verified by an independent `sha256sum -c`. Extraction, launch and data-root behaviour were measured in Windows Sandbox: 305 files extracted with all licence texts, the executable hash matches the host, and the data root moves next to the executable only under `PORTABLE_EXECUTABLE_DIR`. The text below is kept as the state it recorded before that work.

`scripts/community-zip-distribution.ts` exports `DEFAULT_UNPACKED_DIR`, `zipArtifactName`, `assembleZipDistribution`, `validateZipDistribution`, `zipRequirements` and `ZIP_PUBLICATION_LIMITS`. **There is no CLI entry point**: `package.json` `test:community-zip` runs `scripts/community-zip-distribution-test.ts`, not the assembler. So a ZIP cannot be produced by a documented command today, and both "the ZIP feature is missing" and "a ZIP command exists" would be wrong.

Exact plan, not executed, for a future grant: add a small runner under `scripts/` (a tooling addition, not a recompile) that calls `assembleZipDistribution` against a verified disposable copy of the seventeenth `win-unpacked` and then `validateZipDistribution`, so no frozen artifact is touched. Verify from the resulting archive: no traversal or absolute members; `LICENSE`, `THIRD_PARTY_NOTICES.md` and the notices tree present; extraction into an empty directory succeeds; the extracted `EnvForge.exe` starts; the extracted tree keeps its data root beside the executable (a ZIP is not inherently portable — that is application behaviour, not archive layout); and `libvips-42.dll` can be replaced by a compatible independently obtained build with the app still starting, which is the only form that demonstrates the LGPL replacement path. Removing and restoring the identical DLL proves the loader, not compliance, and no blanket LGPL claim follows from it.

# EnvHarbor Community — branding and migration kit

**Your stack. Your harbor.**

This kit contains a new community-only identity for the FlyEnv-derived project previously called EnvForge Community. It reproduces the proposed harbor-shaped H and two water chevrons in editable SVG, plus production-format raster assets. It is a branding handoff, not a modified full repository or a release candidate.

## How to use

1. Extract the whole kit outside the project checkout, e.g. `D:\Mise\EnvHarbor-Branding-Kit`.
2. Open `preview/brand-board.png` for the visual design; `DESIGN.md` explains use and palette.
3. Give `PROMPT.md` to the implementation agent and tell it where this kit is extracted. It should verify `SHA256SUMS.txt`, inspect the current project, and copy only `project-overlay/` files into the corresponding new project paths. The prompt includes precise integration, migration, and test requirements. Do not copy over the entire repository or old build directories.
4. The agent must keep build 21 intact and request separate approval for the first branded packaging build (build 22). No publication or remote rename is granted.

## Contents

| Directory/file | Purpose |
|---|---|
| `project-overlay/build/icons/envharbor/` | Editable normal/active SVG, eight PNG icon sizes, seven-frame ICO, NSIS 24-bit BMP graphics and SVG masters |
| `project-overlay/static/envharbor/` | Normal and active 32/64 px tray images |
| `project-overlay/src/render/assets/` | 256 px About icon |
| `design/` | Light/dark wordmarks, color and monochrome symbols, repository banner, CSS design tokens |
| `preview/` | Brand board and enlarged installer graphics |
| `PROMPT.md` | Full agent rebrand/migration specification |
| `DESIGN.md` | Design rules and usage |
| `SHA256SUMS.txt` | SHA-256 of all kit files except the manifest itself |

All original FlyEnv and EnvForge project files remain unmodified by this kit. It contains no original project source, binaries, credentials, font files or third-party logos. The icon is original vector geometry adapted from the chosen in-conversation concept. Raster exports have been inspected, and ICO frame bytes and BMP dimensions/depth have been validated. Windows shell/NSIS integration has not been executed here; that is an acceptance task for the agent. The original design uses editable text and generic system font references; raster regeneration on other systems may vary in typography. The supplied PNG/ICO/BMP files are the ready-to-use exports.

Name clearance: an exact-name web screening returned no results in this session; it is not a trademark search or a guarantee of availability. Similar Harbor software names exist. Obtain appropriate name/rights clearance before public distribution. The proposed GitHub repository and app ID are design targets, not claims of registered or reserved identities. The project licence question is settled at the metadata level (`LICENSE`, `package.json` and `AGENTS.md` all declare BSD-3-Clause since the owner decision of 2026-12-11); native/plugin rights, a legal opinion on scope, and release gates remain unresolved. Do not invent licence declarations for existing third-party code.

# K2 Distribution Evidence — Source, Binary, and Runtime Boundaries

Date: 2026-12-08  
Status: **BLOCKED** (K1 repo license ambiguity, `plugins/` source licensing, and libvips LGPL-3.0/notice/portable-replacement gaps).

## 1. Boundary 1 — Public Source Repository (`ramhaidar/EnvForge-Community`)

| Component | Scope | License / Provenance Evidence | Status | Required Action |
|---|---|---|---|---|
| Upstream FlyEnv source | Repository | `LICENSE` (BSD-3-Clause) vs `package.json` (`MIT`) | **BLOCKED (K1)** | Owner/upstream resolves BSD-3-Clause vs MIT. |
| Fork-authored source & branding | Repository | Original code/assets (`docs/legal/branding-assets.md`) | **BLOCKED (K1)** | Follows K1 resolution. |
| `plugins/` source subtrees (`ai-memory`, `command-shortcuts`, `dameng`, `frp-shared`, `frpc`, `frps`, `kafka`, `llamacpp`, `mariadb-cluster`, `mssql`, `mysql-cluster`, `ntp-server`, `opensearch`, `samwaf`, `tests`) | **Public source repository** | No `LICENSE` files found inside `plugins/*`; `plugins/registry.json` has no per-plugin license field. Even though excluded from binaries, **they are redistributed in a public source repository**. | **BLOCKED** | Audit per-plugin authorship/assets in `plugins/*`, add explicit license headers/files, or remove/exclude un-cleared plugin subtrees from the public source branch. |
| `src/helper-go` source | Repository | No separate `LICENSE`; `go.mod` uses `github.com/Microsoft/go-winio v0.6.2` (MIT) and `golang.org/x/sys v0.10.0` (BSD-3-Clause). | **BLOCKED (K1)** | Follows K1 resolution. |

## 2. Boundary 2 — Binary Distribution (`Setup-4.21.1.exe` & `Portable-4.21.1.exe`)

| Component | How Shipped | License & Notice Evidence | Status | Blocks Which Distribution |
|---|---|---|---|---|
| Electron 39.8.10 + Chromium | Bundled by electron-builder | `LICENSE.electron.txt` (MIT) + `LICENSES.chromium.html` present beside `EnvForge.exe` | **CLEARED** | — |
| `elevate.exe` | electron-builder helper | MIT; noted in `THIRD_PARTY_NOTICES.md` | **CLEARED** | — |
| npm production dependencies (513 packages) | Inside `app.asar` | `docs/release/license-inventory.md` + `sbom.spdx.json` (437 MIT, 28 ISC, 16 Apache-2.0, 13 BSD-2, 4 BSD-3, 15 others; `node-rsa` excluded) | **CLEARED** (permissive + MPL-2.0/LGPL-3.0 `@ltd/j-toml` noted) | — |
| Sharp (`sharp` + `@img/sharp-win32-x64` 0.35.5) | `app.asar.unpacked` | Apache-2.0 (`Apache-2.0-sharp-win32-x64.txt` shipped) | **CLEARED** | — |
| `libvips-42.dll` + `libvips-cpp-8.18.7.dll` + 28 `versions.json` libraries | `app.asar.unpacked` | `libimagequant` 2.4.1 is **BSD-2-Clause**; `libheif` disables `libde265`/`x265`; `LGPL-3.0.txt` and `sharp-libvips/THIRD-PARTY-NOTICES.md` missing from `resources/legal/`; `Portable.exe` single-file wrapper hinders DLL replacement | **BLOCKED** | Setup & Portable binaries |
| `flyenv-helper-windows-amd64-v1.exe` | `resources/helper/` | Built from `src/helper-go` (`go1.27.4`, `go-winio` MIT, `x/sys` BSD-3-Clause); inherits K1 | **BLOCKED (K1)** | Setup & Portable binaries |
| `plugins/*` | **Not shipped** | Verified absent from `app.asar` and `win-unpacked` | **NOT REDISTRIBUTED IN BINARIES** | — |
| Official FlyEnv paid/update artifacts | **Not shipped** | `resources/app-update.yml` removed; no RSA private key | **CLEARED** | — |

## 3. Boundary 3 — Software Obtained at Runtime

- Service runtimes (PHP, Nginx, Apache, Caddy, MySQL, MariaDB, PostgreSQL, MongoDB, Redis, Node, Python, Go, etc.) and community/official plugins are **downloaded at runtime** by user action from third-party/upstream origins. They are **not** redistributed by EnvForge Community.

## 4. Required Legal Decisions (Owner)

1. **K1**: Resolve `LICENSE` (BSD-3-Clause) vs `package.json` (`MIT`) — blocks source repo, `flyenv-helper`, and all binaries.
2. **K2-Plugins**: Audit/clear or exclude `plugins/*` from the public source repository — blocks public source repo.
3. **K2-libvips**: Authorize future packaging delta to add `LGPL-3.0.txt` + `sharp-libvips/THIRD-PARTY-NOTICES.md` + complete MXE LGPL corresponding source tarballs, and decide portable distribution format (extracted ZIP vs self-extracting exe) — blocks binary distribution.

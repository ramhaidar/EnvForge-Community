# EnvHarbor Community

A free, independent, Docker-optional development environment for Windows 11 x64.
EnvHarbor Community is a fork of FlyEnv built for people who want the same local-stack
tooling without an activation code. It is not affiliated with, endorsed by, or
sponsored by the FlyEnv project.

> This repository has not been published yet. No project URL, support channel, or
> release feed is advertised here because none exists; inventing one would be worse
> than saying so.

## What it does

EnvHarbor Community installs and runs local development services and versions
alongside each other, with a desktop UI:

- Web servers: Nginx, Apache, Caddy, FrankenPHP
- Languages and runtimes: PHP, Node.js, Python, Go, Java, Ruby, Rust, .NET, Bun, Zig
- Databases: MySQL, MariaDB, PostgreSQL, MongoDB, Redis (native, no Docker required)
- AI coding CLIs, code library, cron jobs, Cloudflare tunnels, startup groups
- Local sites with host entries and certificates
- Image compression, screenshots, Ollama chat

Docker is optional. Nothing in the app requires it.

## What is different from upstream

| Area | EnvHarbor Community | Official FlyEnv |
| --- | --- | --- |
| Activation | No activation code, no trial, no count limits for local features | Licence required for parts of the paid surface |
| Plugin sources | Community registries install without a FlyEnv licence | Official catalogue authorisation |
| Update feed | None. The app never checks for updates | Upstream release feed |
| Branding | Original EnvHarbor identity | FlyEnv identity |

Local features are always enabled: `src/shared/community-edition-policy.ts` returns
`true` for every community feature and ignores licence state by design.

## Install

Two Windows x64 artifacts are produced from this repository:

- `EnvHarbor-Community-Setup-<version>.exe` — NSIS installer
- `EnvHarbor-Community-Portable-<version>.exe` — portable executable; all data stays
  beside the executable in `EnvHarbor-Community-Data/`

See [docs/guide/installation.md](docs/guide/installation.md) and
[docs/guide/portable.md](docs/guide/portable.md).

The artifacts are **not code-signed**. Windows SmartScreen will warn about an
unknown publisher. Published SHA-256 checksums let you verify that a download is the
file that was built; they do not authenticate a publisher the way a signature does.
Do not disable Windows security features to get past the warning.

## Build from source

Requirements: Windows 11 x64, Node.js 24, Go 1.24.5+ on `PATH` (the script checks and
fails early if it is missing), yarn, and Visual Studio Build Tools with the C++ workload
plus a Windows 10/11 SDK (the install wrapper detects them and sets the native linker input), and the
Spectre-mitigated MSVC libraries that `node-pty` requires (the wrapper names the missing component).

```bash
yarn deps:install           # frozen-lockfile install + WindowsApp.lib for native addons
yarn build:win:community   # private binary build: helper, app, installer, portable EXE, libvips source only
```

`run-community-build.mjs` builds the Go helper (`go-winres`, `build-win.ps1`), runs the
helper version-sync check, then packs with `electron-builder` using
`configs/electron-builder.win.community.ts`.

The binary-only command is **not** a complete release candidate. For release qualification,
use an isolated Windows x64 checkout with Node.js 24, Go, Corepack/Yarn, `rustup`,
curl, Windows system tar and internet access to the pinned source origins and Cargo registry:

```bash
yarn test:community
yarn test:plugin-policy
yarn test:community-release-artifacts
yarn sbom
yarn build:win:community:release
```

The same full-release command is used by Community Release CI. It refuses a non-empty
`release-community/`, provisions and verifies the nine pinned native archives in a fresh
per-run cache, captures the reviewed locked Rust crate graph, prepares the native source
bundle, builds both executables and the libvips source bundle, and runs strict validation.
Use `yarn build:win:community:release --prepare-only` to exercise the source preparation
path without creating or changing a binary candidate. Neither command authorizes publication.
The previously used Rust capture toolchain, 1.100.1, is pinned for consistency; its availability
and actual clean-runner execution must be verified in qualification.

`release-community/` is gitignored; build artifacts are never committed.

## Tests

```bash
yarn test:community        # edition policy, branding, isolation, data paths
yarn test:plugin-policy    # plugin provenance, redirects, archive admission
yarn test:envharbor-icons # regenerate the icon ladder from the vectors (`test:envforge-icons` still works)
```

`docs/release/release-acceptance-matrix.md` is the authoritative record of what is
verified, what is not run, and what is blocked.

## Licence

Source: see [LICENSE](LICENSE) (BSD 3-Clause, upstream copyright retained).
**The repository licence is currently inconsistent**: `package.json` declares MIT
while `LICENSE` is BSD 3-Clause. That is an open owner decision, recorded in
[docs/release/license-inventory.md](docs/release/license-inventory.md). Third-party
components and their notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

"EnvHarbor" is a provisional project name. No trademark clearance is claimed.

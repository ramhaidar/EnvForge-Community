# Portable Relocation — Managed Services

Question: after the EnvForge portable executable is moved to a different directory,
does the app keep working, and does it rewrite paths the user owns?

## What was executed

| Check | Result |
| --- | --- |
| Portable instance `A` launched from `D:\tmp\envforge-proxy\A` | created its data root `EnvForge-Community-Data` **beside its own exe**, never in `%APPDATA%` |
| Portable instance `B` launched from `D:\tmp\envforge-proxy\B dengan spasi\Copy – Uji` (spaces + en dash in the path) | created its own `EnvForge-Community-Data` beside its own exe |
| Both instances running concurrently | coexist; 23 Electron processes total, each set rooted in its own directory; no shared userData |
| Cross-reading of data roots | none observed: neither instance created files in the other's folder |
| `redis-config-relocation-test.ts` | pass |

Root resolution is `PORTABLE_EXECUTABLE_DIR` → data root beside the exe
(`src/shared/community-data-path.ts:59-75`, `:273-275`), so relocation of the
folder is the supported model. Nothing writes into `%APPDATA%` when the portable
build runs.

## Redis (the only service with explicit relocation logic)

`src/fork/module/Redis/RedisConfigRelocation.ts` keeps a metadata record of the
managed paths and reconciles the config when the root changes.
Inbound call graph (`cbm_trace_path`):

- `Redis._initConf` (depth 1)
- `Redis.initConf` (depth 2)
- `Redis._startServer` (depth 2)
- `scripts/redis-config-relocation-test` (test)

`reconcileRelocatedRedisConfig()` compares the recorded managed paths with the
current ones, rewrites `dir`, `logfile`, and `dbfilename` for the new root, and
leaves a legacy `redis.conf` (written before metadata existed) recoverable via
`extractLegacyManagedPathsFromDefaultConf`. Verdict: **PASS** for Redis.

## Other managed services

Nginx, Apache, Caddy, FrankenPHP, PHP, MySQL, PostgreSQL, MongoDB, and the
container-free database modules all embed base-directory-derived absolute paths in
their generated configs (measured with `rg -c 'global\.Server\.BaseDir'` across
`src/fork/module/*`: Nginx 7, Apache 4+7, Caddy 10+6, Host 17+8, PHP 7, MySQL,
Host/SSL 2). Every one of them regenerates its config from the current
`global.Server.BaseDir` when the version is (re)started, which is what makes a
relocated install work: the config is a *projection* of the current root, not a
stored copy of the old one.

## Measured data-root behaviour of the packaged app — 2026-12-09T14:00Z

Measured on the eighteenth candidate in Windows Sandbox, from the extracted ZIP (executable SHA-256 `f312db234fecdd7b770dd136687edd673bbd73051a62c536a1c03ecb529134ce`):

| Launch condition | Runtime data root | userData |
| --- | --- | --- |
| plain launch from the extracted tree | none beside the executable | `%APPDATA%\EnvForge-Community` |
| `ENVFORGE_COMMUNITY_DATA_ROOT=<dir>` | `<dir>` receives `app`, `mcp`, `plugins`, `server` (no `EnvForge-Community-Data` subdirectory) | still created under `%APPDATA%` |
| `PORTABLE_EXECUTABLE_DIR=<dir of exe>` | `<dir>\EnvForge-Community-Data` created next to the executable and used as the data root | not recreated under `%APPDATA%` |
| copied tree, no override | none beside the copied executable; the application starts from the new path | created under `%APPDATA%` |

The extractable ZIP therefore runs from any copied path but is **not self-contained**. Moving the data root next to the executable is the behaviour of `PORTABLE_EXECUTABLE_DIR`, which is the variable the self-extracting portable sets; the explicit override variable relocates the runtime data only, not userData.

This is a design argument, not an executed test. The honest verdict is:

| Service group | Verdict | Why |
| --- | --- | --- |
| Redis | PASS | dedicated reconciliation + passing test |
| Generated-config services (Nginx, Apache, Caddy, FrankenPHP, PHP, MySQL, PostgreSQL, MongoDB) | **NOT RUN (empirical)** | verifying needs each service version downloaded and started from two different roots; that install downloads binaries from the internet and was not performed in this session |
| Services that cannot relocate transparently | none documented | no module stores an absolute path in a location that survives a move without regeneration; the risk is a service that is *running* during the move (its process holds the old path until restarted) |

The command that would close this row, run per service after installing a version:

1. Install a version, start it, stop it.
2. Move the portable folder to a new path with a space in it.
3. Start the service again and confirm it comes up and writes its log/piddir under the new root.
4. Confirm the service's generated config contains only the new root.

## Paths the user owns

Relocation must never rewrite user-authored paths: site roots, language project
directories, startup-group entries, and code-library paths. `startup-group-validation-test.ts`
passes and asserts that group entries are validated rather than rewritten; no
module contains code that rewrites a stored site or project root on startup.

## Conclusion

The portable build is genuinely relocatable as an application: its data root
follows the executable, and two independent instances on the same machine stay
isolated, including a path containing spaces and a non-ASCII dash. Service-level
config regeneration is sound by construction for generated configs, but the
empirical per-service relocation run remains **NOT RUN** and must not be reported
as verified.

# Redistribution and Branding Review

**Status: release gate — unresolved at audit time.**

This is an engineering checklist, not legal advice.

## 1. Conflicting license declarations

At audit time the uploaded archive carried conflicting declarations:

- Root `LICENSE`: BSD 3-Clause.
- `README.md`: BSD-3-Clause badge.
- `package.json`: `"license": "MIT"`.
- `AGENTS.md`: said MIT and contained stale version/Electron details.

Resolved 2026-12-11: the owner ruled BSD-3-Clause authoritative and the fork aligned `package.json` and `AGENTS.md` to the root `LICENSE`. See `docs/release/qualification/k1-license-evidence.md` §6. That is metadata alignment, not a legal opinion, and it does not cover third-party, plugin, artwork or trademark rights; obtain clarification from the project owner or qualified counsel before distributing a derivative binary.

## 2. BSD 3-Clause conditions

The root license text requires, among other things:

1. Retain the copyright notice, conditions, and disclaimer in source redistributions.
2. Reproduce the notice, conditions, and disclaimer in binary redistribution documentation/materials.
3. Do not use the copyright holder's or contributors' names to endorse or promote derived products without prior written permission.

Keep all original notices. Use a distinct working product identity and do not imply endorsement or affiliation. The proposed `EnvForge Community` name is provisional and must be checked for trademark conflicts before public use.

## 3. Plugins and bundled artifacts

Audit inventory: `plugins/` contains first-party-looking source trees for AI Memory, Command Shortcuts, Dameng, FRP client/server, Kafka, llama.cpp, MariaDB Cluster, MSSQL, MySQL Cluster, NTP Server, OpenSearch, and SAMWAF, plus shared FRP code and test fixtures. The trees include source, plugin manifests, documentation, language/UI assets, SVG icons, and other assets. `plugins/registry.json` is the app's plugin catalog, and the registry/schema provides no per-plugin license field. This file inventory does not establish ownership or redistribution rights. No complete plugin-by-plugin origin/license/notice audit was available.

Before placing any plugin in a community registry or bundling it:

- Identify its source repository and maintainer.
- Identify the applicable license or written redistribution permission.
- Confirm whether compiled plugin archives may be redistributed.
- Review icons, images, fonts, bundled binaries, scripts, and any downloaded runtime artifacts.
- Preserve all required notices.
- Do not copy official catalog artifacts to a community registry merely because they are downloadable.
- Do not mirror FlyEnv-hosted artifacts unless the relevant redistribution rights are confirmed.

Community catalog entries must carry explicit license metadata. Missing or unclear licensing means the entry is browse-only/not installable until reviewed.

## 4. Third-party runtime dependencies

The app downloads or manages software such as PHP, Redis, databases, web servers, language runtimes, and plugin-specific tools. `src/fork/module/Redis/index.ts` implements a native Redis service lifecycle and Redis Commander runtime integration; it is not Docker-based. Plugin trees also contain runtime/catalog/download code, including database cluster, OpenSearch, Dameng, FRP, Kafka, llama.cpp, and SAMWAF-related components. Exact archives, versions, origins, redistribution terms, bundled-vs-runtime behavior, and notices were not comprehensively enumerated in this source-tree audit.

`build/` includes Windows/macOS/Linux build metadata, NSIS installer script, app icons (ICO/ICNS/PNG/SVG), and helper signing/packaging configuration. The build also includes the Go helper and application dependencies. Fonts and transitive/bundled dependency assets were not exhaustively inventoried; no rights review or complete binary bill of materials is available. The build/release inventory must record:
- component name and version,
- download origin,
- license/terms URL,
- whether the community installer redistributes the binary or downloads it at runtime,
- any attribution or notice requirement.

Do not assume a source-code license grants permission to redistribute every third-party binary.

## 5. Official product and service boundaries

- Do not patch the official installed binary.
- Do not manufacture official activation codes or claim an official license is active.
- Keep official Plugin Market installation/update license-gated.
- Community registries must be independent and contain only plugins cleared for redistribution.
- Do not use FlyEnv branding to imply official endorsement.
- Do not send machine identifiers to official services automatically in the community build.

## 6. Release checklist

- [blocked] Project owner/legal review resolves BSD vs MIT metadata conflict. `LICENSE` and the README badge say BSD 3-Clause, while `package.json` and `AGENTS.md` declare MIT; owner/legal clarification is outstanding.
- [blocked] Distinct product name and app identity cleared. The community config uses distinct identity, but “EnvForge Community” remains provisional pending trademark/name review; installer identity and side-by-side validation are not evidenced here.
- [blocked] Original copyright/license notices retained and binary notices verified. `COMMUNITY-BUILD.md` references the root `LICENSE` and documents notice retention, but there is no packaged installer yet to inspect; original notices must remain unchanged.
- [blocked] Every bundled plugin has verified redistribution rights. `plugins/registry.json` has no per-plugin license metadata, and plugin-level origins, rights, and notices remain unaudited.
- [blocked] Every runtime/binary/asset has a recorded license/terms review. Source inventory identifies downloaded runtime archives/tools, Go helper, app dependencies, icons and other assets; versions/origins/terms/notices and bundled-vs-download status are not fully recorded. Fonts and complete transitive asset inventory also remain unverified.
- [blocked] Community registry entries include license metadata. The app's current plugin registry lacks a per-plugin license field; no cleared community catalog inventory was established.
- [blocked] No official plugin artifact is mirrored without explicit permission. No exhaustive artifact/mirror audit or explicit permissions were established; do not mirror until verified.
- [cleared] Privacy behavior and external network dependencies are documented in `COMMUNITY-BUILD.md`: no automatic startup `App-Start`/machine-ID telemetry; optional user-initiated official-license flow and user-requested network activity are disclosed.
- [blocked] Windows installer includes required notices. The documentation describes the BSD notices, but no community installer or packaged-notice verification is available.

Audit outcome: public distribution remains blocked while the BSD-3-Clause vs MIT metadata discrepancy and plugin/runtime redistribution rights are unresolved by owner/legal review. Unverified installer identity, notice packaging, and artifact inventory are additional open release checks. “Cleared” here means documented behavior, not legal approval.

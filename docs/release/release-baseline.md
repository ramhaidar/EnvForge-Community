# Release Baseline — EnvForge Community 4.21.1

Captured 2026-12-07T13:37:59Z on the release candidate host. Every later claim in
this review compares against this record.

## Source state

| Item | Value |
| --- | --- |
| Repository | `D:\GitHub\FlyEnv` |
| Branch | `master` |
| HEAD | `14a46df6aa294c9537d01d6499fa9f682485490e` |
| HEAD subject | `docs(scripts): record final localization cleanup build verification` |
| Working tree at capture | clean apart from files created by this review |
| Upstream baseline archive | `FlyEnv-20261207-194554.zip` (as supplied by the owner) |

## Toolchain

| Component | Version |
| --- | --- |
| Node.js | v24.23.0 |
| Go | go1.27.4 windows/amd64 |
| Git | 2.56.0.windows.2 |
| Electron (installed) | 39.8.10 |
| electron-builder (installed) | 26.16.1 |
| Application version | 4.21.1 |
| OS | Windows 11 x64 |

`yarn.lock` SHA-256: `5de3efc426b49a6e04854a6ae02215d9b9fd0d8e24024b4211a44e7cb68c7e07`
(unchanged by this review; no dependency change was made).

## Pre-existing build artifacts (not rebuilt yet)

| Artifact | Size (bytes) | SHA-256 |
| --- | --- | --- |
| `release-community/EnvForge-Community-Setup-4.21.1.exe` | 155448189 | `26456bd30a5af49efe1bb171a4a60f1398fbd8574e0c285df0140479e603f785` |
| `release-community/EnvForge-Community-Portable-4.21.1.exe` | 155142411 | `7f59202f2cf20e2d2982c2262d434cc19420a514d64979bdb640fb8b6ee6d73a` |
| `release-community/win-unpacked/EnvForge.exe` | — | `431412bb591af33e469be529afbf864adc2b844b597795b70027f1e0f3f1a69f` |

`release-community/` is gitignored (`/release-community`, `.gitignore:25`) and must
stay uncommitted. These hashes identify the *previous* candidate; the release
candidate accepted at the end of this review is rebuilt and hashed separately.

## Community helper

`src/helper-go/dist/flyenv-helper-windows-amd64-v1.exe`, 4242944 bytes, built
2026-12-07 19:41. The helper binary keeps its upstream-compatible name; this is a
technical identifier, not product branding.

## Host capabilities relevant to required gates

| Capability | State | Consequence |
| --- | --- | --- |
| Windows Sandbox / disposable VM | absent (`WindowsSandbox.exe` not present) | clean-machine gate is BLOCKED; an isolation proxy is run instead and labelled as a proxy |
| Official FlyEnv installation | not installed | official/community concurrency gate is BLOCKED |
| Code-signing certificate | none available | artifacts ship unsigned; checksums are not publisher authentication |
| Docker | not available on this host (`docker --version` fails) | Docker cannot be exercised here; the application must not require it, so this absence also demonstrates the Docker-optional posture |

## Documents that existed before this review

| File | Lines | State at capture |
| --- | --- | --- |
| `ACCEPTANCE.md` | 23 | independent PASS table |
| `docs/release/release-gates.md` | 45 | checkboxes mostly unticked; contradicts `ACCEPTANCE.md` |
| `docs/qa/acceptance-matrix.md` | 64 | third, partially overlapping table |
| `docs/legal/redistribution-review.md` | 78 | records redistribution status as unresolved |
| `docs/audit/2026-12-06-source-audit.md` | 133 | static archive-only inspection, no execution |
| `COMMUNITY-BUILD.md` | 21 | build instructions |
| `README.md` | 7 | internal handoff pointer, not a public README |
| `AGENTS.md` | 389 | contains license/version statements that disagree with `package.json` |

The three overlapping acceptance tables are consolidated into
`docs/release/release-acceptance-matrix.md`, which is the single authoritative
record from this point on.

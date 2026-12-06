# EnvForge Community

EnvForge Community is an independent community fork. It is not endorsed by, affiliated with, or an official product of FlyEnv or its author, Pengfei Xu. “EnvForge Community” is a provisional working name only; trademark and naming review remains pending. Do not infer endorsement or official support from compatibility or shared upstream code.

## License and notices

The upstream repository contains the original copyright and BSD 3-Clause license notice in [`LICENSE`](LICENSE). This fork retains and references that notice; do not remove or replace the original copyright, conditions, or disclaimer. BSD 3-Clause binary redistribution requires reproducing the notice, conditions, and disclaimer in accompanying materials. The upstream `package.json` currently declares MIT while the root `LICENSE` and README badge identify BSD 3-Clause. This discrepancy has not been resolved by the project owner or legal review. Third-party and plugin terms may be different. Public distribution is blocked pending those reviews; this document is not legal advice.

## Separate data

The community app is intended to store its user data under `%APPDATA%\EnvForge-Community`, separate from FlyEnv's user data. Managed runtime data is intended for `EnvForge-Community-Data`, separate from official runtime data. Do not copy official settings, secrets, plugin state, or runtime directories into this build automatically. Confirm the effective paths in a packaged build before relying on isolation.

## Privacy and services

The community build does not automatically send the startup `App-Start` event or a machine ID to official telemetry services. Optional official-license functionality may contact official services only when the user deliberately starts that flow; it does not create or imply an official entitlement by itself. Network requests needed for user-requested downloads or other features may still occur.

Redis uses the existing native service module and lifecycle; Docker is not required to install or run Redis. Redis itself and optional Redis Commander/runtime downloads remain third-party software with separate redistribution terms.

## Distribution contents and review

The application packages its application code and dependencies, plugin source/assets, build helper(s), and branding assets such as icons. It can also download runtime archives and plugin-specific tools at runtime. The repository's plugin registry does not provide per-plugin license metadata, and the complete rights/notice review for plugins, dependencies, helper binaries, icons, fonts, and runtime artifacts is not complete. See [`docs/legal/redistribution-review.md`](docs/legal/redistribution-review.md) for the inventory and release gate. Do not publish installer binaries or mirror catalog/runtime artifacts until the listed owner/legal and third-party redistribution questions are resolved.

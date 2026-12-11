# EnvHarbor Community

EnvHarbor Community is an independent community fork. It is not endorsed by, affiliated with, or an official product of FlyEnv or its author, Pengfei Xu. “EnvHarbor Community” is a provisional working name only; trademark and naming review remains pending. Do not infer endorsement or official support from compatibility or shared upstream code.

## License and notices

The upstream repository contains the original copyright and BSD 3-Clause license notice in [`LICENSE`](LICENSE). This fork retains and references that notice; do not remove or replace the original copyright, conditions, or disclaimer. BSD 3-Clause binary redistribution requires reproducing the notice, conditions, and disclaimer in accompanying materials. By an owner decision on 2026-12-11 the fork declares BSD-3-Clause everywhere: the root `LICENSE`, the `package.json` licence field and the `AGENTS.md` licence line now agree, replacing the upstream `package.json` value `MIT` that dated from the 2020-04-19 initial commit and predated `LICENSE` (created 2023-02-22). That closes the metadata ambiguity only. Third-party and plugin terms may still differ, name and artwork rights are unverified, and public distribution stays blocked pending those reviews; this document is not legal advice.

## Separate data

The community app is intended to store its user data under `%APPDATA%\EnvHarbor-Community`, separate from FlyEnv's user data. Managed runtime data is intended for `EnvHarbor-Community-Data`, separate from official runtime data. Do not copy official settings, secrets, plugin state, or runtime directories into this build automatically. Confirm the effective paths in a packaged build before relying on isolation.

## Privacy and services

The community build does not automatically send the startup `App-Start` event or a machine ID to official telemetry services. Optional official-license functionality may contact official services only when the user deliberately starts that flow; it does not create or imply an official entitlement by itself. Network requests needed for user-requested downloads or other features may still occur.

Redis uses the existing native service module and lifecycle; Docker is not required to install or run Redis. Redis itself and optional Redis Commander/runtime downloads remain third-party software with separate redistribution terms.

## Distribution contents and review

The application packages its application code and dependencies, plugin source/assets, build helper(s), and branding assets such as icons. It can also download runtime archives and plugin-specific tools at runtime. The repository's plugin registry does not provide per-plugin license metadata, and the complete rights/notice review for plugins, dependencies, helper binaries, icons, fonts, and runtime artifacts is not complete. See [`docs/legal/redistribution-review.md`](docs/legal/redistribution-review.md) for the inventory and release gate. Do not publish installer binaries or mirror catalog/runtime artifacts until the listed owner/legal and third-party redistribution questions are resolved.

## Dependency installation

Run `corepack yarn deps:install` instead of a bare `yarn install`. The wrapper runs the same Yarn Classic `--frozen-lockfile` install, keeps every dependency lifecycle script enabled, and adds the `WindowsApp.lib` linker contribution for the install child process only; `@xpf0000/node-window-manager` compiles C++/WinRT code that otherwise fails with LNK2001 on a clean Windows machine. It reuses an initialized Visual Studio developer environment, otherwise initializes the x64 environment from the registered Build Tools installation, and accepts `ENVHARBOR_VS_INSTALL_DIR` and `ENVHARBOR_WINDOWS_APP_LIB` when detection needs help; the EnvForge-era `ENVFORGE_*` names still work as deprecated aliases. It never edits `yarn.lock`, `node_modules`, the package-manager cache or the user environment, and it never publishes or uploads anything.

On Windows the same command also needs the Spectre-mitigated MSVC libraries, because `node-pty` sets `SpectreMitigation` in its `binding.gyp`. The Visual Studio component is `Microsoft.VisualStudio.Component.VC.14.51.x86.x64.Spectre` for MSVC 14.51, or `Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre` when following the current default toolset; without it MSBuild fails with MSB8040 on `conpty.vcxproj`. The wrapper checks for `VC\Tools\MSVC\<version>\lib\spectre\x64` before installing and stops with the component ID instead of failing inside MSBuild. Disabling the flag or skipping the module's rebuild is not a supported workaround.

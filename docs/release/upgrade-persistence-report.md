# Upgrade, Persistence and Path Matrix

## Path matrix

| Mode | userData | App data root | Notes |
| --- | --- | --- | --- |
| Portable exe | beside the exe (`EnvForge-Community-Data`) | same directory | `PORTABLE_EXECUTABLE_DIR` drives both; no `%APPDATA%` writes |
| Installed (per-user) | `%APPDATA%\EnvForge-Community` | same directory | no version segment in the path, so the root is stable across upgrades |
| Installed (per-machine) | `%APPDATA%\EnvForge-Community` | same directory | Electron's userData stays per-user even for a per-machine install |

Source: `src/shared/community-data-path.ts` (`COMMUNITY_USER_DATA_DIR`,
`COMMUNITY_RUNTIME_DATA_DIR`, `resolveUserDataPath`, `resolveRuntimeDataRoot`).

## Persistence — executed

| Check | Method | Result |
| --- | --- | --- |
| A portable instance writes its own settings store | read `EnvForge-Community-Data/user.json` | 11 persisted keys: `appFix`, `httpServe`, `last-check-update-time`, `moduleOnboardingVersion`, `password`, `server`, `setup`, `showTour`, `tools`, `update-channel`, `window-state` |
| Two independent portable instances keep separate stores | compare the two `user.json` files | not identical; two keys differ (the per-instance state), so state is not shared between roots |
| Window geometry is persisted | `window-state` key present | recorded by the app at runtime |
| The app does not write to the user's `%APPDATA%` in portable mode | directory inspection of both portable roots | all runtime state was inside each root |
| No version segment in the installed data path | path constants | an upgrade keeps the same root |

Observation for the release notes: `last-check-update-time` and `update-channel` are
persisted even though a community build never checks for updates. They are inert, but
they belong to the same misleading surface as the Auto Update row recorded in
`docs/release/gui-acceptance-report.md` (G1).

## Upgrade over an existing install — NOT RUN

The NSIS installer was built but not executed in this session: installing changes the
machine (per-user program files, Start-menu entries, registry uninstall key), and the
owner did not authorise system-level installs in this review. The claim "upgrading keeps
your data" therefore remains **NOT RUN**, not verified.

The exact procedure that closes it:

1. Install `EnvForge-Community-Setup-4.21.1.exe` to a non-default directory.
2. Launch, change a visible setting (theme and language), install a small runtime, add a
   site entry.
3. Close the app. Note `%APPDATA%\EnvForge-Community` contents and the install directory.
4. Build the next version with a bumped `version` in `package.json` and install it over
   the same directory.
5. Confirm: the same data root is reused, the setting values survive, services still
   start, and the old program files are replaced rather than duplicated.
6. Uninstall and confirm the data root is left in place (documented behaviour).

## Uninstall — NOT RUN

Requires the same installer execution. Documented behaviour to verify: program files are
removed, the data root is kept, and running services are stopped first
(`docs/guide/installation.md`).

## Portable-to-installed migration — NOT RUN

No migration path exists in code and none is documented beyond "copy the data root".
Users moving from a portable copy to an installed copy must move
`EnvForge-Community-Data` into `%APPDATA%\EnvForge-Community` themselves. That is worth a
guide section once the upgrade procedure above is verified.

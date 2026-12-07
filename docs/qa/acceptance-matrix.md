# Follow-up Acceptance Matrix

> Superseded: `docs/release/release-acceptance-matrix.md` is the single
> authoritative acceptance record. The rows below are the historical evidence for
> the items they cover and are not maintained independently.

| ID | Area | Scenario | Expected result | Evidence |
|---|---|---|---|---|
| PLUG-01 | Provenance | Official install request while official registry is down and community registry has identical entry | Fails; no community artifact download | PluginManager test |
| PLUG-02 | Provenance | Community install request from exact registered source | Succeeds without FlyEnv license if entry validates | PluginManager test |
| PLUG-03 | Provenance | Renderer sends `source: "official"` sentinel | Rejected as invalid source | PluginManager test |
| PLUG-04 | Provenance | Renderer falsifies `official` boolean | Main process still derives source from allowlist | PluginManager test |
| PLUG-05 | Provenance | Unregistered community source | Rejected before registry fetch | PluginManager test |
| PLUG-06 | Provenance | Same ID in two registries | UI shows conflict; selected source is the only source fetched for install | UI + main test |
| PLUG-07 | URL identity | Official registry with query/fragment/trailing slash | Still classified official, or rejected as noncanonical; never classified community | Source policy test |
| PLUG-08 | URL identity | Lookalike host / alternate path / credentials | Not official; credentials rejected | Source policy test |
| REDIR-01 | Redirect | HTTPS registry redirects to HTTP | Rejected | Redirect test |
| REDIR-02 | Redirect | HTTPS artifact redirects to HTTP | Rejected | Redirect test |
| REDIR-03 | Redirect | HTTPS cross-origin redirect to valid artifact host | Accepted when otherwise valid | Redirect test |
| REDIR-04 | Redirect | Unsupported scheme, credentials, loop, or too many hops | Rejected | Redirect test |
| REDIR-05 | Cleanup | Abort during redirect/download | Response streams and temporary files cleaned | Redirect test |
| URL-01 | License link | `licenseUrl` absent | Community entry may still be installable if `license` and checksum valid | Policy test |
| URL-02 | License link | HTTP/malformed/credentialed `licenseUrl` | Not installable and never opened | Policy + UI test |
| UPDATE-01 | Updater | Community startup with persisted `autoCheck: true` | No official update request | Updater test |
| UPDATE-02 | Updater | Community manual update click | No official update request | Renderer test |
| UPDATE-03 | Updater | Direct Fork update IPC in community edition | Fails closed before network | Fork test |
| UPDATE-04 | Updater | No community feed configured | Update action hidden/disabled with accurate copy | UI test |
| UPDATE-05 | Branding | About screen | Does not present community build as official FlyEnv | Renderer test |
| DATA-01 | Data root | Packaged community with `FLYENV_DATA_ROOT` set | Generic override ignored | Path test |
| DATA-02 | Data root | Packaged community with `ENVFORGE_COMMUNITY_DATA_ROOT` | Uses community override | Path test |
| DATA-03 | Data root | Community override equals official root | Startup fails with actionable error | Path test |
| DATA-04 | Edition | Packaged official executable with `FLYENV_COMMUNITY_BUILD=1` | Remains official | Path/edition test |
| DATA-05 | Plugin storage | Community plugin root/state/secret/plugin-data | All resolve under community runtime root | Runtime path report |
| DATA-06 | Concurrent apps | Official and community apps launched simultaneously | Separate userData/runtime/plugin paths; neither writes the other's files | Windows smoke |
| BUILD-01 | Edition | Run `yarn build:win` in community-only fork | Routes to community build or fails clearly; never creates FlyEnv-branded artifact | Build entrypoint test |
| BUILD-02 | Helper | Clean checkout without `src/helper-go/dist` | Build creates helper or fails early with actionable prerequisite message | Clean build test |
| BUILD-03 | Installer | Windows 11 x64 community build | Separate EnvForge Community installer and app identity | Build log/config |
| PLUG-08 | Legacy plugins | Tokenless v1 plugin | Disabled and preserved; reinstall notice visible | Migration/UI test |
| PLUG-09 | Legacy updates | Source-less record with duplicate registry IDs | Fails closed; user selects source | PluginManager test |
| PLUG-10 | Sticky updates | Record with `sourceUrl` | Update only from recorded source | PluginManager test |
| SMOKE-01 | Plugin runtime | Full install/relaunch/update/disable/re-enable/uninstall smoke | All checkpoints pass on Windows | `yarn plugin:runtime-smoke` |
| NATIVE-01 | node-pty | Packaged app creates terminal and executes command | Output received; terminal closes cleanly | Packaged smoke |
| NATIVE-02 | Sharp | Packaged app compresses fixture image | Valid output image created | Packaged smoke |
| REDIS-01 | Redis | Actual Redis module initializes config and starts service | Ready process/listening loopback port | Packaged Redis smoke |
| REDIS-02 | Redis | Actual Redis module stops service | Graceful stop and process exit | Packaged Redis smoke |
| REDIS-03 | Redis | Docker unavailable | All core Redis tests still pass | Windows smoke |
| RELEASE-01 | Legal | BSD/MIT scope and third-party rights | Cleared by project owner/legal review | Release gate |
| RELEASE-02 | Branding | App name/icon/links/notices | Independently cleared and not misleading | Release gate |

## Required commands

Run the relevant existing tests:

```powershell
yarn test:community-plugin-install
yarn test:plugin-source-policy
yarn test:community-plugin-migration
yarn test:community-data-isolation
yarn test:community-builder-config
yarn test:community-license-lifecycle
yarn plugin:test
yarn plugin:runtime-smoke
yarn test:helper:contract
yarn test:helper:go
npx tsx scripts/helper-version-sync-test.ts
```

Run new tests added by the plan. Run `yarn build:win:community` on Windows 11 x64 from a clean checkout. Record exact exit codes and logs.

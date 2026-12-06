# Acceptance Matrix

Use this as the final test checklist. “Unlimited” means the application no longer imposes its former cap; it does not override operating-system or provider quotas.

| Area | Scenario | Expected result | Evidence |
|---|---|---|---|
| Hosts | Add more than three local sites | No community entitlement lock | Renderer + Fork test |
| Hosts safety | Add a site with duplicate name/port | Existing validation still rejects conflict | Host regression test |
| Language projects | Add more than three projects in one language collection | No community entitlement lock | Renderer test |
| Cron | Add more than one job | No community entitlement lock | Renderer test |
| Cloudflare | Add more than one tunnel | No FlyEnv one-tunnel lock; provider quotas still apply | Renderer test |
| Cloudflare DNS | Add more than one DNS record to a tunnel | No FlyEnv one-record lock; provider quotas still apply | Renderer test |
| Startup groups | Add more than one group | No community entitlement lock | Store/UI test |
| Custom modules | Add more than three custom modules | No community entitlement lock | Renderer test |
| Custom module entries | Add more than three execution entries to a module | No community entitlement lock | Renderer test |
| Code library | Add more than three snippets | No community entitlement lock | Renderer test |
| Ollama | Chat after a persisted trial timestamp older than 72 hours | Local chat still works without a FlyEnv license | Fork/IPC test |
| Image compression | Compress after a persisted trial timestamp older than 72 hours | Local compression still works without a FlyEnv license | Fork/IPC test |
| Screenshot | Capture after a persisted trial timestamp older than 72 hours | Capture and config updates remain available | UI + IPC smoke |
| License lifecycle | Launch the community app | No automatic license/activation request or seven-day popup | Startup test/network observation |
| Optional official license | User explicitly opens official-license flow | Official license refresh still works if retained | License lifecycle test |
| Official plugin catalog | Install without a valid official license | Rejected | PluginManager test |
| Official plugin catalog | Install with a valid official license | Allowed if catalog and artifact validate | PluginManager test |
| Community registry | Install from user-added HTTPS source without FlyEnv license | Allowed after acknowledgement and validation | PluginManager test |
| Community registry | Install from unregistered source | Rejected | PluginManager test |
| Community registry | Renderer mislabels official source as community | Rejected | PluginManager test |
| Community registry | Missing or incorrect SHA-256 | Rejected before activation | PluginManager test |
| Community registry | Missing license metadata | Not installable | Catalog validation test |
| Plugin integrity | Tamper with plugin manifest/install token | Plugin rejected | Existing plugin startup test |
| Plugin integrity | Unsafe archive path/symlink/oversized archive | Rejected | PluginManager test |
| Legacy plugins | Version-1 state lacks install token | Disabled, files/state preserved, reinstall notice shown | Migration test |
| Redis | Install/configure/start/stop Redis on Windows 11 x64 with Docker unavailable | Native Redis lifecycle works | Manual smoke report |
| App identity | Install official FlyEnv and community build together | Both install and launch independently | Windows smoke report |
| Data isolation | Modify community settings | Official FlyEnv settings remain unchanged | Windows smoke report |
| Build | Run community build on Windows 11 x64 | Separate NSIS installer produced | Build log |
| Official build | Run or validate existing official `build:win` config | No community change leaks into official identity/config | Build/config test |
| Legal | Root license and package metadata discrepancy | Resolved before public distribution | Owner/legal review |
| Redistribution | Every plugin/binary/runtime asset reviewed | No unlicensed artifact is bundled or rehosted | Release checklist |

## Required existing regression commands

Run the relevant subset after implementation:

```powershell
yarn test:renderer-operation-boundaries
yarn plugin:test
yarn plugin:runtime-smoke
yarn test:helper:contract
yarn test:helper:go
```

Run the new community test scripts added by the plans. Run the actual `yarn build:win:community` command on Windows 11 x64; do not substitute a Linux/macOS build.

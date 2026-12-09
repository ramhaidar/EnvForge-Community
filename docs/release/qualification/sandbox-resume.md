# Resume after the sandbox reboot — exact first steps

Written 2026-12-09 before the owner rebooted. Nothing depends on this session's memory; this file is the handover.

## 1. Confirm the feature actually took

```powershell
foreach ($f in 'Containers-DisposableClientVM', 'VirtualMachinePlatform') {
  Get-WindowsOptionalFeature -Online -FeatureName $f | Select-Object FeatureName, State
}
Test-Path C:\Windows\System32\WindowsSandbox.exe
Get-CimInstance Win32_ComputerSystem | Select-Object HypervisorPresent
```
Expected: `Containers-DisposableClientVM = Enabled`, `WindowsSandbox.exe = True`, `VirtualMachinePlatform = Enabled`, `HypervisorPresent = True`. If the binary is still absent, the DISM stage did not finalise and the enable must be re-run (`dism /online /enable-feature /featurename:Containers-DisposableClientVM /all`).

## 2. Prepare the sandbox inputs

The Sandbox sees the host filesystem only through mapped folders, which a `.wsb` file must declare. Three artefacts must be reachable inside it:

- `D:\Mise\builds\seventeenth\EnvForge-Community-Setup-4.21.1.exe` (SHA-256 `31be3e33…`)
- `D:\Mise\builds\seventeenth\EnvForge-Community-Portable-4.21.1.exe` (SHA-256 `9c81e731…`)
- `D:\Mise\temp\pl-fixture\` (fixture artifacts, registries, `certs\fixture.cer`, `serve.mjs`)

Use a `.wsb` with `<MappedFolders>` read-only for the candidate directory, and `<Networking>Default</Networking>` so the fixture origin is reachable. Networking is needed for the plugin fixture; it is also needed by an installer that downloads anything, which itself should be observed.

Inside the sandbox, trust the fixture certificate **only there**:

```powershell
Import-Certificate -FilePath \\host\pl-fixture\certs\fixture.cer -CertStoreLocation Cert:\LocalMachine\Root
```

The certificate is trusted nowhere else, and the sandbox discards it on close.

## 3. Run order

1. **K5 coexistence first.** Download the official FlyEnv from its official channel *inside* the sandbox (K5 grant), install, and record whether both apps coexist: install directories, `%APPDATA%` roots, registry keys, running-process names, tray entries, any cross-talk. Careful: the host image is also the developer host, so the sandbox is the first and only environment where this is meaningful.
2. **K4 installer/portable acceptance** in the same fresh sandbox: NSIS install, portable launch, non-admin user, upgrade over the previous version, uninstall and leftover files, persistence of the data root, Redis start/stop, sharp image operations, node-pty terminal, `@xpf0000/node-window-manager` behaviour, SmartScreen/UAC prompts, branding.
3. The G-08 image-add anomaly (a second image add never produced a row on the host portable) is reproduced here before it is called a defect.
4. **PL-01..PL-09** with the fixture: start `node serve.mjs` inside the sandbox, add the HTTPS source, install 1.0.0, execute, restart for persistence, switch the served registry to 1.1.0, update, relocate the data root, remove, and confirm cleanup of files, records and certificates.

## 4. Release the grant checklist after each row

K4, K5 and PL rows are only PASS when the observation is recorded with the command, the path and the artefact hash. A row that could not run stays NOT RUN; a sandbox is not a Windows Server, a non-admin Windows client, or a macOS machine.

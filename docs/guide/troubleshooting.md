# Troubleshooting

Logs first: `<data root>\logs` (`%APPDATA%\EnvHarbor-Community\logs` when installed,
`EnvHarbor-Community-Data\logs` when portable).

## The app does not start

| Symptom | Check |
| --- | --- |
| Window never appears, process exits immediately | start `EnvHarbor.exe` from a terminal to see stderr; check `logs` for the last session entry |
| SmartScreen blocks it | the artifact is unsigned; verify the SHA-256 against the published value before allowing it. Never disable SmartScreen globally |
| Starts, then closes when the data root is read-only | the app needs write access to its data root; move it to a writable folder |

## Ports are already in use

Services bind real ports. If a service fails to start, the diagnostics line names the
port and the error. Close the conflicting process or change the port in the service
settings. `netstat -ano | findstr :<port>` finds the owning PID.

## A service starts and immediately stops

1. Open the module's log pane (the diagnostics entry usually names the config file).
2. Check that the config file under the data root was regenerated for the current
   path — that is the usual cause after moving a portable install.
3. Check the version is actually installed for the platform (a macOS archive will not
   run on Windows).

## Hosts entries do not appear

Writing the hosts file needs the privileged helper and an explicit elevation prompt.
If the prompt was dismissed, the entry is not written and the app should say so. Run
the operation again from the site's panel. Unmanaged entries in the hosts file are
never rewritten; a broken unrelated entry is yours to fix.

## Certificates are not trusted

The app generates a local root certificate (`FlyEnv-Root-CA.crt`) and can install it
into the Windows trust store on request. Browsers keep their own stores; Firefox, for
example, needs the certificate added separately. The certificate name keeps the
upstream identifier on purpose, so existing guides and existing trust-store entries
still match.

## Node.js module or terminal fails inside the app

The terminal and Node integration rely on the packaged `node-pty` prebuild. If a
terminal fails, the packaged build is the one to reproduce in — a `yarn dev` session
uses a different binary layout and can pass while the packaged app fails.

## Plugins do not install

| Symptom | Cause |
| --- | --- |
| "Plugin sources must use HTTPS" | the registry or artifact URL is not HTTPS; plain HTTP is allowed only for localhost fixtures in an unpackaged development build |
| Checksum error | the artifact changed after the registry entry was written; the entry's `sha256` must match the download |
| Official plugin refused | official catalogue entries still require a valid FlyEnv licence by design; use a community source or the official client |

## Language or branding looks wrong

A string that shows the upstream product name where EnvHarbor is meant is a defect:
the branding allowlist in `src/shared/community-branding.ts` did not cover it. Run
`yarn test:community-locale-branding` to see the exact locale and key, and report it
with that output.

## Collecting a useful report

Include: version, artifact type (installer or portable), Windows build, the module,
the exact steps, and the matching excerpt from the logs. Redact your user name and
paths that contain it.

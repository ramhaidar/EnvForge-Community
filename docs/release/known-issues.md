# Known Issues — EnvForge Community 4.21.1 candidate

Everything here is a real, reproduced limitation of this candidate. Items marked
BLOCKED cannot be resolved by engineering work alone; they need an owner decision, a
certificate, or hardware that this review did not have.

## Release blockers

| ID | Issue | Effect | Status |
| --- | --- | --- | --- |
| K1 | Repository licence is self-contradictory: `LICENSE` is BSD-3-Clause, `package.json` says MIT | every artifact ships with an ambiguous licence | BLOCKED — owner decision |
| K2 | Third-party redistribution unresolved for libvips (LGPL), bundled plugins without declared licences, and the Go helper | a public release cannot be called legally cleared | BLOCKED — see `docs/release/redistribution-report.md` |
| K3 | Artifacts are unsigned | SmartScreen may warn "Unknown publisher"; checksums verify the file, not the publisher | ACCEPTED - the owner accepts an unsigned initial release; no signing certificate exists, and no verified-publisher status is claimed. See `docs/guide/installation.md` |
| K4 | Clean-machine installation is unverified | installation was only exercised on this review host | BLOCKED — no Sandbox/VM available |
| K5 | Official/community side-by-side is unverified | no legitimate FlyEnv build available for the concurrency test | BLOCKED — a licensed install would unblock it |
| K6 | Trademark clearance for "EnvForge" | none claimed; the name is used as an unregistered project name | BLOCKED — requires a legal opinion |

## Functional limitations

| ID | Issue | Effect | Status |
| --- | --- | --- | --- |
| K7 | Per-service relocation was not executed for Nginx, Apache, Caddy, FrankenPHP, PHP, MySQL, PostgreSQL, MongoDB | regeneration from the current root is asserted by code review, not by a relocation test | NOT RUN |
| K8 | Two Homebrew hints embed upstream documentation URLs in all 34 locales | a user clicking the link lands on upstream FlyEnv docs | OPEN — needs an EnvForge docs site or link removal |
| K9 | The Feedback page still posts to the upstream `one-env.com` API | a community user submitting feedback sends it to a third party | OPEN — decide remove vs. document as upstream |
| K10 | Plugin archives have no adversarial path-traversal fixture | extraction hardening is untested against a hostile archive | NOT VERIFIED |
| K11 | No GUI acceptance sweep of every module was executed in this review | module navigation is unverified beyond launch and the onboarding dialog | NOT RUN |
| K12 | The packaged output still carries a foreign `resources/app-update.yml` | inert at runtime because update checks are disabled, but it must not ship | OPEN — verify the rebuilt candidate |
| K13 | Downgrading to a build that predates the v2 store | the older build cannot read the migrated `host.json`; the pre-migration bytes are kept in `host.recovery-*.json` | MITIGATED - documented in `host-store-migration.md`; keep the recovery file before downgrading |
## Notes that look like bugs but are not

- `flyenv-helper.exe`, `FlyEnv-Root-CA`, `flyenv.sh`, and `.flyenv.dir` keep upstream
  names on purpose; existing scripts, certificates, and trust-store entries depend on
  them. `scripts/fixtures/branding-classification.ts` records each case.
- The About page and the licence page still contain upstream FlyEnv wording where the
  text describes the *official* product's terms. That text must stay accurate; the
  community-specific notice is `licenses.communityNoLicenseNotice`.

## How to report a new issue

Include the artifact name, version, whether you installed or used the portable exe,
the module, the exact steps, and the log excerpt. See
[docs/guide/troubleshooting.md](../guide/troubleshooting.md).

## Added 2026-12-08

| ID | Issue | Status |
| --- | --- | --- |
| K14 | `QuietUninstallString` (`… /currentuser /S`) still opens the uninstall wizard; it must be driven interactively. Any future automated uninstall check has to account for this. | OPEN — behaviour observed on the seventh build; not changed by this review |
| K15 | Starting a managed Redis while another process owns the configured port fails and reports it only in the Log tab. The UI offers no prompt to pick a free port. | OPEN — honest failure, no guidance |
| K16 | The site-store recovery message used to name `host.back.json`, a file the store no longer writes. | FIXED — all 34 locales now name `host.recovery-*.json`, and a test pins the message to the real file name |

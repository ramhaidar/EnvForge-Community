# Historical EnvForge evidence images

Twelve PNG screenshots taken from EnvForge Community builds. They were in two places --
`EnvForge-UI-Test-Evidence/` at the repository root and `docs/release/evidence/` -- and are now
consolidated here under one honest label.

**These are not EnvHarbor screenshots.** They predate the EnvHarbor rename and show EnvForge
branding in the window title, the About panel and the tray. Do not reuse them to illustrate an
EnvHarbor build. No replacement EnvHarbor screenshot set is produced by documentation work; a new
set requires a packaged acceptance run.

## Provenance

| Group | Files | Basis |
| --- | --- | --- |
| GUI acceptance, tenth and eleventh build | `01-portable-first-launch.png`, `02-portable-module-navigation.png`, `03-license-page-community-notice.png`, `04-about-page.png` | Cited by `docs/release/gui-acceptance-report.md`; EnvForge Community 4.21.1, 2026-12-08 to 2026-12-09 |
| UI test evidence set | `01-main-window.png`, `02-sidebar.png`, `03-redis-service.png`, `04-redis-running.png`, `05-image-compression.png`, `07-plugin-market.png`, `08-settings.png`, `09-portable-relocation.png` | Imported as a bulk set; the exact build and date were not recorded with the files, and the numbering has a gap at 06. Treated as historical EnvForge-era evidence without a date claim. |

Original filenames and bytes are unchanged, and the two groups keep their own numbering so a
citation elsewhere still resolves to the same image.

## What these images can and cannot prove

They can show that a described screen existed in an EnvForge build. They cannot prove anything
about the current EnvHarbor candidate, and they are not evidence for any row of
`docs/release/release-acceptance-matrix.md` that is marked NOT RUN. Build 22 evidence lives with
the candidate at `E:\EnvHarbor-builds\candidate-22` and in the qualification records; the packaged
rows left unexecuted for build 22 stay NOT RUN.

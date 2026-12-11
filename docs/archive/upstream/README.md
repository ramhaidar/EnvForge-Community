# Archived upstream documents

Files inherited from upstream FlyEnv that describe upstream material rather than this fork's
product. They are kept for provenance and attribution. They are not current documentation.

| File | Origin | Why it is kept |
| --- | --- | --- |
| `upstream-dev-guide.md` | Upstream `DEV.md` | Upstream branch and architecture orientation. The fork's contributor rules are in `CONTRIBUTING.md`; upstream's three-branch model does not describe this fork, which is Windows-only and single-branch. |
| `linux-build-note.md` | Upstream `Linux.md` | A two-word upstream build reminder. The fork does not qualify Linux; this is kept so upstream diffs stay small and the original file is not silently lost. |
| `issues-triage-2026-06-17.md` | Upstream issue triage | An upstream triage of 40 open issues dated 2026-06-17, written in Chinese. It is upstream history, not a list of this fork's issues; the fork's own list is `docs/release/known-issues.md`. |
| `readme-id.html` | Upstream Indonesian README translation | Upstream documentation in Indonesian, kept for attribution and translation provenance. It describes upstream FlyEnv, not EnvHarbor Community. |
| `screenshots/` | Upstream README images | The upstream product screenshots (`screen1`-`screen5`, `flyenv-mcp-*`). The fork's README does not use them because they show upstream branding. |

Rules for this folder: nothing here is copied into a new guide, and no archived file is updated to
match the current version. If one of these documents is ever needed as active material, move it to
the owning folder and make it current there instead of editing history in place.

Known broken reference, inherited: `upstream-dev-guide.md` embeds `./flow.png`, and that image was
never committed upstream, so it does not exist here either. The archived text is left unedited; the
missing image is not a consequence of the repository reorganisation.

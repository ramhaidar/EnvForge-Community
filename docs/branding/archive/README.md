# Branding kit provenance

This folder keeps the provenance of the EnvHarbor branding kit that was imported into the
repository on 2026-12-11. It holds one file, `kit-SHA256SUMS-20261211.txt`, and this note.

## What the checksum list is

`kit-SHA256SUMS-20261211.txt` is the checksum list that shipped inside the original kit, byte for
byte. It was created at the repository root as `SHA256SUMS.txt` and is reproduced here unchanged.

**It does not verify the current repository.** Its entries name paths from the original kit --
`PROMPT.md`, `README.md`, `project-overlay/`, and the `design/` files -- and the repository layout
has changed since. Specifically:

- `PROMPT.md` was never imported into this repository, so that entry has no target here.
- `README.md` in the kit is not this repository's `README.md`; the repository README is written by
  the fork and carries a different hash.
- `project-overlay/` and `design/` no longer exist at the repository root. `design/` became
  `docs/branding/assets/` and `docs/branding/previews/`; `project-overlay/` was removed after every
  one of its 20 files was proven byte-identical to its real destination (`build/icons/envharbor/`,
  `static/envharbor/`, `src/render/assets/envharbor-256.png`).
- `DESIGN.md` became `docs/branding/design-system.md`.

Do not run `sha256sum -c` against this file and treat a failure as corruption. It is a provenance
record of the kit, not a project integrity manifest, and it must never be used as a release
checksum manifest. Release checksum manifests live with the release artifacts
(`SHA256SUMS.txt` inside each candidate directory).

## Where the original kit bytes are

The unmodified kit was preserved outside the repository before anything was removed, at:

```
E:\EnvHarbor-builds\repo-archive\branding-kit-20261211\
  DESIGN.md  SHA256SUMS.txt  design\  preview\  project-overlay\
```

That directory is a recovery copy, not a release artifact. It contains only design material, no
source code and no credentials.

## Where the live material is now

| Material | Current path |
| --- | --- |
| Identity, palette, asset rules | `docs/branding/design-system.md` |
| Editable wordmarks, symbol, banner, tokens | `docs/branding/assets/` |
| Kit readme (original wording) | `docs/branding/kit-readme.md` |
| Installer and brand-board previews | `docs/branding/previews/` |
| Production icons (shipped) | `build/icons/envharbor/` |
| Tray assets (shipped) | `static/envharbor/` |
| About-panel asset (shipped) | `src/render/assets/envharbor-256.png` |

The shipped copies are the canonical product assets. `docs/branding/` holds design sources and
documentation only; nothing under `docs/` is packaged into the application.

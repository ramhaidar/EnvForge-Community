# Changelog

Format: date, change, evidence. Versions follow `docs/release/versioning-policy.md`.
Only changes verified in this review are listed; nothing here is a claim about
upstream history.

## 4.21.1 — unreleased candidate (2026-12-07)

Application version is unchanged from the baseline (`4.21.1`); this entry describes
the state of the release candidate, not a new version number.

### Branding

- Added the original EnvForge mark as vector sources plus a derived 16–512 px raster
  ladder, a 7-frame ICO, and NSIS installer graphics
  (`build/icons/envforge/`, `docs/legal/branding-assets.md`).
- Community builds now use the EnvForge icon for the executable, installer,
  uninstaller, installer header, and welcome panel
  (`configs/electron-builder.win.community.ts`).
- Tray and About page select EnvForge assets only in community builds
  (`src/main/ui/TrayManager.ts`, `src/render/components/About/index.vue`).
- Fixed the tray icon path: it referenced `static/32x32.png`, a file that never
  existed, so the tray image was empty.
- Fixed an unbranded German-and-33-more-locale string: `setup.windowsPrivilege.elevated`
  rendered the upstream product name while English was already neutral.

### Tests

- New: all-locale branding audit across 34 shipped locales
  (`scripts/community-locale-branding-test.ts`), with a mutation-checked allowlist.
- New: branding asset guard covering vectors, ladder, ICO frames, installer
  bitmaps, builder wiring, and the official build staying unchanged
  (`scripts/community-branding-assets-test.ts`).
- Registered the seven community test scripts that previously no script could run,
  plus `test:community` and `test:plugin-policy` aggregates.
- Repaired three test harnesses that had been failing silently:
  `renderer-operation-boundaries-test` (real plugin defect: raw `<el-switch>` in the
  ntp-server aside), `startup-documents-test` (missing vm stubs), `shell-init-test`
  (Windows path separator).

### Documentation

- `README.md` rewritten for a public audience; `SECURITY.md`, `CONTRIBUTING.md`,
  `THIRD_PARTY_NOTICES.md`, and the guides under `docs/guide/` added.
- `docs/release/` now holds the baseline, audit register, authoritative acceptance
  matrix, security review, relocation report, licence inventory, SPDX SBOM, and the
  redistribution report.

### Security remediation

- Removed the embedded RSA key pair from `src/fork/module/Host/HostFile.ts`. The old
  code "encrypted" `host.json` with a private key that shipped in the client and
  decrypted it with the neighbouring public key, so it provided neither confidentiality
  nor authenticity. `host.json` is now versioned plain JSON with a SHA-256 checksum;
  a file this build cannot read (legacy encrypted, tampered, unknown version) is
  preserved as `host.back.json` with an actionable error instead of being lost.
  Legacy encrypted site lists are not readable: see `docs/release/known-issues.md` (K13).
- Community builds no longer post feedback to `api.one-env.com`. The renderer writes the
  report to a file the user chooses and the success message says it was saved, not sent;
  the main-process handler rejects submission outright.
- New regression suite `scripts/community-host-store-test.ts` (8 tests) covers roundtrip,
  legacy format, tamper detection, preservation of unreadable files and the absence of
  key material in the source.

### Metadata

- `package.json` author, copyright and description now identify EnvForge Community
  contributors; the upstream FlyEnv/Pengfei Xu copyright is retained in the same
  string, in `LICENSE` and in `THIRD_PARTY_NOTICES.md`.

### Not changed

- No licence file edited. `LICENSE` (BSD-3) and `package.json` (MIT) still disagree;
  the owner decided to leave that gate BLOCKED.
- No dependency, lockfile, or Electron change.
- No change to activation, plugin integrity, install tokens, safeStorage, archive
  hardening, redirect policy, or official catalogue authorisation.
- No commit, tag, push, or release.

## Baseline

The source baseline for this candidate is `FlyEnv-20261207-194554.zip`, version
`4.21.1`, Electron `39.8.10`.

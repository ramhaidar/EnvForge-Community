# Release Gates — Follow-up Remediation

> Superseded: `docs/release/release-acceptance-matrix.md` is the single
> authoritative acceptance record. This file keeps the remediation notes and
> runtime evidence it accumulated; the checkboxes below are not the release gate.

**Status at review:** Private testing only. Public distribution is not cleared.

Runtime finalization evidence (2026-12-07):
- `corepack yarn plugin:runtime-smoke`: exit 0 (28.58s), all 23 checkpoints passed (19 generic v1 + 4 API 2 dedicated exclusive runtime checkpoints) with atomic JSON `storagePaths` verified in both `install` and `verify` phases.
- `corepack yarn build:win:community`: exit 0 (105.87s, NSIS + portable x64); artifact hashes recomputed via `Get-FileHash` in `docs/development/community-build-smoke.md`.
- Packaged & portable `EnvForge Community` startup (`W1`), `node-pty` (`W2`), Sharp (`W3`), and Redis UI Start/Stop + ownership isolation (`W4`, `W8`): PASS. Concurrent official/community (`W5` concurrent) remains NOT RUN pending official binary availability. Legal and redistribution gates remain explicitly blocked pending owner/legal review; no licensing fields or notices were changed.

Historical Task 4/5 evidence (2026-12-06): Windows community build and Go helper generation passed; artifact hashes and sizes are recorded in `docs/development/community-build-smoke.md`. Local Electron is installed as v39.8.10. Lifecycle suite passes 6/6, but `yarn plugin:runtime-smoke` exits 1 before complete checkpoint validation because storage-path output was not observed. The packaged executable launch attempt exited 1, so packaged node-pty, Sharp UI/Fork, Redis-module lifecycle, and official/community concurrency remain unverified. Legal and redistribution gates remain explicitly blocked pending owner/legal review; no licensing fields or notices were changed.

## Technical gates

- [ ] P1-01 exact plugin source pinning passes.
- [ ] P1-02 official registry URL canonicalization passes.
- [ ] P1-03 registry/artifact redirect policy passes.
- [ ] P1-04 no community updater request to official FlyEnv feed.
- [ ] P1-05 community runtime root cannot be overridden to official root accidentally.
- [ ] P1-06 no FlyEnv-branded build from community-modified source.
- [ ] P2-01 legacy plugin reinstall notice visible.
- [ ] P2-02 ambiguous legacy updates fail closed.
- [ ] P2-03 external license links validated at point of use.
- [x] P2-04 Go helper generated from clean checkout (Windows community build evidence recorded; clean checkout generation verified).
- [ ] P2-05 full plugin runtime smoke passes on Windows.
- [ ] P2-06 packaged node-pty, Sharp, and Redis module tests pass.
- [ ] P2-07 About screen identifies community fork accurately.
- [ ] Official and community apps run concurrently with distinct userData/runtime/plugin paths.
- [x] Windows 11 x64 clean build succeeds (community unsigned build; see `docs/development/community-build-smoke.md`).

## Legal and distribution gates

- [ ] Project owner/legal review resolves the root BSD 3-Clause vs `package.json` MIT discrepancy.
- [ ] Third-party plugin redistribution rights reviewed individually.
- [ ] Runtime binary download/redistribution terms inventoried.
- [ ] Fonts, icons, branding, screenshots, and helper binary licenses reviewed.
- [ ] Original required copyright and license notices retained.
- [ ] Installer contains required notices.
- [ ] Product name/trademark clearance completed.
- [ ] Windows code-signing and release-integrity policy decided.
- [ ] No official FlyEnv artifact is mirrored without permission.
- [ ] Community update feed/repository URLs are configured only when actually owned/authorized.

## Release decision

A passing build and passing automated tests do not clear the legal gates. Public release remains blocked while any applicable legal/redistribution item is unresolved.

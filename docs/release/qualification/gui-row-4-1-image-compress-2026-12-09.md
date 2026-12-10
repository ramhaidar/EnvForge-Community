# Packaged GUI row 4.1 — Image Compression, 2026-12-09

Candidate: `EnvForge-Community-4.21.1-win64-portable.zip`, SHA-256 `cbdd992799c133137a34b09e08afb5861c483757fb1dc9cba4ed663c9f282fa0`.
Executable after extraction: SHA-256 `f312db234fecdd7b770dd136687edd673bbd73051a62c536a1c03ecb529134ce`.
Environment: Windows Sandbox (10.0.26100, `WDAGUtilityAccount`, admin), packaged `win-unpacked` extracted from the ZIP, launched with `--remote-debugging-port=9222`, UI driven over CDP plus UI Automation for the native dialogs.

## Fixtures

| File | Bytes | Dimensions | SHA-256 |
| --- | --- | --- | --- |
| `img\solo.png` | 5582 | 480x320 | `f14c890ceeb547d4637600321e5a14b863d45151806ed458465b3ff5f3e1112b` |
| `img\a\shot.png` | 11853 | 600x400 | `edb4b8487dcdb3ad7d8d78ca10263f96710eef59f8a60a98e388be1d45e572a5` |
| `img\b\shot.png` | 12110 | 600x400 | `0faf7ff39f619ce27b19578dcaa7ef72581bc4eeb9901578e0ae01ecab32c379` |
| `out\sentinel.txt` | 26 | — | `7c3fb606701c21850bd9e3450255a139993867d25324e39fdd056500f93817f0` |

## Measured

Navigation: start-up stack chooser → "Show all modules" → "Apply and start" → sidebar "Tools" (`LI.non-draggable`) → `#/tools` → "Image Compression" card. The Tools route only mounts after the chooser is dismissed; attaching to the page before the app finishes its first paint yields a stale document, so the probe waits on the chooser state instead of the body text.

Add Image ("Add Image" button, `aria-label`) opens the native file dialog, class `#32770`, title `Open`:

- Cancel (`ESC`): dialog closes, image table stays at 0 rows.
- Single selection of `img\solo.png`: 1 row, read back from the app as `png 480x320 5.45 KB`.
- Multiple selection of `img\a\shot.png` and `img\b\shot.png` (identical basename `shot.png`): 3 rows, entries 2 and 3 both retained with their own sizes `11.58 KB` and `11.83 KB`. The colliding basename does not collapse or replace the earlier entry.
- Re-selecting `img\solo.png`, already present, leaves the table at 3 rows. Recorded as observed behaviour; the probe does not distinguish a deliberate de-duplication from a no-op.
- Adding a file twice across separate dialogs never produced a duplicate row.

Save Location: the folder button opens the native picker (class `#32770`, title `Select Folder`). The picker is found, focused and typed into, and its confirm control is reached by UI Automation and by a synthetic mouse click, but the app's `Save Location` input stays empty in every attempt. The confirm step of the Windows folder picker does not commit under automation in this environment.

Process button: clickable, `disabled=false` while a save location is missing. With `Save Location` empty the run writes nothing: `out` still contains only `sentinel.txt` with unchanged SHA-256, and all three source PNG hashes are unchanged after the click.

## Result

PARTIAL. Verified on the packaged candidate: Tools navigation, Add Image picker open, cancel, single selection, multiple selection with a colliding basename preserved as distinct rows, and the no-save-location guard that leaves sources and the destination untouched.

Not verified: the compression run itself and its output naming for colliding basenames. Remaining prerequisite: choose a `Save Location` interactively, which needs a manual step or an automation path that commits the folder picker. No product defect is recorded: the picker opened, accepted input and closed, and the app never wrote outside the selected directory.

No production code was changed for this row.

## Rerun 2026-12-10 — the folder picker commits, and the compression run is verified

Same candidate and archive bytes as above. The packaged tree was extracted from the ZIP by the corrected assembler (`scripts/assemble-community-zip.ts`, disposable output `D:\Mise\temp\zip-recheck-out`, extracted to `D:\Mise\temp\zip-recheck-extract`) and launched on the host with `ENVFORGE_COMMUNITY_DATA_ROOT=D:\Mise\temp\row41-data`, so no APPDATA profile was used.

Difference from the attempt recorded above, stated plainly: the picker's own `Folder:` edit was set through UI Automation and the dialog's `Select Folder` button was then pressed as a real click, instead of typing into the shell view. That committed: the app's `Save Location` input read back as `D:\Mise\temp\row41\out`. Nothing in the product changed between the two attempts, so the earlier PARTIAL records the automation path, not a product defect.

Fixtures for this rerun (different files, same shape): `img\solo.png` copied from `src/render/assets/256x256.png`, `img\a\shot.png` from `build/icons/128x128.png`, `img\b\shot.png` from `src/render/svg/img.png`.

Measured in the packaged UI:

- `Add Folder` on `img` added the folder's images (three files across two subdirectories).
- Process button: row 1 `png 128x128` `11.6 KB` → `11.32 KB`; row 2 `png 804x274` `191.91 KB` → `172.04 KB`.
- Outputs written under the chosen directory: `out\solo.png` 50,695 B SHA-256 `840ea160cf953bed…`, `out\a\shot.png` 11,592 B SHA-256 `98f669c265576c79…`, `out\b\shot.png` 176,167 B SHA-256 `3a7a88de88ed2f8e…`. Full hashes are in the run log of this session; the leading 16 hex characters are enough to keep the three outputs distinct in this record.
- Colliding basename: both `shot.png` inputs were written, under their respective subdirectories. The tool mirrors the source layout instead of flattening into one directory, so the collision the earlier attempt looked for cannot occur in this mode. Recorded as measured behaviour, not as a naming guarantee for any other input layout.
- Sources unchanged and still byte-identical to their originals: `img\a\shot.png` `1aebada37fd2b836…` = `build/icons/128x128.png`; `img\b\shot.png` `4729f73c41afb432…` = `src/render/svg/img.png`.

## Result — updated

PASS for the packaged UI path: Tools navigation, Add Image picker (open, cancel, single, multiple with a colliding basename kept as distinct rows), a real `Save Location` selection that commits, and an executed compression run whose outputs exist on disk with new bytes while the sources are untouched.

Not claimed: that every folder-picker automation path commits, or that output naming is collision-proof for a flattened source layout. The earlier PARTIAL text above is kept as the state it recorded.

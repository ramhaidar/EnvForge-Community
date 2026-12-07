# EnvForge Branding Assets — Origin and Licensing

Date: 2026-12-07. Author: created for this repository in this review session.

## What the identity is

A rounded-square tile in deep slate (`#111c2e` → `#0b1420`) carrying three
horizontal bars that read as an abstract "E", the middle bar rendered in a
teal-to-sky gradient (`#2dd4bf` → `#38bdf8`). The bar rhythm suggests stacked
build layers; the gradient bar is the "forge" accent. The running variant keeps
the same bars and adds a green status dot, so tray states stay distinguishable
while the silhouette is unchanged.

Deliberate properties:

- **Silhouette-first.** At 16×16 the mark reduces to three bars on a dark tile; no
  thin strokes or fine detail, so it survives at the smallest size Windows uses.
- **Light and dark compatible.** The tile is dark and self-contained; it does not
  depend on the surrounding theme, and the bars are `#f1f5f9` (near-white).
- **No confusing similarity.** It is not derived from, traced from, or inspired by
  the upstream FlyEnv logo or any other project's mark; it was drawn from scratch
  as an original geometric composition.

## Files (all committed, all derived from the vectors)

| File | Purpose | Format |
| --- | --- | --- |
| `build/icons/envforge/envforge-mark.svg` | canonical mark | SVG, viewBox 512 |
| `build/icons/envforge/envforge-mark-active.svg` | running-state tray variant | SVG |
| `build/icons/envforge/installer-sidebar.svg` | NSIS welcome panel | SVG, 164×314 |
| `build/icons/envforge/installer-header.svg` | NSIS header strip | SVG, 150×57 |
| `build/icons/envforge/16x16.png` … `512x512.png` | raster ladder (8 sizes) | PNG, RGBA |
| `build/icons/envforge/envforge.ico` | Windows icon | ICO, 7 PNG frames (16–256) |
| `build/icons/envforge/installerSidebar.bmp` | NSIS sidebar graphic | BMP, 24-bit, 164×314 |
| `build/icons/envforge/installerHeader.bmp` | NSIS header graphic | BMP, 24-bit, 150×57 |
| `static/envforge/32x32@1x.png`, `32x32_active@1x.png`, `…@2x.png` | tray icons | PNG |
| `src/render/assets/envforge-256.png` | About page tile | PNG |

Regenerate everything from the vectors with `yarn test:envforge-icons`
(`scripts/generate-envforge-icons.ts`, sharp + a hand-written ICO/BMP writer).

## Where the assets are used

| Surface | Selection |
| --- | --- |
| Windows executable and installer icon | `configs/electron-builder.win.community.ts` → `build/icons/envforge/envforge.ico` |
| NSIS installer/uninstaller icon, header and welcome panel | same config, `nsis.*` |
| Tray | `src/main/ui/TrayManager.ts` picks `static/envforge/…` only when `isCommunityBuild()` is true |
| About page | `src/render/components/About/index.vue` binds `app-icon--envforge` when `isCommunityEdition()`; the class resolves to `src/render/assets/envforge-256.png` |

The official build keeps `build/icon.ico` and `static/32x32@1x.png`. The community
config imports the upstream production config and overrides only these keys, so an
upstream build is unaffected (`scripts/community-branding-assets-test.ts` asserts
both directions).

The application has no splash window, so no splash asset is produced. The About
panel and the installer graphics are the branded surfaces the app actually shows.

## Authorship, licensing and trademark

- The mark, the gradients, the installer graphics and the derived rasters are
  original work created in this session. They carry the same licence as the
  repository's source (`LICENSE`); no third-party font or icon set was used. The
  installer SVGs use the generic `Segoe UI, Arial, sans-serif` font stack rather
  than embedding a font file.
- No upstream FlyEnv asset, logo, icon, or installer graphic was copied, traced, or
  recolored. `scripts/community-branding-assets-test.ts` asserts the EnvForge ICO
  is not byte-identical to the upstream one.
- **No trademark clearance is claimed.** A visual search or name search does not
  establish freedom to use a mark; that requires a legal opinion. Until the owner
  obtains one, treat "EnvForge" as an unregistered project name used in good faith,
  not as a cleared trademark.
- The About page states the relationship explicitly: "EnvForge Community — based on
  FlyEnv; not endorsed by upstream." The upstream copyright notice in `LICENSE` and
  the attribution in `THIRD_PARTY_NOTICES.md` are preserved unchanged.

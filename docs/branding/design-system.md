# EnvHarbor design system

## Identity

- Wordmark: **EnvHarbor**, mixed case, no spaces. Full distribution name: **EnvHarbor Community**.
- Edition label: COMMUNITY EDITION. Tagline: Your stack. Your harbor.
- Symbol: a harbor-shaped H/dock with two stacked water chevrons. The design uses rounded stroke caps and joins, no borrowed icon set, no gradients necessary for recognition.
- App tile: navy rounded square with teal dock and blue lower chevron. Keep the tile padding and glyph proportions. Don't stretch or rotate. At notification sizes use the supplied 32/64 px images rather than compressing a wordmark.
- Active tray: dark teal tile, mist-white upper glyph, teal water, green running dot with dark border. Retain actual app running-state semantics.

## Palette

| Token | Hex | Use |
|---|---|---|
| Harbor navy | #0B192C | App tile, dark identity background, text on light |
| Signal teal | #55D6CF | Main mark and accent on dark |
| Water blue | #3784EA | Lower water chevron, accents |
| Mist white | #F1F5F9 | Text and active symbol on dark |
| Light accent | #0F766E | Teal text/glyph on light |
| Light water | #2563EB | Blue glyph on light |
| Running | #22C55E | Running tray dot, not a generic success claim |
| Muted | #9CB1C7 | Secondary text on dark |

Keep existing functional UI colors and accessibility semantics. These tokens are a brand reference, not a mandate to globally restyle the application. Avoid teal text on white at small sizes. Use the supplied color-on-light symbol and wordmark-light on light surfaces; wordmark-dark and color-on-dark on navy/dark surfaces. Monochrome marks are available for constrained surfaces. Maintain clear space around the tile and avoid overlaying text on the symbol. Use system UI typography (Segoe UI / Arial / sans-serif); no font files are included. The design assets are editable SVG; text layout may vary by font renderer.

## Platform assets

| File family | Dimensions | Usage |
|---|---|---|
| `envharbor.ico` | 16, 24, 32, 48, 64, 128, 256 px | Windows executable, setup/uninstall/shortcut icon |
| `{size}x{size}.png` | 16 through 512 px, 8 sizes | App icon ladder |
| `installerSidebar.bmp` | 164 × 314, 24-bit RGB BMP | NSIS welcome/finish sidebar |
| `installerHeader.bmp` | 150 × 57, 24-bit RGB BMP | NSIS header |
| `32x32@1x.png` etc. | 32 × 32 and 64 × 64 | Tray idle/running |
| `envharbor-256.png` | 256 × 256 | About tile |
| `wordmark-light/dark.svg` | 640 × 160 viewBox | Documents, repository header |
| `repository-banner.png` | 1280 × 640 | Optional repository social graphic |

The SVG masters in `project-overlay/build/icons/envharbor/` are the authoritative app graphics. The supplied raster exports use CairoSVG and Pillow, with PNG-compressed ICO frames. The project's existing Sharp generator should be adapted and checked; a regenerated ladder can have different byte hashes but must preserve geometry and exact ICO frame equality within that generated set. Do not ship preview graphics or documentation assets inside the executable unnecessarily.

## Legal and provenance

Original geometric mark and installer layout produced for this request; no upstream FlyEnv or previous EnvForge graphic was copied. Generic font references are not font distributions. No trademark clearance is claimed. Preserve upstream attribution and existing licence/notice obligations, and record the owner's licensing decision for new project artwork separately from unresolved third-party code rights.

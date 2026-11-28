# SatPOV v2 PR 5 checkpoint (2026-11-28): the I3 control FAILS as required

## I3 control: every texture shifted 30 degrees (harness only)

`node scripts/satpov-v2-gate/imagery.mjs --control`: 640x360 measuring view, unlit read-back, PR 4d landing distance, `?t=2026-01-01T00:00:00Z`. **FAILS both checks on every body, as required; 0 errors.**

| Body | Grid: wrong cells / sampled | Landmark: best offset (limit 2°) |
|---|---|---|
| Mercury | 160 / 160 (every cell reads its east neighbour, e.g. (2,5)→(3,5)) | Caloris Planitia: 4.34° (dlon 3, dlat 3.5), NCC 0.572 |
| Venus | 160 / 160 | Maxwell Montes: 6.11° (dlon 2.75, dlat 6, on the search edge), NCC 0.207 |
| Mars | 160 / 160 | Olympus Mons: 7.95° (dlon −5.5, dlat 6, on the search edge), NCC 0.417 |
| Jupiter | 160 / 160 | — (no landmark on the giants) |
| Saturn | 160 / 160 | — |
| Uranus | 160 / 160 | — |
| Neptune | 160 / 160 | — |

I have not run the real (unshifted) check yet; that is step 2.

## Sources used per body

See `docs/imagery-credits.md` for URLs, quotes and credit lines.

| Body | Source | Shipped |
|---|---|---|
| Mercury | USGS MESSENGER MDIS colour mosaic 665 m (public domain, cite authors: Arizona State University) | 4096×2048, 1.42 MB |
| Venus | NASA Photojournal PIA00255 + PIA00256 (Magellan radar, "Credits: NASA/JPL"), cropped to 180° each, joined | 4096×2048, 1.27 MB |
| Mars | USGS Viking colour mosaic 925 m (public domain) | 4096×2048, 1.21 MB |
| Jupiter | OPAL 2025a (MAST, CC BY 4.0) | 3600×1800, 0.72 MB; poles beyond 84.7°N and 81°S filled |
| Saturn | OPAL 2026a | 1800×900, 0.15 MB; north of 70.8°N and the ring band filled |
| Uranus | OPAL 2026a | 721×361, 0.02 MB; south of about 9.7°N filled (42%, unobserved) |
| Neptune | OPAL 2026a | 721×361, 0.03 MB; north of 57.1°N filled |
| **Moon** | — | **placeholder** (Max: not shipped, source page states no licence and the download was refused) |

**Total added: 4.6 MB** (limit 12 MB). Every file is at most 4096×2048 and 1.5 MB.

Tools: macOS `sips` (crop, scale, convert) and headless Chromium's canvas (join, fill, JPEG encode). No package installed.

## Existing lines touched

- `src/satpov2/mount.ts`: **+21 / −1.** The one changed line is the `MountOptions` type, which gains `textures?: boolean`. The rest are additions:
  - the import;
  - the credit element;
  - the credit in `syncUi`;
  - the lazy load in `focusOn`.
- `src/satpov2/bodies.ts`: +10, 0 changed (`setTexture`).
- `src/satpov2/SatpovV2Page.css`: +17, 0 changed (`.sp2-credit`).
- **New:**
  - `src/satpov2/textures.ts`;
  - `public/textures/planets/*.jpg` (7);
  - `scripts/satpov-v2-gate/imagery.mjs`, `harness/imagery.html`, `harness/imagery-harness.js`;
  - `scripts/satpov-v2-gate/landmarks/*.png` (3 templates, 64×64, harness only);
  - `scripts/satpov-v2-gate/textures/build.mjs`.
- No file outside `src/satpov2/`, `public/textures/planets/`, the gate and docs.

## Time

- Step A: 14:46:04 to 14:49:07; resumed 14:57:05.
- Step 0: to 14:59:37.
- Step 1: 14:59:37 to about 15:03.

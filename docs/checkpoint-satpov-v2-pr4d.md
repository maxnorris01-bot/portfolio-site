# SatPOV v2 PR 4d checkpoint (2026-11-28): the Z1 control FAILS on `main` as required, step 2 goes ahead

## Z5 control: the Z1 landing check on a flag-on build of `main`

`node scripts/satpov-v2-gate/landing.mjs --dist <main, flag on> --tag control-main` (viewports 1280 x 800 and 390 x 800; fixture for the bucket; 0 errors). **0 of 16 pass.**

| Size (view) | Bodies | Disc along the centre column | Height fill | Width fill |
|---|---|---|---|---|
| 1280 (1222 x 565) | all 8 (Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune, Moon) | 565 px | **100%** (target 50 ± 2) | 46.2% |
| 390 (356 x 458) | Venus to the Moon (7) | 458 px | **100%** | **128.7%** (cap 80) |
| 390 (356 x 458) | Mercury | 356 px | **77.7%** | **100%** |

On `main` the flight lands at 1.1 radii. The disc then fills more than the whole view height, so the centre-column run is cut at the canvas edge (100%). Mercury at 390 reads 356 px, as if cut at the view width: a different side and a centre run cut by the frame; it fails either way.

Screenshots: `docs/shots-satpov-v2-pr4d/control-main-jupiter-1280.png` and `control-main-saturn-1280.png`.

## Derived distances (60 degree vertical FOV; Earth excluded)

| View | Landing (50% of height, cap 80% of width) | Zoom-in limit (100% of height, cap 80% of width) |
|---|---|---|
| 1280 x 800 viewport (view 1222 x 565) | **3.606 radii** (height rule) | **2.000 radii** (height rule) |
| 390 x 800 viewport (view 356 x 458) | **3.606 radii** (height rule: 50% of the height is 64% of the width) | **2.965 radii** (width rule: 80% of the width is 62% of the height) |

## Existing lines touched

- **`src/satpov2/camera.ts`: +9, 0 changed:** `distanceForFill`, `landingDistance`, `zoomInLimit`.
- **`src/satpov2/mount.ts`: +7 / −4.** The 4 changed lines:
  - the camera import gains `landingDistance, zoomInLimit`;
  - the landing line `const to = clampFocus({ ... dist: name === 'Earth' ? (earth ? EARTH_LAND : FOCUS_LIMITS.landDist) : landingDistance(w, h) ...})` (was `name === 'Earth' && earth ? EARTH_LAND : FOCUS_LIMITS.landDist`);
  - the pinch line and the wheel line call `zoomClamp` (a new helper: `clampFocus`, then the zoom-in limit for every body but Earth) instead of `clampFocus`.

  Drag-to-orbit, `focusAt`, `FOCUS_LIMITS` (1.05 / 2,500 / 1.1), Earth's distances and the 25-radii hand-off are unchanged.
- **`scripts/satpov-v2-gate/focus.mjs`** (labelled PR 3 gate maintenance, its own commit): F1 expects `landingDistance` for every body but Earth; F9 expects `zoomInLimit` as the wheel's minimum.
- **New:** `docs/satpov-v2-pr3-rules-amendment-2.md` (committed alone), `scripts/satpov-v2-gate/landing.mjs`.
- Nothing outside `src/satpov2/` and the gate.

## Time

- step 0: 14:20:09 to 14:21:11
- step 1: 14:21:11 to about 14:24

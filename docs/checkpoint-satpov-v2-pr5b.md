# SatPOV v2 PR 5b checkpoint (2026-11-28): the J4 control FAILS as required; four bodies stopped under J3

## J4 control: every texture shifted 30 degrees (harness only)

`node scripts/satpov-v2-gate/imagery.mjs --control`, 0 errors. **FAILS both checks on all eight bodies, as required.**

| Body | Grid: wrong / sampled | Landmark: best offset (limit 2°) |
|---|---|---|
| Mercury | 160 / 160 | Caloris 4.34° (NCC 0.572) |
| Venus | 160 / 160 | Maxwell Montes 6.11° (search edge, NCC 0.207) |
| Mars | 160 / 160 | Olympus Mons 7.95° (search edge, NCC 0.417) |
| **Moon** | 160 / 160 | **Tycho 2.47°** (NCC 0.082) |
| Jupiter, Saturn, Uranus, Neptune | 160 / 160 each | — |

**Note:** Tycho's control fails by a thin margin: 2.47°, only just past the 2° limit, at an NCC of 0.08, so no real match exists anywhere in the search. The check can see a 30-degree error on the Moon only through the offset; a correlation floor would have made it fail clearly. I have not run the real (unshifted) Tycho check yet; that is step 2.

## Sources used and real coverage per body

| Body | Source | Real data | Status |
|---|---|---|---|
| **Moon** | USGS LROC WAC Global Morphology Mosaic 100 m (public domain; cite Arizona State University), greyscale | **100%** (`textures/sources/moon.json`: every pixel from LROC WAC; 0 zero-value source pixels; 0 constant rows) | **new, shipped** |
| Mercury, Venus, Mars | unchanged from PR 5 | 100% | unchanged |
| Jupiter | PR 5 (OPAL 2025a) | 93.5% (6.5% filled) | **stopped (J3):** real data beyond 84°S not found on an allowed host (Cassini filled its own south cap; JunoCam is on SwRI) |
| Saturn | PR 5 (OPAL 2026a, iteration 1) | 85.6% | **stopped (J3):** no agency map with a stated licence covers the poles or the ring band |
| Uranus | PR 5 (OPAL 2026a) | 57.7% | **stopped (J3):** the south exists only in 1986 Voyager images, not as a map |
| Neptune | PR 5 (OPAL 2026a) | 86.4% | **stopped (J3):** the far north was in darkness in 1989; no map exists |

Details and options for each stopped body: `docs/imagery-gaps.md`.

## Existing lines touched

- `src/satpov2/textures.ts`: +3 / −1. The one changed line is the header comment (it said the Moon had no texture). The additions are the Moon entry and its comment.
- `src/satpov2/bodies.ts`: +3, 0 changed (the Moon copy in Earth's pass gets the texture too).
- Gate:
  - `imagery-harness.js` +3 / −3: the Moon in `BODIES` and `RKM`, Tycho in `LANDMARKS`;
  - `imagery-preview.mjs` +4 / −4: the Moon, its wording, the J6 resource-line exclusion;
  - `landing.mjs` +19 / −5: the silhouette method, PR 4d amendment 1;
  - `textures/build.mjs` +5 / −2: `--only`, BMP input, the Moon job.
- **New:**
  - `public/textures/planets/moon.jpg` (1.40 MB);
  - `scripts/satpov-v2-gate/textures/moon.py`;
  - `textures/sources/moon.json`;
  - `landmarks/lm_tycho.png`;
  - docs: rules, gaps, PR 4d amendment 1.
- Nothing outside `src/satpov2/`, `public/textures/planets/`, the gate and docs.

**Size added: 1.40 MB** (moon.jpg); repo textures 5.9 MB in total (limit 14 MB).

## A definition I must correct

The locked rules state the J5 seam limit "3 luma levels, which PR 5's Venus 60°E join gives when measured this way". **I did not measure the Venus join; the number is unverified.** J5 does not apply in this PR (the Moon has no join, and the bodies that would have joins are stopped). Max decides whether to amend it before any join ships.

## Time

- Step A: 15:40:47 to 15:46.
- Step 0: to 15:46:21.
- Step 1: 15:46:21 to about 15:49.

## Iteration 3 (amendment 3, approved by Max): the Moon's brightness

- **Stretch:** out = round(255 × min(1, in / 209)^(1/1.4)) on every pixel.
- **Median luma:** 64 before, 109 after (shipped JPEG).
- **Clipping:** 0.39% of pixels map to 255 before the JPEG; 0.00% are exactly 255 in the shipped file. `moon.jpg` is 1.48 MB.
- **Imagery gate, real run:** PASS, all 8 bodies 0 of 160 wrong; Tycho 0° with NCC 0.674 (was 0.662).
- **Control:** FAILS on all 8 as required; Tycho 4.0° with NCC 0.086.

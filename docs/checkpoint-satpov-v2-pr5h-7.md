# SatPOV v2 PR 5h checkpoint 7: Uranus colour build adopted

Branch `feat/satpov-v2-smart-fills`. Max's decision (2026-12-03): the blue-join exception is extended from 4.90 to **4.95** (the measured value on the shipped JPEG; 4.90 was pre-JPEG). Recorded first, in addenda to `docs/satpov-v2-pr5h-uranus-amendment-4.md` and `docs/satpov-v2-pr5h-exceptions.md`.

**Adopted as it is** from `wip/satpov-v2-pr5h-uranus-colour` (commit `36465b8`): `uranus.jpg` 13,785 B, the longer credit line and its wording checks. No re-tuning, no re-encoding. **A fresh build is byte for byte identical to the adopted file**, and the adopted file is identical to the preserved branch's (0 diff lines in `src/` and `public/`).

## Granted exceptions (no number may be worse)
1. Red gain **2.13** against the bound 2.0 (red 2001 is 2.129).
2. Blue channel at the 4 N join **4.95** against the tolerance 4.0, on the shipped file (4.90 before JPEG).
3. Seam at the 4 N join **1.68** against 1.01 before JPEG, and **2.99** against 2.4 after JPEG.

## Rules, on the shipped file

| Rule | Result |
|---|---|
| Coverage; mask; pixels lacking a channel | **PASS:** 100%, 0 filled; `uranus-hst-mask.json` 0 uncovered; red 0, blue 0 |
| Mixing (colour from under half of the green weight; limit 2%) | **PASS:** red 0.00%, blue 0.443% |
| Green anchor | **PASS:** identical to today's before JPEG (max difference 0); after JPEG against checkpoint 3's file mean 0.746, max 4 |
| Gains | **PASS (granted):** R 1.616 / **2.1289** / 1.925 / 1.898, B 0.730 / 0.713 / 0.834 / 0.840 (1997 / 2001 / 2003 / 2006); calibration band 12.0 to 4.5 N; OPAL variation 1.11% (R/G) and 0.04% (B/G), Hubble 0.55 to 1.17% and 0.29 to 0.66% |
| Blank pixels (luma under 10) | **PASS:** 0 |
| Hue overlay check | **PASS:** 0 on uranus.jpg, jupiter.jpg, neptune.jpg and all 9 renders |
| I3 and J4 orientation | **PASS;** the control (textures turned 30°) FAILS on every body |
| E5 join | **PASS:** 4.95 against 5.19 after JPEG (4.90 against 5.49 before) |
| Block check | **PASS:** vertical run 8 against 9 after JPEG (7 against 8 before); control (5g Neptune amendment 2) FAILS, 21 against 14 |
| **Seam** | **PASS (granted):** 1.68 against 1.01 before JPEG, 2.99 against 2.4 after: exactly the granted numbers |
| Colour (a) no saturated cyan | **PASS:** south mean chroma 60.98 against the north's 95th percentile 90.0 |
| **Colour (b) join colour** | **PASS (granted):** differences R 1.54, G 2.95, **B 4.95** (granted 4.95) |
| Colour (c) hue range | **PASS:** 53.5° against the single tint's 2.1° on the JPEG (pre-JPEG 236.5° against 169.5°; hue is unstable at low chroma, so both are reported) |
| Lazy loading and the 404 case | **PASS:** imagery-preview 14 of 14 |
| Credit box, 390 / 1011 / 1280 | **PASS:** Uranus contrast 15.56 / 17.33 / 17.33, overlaps 0, wording true (pr5d-preview 12 of 12); Jupiter 15.26 / 17.33 / 17.33 |
| Tests, typecheck, lint | **PASS:** 936 pass, 0 fail; both pass |
| PR 1 flags | **PASS:** 27 of 27 |
| Main chunk | **PASS:** 244,772 B against the main build (349bf13), **+0 B** |

## Bytes (against main)

| Texture | main | branch | Added |
|---|---|---|---|
| uranus.jpg | 9,392 | **13,785** | **+4,393** |
| jupiter.jpg | 722,428 | 919,388 | +196,960 |
| neptune.jpg | 14,942 | 20,044 | +5,102 |
| **Total** | | | **+206,455** |

## Renders and page
- **Renders** (shipping branch itself): `~/Desktop/Projects/satpov-v2-pr5h-shots/checkpoint-7/`
  - Uranus: the view Max saw, the south pole lit (1 Jul 1997), 3/4 views across the 4 N join (1997 and 2026), the north pole;
  - Jupiter and Neptune: both poles, unchanged controls.
- **Local page:** `cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev`, then http://localhost:5173/satpov-v2.

## Bent or unverified
- **Uranus's south colour** is scaled to OPAL's colour ratios, not an absolute colour; the epochs (1997 to 2006) differ from the north's (2026).
- **Uranus orientation** is from Hubble's pointing data; the image-based pole check could not discriminate on the featureless south.
- **Main chunk comparison** reuses the main build from checkpoint 2 (main is still `349bf13`), not a new build, because a fresh one needed a temporary worktree.
- **Not re-run:** PR 2 to 4d, rings and drag gates (only credit strings and textures changed).
- **Kept:** `wip/satpov-v2-pr5h-uranus-colour` and `wip/satpov-v2-pr5h-preview`, until Max confirms the merge.

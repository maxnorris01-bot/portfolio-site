# 2026-11-28 SatPOV v2 PR 4d: focus distance

## Time

- step 0 (read, rules): 14:20:09 to 14:21:11
- step 1 (camera change, PR 3 amendment 2 and gate maintenance, landing gate, main flag-on build, control, checkpoint): 14:21:11 to 14:23:53
- step 2 (Z1 to Z7, no iteration used): 14:24 to 14:34

**Verdict: FAIL on Z1 (Saturn) and Z2, both on my measurement definitions; Z3, Z4 and Z6 pass.**
- Z1: 14 of 16 land at 50.0 to 50.4% of the height.
- Saturn reads 75%: its rings cross the centre column, which my definition assumed they would not. The globe is at the same 3.606 radii as every other body.
- Z2: the zoom-out check counts the constant 9 px planet marker. The 390 px zoom-in readings spread 76 to 83% of the width (Jupiter 83.4% against my 81% tolerance), although the camera limit is the same 2.965 radii for every body.
- I did not spend the iteration on definitions; an amendment is Max's call.

## What changed

`src/satpov2/camera.ts` (+9: `distanceForFill`, `landingDistance`, `zoomInLimit`) and `src/satpov2/mount.ts` (+7 / −4: the import, the landing line, the pinch and wheel clamps through `zoomClamp`). Earth's distances, the 25-radii hand-off, drag-to-orbit and the zoom-out limit (2,500 radii) are unchanged. Nothing outside `src/satpov2/` and the gate. PR 3 amendment 2 (F1) and PR 3 gate maintenance (F1, F9) are in their own commits.

## Rules table

| Rule | Control (`main`) | This PR |
|---|---|---|
| Z1 landing | **0 of 16**: 100% of the height at 1280 (565 px of 565), 100% height / 129% width at 390 | **14 of 16**. 1280: 284 px = 50.3% of the height, 23.2% of the width, for 7 bodies. 390: 50.0 to 50.4% of the height, 64.3 to 64.9% of the width. **Saturn 75.0% / 74.9%** (rings in the column; see the verdict) |
| Z2 zoom-in | — | 1280: wheel and pinch stop at 100% of the height (46.2% of the width), the limit exactly. 390: wheel and pinch read 59.2 to 64.8% of the height and **76.1 to 83.4% of the width** (Jupiter over my 81% tolerance). Orbit works at the minimum for all 6 cells. **Zoom-out:** the run is 8 to 17 px, the planet's 9 px marker (my "≤ 2 px" missed it); `maxDist` 2,500 is unchanged in the code. |
| Z3 flights | — | PR 3's F3 scored: unchanged from its record (0 of 9, the known off-centre probe definition; hand-off jumps ≤ 0.07 px, 0 pops, 0 steps above 3 × median). F3 diagnostic (amendment 1): 9 of 9, 0 lost, worst jump 0.0085 px. F1 shipped flights land at 3.605551 radii (Earth 1.1) and return, 0 errors. |
| Z4 old gates | — | PR 3 amendment 2 committed alone. F2: 38 of 38 cells, including both 0.5-radii controls (the sabotage still fails 1.25 / 1.80 px; the real build gives 0.19 / 0.19 px); no cell unreachable. F9: the wheel minimum is 2.000 radii on the 640 x 360 harness. |
| Z5 control | **fails as required** | — |
| Z6 regressions | — | PASS. PR 1 flags 27 of 27 (control fails 2 of 9). PR 2 17 of 17. PR 3 16 of 18 (the same two known F3 failures as before). PR 4 `--round2`: only its two accepted artefacts. Tests 952, 0 fail, none edited. Build, typecheck and lint pass. Entry chunk −1 / +0 B. Page text equal to `main`; `check:layout` equal to `main`. No noindex. |
| Z7 caps | — | About 14 minutes, 4 screenshots, 0 iterations, no server left running. **One extra build:** `main` flag-off for the page-text comparison. **PR 3's gate ran twice:** the scored run and the `--f3-centre` diagnostic, as my Z3 definition named both. |

## Max's look

```
cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev
```

Open `http://localhost:5173/satpov-v2`. Choose and look at:
- Jupiter;
- Saturn: do the rings fit?
- Neptune, Mercury, the Moon.

Wheel zoom in and out on each. Stop with Ctrl+C.

## Could not verify

- Saturn's disc alone (the column includes its rings).
- The 390 px zoom-in spread per body.
- Safari, a real GPU, a phone.

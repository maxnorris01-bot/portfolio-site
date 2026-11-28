# 2026-11-28 SatPOV v2 PR 5: real planet textures

## Time

- Step A (sources): 14:46:04 to 14:49:07. **Stopped:** the Moon's NASA SVS file downloads were cut off by the network (curl exit 56; 4k TIFF twice, 2k JPEG once). `docs/imagery-needed.md` written as the brief says. No rules, code or textures committed.
- resume (re-download of the seven files, byte-identical; Venus geometry; conventions): 14:57:05 to 14:59
- step 0 (rules): 14:59 to 14:59:37
- step 1 (textures, credits, loader and credit line, I3 harness, control, checkpoint): 14:59:37 to 15:03:15; stopped at the mandatory checkpoint
- step 2 (I1 to I9, iteration 1 on Saturn's texture, report): 15:04 to about 15:18

**Verdict: PARTIAL, with three open items for Max; I7 is his.**
- I1, I2, I3 and I5 pass.
- I4 passes except that Chromium logs one network line for the forced 404.
- I6: six bodies look right; Saturn still shows coloured streaks in its ring band after the one iteration.
- I8 passes except PR 4d's landing gate reads lower on textured Mercury and Saturn (12 of 16, from 14 of 16). Camera code is unchanged; the drop is probably its measurement.

## What changed

- **`src/satpov2/textures.ts`** (new):
  - the seven bodies' files, longitude conventions and credit lines;
  - `mapTexture`, the one mapping, used for the shipped files, the grid and the control;
  - `loadPlanetTexture`, lazy and cached, null on failure.
- **`bodies.ts`** +10: `setTexture`, which turns the material white, sets the map and hides the graticule.
- **`mount.ts`** +21 / −1: the `textures` option (the one changed line is the `MountOptions` type), the credit element, the lazy load on focus, the credit in `syncUi`.
- **`SatpovV2Page.css`** +17: `.sp2-credit`, bottom right above the time caption.
- **`public/textures/planets/*.jpg`:** 7 files, 4.6 MB.
- **Gate:**
  - `imagery.mjs` (I3, plus `--serve` for I7), `imagery-preview.mjs` (I2, I4, I6);
  - harness `imagery.html` / `imagery-harness.js`;
  - landmark templates;
  - `textures/build.mjs`;
  - PR 3 harness maintenance (textures off).

No file outside `src/satpov2/`, `public/textures/planets/`, the gate and docs.

## Rules table

| Rule | Control (shifted 30°) | Real run |
|---|---|---|
| I1 licences | — | PASS: a row per shipped texture in `docs/imagery-credits.md` (page, file, retrieval 2026-11-28, quoted statement, credit line). The Moon is flagged as not shipped. Venus's JPL texture page (no licence) is not used. |
| I2 credit on screen | — | PASS: all 7 bodies at 1280 with the required wording (radar for Venus; "cloud tops as of …, not the planet's present appearance" and what is filled for the giants); contrast 17.33:1 (limit 4.5) at 1280 and 390 (Jupiter, the longest line); 0 overlaps with the toolbar, labels or time caption |
| I3 orientation | **FAILS as required**: grid 160 of 160 cells wrong on every body; landmarks 4.34°, 6.11° and 7.95° off | PASS: grid 0 of 160 wrong on all 7 bodies. Olympus Mons 0° (NCC 0.919), Caloris 0° (0.949), Maxwell Montes 1.57° (dlon −3.75 at 65°N, NCC 0.96). 0 errors. |
| I4 loads | — | Lazy PASS (0 texture requests on load; one file per body visited, 1 to 7). Delayed PASS (served at 3.0 s, textured at 4.0 s, flight not blocked, 0 errors). Failed **FAIL by my definition only**: the placeholder stays, the flight completes, 0 script errors, but Chromium logs one "Failed to load resource: 404" line, which my "0 console errors" counted. Main chunk +1 / +4 B. |
| I5 size | — | PASS: Mercury 1.42, Venus 1.27, Mars 1.21, Jupiter 0.72, Saturn 0.13, Neptune 0.03, Uranus 0.02 MB; all at most 4096×2048; 4.6 MB in total; static files, no bucket or CORS change |
| I6 look | — | Screenshots at 1280: `docs/shots-satpov-v2-pr5/{mercury,venus,mars,jupiter,saturn,uranus,neptune}-1280.png` (7). Venus, Uranus and the others: shading, no seam, graticule hidden, rings drawn. **Saturn (first run):** a dark, streaky band across the planet. **Iteration 1** filled its 128 dark rows; coloured streaks just below remain (seen on the texture; the Saturn screenshot is from the first run). |
| I7 performance | — | Max (commands below) |
| I8 regressions | — | PR 1 flags 27 of 27 (control fails 2 of 9). PR 2 17 of 17. PR 3 16 of 18 (its two known F3 failures; run with textures off). PR 4 `--round2`: only its two accepted artefacts. **PR 4d landing:** Z1 12 of 16 (was 14 of 16): Mercury 47.3% and Saturn 37.5% (was 50.3% and 75%). Camera code is unchanged; probably the column run stopping at dark texture pixels, not verified. Z2 unchanged. Tests 952, 0 fail; build, typecheck and lint pass; page text and `check:layout` equal to `main`; no noindex. |
| I9 caps | — | About 33 minutes in all (Step A 3, then 14:57 to about 15:18), 7 screenshots, 1 iteration (Saturn). **One extra build per variant was not needed;** the Saturn fix is a static file, so the gate builds from before it were reused for the regression gates. The final `npm run build` includes it. |

## Max's commands

I7 (Safari):

```
cd ~/Desktop/Projects/portfolio-site && node scripts/satpov-v2-gate/imagery.mjs --serve
```

1. Open `http://127.0.0.1:4463/scripts/satpov-v2-gate/harness/imagery.html?mode=fps`.
2. Press **Solar view 10 s**, then **Jupiter (landing, real texture) 10 s**, then **Jupiter 8k (harness only) 10 s**. The 8k texture is upscaled in the page at runtime, not shipped.
3. Read the line at the bottom each time: the median and 5th-percentile fps. Pass for the first two is a median of at least 50 and a 5th percentile of at least 30; the 8k reading is for information only.
4. Stop the server with Ctrl+C.

By-hand look:

```
cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev
```

Open `http://localhost:5173/satpov-v2`. From the focus list choose, in turn:
- Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune: textures and credit lines;
- the Moon (placeholder).

Saturn's ring band and Uranus's filled south are the spots to judge. Stop with Ctrl+C.

## Could not verify

- Licence wording, read from the agency pages only.
- A real GPU, Safari, a phone.
- The giants' longitude conventions beyond their readmes (no landmark there).
- Planetographic latitudes are drawn on a sphere (up to about 4° on Jupiter and Saturn).
- The Saturn screenshot after iteration 1.
- The cause of PR 4d's lower readings.

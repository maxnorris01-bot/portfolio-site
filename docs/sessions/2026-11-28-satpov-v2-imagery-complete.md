# 2026-11-28 SatPOV v2 PR 5b: complete planet imagery

## Time

- Step A (sources, body by body): 15:40:47 to 15:46. Moon proceeds; Jupiter, Saturn, Uranus and Neptune stopped under J3 (`docs/imagery-gaps.md`). No download refused.
- Step 0 (rules): to 15:46:21.
- Step 1 (Moon build, product, gates, PR 4d amendment, control, checkpoint): 15:46:21 to 15:48:53; stopped at the mandatory checkpoint.
- Max's decisions, then step 1b (Venus seam measure, JunoCam and OPAL sources, amendments 1 and 2, Saturn and Jupiter builds, control again): 15:54 to 16:06:30.
- Step 2 (J1 to J9, iteration 1 on Saturn, report): 16:06:30 to about 16:20.

About 40 minutes in all (cap 90). Each step was within 25 minutes.

## Verdict: PARTIAL; J5 fails on Saturn and Jupiter stopped again. J7 and the look are Max's.

- **Ships:**
  - **the Moon:** LROC WAC, greyscale, 100% real data;
  - **Saturn's ring band:** real data from OPAL 2024a.
- **Saturn J5 seams:** the first run failed at the north join and passed at the south join. **Iteration 1** passes the north join and fails the south join by 1.08 levels over the limit.
- **Jupiter:** the JunoCam composite left 20,984 north-cap pixels without real data (1.21% of the caps), so it stops under J3 and keeps PR 5's texture.
- **Open and labelled (amendment 1):** Saturn's north cap, Uranus and Neptune.

## Rules table

| Rule | Control (shifted 30°) | Real run |
|---|---|---|
| J1 licence | — | PASS. **Credits rows:** the Moon (USGS, public domain, cite ASU); Saturn's 2024a band (OPAL, CC BY 4.0, date from the cycle README); JunoCam (CC-BY line quoted; marked not shipped). **Not used:** the Cassini PDS map, which states no licence. |
| J2 credit line | — | PASS: 8 bodies at 1280 with the required wording; contrast 17.33:1 at 1280 and 390; 0 overlaps.<ul><li>**Moon:** "LROC WAC … greyscale".</li><li>**Saturn:** "composite of 14 Sep 2026 and 22 Aug 2024 …". It still says "north polar cap filled in", as decided.</li><li>**Jupiter, Uranus and Neptune:** keep PR 5's lines, including "filled in" (open, amendment 1).</li></ul> |
| J3 zero fill | — | **Moon 0%** (`sources/moon.json`). **Saturn's ring band 0%**: all remaining fill is north of about 71°N, the cap left open as decided, 8.3% of the map. **Jupiter: FAIL, not shipped**: 20,984 cap pixels with no real data (73 to 89°N). Uranus and Neptune unchanged (open). |
| J4 orientation | **FAILS as required, twice.** At the checkpoint, and again after the Tycho floor: 160 of 160 cells wrong on all 8 bodies; Caloris 4.34°, Maxwell 6.11°, Olympus 7.95°; Tycho 2.47° with NCC 0.082, now under the 0.30 floor. | PASS: grid 0 of 160 wrong on all 8 bodies; Olympus Mons 0° (NCC 0.919); Caloris 0° (0.949); Maxwell Montes 1.57° (0.96); **Tycho 0° (NCC 0.662)**. Saturn's band is checked by the grid on its own cells. **Jupiter's cap grid (not shipped) FAILED:** 178 of 175,208 pixels wrong, all within 3° of the poles, where one map pixel spans more longitude than the test's margin. |
| J5 seams | — | **FAIL (Saturn).**<ul><li>**Limit:** 1.6 luma, from the measured Venus join (1.32, 0.78 above natural).</li><li>**First run:** north join 15.7°N excess 10.39 FAIL (on a real zone edge: 2024a alone steps 8.6 there); south join 1.5°N −0.46 pass.</li><li>**Iteration 1** (north edge to 18°N, gains per edge): north 18.5°N −2.29 pass; south 1.5°N **2.68 FAIL**.</li><li>**Shipped:** iteration 1.</li><li>**Screenshots:** one per body. Saturn's shows the first-run texture.</li></ul> |
| J6 size and load | — | PASS.<ul><li>**Sizes:** Moon 1.40 MB 4096×2048; Saturn 0.11 MB; all others unchanged; each at most 1.5 MB and 4096×2048; repo textures 6.9 MB in total.</li><li>**Lazy:** 0 texture requests on load; 1 to 8, one per body.</li><li>**Delayed:** served 3.0 s, textured 4.0 s, not blocking.</li><li>**Failed:** placeholder kept, flight completes, 0 script errors. The browser's one 404 line is excluded (the locked clarification).</li><li>**Main chunk:** +200 B gzip (76,164 to 76,364).</li></ul> |
| J7 performance | — | Max (commands below) |
| J8 regressions | **PR 4d's control** on the old centre-line method: 14 of 16, Mercury still short (47.3%). Saturn now reads 50.3% with the old method too, because its dark band is gone. | **PR 1:** flags 27 of 27. **PR 2:** 17 of 17. **PR 3:** 16 of 18, its two known F3 failures. **PR 4 `--round2`:** only its two accepted artefacts (Back 1.47 px, 0.20%; E4 line pixels). **PR 4d landing (silhouette, amendment 1):** **16 of 16**. **Tests:** 936 pass, 0 fail, none edited. **Typecheck** (`tsc -b`) and **lint:** pass. **No noindex.** **Files:** none outside `src/satpov2/`, `public/textures/planets/`, the gate and docs. **`check:layout`: CRASHED** in the UI Editor cards (`check-layout.mjs:644`, `getBoundingClientRect` of null), not compared with `main`. This branch changes no file it reads. |
| J9 caps | — | See below. |

## Caps

- **Time:** about 40 of 90 minutes.
- **Screenshots:** 8 of 10.
- **Iteration:** 1 (Saturn).

**Broken or bent (disclosed):**
- **No baseline test run at the start of PR 5b.** Tests ran once, at the end.
- **`check:layout` ran twice.** The first run had no `PLAYWRIGHT_DIR` and did not start; the second crashed.
- **New build scripts were rerun after early failures, before any reported result:**
  - Saturn's composite: one assert crash;
  - Jupiter's cap grid: one crash and one added breakdown run;
  - `seams.py`: one argument error.
- **One extra typecheck** (`tsc -b`), because the flag check's builds do not typecheck.
- **The regression gates ran on builds made before iteration 1's Saturn file** (a static file only). The final shipped texture is the committed one.

## Max's commands

J7 (Safari):

```
cd ~/Desktop/Projects/portfolio-site && node scripts/satpov-v2-gate/imagery.mjs --serve
```

1. Open `http://127.0.0.1:4463/scripts/satpov-v2-gate/harness/imagery.html?mode=fps`.
2. Press **Solar view 10 s**, then **Jupiter (landing, real texture) 10 s**. Jupiter's texture is PR 5's (unchanged); the Moon is the new texture.
3. Read the median and 5th-percentile fps each time. Pass is a median of at least 50 and a 5th percentile of at least 30.
4. Stop with Ctrl+C.

By-hand look:

```
cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev
```

1. Open `http://localhost:5173/satpov-v2` and choose all eight bodies in turn.
2. Check the **Moon** (new, greyscale) and **Saturn's band** joins at about 18°N and 1.5°N. The south one is over the limit.
3. Jupiter is PR 5's texture, with no JunoCam joins.
4. Stop with Ctrl+C.

## Could not verify

- **The JunoCam north maps' longitude direction:** this stays unverified, but Jupiter did not ship.
- **`check:layout` against `main`:** it crashed (see J8).

## Iteration 3: the Moon's brightness (amendment 3, approved by Max)

**Results:**
- **Stretch:** levels 0 to 209 (99.6th percentile + 1), then gamma 1.4: out = round(255 × min(1, in / 209)^(1/1.4)).
- **Median luma:** 64 → 109.
- **Clipping:** 0.39% of pixels at 255 before the JPEG; 0.00% exactly 255 in the shipped file. `moon.jpg` is 1.48 MB, 4096 × 2048.
- **Credit line:** "greyscale, brightness adjusted".
- **J3:** still 0% fill.
- **Imagery gate, real run:** PASS. Tycho 0° with NCC 0.674.
- **Control:** FAILS as required. Tycho 4.0° with NCC 0.086; grid 160 of 160 wrong on all 8.
- **Typecheck and lint:** pass, one run each. No other gates and no test suite, as scoped.

**Screenshots:** `moon-1280-before-stretch.png` (the step 2 one, renamed) and `moon-1280-stretched.png`. That makes 9 of 10.
- The new shot was taken by `moon-shot.mjs` on the step 2 flag-on build, with the new `moon.jpg` copied in.
- Its credit line is therefore the **old** wording ("greyscale."). The new wording is in the source and passes the typecheck, but no screenshot renders it.
- It flies straight to the Moon, while the old shot came from Neptune, so the visible face differs.

**Caps:**
- This is the third iteration, approved by Max.
- One extra screenshot script (`moon-shot.mjs`) was added.

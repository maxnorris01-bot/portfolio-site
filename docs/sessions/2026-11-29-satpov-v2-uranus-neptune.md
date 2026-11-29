# 2026-11-29 SatPOV v2 PR 5d: Uranus south from Voyager 2, Neptune north as a labelled estimate

## Time

- Start 11:06:02. Branch, head `9bab2b6` and a clean tree confirmed. Baseline tests: 936 pass, 0 fail.
- Step A (sources, Webb): 11:06:02 to 11:08:22. Checkpoint 1: STOPPED for Max (Voyager licence; navigation plan).
- Step 0 (rules, after Max's checkpoint 1 decisions): 12:51:25 to 12:51:57
- Step 1 (Uranus mosaic, first run and one diagnostic): 12:51:57 to 12:54:26. Checkpoint 2: STOPPED, the pole check does not verify (limb darkening dominates the symmetry measure).
- Iteration 1 (amendment 1, crescent rotation): 13:13:46 to 13:15:11. STOPPED: the crescent sky roll (355.4) differs from the mapping frames' (about 201.6) by about 154 deg, so it cannot be carried over; Uranus job reverted; option 3 offered.
- Amendment 2 build (rule run and the 4 degree diagnostic): 13:18:23 to 13:20:18. Checkpoint 3: STOPPED (every pair misses the 3 degree rule by 0.1 to 0.9 deg; join luma 77.1; nothing shipped).
- Amendment 3 build: 13:22:44 to 13:24:07. STOPPED: E3 100% and E4 pass; E5 fails (54.5 vs reference 6.94, Voyager saturates) and E7 fails (BMP row-padding bug in my writer); nothing shipped.
- Amendment 4 (last Uranus attempt): 13:26:14 to 13:27:29. E3 100%, E4, E7 0 and the BMP check pass; clipping fixed (p99 103/188/193, 0 at 255); E5 FAILS (33.88 vs 6.94). Uranus restored to PR 5; finishing with Neptune only.
- Step 2 (Neptune estimate, preview gate): 13:27:30 to 13:29. Final run: 13:29 to 13:38:17.

About 39 minutes of the 90-minute cap: step A 2, step 1 with four Uranus attempts about 17, Neptune about 2, final run about 9.

## Verdict: PARTIAL

- **Neptune ships** its labelled north estimate (E6, E9 and E10 pass), but **E7 fails** on OPAL's own limb artifacts south of 57° N.
- **Uranus did not ship:** E5 failed in all attempts. Its south stays PR 5's labelled fill, open for a follow-up with NAIF pointing kernels.
- **Max's Safari run and look remain.**

## What changed

| File | Lines | Change |
|---|---|---|
| `src/satpov2/textures.ts` | +1 / −1 | Neptune's credit: "… North of 57° N: estimated, not imaged." |
| `public/textures/planets/neptune.jpg` | — | the estimate; 22,477 bytes (was 28,580) |
| `scripts/satpov-v2-gate/textures/build.mjs` | +2 / −1 | the Neptune job reads `neptune_est.bmp`, plus a comment. The Uranus job is unchanged from main after the reverts. |
| `scripts/satpov-v2-gate/imagery-preview.mjs` | +1 / −1 | gate maintenance: Neptune's wording regex |

**New:**
- `textures/neptune.py`, `uranus.py`, `uranus_rotation.py`, `bmpio.py` (padded rows) and `bmp_check.py`;
- `pr5d-preview.mjs`;
- the sources JSONs (Neptune mask and summary; the Uranus runs as evidence);
- the rules, amendments 1 to 4, checkpoints a, b and c, the credits rows and the gaps update.

**Nothing outside** `src/satpov2/`, the textures, the gate and docs.

## Rules table

| Rule | Result |
|---|---|
| E1 licence | **PASS:** credits rows for VGISS (no licence stated; Max's decision; citation) and the Rings node metadata. Neptune's estimate comes from OPAL (CC BY 4.0, existing row). |
| E2 sources, Webb | **PASS:** checkpoint 1. No real Neptune far-north imagery (Webb 2022: the pole "just out of view"; Voyager frames reach 61.3° N at most, polar night beyond about 67° N). No Uranus south imagery from Webb or Hubble. |
| E3 Uranus coverage | not shipped. Achieved **100%** in the amendment 3 and 4 runs (first run 92.86%). |
| E4 Uranus geometry (amended) | not shipped. Met as amended: limb RMS 0.73 to 0.84 px; pair spreads 3.12, 3.39 and 3.92° (limit 4); pole shift ≤ 1.18°. |
| **E5 joins** | **Uranus FAIL**, every attempt (first run 77.6 luma on misregistered pixels; amendment 3: 54.5; amendment 4: **33.88** against the reference **6.94**). Neptune's join is the 57 to 60° N blend; its E5 band check was not run. |
| E6 Neptune estimate | **PASS:** flat north of 60° N (largest row luma spread 0.88, JPEG noise); 57 to 60° N blend; mask 47,586 px (18.3%); the label is on screen; the rule's control (label hidden, texture on) reports the violation. |
| **E7 nothing blank** | **Neptune FAIL:** 1 pixel below luma 10 (53.5° N), and 349 OPAL pixels south of 57° N patched by the PR 5 fill (OPAL's own dark limb artifacts), which E7's classes do not allow. Uranus unchanged from PR 5. |
| E8 orientation | **PASS:** Uranus and Neptune grids 0 of 160 wrong. |
| E9 credit lines | **PASS:** Uranus and Neptune at 1280, 1011 and 390: inside the viewport, contrast 17.33, 0 overlaps, wording present. |
| E10 size and load | **PASS:** neptune.jpg −6.1 KB; lazy (0 requests on load, 0 after Uranus, 1 after Neptune); delayed (textured at 4.0 s, not blocking); 404 (placeholder, 0 script errors; 1 browser line excluded). Main chunk: the credit is only in the lazy chunk; gzip 76,368 B, **not compared against a fresh build of main**. |
| E11 regressions | **Known items only:** PR 1 27/27, PR 2 17/17, PR 3 16/18, PR 4 its two accepted artefacts, PR 4d 15/16, PR 5 and 5b imagery 13/13 and I3 PASS, PR 5c R2 and R4 only, rings-preview 6/6, PR 5e drag 0 errors (D12 PASS). Tests 936 pass, 0 fail; typecheck and lint pass. **`check:layout` not run** (needs Playwright on Max's Mac). No noindex. |
| E12 caps | see below |

## Caps

- **Time:** about 39 of 90 minutes.
- **Tests:** twice. **Lint:** once (plus eslint pre-checks on new files).
- **Builds:** one flag-check pair.
- **Each existing gate:** once at the end.
- **Screenshots:** 1 of 4 (Neptune north; none of Uranus, since it did not ship).

**Iterations:** the one labelled iteration (E12) plus Max's approved amendments 2 to 4 for Uranus.

**Bent:**
- **Extra Uranus runs:** the first run, a rotation diagnostic, the amendment 2 rule run and its 4° diagnostic, the amendment 3 run, and the amendment 4 run. Each was committed before running.
- **The `uranus.jpg` texture was rebuilt and restored to main's file** twice.

## Max's commands

R10 (Safari):

```
cd ~/Desktop/Projects/portfolio-site && node scripts/satpov-v2-gate/imagery.mjs --serve
```

1. Open `http://127.0.0.1:4463/scripts/satpov-v2-gate/harness/imagery.html?mode=fps`.
2. Press **Saturn (landing, rings) 10 s** as a reference.
3. In the console, run `M.focusOn('Neptune')`, then `M.focusOn('Uranus')`. After each landing, read the browser's frame rate (Web Inspector, Timelines, Rendering Frames, about 10 s while the page idles).
4. Pass: median at least 50 fps and 5th percentile at least 30.
5. Stop with Ctrl+C.

By-hand look:

```
cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev
```

1. Open `http://localhost:5173/satpov-v2`.
2. Focus Neptune, and look from the north pole (drag down) and the equator. Check the flat estimated cap, its label, and OPAL's dark edge at about 50 to 57° N.
3. Focus Uranus: unchanged from PR 5.
4. Stop with Ctrl+C.

## Could not verify

- Licence wording, read from the pages only.
- A real GPU, Safari, a phone.
- The main chunk against a fresh build of `main`.

## Amendment 5 (Neptune only), 13:40:11 to 13:42:46

**Start:** the estimate now begins at **47.5 N**, the first row below which OPAL has no pixel under luma 10 (its dark limb artefacts reach 48.0 N).
- **Flat region:** north of 50.5 N, mean of the clean band 47.5 to 45.0 N, RGB (91.8, 213.7, 170.9).
- **Blend:** 3°, 47.5 to 50.5 N.
- **Area:** 61,285 px, **23.55%** (was 18.3%).

| Rule | Result |
|---|---|
| **E7** | **PASS:** 0 pixels under luma 10 in the shipped texture (minimum 27.6); the build's PR 5 fill patched 0 pixels. |
| **E5 (Neptune join)** | **PASS:** max-channel 0.30 against the reference **6.66** (neighbouring 3° bands of untouched OPAL, 47.5 N to 30 S). The join value is about 0 by construction (the flat colour is the band's mean). The largest single row step inside the blend is 32 levels in one channel at one column. |
| E6 | **PASS:** flat region row spread 0.0; the label reads "North of 47.5° N: estimated, not imaged"; the rule's control (label hidden) catches the violation. |
| E8 | **PASS:** Uranus and Neptune grids 0 of 160 wrong. |
| E9 | **PASS:** Uranus and Neptune at 1280, 1011 and 390: inside, contrast 17.33, 0 overlaps. |
| E10 | **PASS:** neptune.jpg 17,672 B (was 28,580 on main); lazy, delayed and 404 as before. **Main chunk against a fresh build of main: 244,772 bytes both, gzip 76,367 (main) vs 76,365 (branch), +0.** |

**Screenshot:** `docs/shots-satpov-v2-pr5d/neptune-north-1280-amendment5.png` (2 of 4 used). The ragged dark ring is gone. **Two small blue patches** at the cap's edge (left and right) remain. They pass the luma rule and may be residual OPAL artefacts (coloured, not dark); not verified, so Max's look decides.

**Regression gates:** not re-run. The change touched only the Neptune texture, its script, `build.mjs`'s comment and the credit line in `src/satpov2/textures.ts` (1 line).

**Builds:** main flag-off (in a worktree, removed without force), branch flag-off and flag-on.

**Uranus:** unchanged; still PR 5's labelled fill, open for a follow-up with NAIF pointing kernels (77.6, 54.5 and 33.9 against 6.94).

**Verdict now:** Neptune E5 to E10 pass. Uranus not shipped (E5). Max's Safari run and look remain.

## Amendment 6 (E13 no stripes or blotches), 13:47:37 to 13:49:12: STOPPED, Neptune fails E13 narrowly

**Controls (must FAIL), passed as required:**
- **`main`'s Uranus (PR 5 fill, rows 198 to 360):** row-to-row change **127** against the reference **27** (FAIL); median difference 140 against 146.
- **Amendment 5's Neptune (rows 0 to 84):** row-to-row **54** against **11**, median difference **191** against **34** (FAIL).

**Uranus, step A (smooth labelled fill):**
- **Start:** below 8.5 S; the first southern OPAL row with a dark pixel is 9.0 S.
- **Fill:** the mean of the clean band 6.0 to 8.5 S, RGB (61.3, 121.6, 130.4), with a 3° blend.
- **Area:** 117,523 px, 45.15%.
- **E13 PASS:** row-to-row 26 against 27; median difference 137 against 146.
- **E7:** 0 pixels under luma 10.
- **E5:** 0 by construction.
- **Label:** "South of 8.5° S: filled in, not imaged (Voyager 2 data not yet applied)".
- **Size:** uranus.jpg 17,133 B.
- **Caveat:** Uranus's (b) reference is inflated (146 to 168), because its |lat| ≤ 30 band includes OPAL's dim limb pixels.

**Neptune (colour outliers now included):**
- **Start:** the outliers reach 30.5 N, so the start moves to **30.0 N**. That is not south of 30 N, so the start moved rather than replacing pixel by pixel.
- **Fill:** the mean of 30.0 to 27.5 N, RGB (95.1, 199.2, 160.8).
- **Area:** 86,520 px, **33.24%** (was 23.55%).
- **E7:** 0. **E13 (a):** 6 against 11, pass.
- **E13 (b): 32 against 30, FAIL.** All 20 pixels over 30 are **real OPAL pixels in the join rows** (30.0 to 27.5 N; for example columns 216 to 218 at 30.0 N, and 426 to 427 at 27.5 to 28.0 N). The estimate itself is flat.
- **Why they slipped through:** they pass the estimate's own source-based reference (33) but not E13's shipped-JPEG reference with the region excluded (30).
- **Caveat:** some outliers between 30 and 47.5 N that moved the start may be real bright clouds, not artefacts (not verified).
- **Label:** "North of 30° N: estimated, not imaged". **Size:** neptune.jpg 14,893 B.

**Not done (stopped as amendment 6 says):** Uranus step B (anchored Voyager), the texture-dependent re-runs (E8 to E10), the main-chunk comparison, the regression gates, and the screenshots.

**Committed so the branch stays consistent:** both textures, with credit lines matching their masks.

## Amendment 7 and the final run, 13:51:13 to 14:02:52

**One definition:** `e13lib.py` (the outlier function and the threshold T) is used by both the Neptune estimate and E13, on the decoded as-shipped texture (721 × 361, not 4096 wide as the amendment's note says). Neptune's join rows lie inside its reference band, so they cannot exceed T (stated in amendment 7).

**Neptune, artefact or cloud:**
- **Flagged between 30 and 47.5 N:** 2,508; **2,231 artefact-coloured**, 277 cloud-coloured.
- **Start:** stays at 30.0 N. **Area:** 33.24%.

**Final numbers:**

| Rule | Uranus (step B shipped) | Neptune |
|---|---|---|
| E3 coverage | **99.95%** of the fill rows | — |
| E4 (amended) | pairs and mean rotations as in amendments 2 to 4; limb RMS ≤ 0.84 px; spreads 3.12, 3.39 and 3.92°; pole ≤ 1.18° | — |
| E5 join (reference rule) | **9.88** against **52.37** | **1.37** against **4.54** |
| E7 | 0 pixels under luma 10 | 0 |
| E13 controls (must FAIL) | `main`'s fill: (a) 127 vs 27 → FAIL | amendment 5 build: (a) 54 vs 11, (b) 191 vs 34 → FAIL |
| **E13** | **PASS:** (a) 52 vs 62, (b) 137 vs T 146. **But the final screenshot still shows coloured stripes in OPAL's real band** (about 0 to 6 S); the reference is inflated by those same artefacts. | **PASS:** (a) 7 vs 11, (b) 33 vs T 33. No blotches visible in the screenshot. |
| Step A (superseded by B) | E13 (a) 26 vs 57, (b) 137 vs 146; E5 0.61 | — |
| E8 | PASS | PASS |
| E9 | PASS at 1280, 1011 and 390 (contrast 17.33, 0 overlaps, Voyager citation present) | PASS (label present) |
| E10 | uranus.jpg about 17 KB; loads as before | neptune.jpg 14,942 B; lazy, delayed and 404 PASS |

**Main chunk against a fresh build of `main`:** 244,772 bytes both, gzip 76,367 (main) vs 76,369 (branch): +0 bytes. The 2-byte gzip difference comes from content-hashed chunk names.

**Regressions (once at the end, known items only):** PR 1 27/27, PR 2 17/17, PR 3 16/18, PR 4 its two accepted artefacts, PR 4d 15/16, PR 5 and 5b imagery 13/13 and I3 PASS, PR 5c R2 and R4 only, rings-preview 6/6, PR 5e drag 0 errors (D12 pass). Tests 936 pass, 0 fail; typecheck and lint pass. `check:layout` not run.

**Screenshots:** `uranus-south-1280-final.png` and `neptune-north-1280-final.png`. Including the earlier two, 4 files are in the folder: the 2 allowed plus Max's 2 extra, reported as over the original cap.

**Lines touched in existing files (against `main`):**

| File | Change |
|---|---|
| `src/satpov2/textures.ts` | the Uranus and Neptune credit lines (2 lines) |
| `public/textures/planets/uranus.jpg`, `neptune.jpg` | replaced |
| `scripts/satpov-v2-gate/textures/build.mjs` | the Uranus and Neptune job lines, plus comments |
| `scripts/satpov-v2-gate/imagery-preview.mjs` | the Uranus and Neptune wording regexes (gate maintenance) |

Nothing outside `src/satpov2/`, the textures, the gate and docs. No noindex.

**Verdict:** E1 to E13 headless pass for both planets by the numbers. **Uranus's south view still shows coloured stripes in OPAL's real band**, so Uranus fails Max's look as it stands. Max's Safari run and look remain.

## Amendment 8 (Uranus clean reference band), 14:04:24 to 14:06:13: STOPPED, the fix cannot be built

**Measurement** (decoded as-shipped OPAL Uranus):
- **80 to 5 N:** the largest difference from the row median is 4 to 9 per row.
- **From 2 N south:** 45, 117, 142 and 120. **Reference band: 30.0 to 5.0 N (rows 120 to 170).**

**New reference:** T (b) **9**, (a) **7** (were 146 and 62).

**Control:** the shipped step B (`d6d40b7`) **FAILS** as required: (a) 52 against 7, (b) 137 against 9, with 7,822 outlier pixels starting at row 192 (the stripe band, inside the old join rows).

**Stripe band start:** row **172, 4.0 N** (8 outliers in that row).

**Why the fix cannot be built:**
- **Voyager has no lit pixels there.** In January 1986 the sub-solar latitude was 82.1 S. With the 80° incidence limit of the Minnaert correction, Voyager's lit coverage ends at about **2.1 S**.
- **So the anchor band (rows 172 to 177, 4.0 to 1.5 N) has no Voyager samples.** `uranus_b.py` stopped with no frame anchor means.
- **That leaves about 6° (4 N to 2 S) with neither clean Hubble data nor Voyager data.**

**Nothing shipped in this step.** The shipped Uranus is still step B (amendments 6 and 7), which **fails E13 against the clean reference** because of OPAL's stripe band.

**Options for Max:**
- **(a)** fill 4 N to the Voyager limit with the flat anchor colour (the step A rule), then hand over to Voyager shading south of about 2 S;
- **(b)** use step A's flat estimate from 4 N southward;
- **(c)** accept the stripes as OPAL data.

**Not done:** E3, E5 and E8 to E10 re-checks; the main-chunk comparison; the screenshot (no new texture).

## Amendment 9 (three zones for Uranus), 14:10:34 to 14:11:56: STOPPED, E13 and E5 (join 2) fail

**Zones built** (`uranus_zones.py`, committed in `50371f6`):
- **Hubble:** north of **4.0 N** (S = row 172).
- **Flat labelled fill:** **4.0 N to 8.5 S**, colour = mean of OPAL 8.0 to 4.5 N (rows 164 to 171), RGB (139.1, 224.4, 224.4), with 0 outliers in that band.
- **Voyager shading:** from **9.0 S** (V = row 198, the first row where Voyager's lit samples cover at least 95% of the columns; not 2.1 S as estimated, since below 9 S coverage stays under 95% across longitudes). Anchored to the fill colour in rows 198 to 203.
- **Shares of the map:** the fill 7.2%, Voyager 45.15%.

**Results:**

| Check | Result |
|---|---|
| E3 | Voyager coverage south of the fill **99.95%**; the previously filled south is 100% covered by fill or Voyager |
| **E13** | **FAIL:** (a) **17** against **7**; (b) **26** against T **8**. 2,974 outlier pixels from row 199 (9.5 S) south, in the Voyager zone: Voyager's relative shading varies more than the very uniform clean Hubble band 30 to 5 N |
| E5 join 1 (Hubble to fill) | PASS, 0.85 against 5.19 |
| **E5 join 2 (fill to Voyager)** | **FAIL**, 7.37 against 5.19 |
| E7 | 0 pixels under luma 10 |
| Clipping | p99 (143, 231, 231); **9 pixels at 255** |
| Control | the shipped step B still FAILS (52 against 7; 137 against 9) |

**Action:** the three-zone texture is not shipped. `uranus.jpg` and the Uranus build line are restored to step B (as committed in `d6d40b7`), so the texture, build job and credit line match. The run's summary and masks are kept as evidence (`sources/uranus-zones*.json`).

**State of Uranus as shipped:** step B, which **fails E13 against the clean reference** (OPAL's stripe band from 4 N). **The stripes remain visible.**

**Options for Max:**
- **(a)** flat labelled fill from 4 N to the south pole (no Voyager). It would pass E13 and E5 by construction, at the cost of the Voyager data;
- **(b)** accept Voyager's own variation by measuring its E13 reference on Voyager data rather than on Hubble's band;
- **(c)** leave Uranus as is.

## Amendment 10 (Uranus two zones) and the final run, 14:13:26 to 14:23:37

**Uranus ships:**
- **Hubble:** north of 4.0 N.
- **Flat labelled fill:** 4.0 N to the south pole, colour of OPAL 8.0 to 4.5 N (0 outliers at T = 9), RGB (139.1, 224.4, 224.4).
- **Blend:** 3° (rows 172 to 177). **Share:** 52.35%. **No Voyager pixel.**
- **Label:** "South of 4° N: filled in, not imaged".

| Check | Result |
|---|---|
| **E13** | **PASS:** (a) **7 against 7**, (b) **8 against T 8**, 0 outliers. Control step B (`d6d40b7`) FAILS: 52 against 7, 137 against 9 |
| **E5** | **PASS:** 0.85 against 5.19 |
| **E7** | **PASS:** 0 pixels under luma 10; the build fill patched 0 |
| E8 | I3 PASS |
| E9 | Uranus at 1280, 1011 and 390: inside, contrast 17.33, 0 overlaps, wording present. The Uranus label rule passes, and its control (label hidden) reports the violation. |
| E10 | uranus.jpg 9,392 B. **Main chunk against a fresh main build: 244,772 B and gzip 76,367 both, +0** |

**Regressions (once):** PR 1 27/27, PR 2 17/17, PR 3 16/18, PR 4 its two accepted artefacts, PR 4d 15/16, PR 5 and 5b imagery 13/13 and I3 PASS, PR 5c R2 and R4 only, rings-preview 6/6, PR 5e drag 0 errors, PR 5d preview 12/12. Tests 936 pass, 0 fail; typecheck and lint pass. `check:layout` not run.

**Screenshots:** `uranus-south-1280-a10.png` (pole view) and `uranus-equator-1280-a10.png` (landing view). **No stripes or blotches visible in either.** Screenshots in the folder: 6, over the cap of 4 by Max's allowances.

**Time:** about 77 of 90 minutes.

**Final verdict:** see the final report. Uranus south is a labelled fill, not real imagery; the swap gate stays open (follow-up 5d-2). Neptune north of 30 N is a labelled estimate.

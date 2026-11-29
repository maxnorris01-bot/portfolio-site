# SatPOV v2 PR 5d rules (locked)

Locked after checkpoint 1 and Max's decisions (2026-11-29, recorded in the Project doc SatPOV_v2_PR5d_Rules.md), before any code. These rules and numbers are not edited after this commit. Amendments go in their own file and commit, labelled as made after seeing results.

Branch `feat/satpov-v2-uranus-neptune` from `main` at `9bab2b6`. Baseline tests: 936 pass, 0 fail.

## Rules (the brief's E1 to E12, with Max's three decisions folded into E1, E4 and E6)

- **E1 Licence first.** Each source has a row in `docs/imagery-credits.md`: page URL, file URL, retrieval date, the page's own credit or licence statement quoted under 15 words, the credit line shown. An unclear licence is not shipped and is flagged to Max. Agency and PDS pages only; no hobbyist mosaics. **Max's decision for this source only:** the Voyager 2 Uranus volumes (VGISS_7201-7207, NASA PDS Rings node) MAY ship, credited on screen with the README's citation (Showalter, Gordon and Olson 2013, NASA Planetary Data System); accepted on the same judgment as the Cassini ring profiles (NASA mission data archived for public use, citation requested; not legal advice). The credits file records the page URL, the file URLs, the retrieval date, the README's citation, that the volume states no licence, and Max's decision. This does not extend to any other PDS source.
- **E2 Step A: sources and Webb.** As in the brief (done: checkpoint 1).
- **E3 Uranus south coverage.** Real Voyager pixels cover at least 95% of the currently filled south pixels; the thin remaining edge near the limb stays a labelled fill; the percentage is reported.
- **E4 Uranus geometry (amended by Max).** The mosaic is built from the Rings node's SPICE-derived values plus a limb fit, with the fit's residual reported. The south pole lands within 1 degree of the bottom of the map. Control that must fail: the same mosaic turned 30 degrees in longitude fails the same check.
- **E5 Joins.** Where Voyager meets the real OPAL band, the mean colour on each side of the join agrees within a limit. The limit is set after measuring one join: measure it, report it at checkpoint 2, and Max and I set the limit then. No number is stated before.
- **E6 Neptune north estimate (Max: from 57 N).** North of 57 N the texture extends the colour of the highest real band smoothly, with no invented features (method documented). The whole estimated region is labelled on screen "estimated, not imaged". A mask file lists every estimated pixel, and the harness fails if any estimated pixel is shown without the label. The join colour check of E5 applies. No second Voyager mosaic for 57 to 61 N.
- **E7 Nothing blank.** A scan of both textures finds no empty, black or placeholder fill pixel: every pixel is real, marked Voyager-edge fill, or marked estimate.
- **E8 Orientation.** The PR 5 orientation checks for Uranus and Neptune still pass.
- **E9 Credit lines.** Each planet's on-screen credit names its sources and dates (Voyager 2, 1986; the Neptune estimate label); fully inside the viewport at 390, 1011 and 1280 px, contrast at least 4.5:1, overlapping nothing.
- **E10 Size, load, performance.** Each texture grows by at most 0.5 MB and loads lazily as now; a delayed or failed load keeps the current texture with 0 errors (browser-generated resource-failure lines excluded); main chunk +0. Give Max the harness URL and what to read for his Safari run: Uranus and Neptune at landing, median at least 50 fps, 5th percentile at least 30.
- **E11 Regressions.** PR 1 flag check 27/27, PR 2 17/17, PR 3 (textures off), PR 4, PR 4d (by silhouette), the PR 5, 5b, 5c and 5e gates show known items only (PR 3 16/18, PR 4d landing 15/16, PR 5c R2 and R4); tests, build, typecheck and lint pass; `check:layout` still needs Playwright on Max's Mac (say it was not run); list every existing line touched; nothing outside `src/satpov2/`, the textures, the gate scripts and docs; no `noindex`, `useNoIndex` or `X-Robots-Tag` in `src/` or `vercel.json`; no attribution lines.
- **E12 Caps.** As in the brief; ONE labelled iteration (keep the first run in the report).

Pass: E1 to E11 headless, plus Max's Safari run and Max's look at Uranus and Neptune from the poles and the equator.

## Operational definitions (mine)

### Voyager frames and how their pixels map to latitude and longitude (E4)

**Frames:** VGISS_7xxx `GEOMED` products (calibrated, geometrically corrected, 1000 × 1000, 16-bit).
- **Set:** one whole-disc colour set (orange, green, blue) from 1986, chosen from `VGISS_7999_uranus_summary.tab` as the highest-resolution set whose disc lies wholly inside the frame (centre resolution about 100 to 200 km/px), south-viewing (sub-observer latitude south of 60 S).
- **Colour:** orange → red, green → green, blue → blue.

**Per-frame values, from the Rings node's SPICE-derived summary:**
- the sub-observer planetocentric latitude φo and IAU east longitude λo (`SUB_OBSERVER_PLANETOCENTRIC_LATITUDE`, `SUB_OBSERVER_IAU_LONGITUDE_EAST`);
- the sub-solar latitude and east longitude (`SUB_SOLAR_*`);
- the centre distance.

**Limb fit:**
- **Points:** the disc's edge pixels, where the value drops below 25% of the disc's median along rays from a first centre guess.
- **Fit:** a circle (Kåsa with 5 rejections of points more than 1.5 px off), giving the centre (cx, cy) and radius R.
- **Points not used:** those in the frame's outer 5 px.
- **Residual:** the RMS distance of the kept points from the circle, in px, reported per frame. Uranus's flattening (0.023) is ignored; its effect is reported as part of the residual.

**Projection:** orthographic. At about 7 million km, R/D is about 0.004, so perspective is negligible. An image pixel (x, y) gives sky coordinates u = (x − cx)/R, v = (cy − y)/R, and a surface point when u² + v² < 1.

**Twist (the image's rotation about the line of sight):**
- **Measured:** the direction from (cx, cy) to the brightness-weighted centroid of the disc.
- **Predicted:** the direction of the Sun's projected sub-solar point, in a sky frame with the projected north pole "up".
- **Twist:** the angle between the two. **No SPICE pointing is used**, as Max decided.

**Pixel to latitude and longitude:** the sky point is rotated by the twist into the north-up frame (u′, v′), with w = √(1 − u′² − v′²). Then
- lat = asin(w sin φo + v′ cos φo);
- lonE = λo + atan2(u′, w cos φo − v′ sin φo).

The sign of the longitude term is fixed by Uranus's IAU convention and checked at the first run by the twist's sign (the Sun must be on the measured bright side).

**Mosaic:** each output pixel of the 721 × 361 Uranus texture (its convention: left edge 360 E, east decreasing to the right) takes the GEOMED value at the inverse projection, where the emission angle is under 80°. If more than one frame covers it, the one with the smallest emission angle is used.

### Currently filled south pixels and coverage (E3)

**Filled:** the pixels of PR 5's Uranus input (`uranus_opal_2026a.png`, sips output of the OPAL TIF) with luma under 10, south of the equator. This is the same test as PR 5's fill.

**Coverage:** the share of those pixels given a Voyager value (emission angle under 80°). The rest stays PR 5's labelled fill (the "Voyager edge fill"), counted and reported.

### South-pole check and the 30° control (E4)

**The observed pole:** Uranus's south is zonal, banded around the pole. In each frame's orange image, it is the point about which the brightness is most rotationally symmetric. It is found by minimising, over candidate centres within 0.25 R of the predicted pole, the mean variance of brightness around rings of radius 5 to 60 px.

**Check:** that point, mapped through the mosaic's projection, must land at a latitude ≤ −89°, within 1° of the bottom row.

**Control:** the same mosaic turned 30° in longitude (the twist + 30°, and λo + 30°) must FAIL the same check.

### Join colour (E5)

**Join:** where Voyager meets OPAL, at the northern edge of the filled region (OPAL's lowest real latitude in each column).

**Measured:** the mean RGB over a band 3° wide on each side of the join, over all columns where both sides exist, and the difference |ΔR|, |ΔG|, |ΔB| and Δluma.

**Matching:** Voyager's colour is matched to OPAL with per-channel gains over the overlap band, if both cover any of it; else over the 3° bands. This is a linear rescale, stated, not a fill.

**Limit:** set with Max at checkpoint 2, after this one measurement.

### Neptune estimate (E6)

**Real data:** the highest real latitude is 57 N. North of it, each row is filled with the **mean colour of the real band 52 to 57 N**, as one flat colour, blended linearly over 57 to 60 N from the real row's per-column values to that mean.
- **No features:** the estimate has no structure along longitude; its variance along each row is 0 north of 60 N.
- **Mask:** `scripts/satpov-v2-gate/textures/sources/neptune-estimate-mask.json` lists the estimated region as a row range plus a per-row column range (whole rows), with the pixel count.
- **Label:** the on-screen credit for Neptune says "estimated, not imaged" for the north of 57 N.
- **Harness:** with the label hidden, the check fails if any estimated pixel is visible on screen.

### No blank pixel (E7)

**Scan:** every pixel of both textures. A pixel is "blank" when its luma is under 10, or it equals a single repeated placeholder colour in a run of over 50 pixels in a row outside the masked estimate and the marked Voyager-edge fill.

**Marking:** each pixel is classed from the build's source map as real, Voyager-edge fill or estimate.

**Pass:** 0 blank pixels.

### Credit-line box (E9)

The PR 5c method on a flag-on preview: Uranus and Neptune focused at 390 × 844, 1011 × 800 and 1280 × 800.
- **Inside:** the `.sp2-credit` box lies inside the viewport.
- **Contrast:** at least 4.5:1, PR 5's method.
- **Overlaps:** 0.
- **Wording:** Voyager 2, 1986, and the citation for Uranus; "estimated, not imaged" for Neptune.

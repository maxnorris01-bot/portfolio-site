# SatPOV v2 PR 5d rules: amendment 9, three zones for Uranus (locked)

**Made after seeing the amendment 8 stop.** The stripe band starts at 4.0 N, and Voyager has lit pixels only south of about 2.1 S. These are Max's decisions (option 1, 2026-11-29). The locked rules and amendments 1 to 8 are unchanged; this file is not edited after its commit.

1. **Three zones for Uranus:**
   - **(a) Hubble:** clean real Hubble data north of 4.0 N, unchanged.
   - **(b) Fill:** a FLAT LABELLED FILL from 4.0 N down to the northernmost row where Voyager has lit, usable pixels (measured). Its colour is that of the clean OPAL rows just north of 4 N; the band averaged is stated and passes the outlier test.
   - **(c) Voyager:** Voyager 2 relative shading from there south, ANCHORED to the fill colour in its first band (one factor, no global scale), limb-darkening corrected, low-pass filtered and clipped, with no saturation (99th percentile per channel and pixels at 255 reported).

   Each join is blended over a short band; the default is 3°.
2. **Labels and credit.** Every shown pixel is correctly described. The mask has three classes: real Hubble, fill, Voyager shading. The on-screen credit says what is true for each, and stays short enough for E9 at 390, 1011 and 1280 px. The harness fails if any fill or Voyager pixel is shown without its label.
3. **Checks.**
   - **E3:** reports the coverage of the previously filled south by Voyager shading plus the labelled fill. The fill is not Voyager coverage. The 95% Voyager coverage applies to the zone south of the fill.
   - **E5 at both joins:** against the 30 to 5 N natural-variation reference.
   - **E7.**
   - **E13 (a) and (b):** with the clean reference (7 and 9).
   - **E8, E9, E10, and the main chunk** against a fresh `main` build.
   - **The shipped step B** stays the control that fails.
4. **Screenshots.** One Uranus pole view and one equator view after the final build (over the cap), with a plain statement of what is visible.
5. **Stop rule.** If E13 or E5 still fails, STOP; no further iteration. Update the credits (three zones, the unverified-rotation note), the gaps doc and the session note. The regression gates run only if more than the Uranus texture, its build job, its credit line and the gate wording change.
6. **Time.** At most 15 minutes. Files are read before they are written.

## Definitions (mine)

**S** = row 172 (4.0 N), the first row south of the clean band 30.0 to 5.0 N with a colour outlier (`e13lib`, T = 9). This is recomputed by the build.

**Fill colour:** the mean of the OPAL input over **rows 164 to 171 (8.0 to 4.5 N)**. These rows lie inside the clean region, with no outlier at T = 9 (checked and reported by the build).

**V** (Voyager start) = the first row south of S where Voyager's lit, usable samples (emission and incidence both under 80°) cover **at least 95% of the 721 columns**.
- **Consequence:** the 95% rule holds row by row from V south, by construction. The zone total is reported.

**Rows:**

| Rows | Content |
|---|---|
| S to S + 5 | blend from OPAL row S − 1 to the fill colour (3°) |
| S + 6 to V − 1 | flat fill |
| V to V + 5 | blend from the fill colour to the Voyager colour (3°) |
| V + 6 to 360 | Voyager colour = fill colour × relative shading |

**Relative shading:** each frame's Minnaert-corrected values divided by that frame's mean over rows V to V + 5; cosine-weighted; 3 × 3 smoothed; clipped to 0.7 to 1.3. Columns Voyager does not see take the fill colour, and are counted.

**Mask:** `sources/uranus-zones-mask.json`, with the three row ranges and their classes.

**E5:** `e5.py --ref-rows 120 170`, the reference over the clean band.
- **Join 1:** the OPAL band S − 6 to S − 1 against the fill band S + 6 to S + 11.
- **Join 2:** the fill band V − 6 to V − 1 against the Voyager band V + 6 to V + 11.

**E13:** `e13.py --ref-rows 120 170` with the region S to 360 plus 6 rows north.

**Label rule:** with Uranus focused and `uranus.jpg` loaded, the visible credit must contain both "filled in, not imaged" and "Voyager 2 shading". The control (credit hidden) must report a violation.

# SatPOV v2 PR 5d rules: amendment 8, Uranus's clean reference band; Voyager starts north of the stripe band (locked)

**Made after seeing the amendment 7 results.** The shipped Uranus pole view shows a diagonal band of purple, green and blue stripes in OPAL's real data between the equator and about 6 S. E13 passed it, because those same artefacts sat in Uranus's |lat| ≤ 30 reference band (references 62 row to row and 146 from the median). These are Max's terms (2026-11-29). The locked rules and amendments 1 to 7 are unchanged; this file is not edited after its commit.

1. **Uranus reference band.** It must not include artefacts that raise its own threshold. It is built from a band of real OPAL Uranus data clear of the limb and of the stripe band (measured; the exact band is stated, and shown to hold no colour outliers), with the SAME outlier function (`e13lib`) and procedure as Neptune. New reference numbers are reported.
2. **Control.** With the new reference, the currently shipped Uranus texture (step B, `d6d40b7`) must FAIL E13, and the stripe band must be what fails it.
3. **Fix.** The Voyager-anchored region (with its label, mask and credit) starts at the first clean latitude NORTH of the stripe band, anchored as in step B (the mean matched in the join band of clean real OPAL rows, one factor, no global scale), with the same blend. Reported: the new start, the share of the map now Voyager-based, and the degrees of real Hubble data given up. The label and credit describe every shown pixel.
4. **Checks.** E3, E5, E7, E13 (new reference), E8, E9 (390, 1011, 1280), E10 and the main chunk against a fresh `main` build. Neptune unchanged; the regression gates need not run if only the Uranus texture, its build job and its credit line change.
5. **Screenshot.** One more Uranus pole view after the final build (over the cap), with a plain statement of what is visible.
6. **Stop rule.** If E13 still fails, STOP and report; no further iteration.
7. **Time.** At most 15 minutes.

## Definitions (mine), from the measurement before this lock

**Measurement:** on the decoded as-shipped OPAL Uranus texture (encoded by `build.mjs`, decoded by `sips`), per row:

| Latitude | Largest difference from the row median | Largest row-to-row change |
|---|---|---|
| 80 to 5 N | **4 to 9** | 2 to 4 |
| 2 N | 45 | 14 |
| 1 S | 117 | 22 |
| 4 S | 142 | 21 |
| 7 S | 120 | 19 |

**Reference band: rows 120 to 170, 30.0 to 5.0 N**, all 721 columns real.
- **Clear of the limb:** OPAL sees Uranus's north in 2026; its limb-darkened edge is in the south.
- **Clear of the stripe band:** that starts at about 2 N.
- **No colour outliers:** the per-row maximum difference from the median stays 4 to 9 throughout, so no pixel stands out.
- **T (b) and the (a) reference** are computed by `e13lib` over this band only (`e13.py --ref-rows 120 170`). The same rows apply to every Uranus E13 run here.

**Stripe band start s:** the first row south of 5 N (row > 170) holding a pixel whose difference from its row median exceeds T.

**Voyager-anchored region:**
- **Rows:** s to 360.
- **Anchor colour:** the mean of the clean OPAL rows s − 6 to s − 1.
- **Shading:** each Voyager frame's Minnaert-corrected values are divided by that frame's own mean over rows s to s + 5. This gives relative shading of 1 at the join: one factor per frame, no global scale. Then a 3 × 3 smoothing and a clip to 0.7 to 1.3.
- **Blend:** rows s to s + 5 blend from each column's real row s − 1 value.
- **Mask and label:** cover rows s to 360. Pixels Voyager does not see take the anchor colour, and are counted and stated in the label.

**Hubble given up:** the real OPAL rows from s down to the old start (8.5 S), in degrees.

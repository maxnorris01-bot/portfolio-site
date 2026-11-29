# SatPOV v2 PR 5b rules: amendment 2, Jupiter's map choice and its orientation check (locked)

**Made after seeing results** (the map coverage and geometry measurements, 16:00 to 16:02; no Jupiter texture built yet). The locked rules and amendment 1 are unchanged. This file is not edited after its commit.

1. **South cap maps: PJ21 (21 Jul 2019) and PJ17 (21 Dec 2018), not PJ12.**
   - **Why:** PJ12's no-grid map is 1800 × 1871 and does not register to its 1800 × 1800 grid version (mean difference 66 levels at the best vertical offset), so its centre and scale cannot be verified. PJ21 and PJ17 are square and register exactly to their grid versions.
   - **Grid fit:** the circles are fitted from the pixels where the grid and no-grid versions differ. Centre (900, 900), radii 450, 600, 750, 900 px for 75, 70, 65, 60°S, so 30 px per degree.
   - **Coverage:** together 100% of 62 to 90°S (PJ21 alone 96.4%).
2. **North cap geometry, measured:**
   - **PJ24** (1800 × 1800): centre (900, 900), circles at 200 to 500 px for 70 to 40°N, 10 px per degree.
   - **PJ34** (1200 × 1200): centre (600, 600), circles at 100 to 500 px, 10 px per degree.
3. **The longitude-direction check in amendment 1 is withdrawn.** An NCC between PJ24 and PJ34 cannot detect a mirrored direction, because both maps are reprojected with the same assumption.
   - **Evidence for the direction instead:** the south set's own longitude labels (PJ1: 0° at the left, increasing counter-clockwise, "above South Pole") show the maps are true views from above each pole. In a true view from above the north pole, west longitude increases clockwise. The north set's README fixes L3 = 0 to the right.
   - **What the synthetic cap grid checks:** that the code implements these conventions (amendment 1). It cannot check the conventions themselves. **This is reported as a residual risk for Max's look.**
4. **Latitudes:** the JunoCam maps are planetocentric and the OPAL map's rows are planetographic.
   - **Conversion:** each output row's planetographic latitude is converted with tan φc = (1 − f)² tan φg, f = 0.06487.
   - **Join latitudes:** the 64° join and the 62 to 66° fade are in the output's (OPAL's) planetographic latitude.
5. **Data mask:**
   - **Lit:** a JunoCam pixel is lit when its luma exceeds 25.
   - **Real:** it counts as real only when at least 80% of its 7 × 7 neighbourhood is lit. This removes the thin grid lines and labels drawn in the black areas.
   - **Weight:** real pixels weigh by luma², so the better-lit map wins near each terminator.
   - **J3 fails for Jupiter** if any output cap pixel has zero real weight.
6. **Credit dates:** "composite of 21 Dec 2018, 21 Jul 2019, 26 Dec 2019, 8 Jun 2021 (JunoCam poles) and 11 Dec 2025 (Hubble OPAL)".

# SatPOV v2 PR 5d rules: amendment 4, the BMP row-padding fix and limb-darkening correction (locked; the LAST Uranus attempt)

**Made after seeing the amendment 3 run.**
- **E5 failed:** 54.5 against the reference 6.94; the Voyager side saturated.
- **E7 failed:** one dark row, caused by unpadded BMP rows at width 721.

These are Max's decisions (2026-11-29). The locked rules and amendments 1 to 3 are unchanged; this file is not edited after its commit.

1. **E7 bug.** The BMP writer pads every row to a multiple of 4 bytes. A gate check writes a 721-pixel-wide test image and reads it back unsheared (committed), so the bug cannot return for widths that are not a multiple of 4.
2. **E5 method.** The method follows from the measurement; which was chosen, and why, is stated. **No clipping:** the shipped Voyager side must not saturate, with the 99th percentile of each channel and the count of pixels at 255 reported. Numbers are not tuned until E5 passes; the method is set from the physics, then measured.
3. **E5 limit unchanged.** The join difference must not exceed the largest neighbouring-band difference inside untouched real OPAL (6.94 last run, recomputed if the band choice changes; both reported). The 6° trim and 4° blend are unchanged. The tone and tint wording stays.
4. **Checks.** E3, E4 (amended), E7 and E8 are checked again on the new texture.
5. **Time.** At most 15 minutes. If E3, E4, E5 and E7 all pass, Uranus ships and step 2 follows. **If any fails:** no further Uranus attempt. Uranus is restored to PR 5's texture and the build line to `main`, the evidence stays committed, and the PR finishes with Neptune only. Uranus's south is recorded as still a labelled fill, open for a follow-up with NAIF pointing kernels.
6. **Caps.** As in the brief; at most 4 screenshots in total.

## Method chosen: (a) limb-darkening correction on both sides (mine, from the OPAL documentation)

**What OPAL's README says** (cycle 34 Uranus, https://archive.stsci.edu/missions/hlsp/opal/cycle34/uranus/hlsp_opal_hst_wfc3-uvis_uranus-2026_all_v1_readme.txt): "The table below lists the Minnaert correction (ratio of cosines of incidence and emission angles to the k power) applied to remove limb darkening for each map." The table gives **F547M k = 0.80** (green) and **F467M k = 0.85** (blue); F657N is 0.57. So **OPAL's map is already corrected**, and only Voyager needs the same correction.

**Voyager correction:** each Voyager pixel is divided by **μ₀^k · μ^(k − 1)**, the same Minnaert law with **OPAL's own k for the nearest filter:**
- **Voyager green → 0.80** (F547M);
- **Voyager blue → 0.85** (F467M).

μ₀ and μ are the cosines of the incidence and emission angles, from the Rings node's sub-solar and sub-spacecraft points for each frame.

**Valid range:** only pixels with incidence and emission both under 80° are used, so the correction stays bounded.

**Why (a) and not (b):** OPAL's documentation gives the exact correction law and its k per filter, so matching both sides through it is the physical fix. (b) would need OPAL's per-pixel emission angles, which the map does not carry.

**Matching:** the brightness factor per frame is then fitted over untrimmed OPAL rows, as in amendment 3, but on the corrected values.

**Clipping report:** the 99th percentile per channel and the count of 255s over the Voyager-only pixels.

**BMP check:** `scripts/satpov-v2-gate/textures/bmp_check.py` writes a 721 × 7 test pattern with the shared writer, converts it with `sips` (the system decoder) to PNG, decodes that PNG, and compares every pixel.

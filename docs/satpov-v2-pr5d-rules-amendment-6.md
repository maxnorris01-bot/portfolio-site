# SatPOV v2 PR 5d rules: amendment 6, no stripes or blotches (E13); Uranus estimate first, one anchored Voyager retry (locked)

**Made after Max's look at the real page** (2026-11-29).
- **Neptune:** coloured artefact blotches (dark blue, bright green) remain around the cap's edge and at the lower-left limb. The luma-under-10 rule did not catch them.
- **Uranus:** PR 5's south fill shows high-frequency coloured stripes down the terminator.

These are Max's decisions. The locked rules and amendments 1 to 5 are unchanged; this file is not edited after its commit.

1. **E13 No stripes or blotches** (gate; Uranus south and Neptune north). In every filled or estimated region, and across the join:
   - **(a)** the row-to-row colour change must not exceed the largest row-to-row colour change measured inside the untouched real OPAL band of the same planet (|lat| up to 30°);
   - **(b)** no pixel may differ in colour from its own latitude row's median by more than the largest such difference inside that same untouched band.

   The reference and measured numbers are reported. **Controls that must FAIL:** the old Uranus fill (PR 5's texture), and the first Neptune build of amendment 5.
2. **Neptune.** (b) is applied to the real OPAL data too. Colour-outlier artefact pixels (not only dark ones) are replaced by the estimate (same smooth rule), or the estimate start moves south to cover them, whichever the measurement supports; the choice is stated. The label and the mask cover every replaced pixel. Reported: the new start or the replaced count, and the area (was 23.55%). No invented features.
3. **Uranus step A** (first, committed). PR 5's striped south fill is replaced by the same kind of smooth estimate:
   - **Colour:** that of the last clean real band, extended poleward and blended across a short band.
   - **Mask and label:** a mask, and a true on-screen label.
   - **Credit:** updated.
   - **Checks:** it must pass E13, E7 and the E5 reference rule.
4. **Uranus step B** (one short retry, at most 15 minutes, only after step A passes and is committed). The Voyager mosaic is **anchored** to the real OPAL band at the join: its mean is matched there with one factor, not a global scale fitted at Voyager's limb. Only Voyager's **relative** shading is applied from there, limb-darkening corrected, low-pass filtered to Voyager's resolution, and clipped to a sane range (99th percentile per channel and the count at 255 reported). The rotations and pairs already measured stay (amendments 2 to 4, including the 4° rule and the unverified-rotation documentation).
   - **If B passes** E3 (95%), E4 as amended, E5, E7 and E13, it ships in place of A.
   - **If any fails,** A ships and the mosaic is recorded as an open follow-up (NAIF pointing kernels).
   - No further Uranus attempt.
5. **Re-run** the texture-dependent checks (E3 if B ships, E5, E6, E7, E8, E9, E10, E13) and the main chunk against a fresh build of `main`. The regression gates run once at the end. The credits, gaps and session docs are updated.
6. **Screenshots.** Two beyond the cap of 4 are allowed, reported as over the cap: Uranus's south and Neptune's north from the pole view, after the final build. The report says plainly if stripes or blotches are still visible.
7. **Time.** At most 35 minutes (Uranus 25, Neptune 10, final run inside). If E13 still fails for either planet after this change, STOP and report.

## Definitions (mine)

**Colour difference:** the largest of |ΔR|, |ΔG|, |ΔB| between two pixels.

**E13 reference band:** the pixels with |lat| ≤ 30° that are real in the planet's OPAL input (luma ≥ 10) and lie outside every fill, estimate and blend row. All measurements are on the shipped JPEG, decoded.
- **(a) reference:** the largest colour difference between vertically adjacent pixels (same column, rows j and j + 1), both in the reference band.
- **(b) reference:** the largest colour difference between a pixel and its row's per-channel median, over the reference band's rows (the median taken over that row's reference pixels).

**E13 region:** the mask's estimated rows plus 3° (6 rows) of real data beyond the start (the join).
- **(a):** over vertical neighbours inside the region and across its boundary.
- **(b):** each region pixel against its own row's median over the whole row.
- **Pass:** both measured maxima ≤ their references.

**Neptune artefacts:** in the OPAL input, between the equator and the old start, a pixel is an outlier when its colour difference from its row's median exceeds the (b) reference, or its luma is under 10.
- **Start:** the estimate starts one row south of the southernmost northern-hemisphere row that holds an outlier. If that would put the start south of 30 N, the outliers are replaced pixel by pixel instead, and the choice is reported.

**Uranus step A:**
- **End row:** e is the last row (from the north, south of the equator) before the first row holding a dark pixel or a (b) outlier.
- **Flat region:** rows from e + 7 to the south pole are one flat colour, the mean of the clean band e − 5 … e.
- **Blend:** rows e + 1 … e + 6 (3°) blend from each column's row e value to that mean.
- **Mask:** rows e + 1 … 360.
- **Label:** "South of X° S: filled in, not imaged (Voyager 2 data not yet applied)".

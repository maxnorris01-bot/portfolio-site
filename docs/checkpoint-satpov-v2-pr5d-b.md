# SatPOV v2 PR 5d checkpoint 2 (2026-11-29): Uranus navigation does not verify with the locked method; STOPPED for Max

**Step 1:** 12:51:57 to about 12:56. The build ran once, the first run: `scripts/satpov-v2-gate/textures/uranus.py`, committed in `6e00bfe` before the run. Its output is `scripts/satpov-v2-gate/textures/sources/uranus.json`, not committed. No texture was built and nothing shipped. One quick diagnostic followed, outside the gate.

## Frames

VGISS_7206 GEOMED frames from 23 Jan 1986. Sub-observer point about 69.3 S, 251.6 E; sub-solar point 82.1 S, 193.9 E (Rings node summary, from SPICE).

| Filter | Frame | Time (UT) |
|---|---|---|
| orange | C2681207 | 13:24 |
| green | C2681155 | 13:14 |
| blue | C2681219 | 13:34 |

## First-run numbers

| Item | Result |
|---|---|
| Limb fit residual (E4 amended) | **good**: RMS 0.796 px (orange, 50 points), 0.844 (green, 155), 0.755 (blue, 129); radius 271.1, 270.5 and 273.2 px |
| Twist from the bright side | **inconsistent**: green 272.5°, blue 269.4° (within 3.1°), but orange 248.2°. Its disc touches the frame's left edge (centre x 272.8, radius 271.1), which biases its brightness centroid: 73 px off-centre against about 15 for green and blue. |
| **E4 pole check** (orange) | **FAIL**: the symmetry centre maps to **71.5 S** (needs ≤ −89), 85.6 px from the predicted pole |
| E4 30° control | not run; the real check already fails, so the control would show nothing |
| **E3 coverage** | **92.86%** (102,211 of 110,066 filled south pixels; needs 95%). The rest (7,855 px) would stay the edge fill. |
| E5 join (one measurement) | luma differs by **77.6** (RGB 46.7, 85.8, 87.4) over 385 columns. **This is not usable for setting the limit:** with the navigation wrong, the colour gains were fitted on misregistered pixels. |
| Texture size | not built |

## Why the pole check fails: the method, not only the twist

**Diagnostic** (outside the gate): the symmetry search on each frame, mirrored or not, at the fitted twist and at twists in 15° steps.
- **Result:** in no case did a symmetry centre fall within 8.5 px of the predicted pole. The best centres sit on the edge of the ±60 px search window or drift toward the disc centre. The scores are tiny (about 10⁻⁵).
- **Reason:** Uranus at 109 km/px in Voyager's visible filters is almost featureless. The brightness is dominated by **limb darkening, which is symmetric about the disc centre** (the sub-observer point, 20.7° from the pole), not about the pole. The faint polar banding is weaker than that. So "the point of best rotational symmetry" finds the disc centre's pattern, not the pole.
- **Conclusion:** my locked pole-check definition cannot verify navigation on this data, and the twist from the bright side is too weak to trust (low phase, about 19°).

## Options for Max

1. **One labelled iteration (E12) with a better measure.**
   - **Correct limb darkening first:** divide each pixel by a fitted Minnaert term (μ₀^k μ^(k−1), with μ and μ₀ from the geometry).
   - **Then find the zonal symmetry centre** of the residual banding, the polar brightening at about 70 to 80 S that Voyager saw.
   - **Twist:** use the green and blue twists (consistent within 3°) and a frame set whose disc lies wholly inside the frame (checked per frame, not only by resolution).
   - **Coverage:** 95% likely needs a second set from a different longitude (for example 15 Jan, sub-observer 72.5 S, 310.8 E).
   - **Risk:** with the twist uncertain by about 3°, the predicted pole moves about 5 px (about 1°), right at the E4 limit.
   - **Time:** about 25 more minutes; about 36 remain in this step's cap.
2. **Strict SPICE pointing (plan B).** Max provides the exact NAIF C-kernel and clock-kernel files (I could not list them), and I read the camera twist from them. This is the reliable twist, but probably over the cap.
3. **The brief's fallback.** Mosaic NASA's processed Photojournal Voyager images of Uranus (credited "NASA/JPL"), placed by their own published geometry. Real 1986 data, but not navigated per frame.
4. **Keep PR 5's labelled Uranus fill** for now, and do Neptune's estimate only.

## Lines touched (so far)

`scripts/satpov-v2-gate/textures/build.mjs`: the Uranus job's one line, which now reads `uranus_comp.bmp`, plus a comment line. **To be reverted if Uranus is not shipped.** Nothing in `src/` has changed.

**New:** `scripts/satpov-v2-gate/textures/uranus.py`, the rules, the checkpoints and the session note.

## Time estimate for Neptune

About 10 to 12 minutes (cap 15): the 52 to 57 N mean colour, the blend 57 to 60 N, the mask and the label.

---

# Iteration 1 (amendment 1, "option 1 revised"), 13:13:46 to about 13:16: the crescent rotation cannot be carried to the mapping frames; STOPPED, option 3 offered

**Script:** `scripts/satpov-v2-gate/textures/uranus_rotation.py`, committed in `d9461e8` before the run. It measured each frame's rotation (twist) against Uranus's north from the Rings node's sub-solar and sub-spacecraft values. It then carried that rotation as a **sky roll**: the image "up" against celestial north, through Uranus's IAU pole and rotation model. That roll must agree across frames, as amendment 1 requires.

| Frame | Filter, time (1986) | Phase | Disc radius | Limb RMS | Twist (vs Uranus N) | Pole angle | **Sky roll** |
|---|---|---|---|---|---|---|---|
| C2693922 (crescent) | clear, 27 Jan 19:11 | **146.1°** | 112.6 px | 0.53 px | 265.6° | 89.8° | **355.4°** |
| C2690537 (crescent) | clear, 26 Jan 16:07 | 147.2° | (fit failed: the disc is larger than the frame) | 57.5 px | — | — | — |
| C2681155 (mapping) | green, 23 Jan 13:14 | 17.7° | 269.7 px | 0.80 px | 272.0° | −69.0° | **203.0°** |
| C2681219 (mapping) | blue, 23 Jan 13:33 | 17.8° | 272.3 px | 0.76 px | 269.3° | −69.1° | **200.2°** |
| C2681207 (mapping) | orange, 23 Jan 13:23 | 17.7° | 102.3 px (fit wrong; the disc touches the frame edge) | 0.62 px | — | — | — |

## Result

- **Agreement:** only one crescent frame could be measured. Its roll (355.4°) differs from the mapping frames' (about 201.6°) by **about 154°**.
- **Why:** the camera's roll on the sky is not the same between the approach (looking at the lit south pole) and the departure (looking back at the crescent), because the scan platform points very differently.
- **So the crescent's precise rotation cannot be transferred** to the frames that map the south. As amendment 1 required, the method is reported as failed.
- **The approach green and blue frames agree with each other within 2.8°** (twist 272.0° vs 269.3°; roll 203.0° vs 200.2°). But their twist comes from the low-phase bright side, which the first run showed is not independently verifiable on this planet.

## E4 pole tolerance

**Measured:** for the rotation spread actually obtained between green and blue (2.7°), the pole moves sin(20.7°) × 2.7° ≈ **0.96°** on the sphere. That alone would support a 3° tolerance.

**But no measurement checks the rotation itself:** the crescent method failed and the symmetry method was withdrawn. **The pole check and its 30° control were therefore not run.** Neither the pole check nor its control would mean anything without an independent rotation.

## Coverage (E3) and join (E5)

Not rerun: the second frame set and the join need a trusted rotation first. The first run stays as reported: **92.86%**, and a luma difference of 77.6 on misregistered pixels.

## Action taken

The Uranus job line in `build.mjs` is reverted to PR 5's input (`500c961`). Uranus stays PR 5's labelled OPAL texture. Nothing in `src/` has changed. No further iteration, as amendment 1 says.

## Offered: option 3

A mosaic of NASA's processed Voyager Uranus images from Photojournal (credited "NASA/JPL"): real 1986 data, placed by their published geometry, not navigated per frame. Max decides.

**Time estimate for Neptune** (unchanged): about 10 to 12 minutes.

# SatPOV v2 PR 5d rules: amendment 1, Uranus image rotation from crescent frames, the pole tolerance, coverage (locked)

**Made after seeing checkpoint 2.** In the first run the pole check failed: the symmetry measure was dominated by limb darkening. The bright-side rotation disagreed by up to 24°, and coverage was 92.86%. These are Max's decisions ("option 1 revised", 2026-11-29). This is PR 5d's **one labelled iteration**, for the Uranus mosaic. The first run's output stays as evidence (`sources/uranus-first-run.json`). `docs/satpov-v2-pr5d-rules.md` is unchanged; this file is not edited after its commit.

1. **Image rotation** (replaces the bright-side and symmetry method). The rotation comes from frames with a large sun (phase) angle, after closest approach, where Uranus is a crescent and the terminator shows the rotation precisely. The Rings node's sub-solar and sub-spacecraft values give the geometry on both sides. The report lists the frames used, their phase angles, the rotation each gives, and how well they agree. Limb-darkening symmetry is not used to find the pole.
2. **E4 pole tolerance.** The 1° wording is replaced by a tolerance tied to what the data can show. The report gives how much the pole position moves for the rotation spread actually obtained. **Proposed tolerance: 3°.** If the measurement says the data cannot support 3°, that is reported with the number, not loosened. The 30° control (the same mosaic turned 30° in longitude) must still FAIL the same check, and it is now actually run.
3. **E3 coverage.** At least 95% of the currently filled south pixels, by adding a second frame set seen from another longitude (frames whose disc lies fully inside the image). The percentage is reported; the thin limb edge stays a labelled fill.
4. **E5.** One join colour difference is measured on the corrected geometry, so Max and the brief's author can set the limit.
5. **Cap.** At most 25 more minutes. If the pole check, the control or the coverage still fails, STOP at the checkpoint 2 format and offer option 3 (a mosaic of NASA's processed Photojournal Voyager images, credited NASA/JPL); no further iteration. The Uranus job line in `build.mjs` is reverted if Uranus does not ship. If it passes, STOP at checkpoint 2 anyway.

## Definitions (mine)

**Rotation from a crescent frame.**
- **Disc:** the limb fit uses the lit limb only; the dark limb is invisible.
- **Measured direction:** from the disc centre to the crescent's brightness-weighted centroid. In a crescent this points along the projected Sun direction to within the crescent's symmetry, and it is much stronger than at low phase.
- **Rotation:** the measured direction minus the predicted angle of the projected sub-solar point, in the north-up sky frame built from the Rings node's sub-spacecraft point.

**Carrying the rotation to the mapping frames.** A camera's rotation about its line of sight changes with the scan platform's pointing. So the crescent frames' rotation is carried over as a **sky-plane roll**, the image "up" relative to celestial north, through Uranus's IAU pole (RA 257.311°, Dec −15.175°) seen from each frame's viewing direction.
- **The viewing direction** comes from the Rings node's sub-spacecraft latitude and longitude with Uranus's IAU rotation model.
- **Valid only if the roll is the same across frames.** That is checked, not assumed: the crescent frames' rolls must agree with each other, and the mapping frames' rolls (from the first run's green and blue, which agreed within 3.1°) are reported beside them.
- **If the rolls do not agree, the method fails and is reported.**

**Pole tolerance measurement.** The pole's displacement on the sphere is sin(sub-observer colatitude) × the rotation spread, about 0.354 × the spread. It is reported in degrees.

**Pole check** (replacing the symmetry centre). The pole is predicted in each mapping frame, and its latitude is read back through the mosaic's own inverse mapping with an independent measurement: the **terminator's centre of curvature in a crescent frame**, where the terminator is a small circle about the sub-solar point (7.9° from the pole). That measurement is mapped to latitude and compared with the sub-solar latitude.
- **Pass:** within the tolerance.
- **Control:** the rotation + 30° must FAIL it.

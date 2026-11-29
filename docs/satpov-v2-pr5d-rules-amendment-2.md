# SatPOV v2 PR 5d rules: amendment 2, ship the Voyager Uranus mosaic with the bright-side rotation (locked)

**Made after seeing checkpoint 2 (second time).** The crescent rotation could not be carried to the mapping frames (sky roll 355.4° against about 201.6°). These are Max's decisions (2026-11-29). This amendment does not create a new iteration; it uses the time below (at most 25 more minutes of step 1). The locked rules and amendment 1 are unchanged; this file is not edited after its commit.

1. **E4 is replaced.**
   - **Withdrawn:** the pole check against an independent rotation, and its 30° control, cannot be run. The rotation has no independent source, so both would be circular. This is stated here and in the credits file.
   - **E4 now requires:**
     - **(a)** the limb-fit residual is at most 1 px on every frame used;
     - **(b)** the rotation of every frame used agrees with the others in its set within 3°, and the pole shift that spread causes is reported (about 1° for green and blue). A frame outside 3° is dropped and reported;
     - **(c)** the credits file and the session note state plainly: "placement from the Rings node SPICE-derived values plus a limb fit; the image rotation comes from the faint low-phase bright side and could not be verified independently; uncertainty about 3 degrees (pole about 1 degree); Uranus is nearly featureless in these filters".
   - **On-screen credit:** stays as the brief says (Voyager 2, 1986, plus the citation).
   - **No control is invented** that would pass trivially.
2. **E3.** At least 95% of the currently filled south pixels.
   - **First set:** green C2681155 and blue C2681219 gave 92.86%. Orange C2681207 is excluded because its disc touches the frame edge.
   - **Second set:** from another longitude, with the disc fully inside the image, its rotation from its own bright side under the same 3° rule.
   - **If 95% cannot be reached,** the real percentage is reported and the remainder stays a labelled fill.
3. **E5.** One join colour difference is measured on the final geometry, with colour matched on the right pixels. The report says how Voyager's brightness and colour were matched to OPAL. Voyager colour is not Hubble colour: the tonal match is a documented adjustment, not a measurement of true colour.
4. **Build.** The texture is built within the E10 size limit, wired into the Uranus job in `build.mjs`, and the checks that still apply are run: E3, E4 as amended, E7 for Uranus, E8 orientation for Uranus, and the join. Harness and build code are committed before any reported run.
5. **Checkpoint 3 (mandatory STOP).** It reports:
   - coverage;
   - the limb residuals;
   - the rotation agreement per set and the pole shift;
   - the join difference;
   - the tonal match;
   - the texture size;
   - the lines touched;
   - one south-pole screenshot if the cap allows;
   - a Neptune estimate.

## Definitions (mine)

**Frames used:** only green and blue. No set has a usable orange (red) frame, so Voyager gives **brightness only**.

**Brightness:** each frame's values are scaled by one gain so that its mean, over the pixels where OPAL is real and the frame sees Uranus (emission under 80°), equals OPAL's mean luma there.
- **Combining frames:** the brightness at a pixel is the mean of the covering frames' scaled values, weighted by the cosine of the emission angle.

**Colour (the tonal match, a documented adjustment):** the Voyager pixel's RGB = its brightness × (OPAL's mean RGB ÷ OPAL's mean luma over the 3° band just north of the join). It is a fixed tint taken from the neighbouring real OPAL band. **The colour of the Voyager region is not a measurement.**

**Rotation agreement:** within each set, the frames' twists (bright side minus the projected sub-solar direction) must agree within 3°. The pole shift is sin(sub-spacecraft colatitude) × the spread.

**Second set:** chosen from `VGISS_7999_uranus_summary.tab` as the green and blue pair nearest in time with:
- a sub-spacecraft longitude at least 60° from the first set's;
- sub-spacecraft latitude south of 60 S;
- a disc fully inside the 1000 × 1000 frame (limb fit centre ± radius within 5 to 994).

**Join (E5):** as in the rules, a 3° band on each side at OPAL's lowest real row, in RGB and luma.

**E7 (Uranus):** after the build's PR 5 fill of the thin edge, 0 pixels with luma under 10. Every pixel is classed as OPAL, Voyager or edge fill in `sources/uranus.json`.

**E8:** PR 5's orientation grid for Uranus. It checks the texture's mapping convention, which this PR does not change.

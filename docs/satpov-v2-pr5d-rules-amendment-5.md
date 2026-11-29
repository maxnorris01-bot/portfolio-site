# SatPOV v2 PR 5d rules: amendment 5, Neptune's estimate starts where OPAL is clean (locked)

**Made after seeing the final report.**
- **E7 failed for Neptune:** OPAL's dark limb artefacts south of 57 N.
- **Main chunk:** not compared against a fresh build of `main`.

These are Max's decisions (2026-11-29). Neptune only; Uranus stays as shipped (PR 5's labelled fill; the Voyager mosaic is a follow-up with NAIF pointing kernels). The locked rules and amendments 1 to 4 are unchanged; this file is not edited after its commit.

1. **E6 start.** The estimate starts at the first latitude, working south from the old fill, where the real OPAL data has no dark limb artefact. The 3° blend stays. The estimate extends the colour of the highest CLEAN real band with no invented features. The label and the mask cover the whole enlarged estimate; the new start latitude and area are reported (it was 18.3%).
2. **E7.** No patched pixels and no pixel under luma 10 anywhere in the shipped texture. Zero exceptions. A north-pole screenshot shows the ragged dark ring gone.
3. **E5 for the Neptune join.** The same reference rule as for Uranus, with 3° bands; both numbers reported.
4. **Re-run.** E6, E7, E8, E9 (390, 1011 and 1280 px) and E10 (size and load), and the main chunk against a fresh build of `main`. Regression gates are re-run only if the change touches more than the Neptune texture, `build.mjs` and the credit line.
5. **Docs.** The session note, the credits file and `docs/imagery-gaps.md` are updated.
6. **Time.** At most 15 minutes. If E7 or E5 still fails, STOP and report; no further iteration.

## Definitions (mine)

**Dark pixel:** a pixel of the OPAL input (`neptune_opal_2026a.png`) under luma 10. These are exactly the pixels PR 5's fill patches.

**Start row s:** the first row from the north such that **no row from s to the south pole contains a dark pixel**.
- **Measured before this lock:** dark pixels occur down to row 84 (48.0 N), so **s = 85, 47.5 N**.
- **Consequence:** the 3° band below the start (rows 85 to 90, 47.5 to 45.0 N) is clean, and so is everything south of it. E7 then holds by construction for the real part.

**Estimate:**
- **Rows 0 to s − 7:** one flat colour, the mean of the clean band s to s + 5 (47.5 to 45.0 N).
- **Rows s − 6 to s − 1** (3°, 50.5 to 48.0 N): blended linearly from each column's real row s value to that mean.
- **Mask:** rows 0 to s − 1, i.e. 85 rows, 23.5% of the map.
- **Label:** "estimated, not imaged", with the on-screen credit updated to the new latitude.

**E5 for this join:**
- **Bands:** 3° (6 rows): the flat estimate's band just north of the blend (rows s − 12 to s − 7) against the real band just south of the start (rows s to s + 5), mean RGB over all columns, max channel.
- **By construction this is 0:** the flat colour IS the mean of rows s to s + 5. It is reported as such, not as a measurement.
- **Also reported:** the per-column blend's largest single step between adjacent rows.
- **Reference:** the largest max-channel difference between neighbouring 3° bands of untouched real OPAL, from s to 30 S.

**Main chunk:** `git worktree add` of `main` (`node_modules` symlinked) and a flag-off `vite build` there and on the branch; the gzip size of `assets/index-*.js` must be equal. The worktree is removed without force.

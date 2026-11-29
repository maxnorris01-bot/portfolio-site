# SatPOV v2 PR 5d rules: amendment 7, one outlier definition; artefact or cloud (locked)

**Made after seeing the amendment 6 stop.** Neptune's E13 (b) read 32 against 30 at real join pixels. The estimate's outlier test used the source map (threshold 33) while E13 used the shipped JPEG with the region excluded (30), so the two did not agree. These are Max's decisions (option 2, 2026-11-29). The locked rules and amendments 1 to 6 are unchanged; this file is not edited after its commit.

1. **One definition.** The colour-outlier test that builds the estimates and the E13 (b) check are the SAME function with the SAME threshold, applied to the same data: the texture as it ships, after compression. The estimate rows and the blend band are handled the same way in both. The threshold comes from the planet's untouched real OPAL band (|lat| ≤ 30°). It is a consistency fix, not a loosening: the limit is never raised above the reference.
2. **Artefact or cloud.** For the Neptune pixels flagged between 30 and 47.5 N, their colour (chroma and hue) is compared with the colours of the clean real band (|lat| ≤ 30). **Artefacts** are colours that occur nowhere in the clean band; **cloud-coloured** pixels are real. If most are cloud-coloured, the start moves back north to just below the first true artefact row and the real clouds are kept; if they are artefacts, the start stays at 30 N. The label and mask cover every estimated pixel.
3. **Rebuild and re-measure.** Neptune is rebuilt with the single definition. E13 (a) and (b) and E7 are re-measured for both planets. Uranus step A stays as built. The stale `neptune.json` from amendment 5 is removed.
4. **Continue** per amendment 6 once Neptune passes E13: step B (at most 15 minutes), the re-runs, the main chunk, the regression gates, the docs, and the two pole screenshots (over the cap). If Neptune still fails E13, STOP.
5. **Time.** The rest of the PR fits in the remaining 44 minutes.

## Definitions (mine)

**The data.** The Uranus and Neptune textures ship at **721 × 361** (Max's note says 4096-wide; these two planets' OPAL maps are 721 wide, and the shipped files are that size). "As it ships" means this:
1. the planet's OPAL input is written as the build's input BMP;
2. it is encoded by `build.mjs` (canvas JPEG, the same quality search);
3. it is decoded by `sips`.

The estimate is built from that decoded image, encoded again by the build, and E13 runs on the result. The library `scripts/satpov-v2-gate/textures/e13lib.py` holds the one outlier function and the one threshold function, used by both the estimate and E13.

**Row median:** per-channel median over the whole row of the image being tested.

**Outlier:** colour difference (max channel) from the row median greater than **T**.

**T:** the largest colour difference from the row median over the reference band. The reference band is the rows with |lat| ≤ 30° that are outside the estimate and blend rows, and the pixels real in the OPAL input (luma ≥ 10).
- **The same rows in both:** the 3° join rows on the real side count as untouched real data in both uses. Where they lie inside |lat| ≤ 30° (Neptune at 30 N), they are part of the reference, so their own E13 (b) value cannot exceed T. This is stated, not hidden.
- **E13 (b) applies T to:** the estimate rows, the blend rows and the join rows.

**Artefact or cloud.**
- **Colour:** hue (in degrees) and chroma (max − min of R, G, B) from the decoded pixel.
- **Clean colours:** the set of (hue in 10° bins, chroma in bins of 10) occurring in the clean band (|lat| ≤ 30°, real, not outliers).
- **Classification:** a flagged pixel between 30 and 47.5 N is an **artefact** if its bin does not occur in that set, else **cloud-coloured**. Counts are reported.
- **Start:** one row south of the southernmost northern row holding a dark pixel or an artefact-coloured outlier, if cloud-coloured pixels are the majority. Else it stays at 30 N.

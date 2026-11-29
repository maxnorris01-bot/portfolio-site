# SatPOV v2 PR 5b rules: amendment 1, Max's decisions on the stopped bodies (locked)

**Made after seeing results** (the Step A stops and the checkpoint's control). `docs/satpov-v2-pr5b-rules.md` is unchanged. This file is not edited after its commit.

## Max's decisions (2026-11-28)

1. **Jupiter:** both polar caps from the **JunoCam maps archive** (https://missionjuno.swri.edu/junocam/think-tank/maps-archive; "The maps are provided under a CC-BY license"; credit "NASA / JPL / SwRI / MSSS / Gerald Eichstädt / John Rogers"), joined to the Hubble OPAL 2025a body.
   - That one SwRI page and its map files (served from `junodownloads.s3.amazonaws.com`, linked from that page) are allowed for this purpose only.
   - The licence line is quoted in `docs/imagery-credits.md` and the credit line says composite of the dates used. The team is not contacted.
2. **Saturn:** the ring band from a **multi-year Hubble OPAL composite** (CC BY 4.0, MAST), labelled as a multi-date composite.
   - The north and south caps stay as PR 5 has them (labelled fills); Saturn stays in `docs/imagery-gaps.md` as not fully closed.
   - The Cassini PDS map is not used (no licence).
3. **Uranus and Neptune:** unchanged from PR 5 in this PR. Both stay in `docs/imagery-gaps.md`; Uranus's Voyager 2 mosaic is a later PR.
4. **Moon:** ships as is. The Tycho landmark gets a minimum match quality (below).
5. **Seam limit:** measured on PR 5's Venus join before any join ships (below), applied to the Jupiter and Saturn joins.
6. **J3 and the pass line, amended:**
   - J3 is satisfied for the Moon, Jupiter and the Saturn ring band.
   - Saturn's caps, Uranus and Neptune are carried forward as **open and labelled**, and the report says so.
   - The pass line reads: J1 to J6 and J8 headless, plus Max's J7 and look, with J3 as just stated.

## Definitions for these decisions (mine)

**J5 limit (measured before any join, 15:54).** The brightness step is measured on `public/textures/planets/venus.jpg`, rows 72°N to 72°S.
- **Measure:** mean luma of a 4-pixel strip on each side of the join (x = 2048, 60°E), as an absolute difference.
- **Venus join:** **1.32**.
- **Same measure at six columns away from the join:** 0.57, 0.01, 1.25, 0.41, 0.43, 0.58 (mean 0.54), so the join adds **0.78** over the natural gradient.
- **Limit:** a join passes when its step minus the natural step (the same measure at the same orientation, 5° to either side of the join, averaged) is **at most 1.6 luma levels**, about twice Venus's 0.78.
- **Latitude joins:** the strips are 4 rows above and below the join row along its full length.
- **A luma-weighted blend between two overlapping maps** has no single line to measure. It is reported as the mean luma difference between the two sources in their overlap, after colour matching, plus the screenshot. It is not gated by this limit.
- The earlier "3 luma levels" in the locked rules was not measured and is replaced by this.

**Tycho's minimum match quality (J4).** A landmark passes only if, in addition to the offset rule, its best NCC is **at least 0.30**. The control's Tycho reached 0.082, so with this floor it fails on quality as well as offset. The floor applies to Tycho only (the other three landmarks keep PR 5's rule unchanged).

**Jupiter (J3, J4, J5).**
- **Body:** OPAL 2025a (PR 5) from 64°S to 64°N, real data there.
- **South cap 64 to 90°S:** JunoCam **PJ12 (1 Apr 2018)** RGB south polar map: the best single-perijove coverage of 60 to 90°S in the archive, measured. Polar azimuthal equidistant, planetocentric, edges at 60°S, L3 = 0 to the left, longitude increasing counter-clockwise on the image (read from the map set's own grid labels, PJ1).
- **North cap 64 to 90°N:** no single perijove covers it (best 72%). **PJ24 (26 Dec 2019) and PJ34 (8 Jun 2021)** together cover 100% of 65 to 90°N, measured.
  - Projection: polar azimuthal equidistant, 10 px per degree, L3 = 0 to the right.
  - Direction: west longitude increasing clockwise on the image (the planet rotates counter-clockwise seen from above the north pole). This is checked against the data (below).
  - Blend: each pixel is weighted by its lit luma, so the better-lit perijove wins near each terminator.
- **Colour:** each JunoCam map's channels are scaled by gains matching its mean colour to OPAL's in the 60 to 64° overlap ring (JunoCam's colours are arbitrary by its own note). A linear rescale, not a fill.
- **Joins:** the JunoCam caps and OPAL cross-fade over 62 to 66°, both real there.
- **Credit line:** "composite of 1 Apr 2018, 26 Dec 2019, 8 Jun 2021 (JunoCam poles) and 11 Dec 2025 (Hubble OPAL)".
- **J3:** 0% filled.
  - **Pass condition:** every output pixel has positive weight from a real source; the source summary is written by the build.
  - **If any cap pixel has no lit data:** Jupiter stops (J3) and keeps PR 5's texture.
- **J4 for the joined caps:**
  - **Grid:** a synthetic grid on the caps' own cells. Coloured polar grids are drawn in each map's projection and convention, run through the same reprojection, and every output cell 66 to 90° must read its own colour.
  - **North longitude direction:** checked by NCC between the PJ24 and PJ34 maps in their overlap. A mirrored direction would decorrelate it.
- **J5:** the 64° joins against the limit above.

**Saturn (J3, J5).**
- **Base:** PR 5's 2026a map with its caps as they are.
- **Ring band:** the rows PR 5 filled (its dark-row fill) are replaced from the **nearest OPAL year (2018a to 2025a) whose same rows are real**. Real means no zero pixels and a row spread above that year's median row spread × 0.3.
- **Colour:** matched by per-channel gains over 5° bands either side.
- **Join:** a 1° cross-fade at each band edge.
- **Credit line:** names both dates as a composite and keeps "north polar cap filled in" (as decided).

**J8 note.** PR 5's imagery-preview wording check gets the new Jupiter and Saturn lines. Its Saturn regex keeps "filled in" for the cap, as decided.

**Control (J4).** It changed (the Tycho floor), so it runs again after this amendment, once, on all eight bodies.

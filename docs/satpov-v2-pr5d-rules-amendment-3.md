# SatPOV v2 PR 5d rules: amendment 3, pair rotation, the join trim and blend, the E5 reference (locked)

**Made after seeing checkpoint 3.** Under the 3° rule no green and blue pair qualified (spreads 3.12, 3.39 and 3.92°), and the 4° diagnostic's join was off by 77 luma at OPAL's limb-darkened edge. These are Max's decisions (2026-11-29). The locked rules and amendments 1 and 2 are unchanged; this file is not edited after its commit.

1. **E4(b), a LABELLED LOOSENING made after seeing results.**
   - **One rotation per pair:** both frames of a green and blue pair share one rotation, the pair's mean. The pair was taken within minutes, so with one camera pointing. In all three pairs the blue frame reads 3.1 to 3.9° lower than the green: a systematic, filter-dependent bias of the bright-side method, not random scatter.
   - **Limit:** the agreement between a pair's two frames becomes **4°** (the largest spread is 3.92°).
   - **Reported:** the per-pair spread, the mean rotation used, and the pole shift (at most about 1.2°).
   - **Statement in the credits file and the session note:** rotation from the faint low-phase bright side, a filter-dependent bias of 3 to 4° between green and blue, unverified independently, uncertainty about 4° (pole about 1.2°); Uranus nearly featureless in these filters.
   - **Unchanged:** the edge-fit residual limit stays 1 px.
2. **E3.** All three pairs are used, and the real coverage percentage is reported.
3. **Join.** At most the last 6° of latitude of the OPAL map before the old fill is trimmed (the real but limb-darkened rows). Voyager takes over there, with a blend of at most 4°. The exact widths are stated.
4. **E5 limit, set by reference.** The join colour difference (mean RGB over bands of the same width on each side of the blend) must not exceed the largest difference between neighbouring bands of that width inside the UNTOUCHED real OPAL band (the natural variation in the real data). The gate computes the reference and applies it, and reports both numbers.
5. **E7.** The scan rule is unchanged: no pixel below luma 10 unless the real OPAL data itself is below 10 there (reported).
6. **Tone match.** It stays a documented adjustment, not true colour, as amendment 2 describes; the credits file says so.
7. **Continue without waiting.** If E3 (at least 95%), E4, E5 and E7 all pass, step 2 follows. If any fails, STOP and report.
8. **Caps.** This build: at most 15 minutes. Neptune: at most 15. The final run: at most 15 (90 in all). At most 4 screenshots, one of them Uranus's south pole and one Neptune's north.

## Definitions (mine)

**Trim and blend, per column.**
- **Edge row:** j_e is OPAL's lowest real row (luma ≥ 10, south of the equator).
- **Trim, 6° = 12 rows:** OPAL is used only for rows ≤ j_e − 12. Voyager takes the rows below.
- **Blend, 4° = 8 rows:** the rows j_e − 19 … j_e − 12 blend from OPAL (north) to Voyager (south), weight linear in the row.
- **Gains:** each frame's brightness gain is fitted over the overlap with **untrimmed** OPAL rows only (rows ≤ j_e − 20).
- **Tint:** OPAL's mean colour over the 3° (6 rows) just north of the blend.

**E5.**
- **The join's bands:** two bands of 8 rows (4°), immediately north and south of the blend (rows j_e − 27 … j_e − 20, and j_e − 11 … j_e − 4). Each band's mean RGB is taken over all columns.
- **Difference:** the larger of |ΔR|, |ΔG|, |ΔB|.
- **Reference:** from the row means across all columns, over the rows where at least 90% of columns are untouched real OPAL (between 30 N and that limit).
  - Band means are taken for consecutive 8-row bands.
  - The reference is the largest max-channel difference between neighbouring bands.
- **Pass:** the join difference ≤ the reference. Luma is reported beside it.

**E7:** after the build's PR 5 fill (only for any edge pixels without Voyager), the number of pixels with luma under 10, and how many of those are untouched real OPAL pixels below 10 in the source (allowed).

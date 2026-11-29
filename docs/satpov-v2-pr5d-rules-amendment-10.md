# SatPOV v2 PR 5d rules: amendment 10, Uranus ships as two zones; Voyager becomes follow-up 5d-2 (locked)

**Made after seeing the amendment 9 stop.** The three-zone build failed E13 in the Voyager zone (17 against 7, 26 against 8) and E5 at the fill-to-Voyager join (7.37 against 5.19). These are Max's decisions (option 1, 2026-11-29). **This ends the Uranus iterations in PR 5d.** The locked rules and amendments 1 to 9 are unchanged; this file is not edited after its commit.

1. **Uranus ships as two zones.**
   - **Hubble:** real data north of 4.0 N, unchanged.
   - **Fill:** a FLAT LABELLED FILL from 4.0 N to the south pole, in the colour of the clean OPAL band 8.0 to 4.5 N (rows 164 to 171, checked: 0 outliers at T = 9), with a 3° blend at the join (rows 172 to 177, from OPAL row 171 to the fill colour).
   - **No Voyager pixels ship.**
   - **Mask:** two classes.
   - **Label:** "South of 4° N: filled in, not imaged", with the Hubble credit as now. The label rule and its control run.
2. **Checks.** E13 (a) and (b) against the clean reference; E5 at the join (natural-variation reference); E7; E8; E9; E10; the main chunk against a fresh `main` build. Step B (`d6d40b7`) stays the control that must FAIL E13.
3. **Voyager becomes follow-up 5d-2.**
   - **Kept:** everything built stays committed.
   - **Recorded in the credits and gaps docs:**
     - no Voyager pixel ships, so the citation is not required on screen; the row is marked "examined, not shipped";
     - why it did not pass;
     - what the follow-up needs.
   - **Uranus's south is still NOT real imagery;** the full-imagery swap gate stays open for it.
4. **Docs and runs.** The credits, gaps and session docs are updated. The regression gates run once. Two screenshots after the final build (over the cap): a Uranus pole view and an equator view, with a plain statement of what is visible. Neptune is unchanged.
5. **Final report** for the whole PR.
6. **Time.** The remaining 24 minutes. If E13, E5 or E7 fails for Uranus, STOP.

**Definitions (mine):**
- **Build:** `scripts/satpov-v2-gate/textures/uranus_fill.py` writes `uranus_fill.bmp` and `sources/uranus-fill-mask.json` (estimated_rows 172 to 360, blend_rows 172 to 177).
- **Checks:** E13 runs with `--ref-rows 120 170`, and E5 with `--ref-rows 120 170`.
- **Label rule:** the preview gate's Uranus label rule now needs "filled in, not imaged".

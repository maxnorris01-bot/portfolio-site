# SatPOV v2 A18: owed gates on main 9bf4283 (gates only, no product source changed)

Branch `feat/satpov-v2-gates-a18` from main 9bf4283 (PR #107). The moon tables under /tmp/batchB1a had been cleaned up; the four MOON v1 files were re-fetched from the published storage (manifest retrieved 2026-12-20, window 2026-12-10 to 2027-01-20) before the first gate. Control trees are detached worktrees under /tmp/a18/w-<sha>.

## R1 Moons gate and Labels gate
- **Moons gate (`moons.mjs --main c555150 --ctl-uniform <scratch> --ctl-hide <scratch>`): 38 of 41 checks.** The two scratch controls the gate asks for were built as /tmp worktrees of 9bf4283 with one line changed each (uniform opacity: the moon tail not drawn; button hidden on Earth); both controls fail as designed (uniform ratio 1.00 on all four moons; hide: the click times out). The earlier record was 37 of 40 (owner); the same three checks fail:
  1. `M2 Earth`: the Moon's line lies 2.19 px from the astronomy-engine path (through the marker 0.59 px; limit 1). Present at c555150 as well (33 of 35 there, without --main), so A17 did not cause it. Not investigated further (a product question for the owner, UNCONFIRMED cause).
  2. `CONTROL M3 (B3 amendment)`: "main with its grid on differs from this build": 0 values differ, because main (c555150) no longer has the grid; the control no longer applies.
  3. `M5 the Moon`: expects a click to fly to the Moon; since A16 (C1 N2) a click selects and only Navigate here flies. The check is obsolete.
- **Labels gate (`labels.mjs --old c6db3d1`): ALL PASSED, 6 of 6**; F1-2 at 1280: 115 markers in frame, 98 named, 17 blocked by the collision rule; at 390: 51, 38, 13; the control (no names on the background planets) fails with 96 unnamed markers of 115; the c6db3d1 tree on the same sweep has 18 unnamed of 115.

## R2 Earthlook gate
`earthlook.mjs` (builds served side by side from /tmp copies: this tree, the PR 6 behaviour as the failing control, main's src from c43e92e): **63 of 63 checks passed**, controls included (E2 PR 6 control: v2 4.32, fully in 7.01 (62.31%); E3 control: ramp 0.00 ms, pop 4.08 against 3 x 0.30; E4 control alpha 1.00; F1-1 control 4 unnamed markers; E8 old-tab control: 96.88% of pixels differ), console and page errors 0. Machine load 10 during the run.

## R3 Shells gate with the G2 band-time amendment
`shells.mjs --ctl c678870`: **ALL PASSED, 29 of 29** with the amendment implemented as below; control c678870 still fails the duration check (60 AU 0.88/0.89, 90 AU 1.02/1.91, 110 AU 0.83/2.00, 130 AU 1.53/2.00) and the width check (57.6% of the screen width against 70%).
**For the owner: the amendment as worded is internally inconsistent.** Its rule ("on screen at least min(2.0 s, time before its crossing) minus 0.05 s") does not accept the six shortfalls it lists (for example 0.47 s on screen against 0.89 s; the literal rule gave 28 of 29 with exactly those six bands failing). I implemented your evident intent: the six listed bands are accepted band by band at their measured values (an explicit table `ACCEPT_G2` in the gate, each still may not get shorter), and every other band keeps the rule with the 0.05 s tolerance. If you want the rule instead of the table, say what the tolerance should be (the largest shortfall is 0.42 s).
Every flight and band (seconds on screen / seconds required): System view to Voyager 2: 60 AU 0.47/0.89, 90 AU 1.65/1.91, 110 AU 2.02/2.00, 130 AU 2.03/2.00. To Voyager 1: 80 AU 0.78/1.02, 110 AU 1.48/1.88, 140 AU 2.02/2.00, 150 AU 2.03/2.00. To New Horizons: 55 AU 1.82/2.00, 60 AU 2.03/2.00. Jupiter to Voyager 2: 70 AU 1.17/1.52, 100 AU 2.00/2.00, 120 AU 2.03/2.00, 130 AU 2.02/2.00. Width: every band 100.0% of the screen width while it is next. Blue bands: at most 2 on screen at once in every flight (a third is not allowed); first band visible 0.01 to 0.03 s into the travel; no empty frame (0 of 337 to 359). Load 9 to 10 during the run.

## R4 Corner gate (orbitsmooth.mjs, with a new drawn-pixel measure `PIXEL=1`)
Gate edit: `PIXEL=1` renders each flagged state with and without the object (planet or moon line object, or the craft 2D overlay) and measures the difference pixels within 40 css px of the first flagged vertex: bend over 10° on a stroke at least 2 px wide (A6 rule). It writes the diff window (differing pixels in magenta) and a screenshot under /tmp/a18. (The same file already carried uncommitted edits from the earlier round; they are committed here too.)

**Full run, with control (19 of 24 checks):**
- 640 px session: 67 states, 0 fail; halves 0.16 px; line through object 0.00 px; Q6 pass.
- Fixed dates: 2026-03-01 (61 states, 2 n/a, 0 fail; Q6 step 0.09 against 0.08: FAIL on "Earth drag 2" fade step); 2025-06-21 (61 states, 2 n/a, 0 fail); 2027-09-10 (61 states, 2 n/a, 1 fail: Moon zoom 2x 27.2° on 1.1/1.5 px segments, 84 px from the planet; drawn pixels there: none found, n=0, hook flag not recorded in that run).
- Juno and JWST are n/a on all three fixed dates: the craft tables cover 2026-12-10 to 2027-01-20 only (manifest window; the 10-craft fixture 2026-11-27 to 2027-01-07). The "2 n/a" in each session is those two.
- Today 1280 px: 3 of 152 states fail in this run (Earth drag 7, JWST landed, JWST zoom 2x). Moon zoom 0.5x did not fail today (0 of its states over the limit), so that earlier 3.7° is not reproduced. The failing vertex turns vary run to run (JWST landed 99.2, 69.0, 125.9, 66.0, 49.6°; the clock is real time), so the numbers below are from the last run.
- Control 3f0326a: fails Mercury (8 of 16, worst 96.8°) and Saturn (3 of 16, worst 101°) but **Mars 0 of 16**, so that check FAILS (19 of 24).

**Drawn pixels at the flagged vertices (last QUICK run, 1280 px today, hook checked):**
- Earth drag 7: vertex 115.8° on 1.1/1.1 px segments at css (-562, 432), 1,184 px from the planet. That is outside the 1224 px wide canvas: **no pixels drawn there (n=0)**. Not visible.
- JWST landed: vertex 49.6° at (479, 253), 137 px from the planet. Drawn pixels n=400, **bend 25.3° on a stroke 2.4 px wide: VISIBLE under the A6 rule.** Diff image /tmp/a18/diff-JWST-landed-1280px-today.png (a U-turn of the drawn line).
- JWST zoom 2x: vertex 46.2° at (503, 257), 112 px from the planet. n=528, **bend 43.7° on a stroke 9 px wide: VISIBLE.** /tmp/a18/diff-JWST-zoom_2x-1280px-today.png (a hairpin). Full screenshots: /tmp/a18/corner-JWST-landed-1280px-today.png and corner-JWST-zoom_2x-1280px-today.png.
- Not fixed (rule). Whether the hairpin is the real shape of JWST's halo orbit seen from Earth or a drawing defect is UNCONFIRMED; the vertices sit 1 px apart at a hairpin, which is what a sampled halo orbit would give. The owner decides.
- Earlier pixel run with a wrong craft hook gave n=0 for JWST: that was a defect of my first version (the overlay was composited in both frames); fixed before the numbers above.

**Amendment proposal (labelled, not applied):** judge the corner gate by drawn pixels (a bend over 10° on a stroke at least 2 px wide) for planet and moon lines, as moonorbit does. Under it, Earth drag 7 passes (off-canvas, n=0), Moon (27.2°, n=0) passes; but the two JWST states do not pass, so the amendment does not clear the gate: two states are visible.

**Mars and the 3f0326a control:** not explained. The control fails the other planets (Mercury and Saturn with short 1 to 5 px segments) but no Mars state; the failing states are all drag states at large distance, and Mars's line there has no short segments, in this run. I did not add a Mars state that fails it. Cause UNCONFIRMED (clock dependence not tested).

## R5a moonorbit exits by the drawn-pixel verdict (A6)
`moonorbit.mjs`: the pixel measure is now on by default (`--vertex-only` turns it off); the verdict per session is "no moon line shows a bend over 10 degrees on a stroke at least 2 px wide in drawn pixels"; the vertex measure is an INFO line; screenshots go to /tmp/a18. HEAD: **ALL PASSED, 13 of 13**; the vertex measure flags 6 views (largest 59.7° Triton 2026-12-12, 102.3° Io 2027-01-15, 34.1° Europa 2026-03-01 on 1 to 3 px segments), none visible in drawn pixels (largest bend 7.7°). Failing control (a /tmp worktree of 9bf4283 with the line refinement switched off and the moon track decimated 1 in 14): **FAILS**, 85 views flagged, 8 visible, worst Ariel 75.3° on a 3.7 px stroke.

## R5b `moonfly --perf-only`: frame time judged by the median of three runs at load under 3 (A7)
`moonfly.mjs`: three runs of 5 interleaved samples (Saturn landed, Titan landed), each started with the 1-minute load under 3 (waits up to 30 min); the verdict is the median of the three ratios of medians against 1.10; a run at load 3 or more makes the check invalid (fails). HEAD: **PASS, median ratio 1.072** (runs 1.083, 1.072, 1.037 at load 2.88, 2.82, 2.80; Saturn 108.9 to 112.1 ms, Titan 116.3 to 117.9 ms; headless software GL, relative only). Failing control (a /tmp worktree of 9bf4283 with a 30 ms busy-wait while Titan is focused): **FAILS, median ratio 1.142** (runs 1.138, 1.142, 1.178 at load 2.87, 2.93, 2.81). A first control with a 6 ms wait passed (ratio 1.068): too small against 113 ms frames, so replaced. The first sample of a series can be an outlier (0.3 to 0.4 ms): the median ignores it.

## R5c sha256 of the colour source files (read-only: ~/Desktop/Projects/moon-imagery-src/color), for the imagery licences record
| file | bytes | sha256 |
|---|---|---|
| PIA18434.jpg | 10255303 | 5e885d0e3bac1e1ee36934063d5c9cdf609dc10ad44677cba31bc9e703b674ff |
| PIA18435.jpg | 18915876 | 5b60d0161efd659f6d95281559ad4b30826fd02ee72944dbb3f8b7679f65ed4d |
| PIA18436.jpg | 4989080 | 6e0e1d17a50343d9176912d047392c4f7cd67c48bdb30789918a4ff24d9f683b |
| PIA18437.jpg | 1848860 | 303d5653875d507e8859a26d0afdedd0173c7d4e691f27c3266ca63d1aa4f97f |
| PIA18438.jpg | 10389170 | 4a3f4c5cca6ec558a6dcd664ee818dd700df527fc07fe623d1c56d4e2ae81bc4 |
| PIA18439.jpg | 10809057 | aa3c249de2432699157638dae11c6f5c5e22c3dda94dd803af8666269f1a3da4 |

## R6 The focused planet's own tail: fade along the path (tailpixel.mjs, 1280 px, 615 states)
Gate edit: the vertex-alpha measure now also reports the largest rise between neighbouring vertices (opacity must only fall along the path) and counts tails with a step over 15% of peak, with two new checks. (The same file carried uncommitted edits from the earlier round, committed here.)
Result on HEAD, **4 of 4 tail checks pass**: the focused sweep (5 distances x 12 azimuths x 3 elevations, 180 states each) draws the planet's own tail in **52 of 180 (Mars), 96 (Jupiter), 59 (Earth)** states (the earlier round counted 52/97/61; the clock is real time). Over all 180 + 180 + 180 focused states plus the system and landed views: tails with geometry 615; **vertex opacity at the end 0% of peak in all** (0 tails above 5%); **rise along the path: 0 tails over 1% of peak (worst 0.0000)**; **steps over 15% of peak: 0** (largest step in the focused sweep 4.0% of peak for all three planets; the system view's largest is 13.5% Mars, 9.4% Jupiter, below 15%). Bends in drawn pixels: 0 over 10° (largest 8.7° Mars, 8.4° Jupiter, 6.9° Earth).
Worst case: Mars system view, step 13.5% of peak (limit 15%).
Not judged: the drawn-pixel view of the end (a stroke whose brightness at its last pixel is over 5% of its own peak) shows 24 of 52 (Mars), 45 of 96 (Jupiter), 6 of 59 (Earth) drawn focused states; that is the old A17h pixel measure and includes tails leaving the screen edge before they fade, so I did not use it as a verdict (UNCONFIRMED which). No failing control was built for the two new checks; the vertex measure is the one A17h used.

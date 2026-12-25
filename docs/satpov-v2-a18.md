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

## R7 Performance (headless software GL: RELATIVE numbers only, not device frame rates)
Harness: new `scripts/satpov-v2-gate/perf3.mjs` (three trees side by side, 1280x720, DPR 1, injected clock, one draw + gl.finish per sample, 100 frames per run after 5 dropped, **warm**: Titan, the Moon and Io visited first so the moon globes are loaded; the Jupiter scene clicks Show moons). Three runs per tree and scene, interleaved by run; each run started with the 1-minute load under 2 (it was 1.64 to 1.97 at every start); the load AFTER the scene is higher (2.4 to 6.1) because the software renderer itself loads the machine. Trees 7b7c42e and 25f8a8c are /tmp worktrees; head = 9bf4283 (src identical).

Numbers are ms, median over the three runs of each run's statistic. p95 = the boundary of the slowest 5% of frames; slowest-5% mean = mean of those frames.

| commit | scene | median | 5th pct | 95th pct | slowest-5% mean | load at run starts (after) |
|---|---|---|---|---|---|---|
| 7b7c42e | Mars | 0.3 | 0.2 | 0.4 | 501.4 | 1.85 (3.33), 1.94 (2.58), 1.97 (3.36) |
| 7b7c42e | Saturn | 0.2 | 0.1 | 0.4 | 525.3 | 1.85 (3.95), 1.94 (3.8), 1.97 (3.89) |
| 7b7c42e | Jupiter (moons shown) | 1.2 | 1.1 | 1.7 | 53.0 | 1.85 (5.03), 1.94 (4.37), 1.97 (4.98) |
| 7b7c42e | Earth | 0.2 | 0.2 | 0.5 | 323.4 | 1.85 (5.59), 1.94 (4.9), 1.97 (4.98) |
| 25f8a8c | Mars | 0.6 | 0.5 | 0.8 | 0.8 | 1.64 (2.39), 1.94 (2.51), 1.85 (2.59) |
| 25f8a8c | Saturn | 0.3 | 0.2 | 0.4 | 0.5 | 1.64 (3.08), 1.94 (3.19), 1.85 (3.88) |
| 25f8a8c | Jupiter (moons shown) | 39.8 | 2.3 | 41.3 | 85.2 | 1.64 (4.83), 1.94 (4.92), 1.85 (4.97) |
| 25f8a8c | Earth | 0.6 | 0.5 | 0.9 | 319.6 | 1.64 (5.33), 1.94 (5.4), 1.85 (5.46) |
| 9bf4283 (head) | Mars | 0.7 | 0.5 | 0.8 | 0.8 | 1.87 (3.34), 1.78 (2.52), 1.95 (3.34) |
| 9bf4283 (head) | Saturn | 2.0 | 1.5 | 40.6 | 607.4 | 1.87 (4.67), 1.78 (4.33), 1.95 (4.59) |
| 9bf4283 (head) | Jupiter (moons shown) | 40.0 | 2.4 | 41.8 | 86.4 | 1.87 (5.64), 1.78 (4.86), 1.95 (5.57) |
| 9bf4283 (head) | Earth | 0.6 | 0.5 | 1.0 | 488.9 | 1.87 (6.07), 1.78 (5.35), 1.95 (6.01) |

Per-run values are in /tmp/a18/r7-warm.json and r7-warm.txt.
**Reading (numbers, not a verdict on how it looks):**
- The owner's limit, the slowest 5% of frames no more than 10% worse than 7b7c42e, is **not met as measured**, but the slowest-5% mean is dominated by rare stalls of 250 to 2,700 ms that occur in every tree including 7b7c42e (Mars 501 ms, Saturn 525 ms, Earth 323 ms there), so that statistic does not separate the trees (header: slowest-5% mean vs 7b7c42e: Earth 25f8a8c 0.99, head 1.51; Saturn head 1.16). I therefore also report the 95th percentile and the median.
- On the median and the 95th percentile two scenes are clearly slower after 7b7c42e: **Jupiter with moons shown: median 1.2 ms at 7b7c42e, 39.8 ms at 25f8a8c and 40.0 ms at head** (95th percentile 1.7, 41.3, 41.8): the change came in between 7b7c42e and 25f8a8c (A15 era), not in A17; and **Saturn at head: median 2.0 ms and 95th percentile 40.6 ms against 0.2 and 0.4 at 7b7c42e and 0.3 and 0.4 at 25f8a8c**: this one came in between 25f8a8c and head (the A17 moon globes, loaded after a moon was visited). Mars and Earth: median 0.2/0.6/0.7 and 0.2/0.6/0.6.
- The cost is in frame draws that include JavaScript on the main thread (the 40 ms frames recur), so it may not be only the software renderer; I did not find the cause and did not change any source (rule). UNCONFIRMED on a real device: needs a measurement on hardware, and the owner's decision whether it is a defect.
- Cold page (no moon visited) probe, one run of 12 frames at load 4 to 7: head Saturn 0.3 ms, Jupiter moons shown 2.5 to 3.0 ms median, Earth 0.7, Mars 0.7 to 1.0 (rough; stalls included).
- The Titan vs Saturn gate (`moonfly --perf-only`, A7) reads about 110 ms per frame because it averages 25 draws that include these stalls; a typical frame there is about 2 ms. That check measures stall luck as much as the cost of Titan, which is why its ratio is stable at 1.03 to 1.09 (UNCONFIRMED reading).

**Titan vs Saturn under A7, load under 2** (`LOAD_MAX=2 moonfly.mjs --perf-only`): **PASS, median ratio 1.045** (runs 1.045, 1.084, 1.035 at load 1.93, 1.92, 1.94; Saturn 106.3 to 111.8 ms, Titan 115.2 to 116.8 ms). `moonfly.mjs` now reads `LOAD_MAX` (default 3).

## R8 Full craft.mjs on the real 28-craft tables: **UNFINISHED** (stopped by the owner; not run again)
Gate edits (committed): `craft.mjs` reads `CRAFT_DIR` (truth tables; default /tmp/craft) and `CRAFT_T0` (the clock; default 2026-12-06T12:00:00Z), and the three C1 count checks follow the manifest (10 for the fixture, 28 for the real build) instead of the fixed 10.
- **Table folder and date used:** CRAFT_DIR=/tmp/a18/craft28 (the live manifest and its 28 tables, fetched 2026-12-24 from the published bucket: 20 `table` files and 8 `table_centred`; window 2026-12-10 to 2027-01-20), CRAFT_T0=2026-12-20T12:00:00Z. The default T0 (2026-12-06) is before the real window starts, so with it every craft is dropped (0 craft; 3 of 12 checks pass): invalid, not a product result.
- **Fixture baseline** (/tmp/craft, 10 craft, default date), for the count: **82 of 83 checks completed in 2,521 s** (about 42 minutes, over the 30-minute limit); the one FAIL is "gate ran to the end": `locator.click` on `.sp2-find` ("Find spacecraft") timed out waiting for the button to be "visible, enabled and stable", after check #81 (B3 Deselect on Voyager 2), at craft.mjs line 101 (findGo, called from b5). The remaining checks after #81 did not run. The 2 CONTROL lines "FAIL" in that output are the controls passing by failing.
- **Real tables, run 2 (T0 2026-12-20, counts still fixed at 10):** 14 checks completed, 10 passed. C1 count checks failed only on the hard-coded 10 (29 requests = manifest + 28 tables; 27 craft after one table fails; 27 after a corrupt one): not product faults. C2 passed (whole system 24 craft in view, worst 0.0000 px; Jupiter/Juno, Mars/MRO, Mercury/BepiColombo, closest zoom 0.02 AU, accuracy double-check). The gate then died: "page.evaluate: Execution context was destroyed, most likely because of a navigation" (check #13, "gate ran to the end"). Its clock jumped from 303 s to 23,480 s at check #11, i.e. the machine was suspended for hours; that is why the wall time looks absurd.
- **Real tables, run 3 (counts follow the manifest): stopped by the owner after 13 s with 10 checks done, all PASS:** C1 6 of 6 (28 craft load with 29 requests; no fallback note; blocked network fallback; at most 2 manifest attempts; one table fails 27 load; corrupt table 27 load) and C2 4 of 4 (whole system 24 craft in view; Juno at Jupiter; MRO at Mars; BepiColombo at Mercury, all 0.0000 px). It was running C2 "closest free zoom (JWST centred, wheel to the limit)" (check #11). Checks C3 onward (markers, frame ownership, find list, chips, card, selection, clock, B1 numbers, and everything after) were **not run** on the real tables, so no per-check counts exist for them. The earlier claim "only 37 checks ever ran" is not reconciled: the fixture run has 83 check lines.
- **Delay, best explanation (UNCONFIRMED):** the gate is simply long: 42 minutes for the fixture at software GL (many flights run frame by frame on a loaded machine), and run 2 was also inflated by the machine suspending. The `.sp2-find` stability timeout and the navigation error are separate stops that I did not investigate (no failing check was repeated 3 times).

## R9 Hand-off gate (handoff.mjs, fixture data, 1280 x 720; each run 2 to 2.5 minutes, well inside the 30-minute limit)
HEAD (9bf4283 src), run with the sky-on and craft-on imports: **10 of 14 checks pass; the same four fail as at the control and the last release: E4, E7/E3 (out by Back), E9 (the list over the engine), E6. No new failure.** (A first run without the two imports also failed S5 and the console-error line: 16 console errors, all 404s of the stubbed star, craft and object requests: a wrong invocation, not a result; with the imports S5 passes and the errors are 0 console, 0 page.) The same gate run from the c555150 tree (the release before A17): also 10 of 14 with the same four failing.

| check | HEAD | c555150 | classification |
|---|---|---|---|
| E4 dot ramp | dot pixels 747 in every frame, largest one-frame change 747.23 against a limit 124.54; 5 orbit and grid line pixels in the last v2 frame | identical numbers | **accepted measurement artefact** (the owner accepted the E4 line-pixel check earlier; the ramp detector sees a constant count, it never sees a ramp, the same at both trees) |
| E6 slow engine (3 s) | flight ended 9.0 s, hand-in at frame 350, centre 0.28 px, diameter 1.27%, ramp largest step 747.23 of 747.23 | flight ended 17.5 to 17.7 s, all other numbers identical | **same cause as E4** (the ramp step is the same 747.23); the flight time differs between runs and trees (real-time clock, machine load): artefact, not a fault |
| E9 the list over the engine | "zoom-in hand-in true; Mars chosen -> focus Earth, engine shown true; Back -> focused" | identical | **unchanged, pre-existing**; not on the owner's accepted list (E3/E7 and E4 only), so classified neither accepted nor a new fault: UNCONFIRMED whether the check's expectation is stale, owner to decide |
| E7/E3 out by Back | **centre 91.06 px, diameter 71.24%** (v2 239.32 px, engine 409.81 px), at 4.00 R | centre 10.48 px, diameter 17.82% (v2 498.70 px, engine 409.81 px) | **NOT the accepted 1.47 px artefact, and different between the trees**: the engine side is identical (409.81 px), the v2 side is 239 px at HEAD against 499 px at c555150, so after Back, v2's Earth is half the size. Reproduced in both HEAD runs (91.06 px each). Cause UNCONFIRMED (a changed Back pose since c555150, or a gate-timing effect); reported, not investigated, nothing changed. **Owner's decision.** |
Also passing at HEAD: E3 in (0.28 px, 1.27%), E5 spin 0.00 deg, M8, S5, E9 engine view, E8 x3, E7 kept across the return, E7/E3 out by zoom (0.24 px, 0.16%).

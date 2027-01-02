# SatPOV v2 C3: Show moons on the Earth, time controls, fly to a star

Three parts, each with its own section. Screenshots and scripts are under `/tmp/c3/`. Real-input checks in headless Chromium, the gate fixture with synthetic craft (`/tmp/craft2`: the saved manifest plus four stand-in craft with synthetic Kepler tables: two at Mars, two at the Moon; the same set as in docs/satpov-v2-c2h.md). No network in the sandbox. You judge the look.

## Part 1: Show moons on the Earth

### P1.1 Bisect (Earth chip, Navigate here, Show moons; synthetic data, 2026-12-26 20:00 UTC)
Every commit tested gave the same numbers (scratch worktrees under `/tmp/c3/w-<sha>`, each with its own dev server): the Earth marker is present at the screen centre (612, 283), 23.4 px quad, colour (0.07, 0.37, 1.0), 10 pixels over 60 in a 24x24 box (mean 26.8); the Moon marker is at (678, 201), 23.4 px quad, grey, with a craft glyph drawn on top of it (171 pixels over 60 in its box).
Commits tested: 34b86eb, 12f678b, 1a9df59, 9383363, 904b9e4, 9a9ce37, 4f0d930, b2f31c9 (C2g), 08ee04e, bd90db8, af50040, 61761e3 (C2h) and main 72375ac (Earth box mean 15.3: a different, older build). **There is no first bad commit: it was always like this** in this scenario. The user's "no Earth dot at all" screenshot could not be reproduced (UNCONFIRMED); see the cause for what can produce it.
Screenshots: `/tmp/c3/head-20-showmoons.png` (before), `/tmp/c3/<sha>-20-showmoons.png` for each commit.

### Cause
In Show moons the camera goes out to where the Moon's orbit fits (137.5 Earth radii). Two rules decide what shows:
1. The Earth: `bodies.ts` draws the Earth globe (now 3.6 px radius) and the planet marker from `attach()` (constant 23.4 px quad, glow at half alpha, a 2 px core). The Earth's marker colour (0.07, 0.37, 1.0) has a luminance of 0.35, the lowest of the planet markers (Mars 0.39, Jupiter 0.47, Venus 0.57), and its globe is 7 px across, where Jupiter's host globe in its Show moons view is far larger: the Earth is a dim dark-blue dot with its name (the user's second report).
2. The craft: lunar orbiters count on the Earth chip (`chipOf`, A16 Q3), so in the Earth focus they are drawn from `craft.draw`, at the Moon's pixel (1,837 km from the Moon is 0.2 px at this scale). Their glyph (an 18 px icon, or a "+2" cluster) is drawn in the craft canvas ABOVE the v2 canvas that holds the markers, so it covers the Moon's dot; in the same way any craft whose projection falls on the Earth's pixel (a craft behind the Earth that the tiny Earth sphere does not hide) covers the Earth's dot: that is the only way I found for the Earth dot to be absent. The glyph's name is skipped when it would cross a DOM name (`sp2-pname`), and the Moon's name was placed without regard to the craft glyphs (names were computed after the glyphs but used a list of rectangles that held no craft).
The Earth chip's other craft (JWST and the L1/L2 craft) sit at 235 Earth radii and are off screen at this distance.

### P1.2 and P1.3 changes
- `bodies.ts`/`view.ts`: `placeAttachments(cam, visible, vk, kpx)`: for the host of the moons that are shown (`moonsFor`), when its globe radius in pixels is under 8, the marker is 1.6 times larger and its colour is mixed half way to white (the original colour is restored every frame; the rule is the existing "marker by body", not a second marker). The test is the globe radius, so it applies only to the Earth in Show moons (Jupiter's and the other hosts are above 8 px).
- `craft.ts`: in a focus view a glyph within 15 px of a body's dot (the Sun, the planets, the Moon) is drawn 19 px from it (straight up when they coincide) with a 1 px line back to the dot; its hit-test position is the drawn one; `rects()` returns the glyph and craft-name rectangles and `mount.ts` adds them to the rectangles the body names keep clear of (`keepClear`), so "Moon" and "Earth" do not print over a glyph or a craft name.
Numbers (24x24 and 40x40 boxes around the host dot, Show moons, 2026-12-26 20:00 UTC; the Moon marker is now fully visible at all three times):

| | Earth marker quad | Earth colour | box 40x40: mean luminance / pixels over 60 |
|---|---|---|---|
| before | 23.4 px | (0.07, 0.37, 1.0) | 22.8 / 159 |
| after | 37.4 px | (0.54, 0.69, 1.0) | 31.6 / 255 |
| Jupiter in its Show moons (unchanged) | 18 px marker, a 20+ px globe | tan | 41.0 / 423 |
The Earth is still smaller and dimmer than Jupiter's host disc (its globe is 3.6 px at this distance): I did not make it equal. Moon: marker at (678, 201), (706, 206) and (697, 204) at 20:00, 02:00 and 08:00 (2026-12-26), glyph "+2" 19 px away with its line, name "Moon" beside the dot. Screenshots `/tmp/c3/after-{02,08,20}-showmoons.png`, `/tmp/c3/head-20-showmoons.png`.

### Checks A to F
A. Before: `/tmp/c3/head-20-earthview.png` and `head-20-showmoons.png`: Show moons (and Hide moons) reproduce the dim Earth dot and the glyph over the Moon dot.
B. After at three times of day: above.
C. Show moons / Hide moons for Mars, Jupiter, Saturn, Uranus, Neptune, before (61761e3) and after: pixel difference 0 of 689,208 for every view (levels above 8), 10 views. Mars, Saturn, Uranus and Neptune have no moon tables in the sandbox (the bucket answers 404), so only Jupiter's Show moons really draws moons here (names Io, Europa, Ganymede, Callisto): UNVERIFIED for the four table moon hosts.
D. Hide moons from the Earth: back to the Earth view (engine shown, distance 4); against the screenshot before Show moons 31,125 pixels (4.5%) differ, the live Earth imagery and clock (the same kind of difference as two runs of one build, 2.3% in C2g).
E. View from here: the Moon disc and name click opens the card (323,010 km, 88%, 0.62 degrees); the name moves with a 150 px drag by (173, -7), as before; Escape leaves. Navigate here on a craft of a body: MRO from Mars (chip Mars, distance unchanged, 1.4 px off centre), a lunar craft from Earth (focus Moon), Voyager 1 (free camera). Navigation clears: Earth chip and Back to solar system clear the selection.
F. `npm test` 942 pass, 0 fail; `tsc -b` and eslint clean.

### Chunk sizes after Part 1 (bytes, `wc -c` on the build output, as the gate scripts do; the Moons gate itself is a heavy gate and was not run)
main 244,772 (+0); page 63,914 (limit 64,000; was 63,628: +286, 86 left); sky 35,689 (+0); craft 30,103 (limit 32,000; was 29,582); engine 17,126.

## Part 2: time controls
Status: **P2.1 (investigation and design) done; P2.2 to P2.6 and checks G to O are UNFINISHED: not built.** Reasons with numbers are at the end of this section. No source file changed for Part 2.

### P2.1 How the clock works today
- One time object: `mountSolarView(host, renderer, time: Date, ...)` is given a `Date` by `SatpovV2Page.tsx` (`clockFrom(window.location.search)` in `world.ts`: the `?t=<ISO>` parameter when it parses, otherwise real now at mount). `mount.ts` builds the world once, `computeFocusWorld(time)`: every planet's position (astronomy-engine `helio`), its orbit loop (one period from `time`), its orientation, its track (`trackOf`), the Moon's position and orientation, and the Sun-related data; the caption `Positions at YYYY-MM-DD HH:MM UTC` is written once from `time`. After that **the solar-system view is a still picture of one instant**: nothing in v2's own scenes advances (the view only redraws when the camera moves). `?t=` just sets that instant (it does not start paused or running: it is the same static picture).
- The Earth engine has its own clock: `earthhandoff.ts` hands in `engine.setClock({ kind: 'frozen', speed: 1, atMs: time.getTime() })`; View from here (`earthsat.ts` `enterView`) switches it to `{ kind: 'scrub', speed: 1, anchorSimMs: e.simTimeMs(), anchorRealMs: Date.now() }`, so in View from here (and not in the engine's globe mode) the simulated time runs at real speed from the page's instant; the satellite is propagated by SGP4 at `engine.simTimeMs()` each frame (`earthsat.ts` `state(t)`), the star sky and the Moon disc follow through `sp2-viewcam`.
- Who reads the world's instant: `craft.ts` (`live[]`: each craft's position at `world.time`, orbit paths, the data-until text), `moons.ts` (`read(host, time.getTime(), ...)`: the table moons' positions at that instant), `moonglobe.ts` (has `setClock(ms)`, used by the gates), `bodies.ts` (orientations), `frames.ts`, `tails.ts`, `labels.ts` through `world.planets[i].pos` (about 43 references to `world.` in 8 files, all by reference to the same arrays).
- Which read real "now" directly (these must be switched to the clock): `craft.ts:82` (`Date.parse(ref.coverage_end) < Date.now()`: a table that ended before real now is skipped), `earthsat.ts:71, 72, 75` (`setToday(engine, new Date(), ...)`: the imagery day is real today whatever the clock), `earthsat.ts:127` (`anchorRealMs: Date.now()`).

### Data coverage (what each position source holds)
| Source | Covers | Beyond its end today |
|---|---|---|
| Planets, the Sun, the Moon (astronomy-engine) | any date (years) | nothing to freeze |
| Orientations / Earth rotation (astronomy-engine, the engine's own sidereal time) | any date | nothing |
| Jupiter's moons | the ephemeris (astronomy-engine) | nothing |
| Mars, Saturn, Uranus, Neptune table moons (`moons/v1` in the bucket) | the table window, about 6 weeks around the refresh (due 2026-12-30 to 2027-01-02, per the brief; not readable in the sandbox, 404) | `hermite()` returns null outside; the moon is absent |
| Craft tables (`craft/v1`) | the manifest window: this fixture 2026-11-27 to 2027-01-07 (the brief gives 2027-01-04 for MRO and 2027-01-20 for the others) | skipped at load (`craft.ts:82`), so a craft whose table ended is not drawn at all; inside a running page `hermite()` returns null |
| SGP4 satellites (the catalogue's TLE) | no hard end; accuracy falls with the days from the TLE epoch | drawn, drifting (about 1 to 3 km a day for low orbits) |
At +7 days from real now every craft table of the saved fixture is still inside its window (end 2027-01-07 against now 2026-12-28), but MRO's brief date of 2027-01-04 and a real now of 2027-01-02 or later would put +7 days past it: the planned behaviour (freeze at the last known position, a note naming the body and the date) is not built.

### Design (not built)
- One clock object in a new lazy chunk (`clock`): `{ ms, speed, live, paused }`, ticked from `mount.draw` by one line; the range is real now minus 7 days to plus 7 days (moving with real now), paused with a message at either end; "prediction" for ms above real now; Live, Pause, 1x, 5x, 10x, 50x.
- The world must be refreshed in place from that object each frame (planet `pos` arrays, `world.moon.pos`, orientations, `world.time`, craft `live[].pos` and paths, table moons, the engine clock through `engine.setClock`, the imagery day with a debounce): 7 modules hold derived copies (orbit loops, tracks, tails and craft paths are built around the instant at load and would have to be rebuilt or re-centred), and `world.ts` cannot be imported by a lazy chunk without making it a shared chunk (the main chunk would grow, as the comment in `moons.ts` records); its functions would have to be passed in.
- The row (dark panel #0b0f1a, border rgba(255,255,255,.18), radius 14, white primary buttons) along the bottom, kept clear of the caption, imagery credit, drag hint, Constellations button, zoom control and star credit at 1280, 1024 and 390.

### Why Part 2 stops here
- The page chunk has 86 B of room (63,914 of 64,000 after Part 1). A thin tick hook is about 40 to 60 B, so the hook alone could fit, but the world is not refreshable in place: the orbit loops, tracks, tails and craft paths are built around the load instant, 7 modules keep derived copies and the planet position arrays are shared by reference, so a clock that moves only some of them would put the planets, the Moon, the craft and the Earth view at different times. A refactor of that size (the world, the view's strips and tails, the craft paths, the moons) cannot be proven by the checks G to O inside the budgets of this round, and a half-built clock would make the page inconsistent. Per the brief ("If Part 2 cannot fit ... stop it after the investigation and the design"), Part 2 is stopped after P2.1 and the design above; Part 3 follows.
- What could be done cheaply later and is independent: the Earth view and View from here already have a running engine clock; a clock row that only drives `engine.setClock` (speeds, pause, scrub, a 7-day range) would make those two views time-travel (day and night, Earth rotation, SGP4 satellites, the sky and the Moon disc) with no page-chunk growth; the solar-system view would stay at the load instant and say so in its caption. It is not built because it leaves the two clocks inconsistent.

## Part 3: Fly to here (a flight to a star and the sky from there)
Built on docs/satpov-v2-flyto.md (S1). Stages F1 to F4 are built and checked; F5 (the heavy gates) is for the final gate round. Scripts and screenshots under `/tmp/c3/` (`f1.mjs`, `f2.mjs`, `f2b.mjs`, `f3.mjs`, `f3b.mjs`, `f4.mjs`, `pp.mjs`, `s.mjs`, `skip.mjs`).

### Decisions inside the defaults
- Distance rule as agreed (`src/satpov2/stardist.ts`): parallax when it is at least 3 times its error ("measured" from 10 times, "range" from 3 to 10); otherwise an estimate. Estimate: absolute magnitude from the median of the stars with parallax / error above 10, keyed by luminance class + spectral letter and tenth (at least 5 stars), then by class alone for supergiants, subgiants, subdwarfs and white dwarfs (Deneb first came out at 30 ly because its type has too few stars; with the class table it is 1,480 ly against about 2,600 true), then by B-V in 0.1 bins, never below 4.2 ly. A poor but positive parallax still bounds the estimate to its 2-sigma range. Stated scatter **about +/-35%**, from the S1 held-out test (68% interval 0.69 to 1.33); the unit test requires median 0.97 to 1.03 and the 68% interval inside 0.6 to 1.45 on the held-out half.
- Classes over all 118,217 stars: 49,293 parallax at 5 times its error or better, 25,055 at 3 to 5, 43,869 estimated (the test asserts the estimated count is between 40,000 and 50,000).
- Minimum distance: **100 AU** (`MIN_LY` in `flyto.ts`): a star within 100 AU of the viewer is not drawn, and the camera arrives at the destination star itself (the star is not drawn from its own place). Alpha Centauri B is 22 AU from A, so from A it is not drawn (seen without the limit it would be magnitude -11.8); Proxima (0.2 ly, about 12,600 AU) is drawn.
- Flight profile: log blend (as `travelE`, 0.7 u + 0.3 smoothstep) mixed 60/40 with a smoothstep in distance, normalised to end at the star; 5 s from the real clock (`performance.now`), so a slow machine skips frames and does not stretch it; the camera looks ahead at the star and in the last 20% turns to look back at the Sun (the arrival look). A pointer press on the canvas or any key except Escape skips to the arrival; Escape and Back leave; reduced motion cuts to the arrival.
- Leaving: an instant return (the page was only hidden: the sp2-fly class pauses `mount.draw`, hides the engine, craft, names and cards; nothing was changed in the page's state), so focus, zoom, selections and the satellite view are exactly as they were. A navigation (a chip's Navigate here, Back to solar system) sends `sp2-nav`, which leaves the mode first.
- The star pass uses the page's own look for stars (the same limiting-magnitude rule `starUniforms` + `limitOffset` as the sky chunk: about magnitude 10 at 60 degrees, so 15,000 to 35,000 stars are drawn); the Milky Way glow is not drawn in this mode; the planets and the solar-system bodies are not drawn.
- New lazy chunks: `flyto` (mode, star pass, flight, Sun ring, figures), `stardist` (the distance rule) and `flydata` (the data reader), loaded in two steps: `flydata` + `stardist` when a star card first opens (the card's distance line uses the rule), `flyto` only when "Fly to here" is pressed. The card button is added by code in the craft chunk; the sky chunk is untouched.
- Data: `hipparcos.bin` (945,768 B) and `hipparcos-details.bin` (1,096,433 B) are fetched again from the browser cache (the sky already loaded the first, the card the second); nothing was added to the always-loaded files. Reading, parsing and the distances of all stars take 58 ms warm (dev build, headless software machine); a cold network would add the download (about 1.5 MB gzipped); the button says "Preparing flight..." while the chunk and data load (0.9 s in the real-input run, dev build), so the state shows for any wait.

### F1 data and placement (checked with real clicks through Find a star)
Card distance lines (`/tmp/c3/f1-*.png`): Sirius "8.6 light-years (parallax)"; Alpha Centauri A "4.4 light-years (parallax)"; Betelgeuse "about 425 +/- 89 light-years (parallax, uncertain)"; HIP 59273 (no parallax, V 6.63) "estimated 97 light-years, about +/-35% (from its brightness and colour)"; Deneb (poor parallax) "estimated 1,480 light-years, about +/-35% ...". 7 new tests in `tests/stardist.test.ts` (the rule and its 3x edge at 3.0 and 2.99, the bound by a poor parallax, texts, spectral keys, the held-out estimate, the 118,217-star classes, the high/low precision: error below 1e-5 degrees at 1 AU from 4.4, 101 and 1,035 ly stars; the measured error in the test is below that). 949 tests pass.

### F2 camera mode and star pass (`/tmp/c3/f2-*.png`)
| Destination | Title | Sun readout | Stars drawn (60 degrees, limit 10) | Sun ring direction error |
|---|---|---|---|---|
| Alpha Centauri A (4.4 ly) | Sky from Rigil Kentaurus, 4.4 light-years (parallax) | magnitude 0.48, 4.4 ly | 15,574 | 0 degrees at the start; after a real 180 px / 60 px drag 0 |
| HIP 109268 Alnair (about 100 ly) | Sky from Alnair, 100 +/- 2.5 light-years (parallax) | magnitude 7.29, 101 ly, "too faint to see by eye" | 17,231 | 0; 1.2e-6 after the drag |
| HIP 26069 (about 1,040 ly) | Sky from HIP 26069, about 1,040 +/- 195 light-years (parallax, uncertain) | magnitude 12.34, 1,035 ly, "too faint to see by eye" | 35,114 | 0 |
The error compares the ring's screen position, turned back into a direction with the camera's forward, up and field of view, against the true opposite of the star's position (the ring is computed from the same camera, so this proves the ring and the camera agree, not the camera itself; the Sun's magnitudes match the S1 table). Escape leaves, a click on Back leaves, a chip's Navigate here leaves (checked); a drag looks around, the wheel zooms (2 to 90 degrees). Bounding boxes at 1280: HUD (13, 61)-(331, 175), Back (26, 120)-(240, 164), Sun ring 28 px, Constellations button (490, 479)-(734, 509): no overlaps. At 390 (`/tmp/c3/u-390.png`): HUD (13, 61)-(331, 167), Sun label (199, 221)-(347, 259), Constellations (9, 352)-(253, 382), caption, credit: no overlaps; the card's button is at (46, 393)-(129, 423) inside the card.

### F3 the flight (real clicks; dev build, software rendering)
| Destination | Start to arrival | Frames | Largest gap | Mean gap | Share of distance at 25 / 50 / 75% of the time |
|---|---|---|---|---|---|
| Alpha Centauri A | 5,032 ms | 168 | 90 ms | 33.5 ms | 62.8 / 79.7 / 93.7% |
| HIP 109268 | 5,026 ms | 170 | 88 ms | 32.6 ms | 64.4 / 79.8 / 93.8% |
| HIP 26069 | 5,008 ms | 190 | 95 ms | 29.1 ms | 65.3 / 80.1 / 93.9% |
From the click to the arrival (chunks and data included) 5.5 to 5.8 s. Per-frame cost in a synchronous loop (readPixels each frame, software rendering, dev build): 34.0, 33.1 and 29.8 ms; S1's prototype measured 7.0 to 8.9 ms because it drew 3,000 to 8,000 stars below magnitude 6.5; this mode uses the sky's own limit (about 10 at 60 degrees), so 15,000 to 35,000 points, and costs about four times as much on the software renderer (a real GPU was not measured). The "ly of ly (+/-)" readout, 5 screenshots of the 101 ly flight at 0, 25, 50, 75, 100%: `/tmp/c3/f3-HIP_109268-{0,25,50,75,100}.png` (66.2 ly of 101 ly (+/- 2.5 ly) at 25%). A real click on the canvas at 24% progress ended the flight 39 ms later, a key press 31 ms later.

### F4 constellations from the new viewpoint (`/tmp/c3/f4-*.png`)
Figures with at least 3 stars other than the viewpoint: 86 of 88. Median pair-angle change (the angle between two figure stars compared with the Earth's sky) per figure:
| From | Median over figures | Figures changed by more than 5 degrees | Largest | Crux | Orion |
|---|---|---|---|---|---|
| Alpha Centauri A | 0.52 | 0 of 86 | Coma Berenices 3.0 | 0.2 | 0.2 |
| a star at 101 ly | 12.7 | 71 of 86 (S1: 74 of 88) | Indus 76.9 | 40.7 (S1: 40.7) | 5.0 |
| a star at 1,035 ly | 8.0 | 69 of 86 | Canis Major 44.6 | 5.3 | 10.0 |
Figure stars with an estimated distance: 34 of 757 (the lines to them are dashed; the HUD says so when the figures are on). The figure names sit at the middle of each figure's stars as seen from there (9, 18 and 86 names visible in the three views); the Constellations button is the same one (read from its pressed state). Screenshots: `/tmp/c3/f4-crux-earth.png` (Earth), `/tmp/c3/f4-crux-from-101ly.png`.

### Checks P to V
- P: from the solar-system view (Mars focus, a star selected) and from View from here (satellite selected, Look Down, Zoom 60 degrees, a star selected): the button is on the card and works; after Back the state strings (focus, satellite card, star card, zoom, engine shown) are identical to before in both cases; Escape from the mode inside View from here leaves it with the same state; choosing a chip and Navigate here inside the mode leaves it and flies. `/tmp/c3/p-from-vfh.png`, `p-back-in-vfh.png`.
- S: with the mode never used, the solar-system view and the Mars focus differ from the commit before Part 3 (`18632dd`, a clean worktree on a fresh server) by 0 pixels of 689,208; the Earth view differs by 23,908 (imagery and clock noise: the unchanged code run twice differs by 17,653). A server that had been running for a long time showed text antialiasing differences (1,808 pixels in the system view): that was the server, not the code. No request for `flyto`, `flydata` or `stardist` before a star is selected; `flydata` and `stardist` load when a star card opens; `flyto` when the button is pressed.
- T: chunk sizes (bytes, `wc -c` of the build output; the Moons gate that holds the limits is a heavy gate and was not run): main 244,772 (+0); page 63,954 (limit 64,000: +326 since Part 1 started at 63,628; 46 left); sky 35,689 (+0); craft 31,966 (limit 32,000: 34 left); engine 17,126; new lazy chunks: `flyto` 9,887 (gzip 4,238), `stardist` 2,383 + 239 (1,238 + 206), `flydata` 458 + 65 (321 + 100): 13,132 raw, 6,103 gzipped in all, flyto alone under the 10,000 B line.
- U: at 390 px the button, HUD, Sun label and readout do not overlap the other items (boxes above).
- V: `npm test` 949 pass, 0 fail; `tsc -b` and eslint clean.

### What F5 (the heavy gate round) must check for this feature
1. Moons, craft, Earthlook, Hand-off, Nav, Navintent, skytools, earthsat and the other deferred gates once, with the star card now carrying a button and a rewritten distance line (their selectors for the card rows and the sky's `Find a star` flow); 2. the size gate with the new limits (page 64,000, craft 32,000, sky 35,689 not amended) and its stale craft line (26,328); 3. a real GPU frame rate of the mode and of the flight; 4. the Milky Way glow decision (not drawn now); 5. the card's "Preparing flight" state on a cold, throttled network; 6. keyboard order and screen-reader text of the new button, HUD and Back; 7. real parallax coverage for the estimated stars (Gaia) if the estimate is to be refined; 8. the flight from View from here with a satellite card open at 390 px.

### Unconfirmed or open
- The estimator's scatter for stars far beyond the calibration sample (dust, completeness) is not verified: "about +/-35%" is the held-out figure; a supergiant like Deneb (1,480 against about 2,600 ly) is outside it.
- Frame cost: the dev build on software rendering; a real GPU was not measured.
- The Sun is drawn only as a ring and a name plus, when bright enough, a star point; there is no disc.
- Part 2 is UNFINISHED (see its section); Part 1 could not reproduce the user's "no Earth dot at all" screenshot.

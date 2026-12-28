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
- Who reads the world's instant: `craft.ts` (`live[]`: each craft's position at `world.time`, orbit paths, the data-until text), `moons.ts` (`read(host, time.getTime(), ...)`: the table moons' positions at that instant), `moonglobe.ts` (has `setClock(ms)`, used by the gates), `bodies.ts` (orientations), `frames.ts`, `tails.ts`, `labels.ts` through `world.planets[i].pos` (about 130 references to `world.` in 9 files, all by reference to the same arrays).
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

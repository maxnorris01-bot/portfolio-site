# SatPOV v2, round C3b (fixes): Show moons in View from here, the dead page after Fly to here, the glow, the flight

Branch `feat/satpov-v2-sky-orbits`, from head 69455ea. Nothing is pushed. All the numbers are from headless Chromium with software WebGL (SwiftShader) on this machine, the gate fixture and the synthetic craft/moon data of the previous round (`/tmp/craft2`: the saved manifest plus four synthetic craft: ExoMars TGO and Mars Express at Mars, LRO and CAPSTONE at the Moon; a synthetic YAHSAT 1A TLE for View from here). Frame times are relative, not device performance. I report numbers and file paths; how it looks is Max's to judge.

Commits: 8dbe9d7 (1), 94e83fa (2, the cause), 842f221 (2 to 5, the Fly to here code), and the notes.

## 1. Show moons while in View from here

**Cause.** Pressing Show moons in View from here left earthsat in mode `view` (the satellite camera, `host.sp2-vfh`, `view.layers.bodies = false`). That is the state in which C2g hides the Earth's own marker (`placeAttachments(cam, visible, vfh)`) and in which the engine draws no Earth at that distance. The C3 P1 fix only covered Earth chip, Navigate here, Show moons.

**Change** (`earthsat.ts`, the lazy engine chunk, +95 B there, 0 B in the page chunk). A capture-phase click handler on the host: when the click is on `.sp2-moons` and the mode is `view`, it runs the Exit view from here code first (no jump: it restores the saved pose and clock), keeps the satellite selected, and the page's own Show moons handler then flies out as in the Earth view. No View-from-here element remains (credit, zoom, hint, imgnote: all `false` in the state dumps below).

**Reverse (View from here while Show moons is on).** With Show moons on, the Earth engine is not shown and the satellite card is hidden (`satcard: false`), so View from here cannot be pressed: nothing to fix. After Hide moons the engine and the card come back and View from here works again (sequence c, step 3: `mode: view`, zoom, hint and imgnote shown). The blank white sky the planner saw came from the old state (mode `view` kept after the flight out).

**Real-input check** (real mouse clicks on the chips, Navigate here, View from here and Show moons; the satellite selected through `__earthsatApi.select`, the engine's own pick needs a pixel on a 2 px dot). Marker positions are in view pixels (1224 x 566), read from the captured camera and projection of the frame, plus the DOM labels:

| sequence | state after Show moons | Earth marker | Moon marker | craft glyphs drawn |
|---|---|---|---|---|
| (a) Earth chip, Navigate here, Show moons | focus Earth, dist 137.48, engine hidden, bodies true | 37.44 px quad at (611, 282), colour (0.53, 0.68, 1.0) | 23.4 px at (677, 201) | JWST (1184, 299); LRO+CAPSTONE "+2" at (682, 220), 19.6 px from the Moon dot |
| (b) same, then a satellite, View from here, Show moons | identical to (a): mode `globe`, sel kept (300), engine hidden, zoom/hint/imgnote gone, Hide moons shown | 37.44 px at (611, 282) | 23.4 px at (677, 201) | (no lunar craft in that run: default fixture) |
| (c) View from here, Show moons, Hide moons, View from here again | Show moons: as (b); Hide moons: engine back, satellite card back, mode `globe`; View from here again: mode `view`, imagery credit, zoom and hint back | 37.44 px at (611, 282) | 23.4 px at (677, 201) | |

Labels in (a), (b), (c): Earth, Moon, as in the previous round. Screenshots: `/tmp/c3b/a1-earth.png`, `/tmp/c3b/a2-showmoons.png`, `/tmp/c3b/b1-vfh.png`, `/tmp/c3b/b2-showmoons.png`, `/tmp/c3b/c1-showmoons.png`, `/tmp/c3b/c2-hidemoons.png`, `/tmp/c3b/c3-vfh-again.png`.

**Show moons at other planets.** Mars and Jupiter (synthetic craft fixture): Show moons and Hide moons against the previous round's screenshots: 0 of 689,208 pixels differ by more than 8 levels in all four views. Only Jupiter's moons really draw in this sandbox (Jupiter, Io, Europa, Ganymede, Callisto); Mars has no table moons here (UNVERIFIED for the real data). There is no Show moons button in the System view.

## 2. The dead page after the star mode (report 2)

**Reproduced, and the cause found.** On build 69455ea (a scratch worktree with its own dev server): Fly to here, arrive, move the mouse over the sky, press "Back to the Solar System": the mode disappears, and then **a chip opens its panel but Navigate here does nothing, and nothing is redrawn**. The page is dead until it is reloaded. The reports and tests so far had not moved the mouse over the canvas.

The cause is in `mount.ts`, `draw()`. While Fly to here owns the page, `draw()` returned at once on the host class `sp2-fly`, **before** it reset `frame = 0`. Any redraw request made during the mode (the mouse over the canvas asks for one when the hovered body changes; so do a resize or a setting) set `frame` to a pending rAF id; the early return left it set. After the mode, `request()` (`if (!frame) frame = requestAnimationFrame(draw)`) saw a non-zero `frame` and never scheduled a draw again: no chip, no Navigate here, no Back showed anything. The fix moves the `sp2-fly` return after `frame = 0` (a reorder: +0 bytes).

**Guarantees, by design** (`flyto.ts`, with `flyprofile.ts` for the logic that is tested without a browser):
- Leaving: Escape, its own Back, **any click on or inside a chip or its panel, Find a star, Find spacecraft, Back to solar system** (one capture-phase click handler on the host, before the control's own action, so the action then runs on the restored page), every navigation (`sp2-nav`, so every Navigate here), and **an exception in the frame loop** all call one `stop()`: the page's drawing is restored (host classes and the driven pose removed, the HUD, ring, labels and figure names removed, the star materials, glow texture and render target freed, the clear colour and canvas visibility restored, all listeners removed) and the page is asked to draw. The state machine (`next(phase, event)`): from any state, leaving or an error ends in `off`, and `off` stays off (unit test).
- The star mode's own elements are the HUD at the left under the header (`top: var(--sp2-hb) + 8 px`), the Sun ring and label, the figure names (not under a button, the HUD, the Sun label or a credit): none can cover the chips row or the top-right buttons, which stay visible and working in the mode (tested by real clicks below).
- An exception in the frame loop: caught, one `console.error("Fly to here: ...")` line, the mode left, the page redrawn. Tested by injecting a throwing `renderer.render` after the arrival: the HUD, the `sp2-fly` class, the Sun ring and the figure names were gone, exactly one console error, and a chip plus Navigate here to Venus then worked.
- A second Fly to here pressed while the first is preparing is ignored (`busy`).

**Variant table** (real mouse and keyboard input; each variant on a fresh page; after leaving, a real click on a chip and Navigate here must move the page to that planet; the mouse is moved over the canvas in the "HOVER" rows). Console errors: none that were not also in the normal page: a 404 for a file the sandbox fixture does not serve and the blocked SIMBAD lookup (no network). Harness: `/tmp/c3/v2.mjs` (reads window hooks only to start the flights and to check the result):

| variant | result after the action | then a chip + Navigate here | console errors |
|---|---|---|---|
| star bright from system, Back after arrival | left | chip+Navigate ok | none |
| star faint from system, Back after arrival | left | chip+Navigate ok | sandbox only (a 404 for a file the fixture does not serve; the SIMBAD lookup blocked: no network) |
| star far from system, Back after arrival | left | chip+Navigate ok | sandbox only (a 404 for a file the fixture does not serve; the SIMBAD lookup blocked: no network) |
| start mars, Back after arrival | left | chip+Navigate ok | sandbox only (a 404 for a file the fixture does not serve; the SIMBAD lookup blocked: no network) |
| start earth, Back after arrival | left | chip+Navigate ok | none |
| start earthmoons, Back after arrival | left | chip+Navigate ok | none |
| start vfh, Back after arrival | left | chip+Navigate ok | none |
| start moon, Back after arrival | left | chip+Navigate ok | none |
| start craft, Back after arrival | (the harness failed before the flight: its Find-a-star selector; not a result) | see the by-hand row below | n/a |
| Back during the flight | left | chip+Navigate ok | none |
| Back right at arrival | left | chip+Navigate ok | none |
| Back after a click skip | left | chip+Navigate ok | none |
| Back after Escape then fly again then Back | left | chip+Navigate ok | sandbox only (a 404 for a file the fixture does not serve; the SIMBAD lookup blocked: no network) |
| HOVER over the sky in star mode, then Back | left | chip+Navigate ok | none |
| HOVER during the flight, then chip Navigate | left | chip+Navigate ok | sandbox only (a 404 for a file the fixture does not serve; the SIMBAD lookup blocked: no network) |
| window resize during the mode, then Back | left | chip+Navigate ok | none |
| Back twice quickly | left | chip+Navigate ok | sandbox only (a 404 for a file the fixture does not serve; the SIMBAD lookup blocked: no network) |
| leave by chipnav after arrival | left | chip+Navigate ok | sandbox only (a 404 for a file the fixture does not serve; the SIMBAD lookup blocked: no network) |
| leave by chipnav during the flight | left | chip+Navigate ok | sandbox only (a 404 for a file the fixture does not serve; the SIMBAD lookup blocked: no network) |
| leave by chipearth after arrival | left | chip+Navigate ok | none |
| leave by chipearth during the flight | left | chip+Navigate ok | none |
| leave by topback after arrival | left | chip+Navigate ok | none |
| leave by topback during the flight | left | chip+Navigate ok | none |
| leave by findcraft after arrival | left | chip+Navigate ok | none |
| leave by findcraft during the flight | left | chip+Navigate ok | none |
| leave by findstar after arrival | left | chip+Navigate ok | none |
| leave by findstar during the flight | left | chip+Navigate ok | none |
| leave by escape after arrival | left | chip+Navigate ok | none |
| leave by escape during the flight | left | chip+Navigate ok | none |
| Find a star in star mode picks another | left | chip+Navigate ok | sandbox only (a 404 for a file the fixture does not serve; the SIMBAD lookup blocked: no network) |
| Fly to here pressed twice quickly | left | chip+Navigate ok | none |
| drag and wheel then Back | left | chip+Navigate ok | none |
| window resized then Back | left | chip+Navigate ok | none |
| constellations on, Back | left | chip+Navigate ok | none |
| three flights in one session | left | chip+Navigate ok | sandbox only (a 404 for a file the fixture does not serve; the SIMBAD lookup blocked: no network) |
| during the PAN: click on the sky skips to the flight | left | chip+Navigate ok | none |
| during the PAN: Escape | left | chip+Navigate ok | none |
| during the PAN: Back to solar system (top right) | left | chip+Navigate ok | none |
| during the BLINK: chip Navigate | left | chip+Navigate ok | sandbox only (a 404 for a file the fixture does not serve; the SIMBAD lookup blocked: no network) |
| start craft selected (Find spacecraft -> a craft, then Find a star, Fly to here, Back) | left | chip+Navigate ok (run by hand, /tmp/c3/craftstart.mjs; the star selection clears the craft selection as before) | none |

On the old build 69455ea I ran four variants: "Back during the flight", "Back right at arrival" and "start Mars" pass; "HOVER over the sky in star mode, then Back" fails: star mode left, chip and Navigate here DEAD, no console error (a silent freeze). The same variant on 842f221 passes. The whole table was run on the new build only (about 40 minutes a run). In the first runs the rows for "leave by chipnav" and the Mars start showed a dead chip: the harness then clicked the chip of the planet the page was already on, whose panel has no Navigate button; the probe now uses another planet and those rows pass.

**What Max can check on his side** (the real GPU and a real mouse): Fly to here, arrive, move the mouse across the sky, Back, then a chip, Navigate here. If anything is still dead, open the browser console (Cmd+Option+J) and send the red lines: the mode now writes one `Fly to here: ...` line if its frame fails.

## 3. The Milky Way glow in the star view (report 3)

Default decision followed: the same glow the normal sky draws, fixed on the celestial sphere **as seen from Earth** (an approximation that holds for destinations far nearer than the size of the Galaxy; the HUD says so in one line: "The Milky Way glow is drawn as seen from Earth."). It is not importable from the sky chunk without growing it (the atlas and its texture are locals of `backdrop.ts`, `window.__sky` is dev only), so `flyto.ts` reads the same atlas file (`stars/v1/glow-o7.jpg`, from the browser's cache), fills the same longitude-latitude map with the old tool's `fillGlowRows` in 64-row slices (it is switched on when the map is complete), and draws it with a copy of the sky chunk's shader and gain (`GLOW_DEFAULT.gain * glowGain(fov)`, saturation 0.6, gamma 1.35, cap 1: the same values; the glow rotates with the look direction and follows the zoom). It is drawn into a quarter-size render target and laid under the stars by one quad, because the full-screen shader cost 4.1 ms per frame in software rendering (the first version) and the target is 2 ms or less.

- **Cost** (software GL, 80 forced draws per setting, four alternating pairs, Sirius at arrival): glow off 30.25 ms, on 32.15 ms: **+1.9 ms** per frame (the first, full-resolution version: +3.7 ms to +4.1 ms).
- Across the hand-over from the page's own sky to the star sky: screenshots at 1.35 s and 1.7 s of the Sirius flight, `/tmp/c3b/a3-HIP_32349-3-t1350.png` and `/tmp/c3b/a3-HIP_32349-3-t1700.png` (the glow's texture was ready before every arrival in the runs: `glowOn` true).
- Screenshots, Sirius (8.6 ly) and HIP 26069 (about 1,040 ly): `/tmp/c3b/g3-sirius-glow.png`, `/tmp/c3b/g3-sirius-noglow.png`, `/tmp/c3b/g3-sirius-glow-turned.png` (the look turned 250 px: the glow turns with it), `/tmp/c3b/g3-far1000-glow.png`, `/tmp/c3b/g3-far1000-noglow.png`, `/tmp/c3b/g3-far1000-glow-turned.png`.

## 4. The flight: pan, blinks, a slow start

**Sequence** (`flyto.ts`): (1) the pan: camera.ts's own pan (peak 39.5 degrees/s, 1.0 to 4.5 s, none under 3 degrees, the same ramp easing), copied because camera.ts is in the page chunk; the page's own camera is driven through `host.fp` (the pose `mount.ts` draws), so the planets, orbits, names and craft stay drawn and turn with it. (2) three blinks of the star's ring and its name on the card (0.9 s; under reduced motion the same 0.9 s, steady with an outline). (3) the 5 second flight. A press or a key skips the pan and blinks to the flight start, and the flight to its arrival. From the Earth engine (Earth view, View from here) the engine's camera cannot pan, so there the pan is 0 ms and the flight starts from the pose the page draws under the engine.

**Design (the planner's suggestion, with one change and why).** Phase A is the page's own camera and renderer, moving away from the Sun on the line to the star up to 400 AU, then the star sky takes over (verified: at 400 AU the parallax of a 4.4 ly star is 0.083 degrees; at the hand-over three stars of magnitude 2.5 or brighter that are in view moved 0 or 1 px, see below). The change: **the camera looks back at the Sun, not at the star.** A camera that looks at the star has the solar system behind it, so nothing could be seen receding; looking back, the Sun, planets, orbit lines and craft shrink in front of the camera, and the star sky's arrival look (at the Sun) is already this look, so nothing turns at the hand-over. The camera swings (a spiral about the Sun) from where it was to the star's side of the Sun while it recedes. The star sky now lives in v2's own axes (ecliptic J2000), so the up vector at the hand-over is identical.

**Speed profile** (`flyprofile.ts`, tested: monotonic, 5 s in total, slow start, hand-over time, fractions): the ratio (distance from the Sun) / (distance to the star) changes in its log, eased at both ends (exponent 1.5 on the smoothstep to hold the first second back), mixed 60/40 with a smoothstep in distance that starts at 35% of the time (the old rule that the stars stream past at a speed that never falls to a crawl). Modelled numbers, start 53.7 AU (the whole-system view) and start 1 AU (View from here, Earth view):

| star | share of the distance at 25 / 50 / 75 % of the time (53.7 AU start) | Sun x farther at 1 s / 1.5 s | hand-over at 400 AU | speed at 50 % / 75 % |
|---|---|---|---|---|
| Alpha Centauri A, 4.37 ly | 0.051 % / 20.5 % / 86.8 % | 1.62 / 5.4 | 1.59 s | 3.9 / 0.8 ly/s |
| Alnair, 101 ly | 0.003 % / 12.5 % / 86.8 % | 1.90 / 9.8 | 1.44 s | 68 / 18 ly/s |
| HIP 26069, 1,035 ly | 0.000 % / 9.2 % / 86.8 % | 2.16 / 15.3 | 1.36 s | 510 / 181 ly/s |

The Sun's disc is under 1 px from the start in the whole-system view (4.56 / r px at 490 px per unit tangent: 0.09 px at 53.7 AU). Started at 1 AU (Earth, View from here) it falls under 1 px at 1.19 to 1.36 s, at a speed of 16 to 18 AU/s (2.5 to 2.9 x 10^-4 ly/s). **Note the back-loading**: at half the time the camera is 6 to 21 % of the way (the speed is highest between 55 % and 70 % of the time); before this round it was 62.8 % / 79.7 % / 93.7 % at 25 / 50 / 75 % of the time.

**Real-input check, three flights from the System view** (real click on Find a star, the list and the card's Fly to here button; real timers; fixture without craft; `/tmp/c3/fl.mjs`):

| star | pan ms | blink ms | flight ms (first moving frame to arrival) | hand-over at | frames | largest gap | 3 bright in-view stars one frame before / after the hand-over (px) |
|---|---|---|---|---|---|---|---|
| Rigil Kentaurus, 4.4 ly | 1,392 | 905 | 5,007 | 1,616 ms | 167 | 144 ms | (418,442)/(418,441), (591,390)/(591,390), (336,441)/(336,441) |
| Alnair, 101 ly | 1,318 | 909 | 5,030 | 1,473 ms | 165 | 115 ms | (1159,258)/(1159,258), (836,517)/(836,517), (859,477)/(859,477) |
| HIP 26069, 1,035 ly | 1,016 | 915 | 5,033 | 1,373 ms | 149 | 119 ms | (406,394)/(406,394), (331,174)/(331,174), (942,340)/(942,340) |

(The hand-over numbers compare the page's pose at the hand-over frame with the star sky's from the same camera place; they do not include the one frame of normal motion.) A repeat with screenshots (`/tmp/c3b/t2.log`): 5,005 / 5,027 / 5,018 ms.

**The readout "X ly of Y ly (± Z)"** is shown from the first frame of the flight and starts at 0 AU (what it showed at 0.5 / 1 / 2 / 3 / 4 / 4.9 / 5 s):
- 4.4 ly: 4 AU / 38 AU / 0.13 ly / 3.01 ly / 4.02 ly / 4.39 ly / "Distance 4.4 light-years (parallax)"
- 101 ly: 5 AU / 49 AU / 0.94 ly / 71.7 ly / 92.7 ly / 101.4 ly / "Distance 100 ± 2.5 light-years (parallax)"
- 1,035 ly: 6 AU / 78 AU / 9.03 ly / 735.9 ly / 945.7 ly / 1,034.9 ly / "Distance about 1,040 ± 195 light-years (parallax, uncertain)"

(The title and the final line round the distance as the card does: 1,040; the moving readout shows the distance itself: 1,035. Not changed.)

**Screenshots** (`/tmp/c3b/t2-<star>-<n>-<name>.png`, stars `HIP_71683`, `HIP_109268`, `HIP_26069`): `0-before` (the card), `1-panend` (the star at the centre with its ring and figure), `2-blink` (a blink), `3-t500`, `3-t1000`, `3-t1350`, `3-t1700`, `3-t2000`, `3-t3000`, `3-t4000`, `3-t4900`. At 1 s the planets' orbits are drawn, smaller, round the Sun; at 1.35 s (Rigil Kentaurus) the whole orbit system is about 130 px wide with Neptune's label; the hand-over is at 1.4 to 1.6 s. **The 2 s frame is past the hand-over**: the Sun is the marked dot (ring, label) and no planets are drawn (at 2 s the camera is 8,000 AU out or more: the system is under 3 px). The planner asked for 1 s and 2 s frames that show the system receding: the 1 s frame does, the 2 s frame shows the Sun only. Raising the hand-over beyond 400 AU would show more but moves the star sky's parallax (a 4.4 ly star shifts 4 px at 2,000 AU): not done.

From the Earth view and View from here (`/tmp/c3b/e2-*`): pan 0 ms (the engine's camera), blink 908 ms, flight 5,057 ms, hand-over at 1,835 ms; at 1 s the inner solar system (Sun, Venus, Earth's neighbours as dots) is drawn receding. The largest frame gap there was 468 ms (the engine under the star view still draws its imagery in software GL).

## 5. Leaked elements and the Back button

Elements of the previous view that were visible before the mode and are not in it (`/tmp/c3/b5.mjs`; `display` and visibility read from the page; **in star mode only the stars credit stays**): the Earth imagery credit, the zoom control, the drag hint, the clouds button, Show moons / Hide moons, the time caption, the satellite card, the texture credit, the planet and craft names, the star ring, the craft glyphs. After Back every one that was visible before is visible again (`restored = true` in all four runs). The star mode keeps the chips, Find a star, Find spacecraft, Back to solar system, the Constellations button and its own HUD and credit.

- The Back button of the mode is now the first item of the HUD: the constellation note and the Milky Way note come under it, so it does not move (Back at (54, 213) to (225, 249) with the Constellations switch off and on: moved 0 px; at 390 px: (42, 357) to (213, 393), moved 0).
- Bounding boxes of the chips, the header buttons, the Back button, the title, the readout and notes, the Sun ring and its label, the Constellations button, the stars credit and every figure name: **no overlaps** at 1280 px (View from here start, Mars start) and at 390 px (Mars start, System start), with Constellations on and off. (The first run found a figure name under the Constellations button and one under the Find a star button at 390 px; the figure names now keep clear of the buttons, the HUD, the Sun label and the credit; and the HUD's three notes are left out under 600 px because they reached the Sun at the middle of the view.)
- **Not fixed, not new in kind:** at 390 px in View from here the star card and the satellite card overlap (the star card 426 to 546, the satellite card 484 to 581 px) and the Fly to here button (at 473 to 503) is under the satellite card, so it cannot be pressed there with the satellite card open. The flight itself from that state was run by API only (`b5.mjs` at 390 px used `enterView`).
- Screenshots: `/tmp/c3b/b5-<start>-<width>-mode.png` and `...-mode-con.png`.

## 6. Regression checks (real input)

- Earth chip, Navigate here, Show moons: the Earth marker 37.4 px at (611, 282), the Moon marker 23.4 px at (677, 201), the lunar craft glyph "+2" lifted 19.6 px off the Moon dot (task 1, sequence (a)).
- View from here still shows the Moon: disc at (779, 233), radius 2.6 px, 323,012 km, lit 88 %, 0.62 degrees; its label is there and a real click on it opens the Moon card (`/tmp/c3b/vm-vfh-moon.png`, `vm-vfh-mooncard.png`).
- Navigate here on a craft (MRO): focus Mars, aim `mro`, distance 3.61 (as before). Find a star: the card (Sirius) with its Fly to here button and the ring. Constellations in the normal sky: pressed, 10 figure names shown. Selections clear on navigation: the star card is gone after a chip and Navigate here.
- With the star mode never used: System view and Mars view differ from the pre-C3 pages (commit 18632dd) by **0 of 689,208 pixels** (fresh server, synthetic craft); the Earth view by 16,566 pixels (live imagery and clock; the control of the previous round, nothing changed, gave 17,653). No request for the flyto chunk in a whole session where the button was not pressed.

## 7. Chunks (bytes, `wc -c` on a clean build, as `moonglobe.mjs` measures)

| chunk | now | limit | before this round |
|---|---|---|---|
| main (`index-*.js`) | 244,772 | 244,772 (+0) | 244,772 |
| v2 page (`SatpovV2Page-*.js`) | 63,962 | 64,000 (38 B left) | 63,954 |
| sky (`backdrop-*.js`) | 35,689 | +0 (its 30,000 limit is not amended, already over) | 35,689 |
| craft (`craft-*.js`) | 31,964 | 32,000 (36 B left) | 31,966 |
| engine (`earthengine-*.js`, with the satellite tools) | 17,221 | none | 17,126 |
| flyto (lazy, loaded when the button is pressed) | 15,995 | 16,000 (labelled amendment of this round; was 9,887 against 10,000) | 9,887 |
| flydata (lazy) | 553 | (new lazy chunks: report, stop above 10,000) | 458 |
| stardist (lazy) | 2,383 | | 2,383 |

`flyto` imports from the page chunk only types (`camera.ts`'s pan is copied: an import of `lockPlan` made Rollup split `camera.ts` into a shared chunk and added 31 B to the main chunk's list, which was over the +0 rule). The three lines of the three new shared chunks it needs (`glow`, `glowtuning`, `healpix`, already loaded by the sky) cost the craft chunk 61 B of names, paid back by a shared `distOf` helper in `flydata.ts`.

## UNFINISHED and unconfirmed
- Report 2 is reproduced and fixed on the cause I found (hover, then Back). I cannot rule out a second, GPU-specific cause on Max's machine: see "What Max can check".
- The 2 s frame shows the Sun only (hand-over at 400 AU, 1.4 to 1.6 s): see section 4. From the engine views the pan is 0 ms.
- At 390 px in View from here the Fly to here button is under the satellite card (section 5).
- Mars, Saturn, Uranus, Neptune moons in the real data: not drawn in this sandbox (UNVERIFIED).
- The flyto chunk has 5 bytes of room; the page chunk 38; the craft chunk 36: the next change to these needs a trade.
- The readout and the title round the distance differently (1,035 against about 1,040).

## What the final heavy gate round must check
Earthlook, Hand-off, Nav, Navintent, click-jitter, flags, contrast, readability, Moons, moonfly, moonlock, craft, corner, shells, tails, skytools (the star card's Fly button and Escape stack), earthsat (View from here, Show moons from it), craftorbit, b3shots, craft28, moonglobe (its craft limit 26,328 is stale; its v2 limit is 64,000), and these specific points: the click handler of earthsat on `.sp2-moons`; `host.fp` and the `draw()` reorder in `mount.ts` (every flight, every hover); the star mode's frame loop against a real GPU (frame times, the glow's render target, the float-pair precision at 1,000 ly); `sp2-viewcam` null dispatch from the engine start; the HUD at 390 px; the new variant table (`/tmp/c3/v2.mjs`) against the final build.

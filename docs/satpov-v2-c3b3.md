# SatPOV v2, round C3b3: Show the Sun, a return flight, a smooth start from a planet, the star's line from every angle, merge follow-ups

Branch `feat/satpov-v2-sky-orbits`, after the merge of origin/main (50ba2e3) into 5890759 (merge commit 380e296). Nothing is pushed. Numbers are from headless Chromium with software WebGL, the gate fixture and the synthetic craft/moon data of earlier rounds (`/tmp/craft2`: ExoMars TGO and Mars Express at Mars, LRO and CAPSTONE at the Moon; a synthetic YAHSAT 1A TLE). Frame times are relative. I report numbers and screenshot paths (`/tmp/c3b3`); the look is Max's to judge.

Commits: ca5f9ac (3), 7560898 (4), dfdf20b (1), 0512575 (2), 0c7dec7 (5a), d2c9f44 (5b), and these notes.

**Main chunk baseline.** The merge changed the main chunk: before I changed anything the clean build measured **237,007 B** (it was 244,772 B before the merge); that is the baseline used (+0): it is 237,007 B at the end.

## 3. The jerky start after a planet (request C)

**Measured** with a per-frame probe: the flight's own pose log (`window.__poseLog`, dev builds only: the camera position and look every frame of the pan and of the page-camera part of the flight, with the rAF interval), the same flight to Sirius from each start. A "growth rate" is how fast the camera's distance to what it starts next to (a planet 1.1 radii away) grows, in e-folds per second; "change" is the largest change of that rate between two frames.

**Cause.** The flight's ease-in (`along`/`share` in `flyprofile.ts`) is a log profile whose first scale was the camera's distance from the Sun. From the System view that is 54 AU and the start is gentle. From a planet view the camera is 1.1 radii from the planet (2.5e-5 AU) but still 1.5 AU from the Sun, so the first frames moved the camera at about 3e-4 AU/s, ten planet radii a second, and the planet's distance grew at **34 e-folds a second within 50 ms of the first moving frame** (the largest change between two frames 16.8): the planet was gone in two or three frames. (Not the pan, not a clamp, not a focus change: the pan, blink and hand-overs are continuous; no re-render at the start; "Preparing flight" finishes before the pan.)

**Changed** (`flyto.ts`, one line): the ease-in's first scale is the distance from the camera to what it looks at (`min(L0, distance from the Sun)`): the planet 1.1 radii away, the Sun in the System view (54 AU: unchanged there).

| start (flight to Sirius) | growth rate max before | after | change between frames before | after | frames > 50 ms (pan + first 3 s) before | after |
|---|---|---|---|---|---|---|
| System | 3.6 | 3.6 | 0.3 | 0.2 | 2 | 2 |
| Mars | 34.3 | 6.0 | 16.8 | 0.2 | 12 | 19 |
| Jupiter | 19.3 | 5.5 | 7.4 | 0.3 | 3 | 6 |
| Mercury | 27.1 | 6.2 | 10.3 | 0.3 | 2 | 2 |
| Venus | 23.3 | 6.2 | 7.6 | 0.4 | 3 | 2 |
| Earth + Show moons | 7.4 | 5.3 | 2.0 | 0.3 | 13 | 20 |
| Moon view | 37.1 | 6.1 | 18.7 | 0.5 | 12 | 23 |
| craft view (MRO) | 34.1 | 6.1 | 16.1 | 0.2 | 12 | 20 |
| right after the Navigate here flight to Mars ended | 33.9 | 6.1 | 16.0 | 0.4 | 11 | 20 |
| 2 s after it ended | 33.8 | 6.0 | 16.1 | 0.2 | 11 | 20 |

(Those two last rows start the flight at once and 2 s after the Navigate here flight to Mars; the Mars row starts 3 s after it.) The start is now continuous from the pan: the distance's growth rate rises 0, 0.02, 0.04, 0.5, 2.4, 4.1, 5.9 e-folds/s at 0, 0.13, 0.13, 0.5, 0.96, 1.22, 1.47 s (Mars). Hand-overs: pan to blink (angular speed ends at 0, position still), blink to flight (0 to a few 1e-8 AU/s), and the page camera to the star sky at 400 AU: the same function on both sides, three bright in-view stars 0 px apart one frame before and after (tests: the speed just before and after the 400 AU hand-over differs by under 15 percent, from every start scale; `tests/flyprofile.test.ts`).

**Not met: no frame over 50 ms in software rendering.** In the planet, Moon and craft views the pan frames are 70 to 140 ms and the flight's first second 60 to 90 ms (System: 17 to 47 ms). The cause is not JS: a CPU profile of the pan from Mars is 2,632 ms idle of 2,902 ms sampled (the rest: the glow fill, craft drawing), and `view.render` alone costs the same in the System view and at Mars (39 to 44 ms with a forced draw, also looking away from the planet), and skipping the shells and moon globes during the pan did not change it: the extra time is in the page's per-frame composite/overlay work with a planet focused in the software renderer. I did not change it. On a real GPU I expect it to be far shorter; unconfirmed. One more steepness, reported not fixed: from a planet start the 400 AU hand-over (about 1.8 s) falls where the straight-distance part of the profile takes over (35% of the time), so the speed rises about 7 times in one frame there (continuous, but steep); from the System view it is 86% per frame.

## 4. The star's line from every angle (request D)

**Cause (confirmed).** When the Sun is behind the camera C3b2 drew no line (the line was cut when the Sun's projection was behind the image plane): from a planet the Sun is behind the camera in about half of the look directions (15 of 30 positions below).

**Changed.** The line is the shorter great-circle arc from the star's direction to the Sun's direction (as seen from the camera position), sampled and near-plane clipped exactly as the constellation lines are (`arcLine` in `starline.ts`; drawn as a polyline in `skytools.ts`). It runs from the star toward the Sun; when the Sun is on the map it ends at the Sun's drawn centre, when it is off the map or behind the camera it runs off the map's edge along the arc (the canvas cuts it at the edge, it does not turn at the camera). Nothing is drawn only for a star within 1 degree of the exact opposite of the Sun (the arc is undefined; unit test), and when the whole arc lies behind the camera (then nothing of it can be on the map). The same thin look; in the Earth engine view and View from here (`sp2-eshown`) there is still no line: the engine's own camera is not available to the sky tools, so I did not add it.

**Chunk.** `starline.ts` lands inside the sky chunk (it is imported only by `skytools.ts`); the sky chunk is 35,657 B (limit 35,687 + 2): room made by three helpers in `skytools.ts` (the camera's tan, its inverse quaternion, the renderer's size, the Earth-view test) with no behaviour change.

**Real-input check** (the camera turned by real mouse drags: 10 steps of 36 degrees of yaw at pitches -30, 0, +30; Sirius selected through Find a star; the Sun's drawn centre from the page's own projection with the same map size; `/tmp/c3/sl30.mjs`, logs `/tmp/c3b3/a30-<view>.log`):

| view | line drawn | star on the map | star on the map without a line | Sun on the map | Sun behind the camera | largest distance from the line's end to the Sun (Sun on the map) |
|---|---|---|---|---|---|---|
| Mars | 27 of 30 | 3 | 0 | 6 | 15 | 0.0 px (under 0.05) |
| Jupiter | 27 | 3 | 0 | 6 | 15 | 0.0 px |
| Venus | 27 | 3 | 0 | 6 | 15 | 0.0 px |
| Mercury | 17 | 3 | 0 | 4 | 15 | 0.0 px |
| Moon | 28 | 3 | 0 | 6 | 15 | 0.0 px |
| System (star: Nunki) | 30 | 6 | 0 | 30 | 0 | 0.0 px |

The 3 to 13 positions without a line are all positions with the star and the Sun both behind the camera, where the arc does not enter the image at all (including its extension to the edge); in every one of the 30 positions where the star is on the map there is a line. Start and end points of every position are in the logs. Screenshots (position numbers 1, 12, 21, 30 of each run): `/tmp/c3b3/a30-<view>-<n>.png`; `a30-Mars-21.png` has the Sun behind the camera and the line leaving the star ring toward the lower right and off the map. The image coordinates in the logs go to the tens of thousands for arcs that run far behind: they are cut by the canvas.

## 1. Show the Sun (request A)

**Changed** (`flyto.ts`, `flyprofile.ts`, `craft.css`). A button "Show the Sun" is next to Back in one row (`sp2-flyrow`), hidden until the arrival. Pressing it turns the look (the same yaw/pitch the drag changes, not a flight) along the great circle to the Sun, ease in-out (`sm`), taking `clamp(angle / 35 degrees per second, 1.5 s, 4 s)` (`turnMs`, unit tested: 20 degrees 1,500 ms, 90 degrees 2,571 ms, 170 degrees 4,000 ms). Then the Sun's ring pulses outward three times (CSS animation, 1.2 s) and its label brightens (3.2 s in all, then settles). Under reduced motion the turn snaps and the highlight is steady for the same time. Within 3 degrees of the Sun only the highlight runs; a real drag or wheel during the turn cancels the turn; pressing again during a turn waits (the highlight follows at its end); pressing it when it is already there restarts the highlight. The Sun's readout is unchanged.

**Real-input check** (real clicks on Find a star, Fly to here and Show the Sun; the look pre-turned by real drags where noted; `/tmp/c3/sun.mjs`):

| arrival | angle to the Sun before, after | turn (ms measured, rule) | ring pulse, label bright | Sun readout |
|---|---|---|---|---|
| Rigil Kentaurus, 4.4 ly | 179.99, 0 | 4,014 (4,000) | 493 (partial sample), 2,642 (partial) | "Sun, magnitude 0.48, 4.4 light-years" |
| Alnair, 101 ly, 82 degrees away (dragged) | 82.22, 0 | 2,382 (2,349) | 1,192, 3,162 | "Sun, magnitude 7.29, 101 light-years" |
| Alnair, 71 degrees away | 71.1, 0 | 2,045 (2,031) | 1,149, 3,195 | same |
| Alnair, 120 degrees away | 120.3, 0 | 3,451 (3,436) | 1,195, 3,188 | same |
| Alnair, 82 degrees the other way | 82.22, 0 | 2,370 (2,349) | 1,173, 3,186 | same |
| HIP 26069, about 1,040 ly, 171 degrees | 170.91, 0 | 4,018 (4,000) | 1,183, 3,161 | "Sun, magnitude 12.34, 1,035 light-years" |
| Alnair, reduced motion | 180, 0 (snapped) | no turn | 1,135, 3,153 | same |
| Alnair, a real drag 1 s into the turn | 143.5 (turn cancelled: `turn` false) | | | |

(The first row's pulse numbers are a sampling artefact of the first version of the probe; every later row samples every frame.) I could not drag the look to about 20 degrees from the Sun (the drag is not linear in pixels near the pole); the 20 degrees value is the unit test (1,500 ms) and the "under 3 degrees: only the highlight" branch is by code only. The Sun ring is at (638, 426) against the view centre (640, 428) at the end of every turn. Screenshots: `/tmp/c3b3/s4-*.png`, `s100-*`, `s1000-*`, `s100c-*`, `scancel-*`, `scalm-*` (`0-before`, `1-mid`, `2-end`, `3-pulse`). Buttons at 1280 px: Back (54,213)-(225,249), Show the Sun (233,213)-(339,249); at 390 px (after the phone CSS of task 5b): Back (42,265)-(198,297), Show the Sun (206,265)-(302,297); no overlaps with the readout, the Sun's label, the Constellations button or the credits at 1280, 1024, 768, 390 and 360 px (the `.sp2-bar` against `.sp2-nav` hits at 1280 and 1024 are the header buttons inside the chip row's box, by design: the chips strip leaves room for them). The button is a `button` with its text as its name; focus reaches it (checked: `focus()` lands on it).

## 2. Back to the Solar System flies back (request B)

**Changed** (`flyto.ts`, `flyprofile.ts`). Back after the arrival starts a return flight (phase `ret`): from the camera's place along the straight line to where the camera started (the previous view's position), the outbound profile mirrored in time (`backShare = 1 - share(1 - u)`: slow at the end, so the solar system is seen to grow and arrive), 5 s, facing the direction of travel (the look turns from the arrival look to it in the first 1.2 s, and in the last 1.2 s to the previous view's look). The readout counts down: "X ly to the Solar System" (to the camera's starting place, not to the Sun, which the line passes at 35 to 54 AU and the number would rise again at the end). Within 400 AU of the Sun the page's own camera takes over and the flight ends on exactly the previous camera (the view, focus, zoom, chip, star selection and engine view are restored as the immediate return did). Back before the arrival (during the pan or the outbound flight) and under reduced motion still leave at once. A press on the sky, a key or Escape during the return skips to its arrival; a chip, Navigate here, Find a star, Find spacecraft, "Back to solar system" end it at once and then perform their action; an error in the frame loop still leaves the mode. "Its own Back" is no longer in the leave list (`LEAVE`).

**Three returns from the System view** (`/tmp/c3/rt.mjs`, real clicks, real timers; screenshots at 0, 1, 2, 3, 4, 5 s: `/tmp/c3b3/r4-system-r0.png` ... `r1000-system-r4900.png`):

| from | first to last frame | click to mode gone | page camera from | frames | largest gap | share of the way at 25 / 50 / 75 % | three stars one frame before / after the hand-over (px) |
|---|---|---|---|---|---|---|---|
| Rigil Kentaurus, 4.4 ly | 5,003 ms | 5,177 ms | 3,387 ms | 147 | 58 ms | 13.3 / 80.9 / 99.97 | (418,442) / same, (591,390) / same, (336,441) / same |
| Alnair, 101 ly | 5,013 | 5,127 | 3,548 | 153 | 57 | 13.0 / 87.6 / 100 | (1159,258), (836,517), (859,477): each the same |
| HIP 26069, about 1,040 ly | 5,031 | 5,199 | 3,616 | 147 | 56 | 12.8 / 90.7 / 100 | (406,394), (331,174), (942,340): each the same |
| Alnair, from the Mars view | 5,001 | 5,207 | 3,242 | 129 | 97 | 13.7 / 94.3 / 100 | same as Alnair above |
| Alnair, from the Earth view (engine) | 5,056 | 5,297 | 3,260 | 102 | 104 | 13.2 / 94.4 / 100 | same |

Readouts at 0 / 1 / 2 / 3 / 4 / 4.9 s: 4.4 ly: 4.40 ly, 3.98 ly, 2.97 ly, 4135 AU, 32 AU, 0 AU "to the Solar System"; 101 ly: 101.4, 91.8, 68.0 ly, 0.72 ly, 44 AU, 0 AU; 1,035 ly: 1035.3, 936.5, 710.1, 5.36 ly, 54 AU, 0 AU. **End state against the state before the outbound flight:** the focus (none, Mars at distance/azimuth/elevation, Earth engine), the camera state (az, el, dist), the lit chip, the selected star (name and ring), the zoom and the engine view are identical in all five runs; the page's pose before and after differs by 0.00000 (`pose before/after max diff`); no `sp2-fly`, `sp2-flystart` or `sp2-flysel` class and no HUD is left. 

**During the return** (`/tmp/c3/rr.mjs`, 1.5 s into it; mode gone measured from the click, which includes 0.9 s of the test's own wait): waited to the end: gone after 4,153 ms, then a chip and Navigate here reach Venus; a chip pressed: the mode ends at once and Venus is reached; Escape: the arrival after 2,108 ms; a click on the sky: 2,133 ms; Space: 2,110 ms; the mouse moved over the sky during it: 4,130 ms (the return runs on) and Venus is then reached; "Back to solar system" (top right): the mode ends, the page's own flight starts (`flying true`); Find a star: the mode ends and the list opens. No console errors in any. In the first R3 variant run ("Back after ..." variants) the harness looked at 0.6 s into the 5 s return and saw "STILL IN STAR MODE": that is the return running, and the chip click that followed ended it and navigated.

## 5. Merge follow-ups (request E)

**a. `tests/satpov2flag.test.ts`.** It failed with `VITE_SHOW_RELOCATE=true` because the rendered nav then has (re)Locate between Contact and SatPOV, and the test asserted an exact list without it. The test now builds the expected list with (re)Locate in that position when the flag is `true` and without it otherwise (the v2 tab is still asserted last; nothing weakened). **Whole suite, both settings:** unset: 1,040 tests, 1,024 pass, 0 fail, 16 skipped; `VITE_SHOW_RELOCATE=true`: 1,040, 1,024 pass, 0 fail, 16 skipped (the 16 skipped are the older environment-dependent ones).

**b. The v2 page on a phone with the two-row header** (`/tmp/c3/ph.mjs`; the dev server without `VITE_SHOW_RELOCATE`; header 90 px at 390 and 360 px, 114 px at 768 px, sticky). Measured at 390 x 844, 360 x 740, 768 x 1024 (and 1280 x 800, 1024 x 768): the map starts under the header (map top 151 / 151 / 176 px, header bottom 90 / 90 / 114); `scrollWidth` equals `clientWidth` (no horizontal overflow) on the page, with a chip panel open, with a star card open and in the star mode, at all sizes; the chip panel and the star card are inside the viewport; Back, Show the Sun, the readout, the Sun's label, the Constellations button and the credits do not overlap. Screenshots `/tmp/c3b3/q390-*`, `q360-*`, `q768-*` (`1-top`, `2-map`, `3-panel`, `4-starcard`, `5-mode`, `6-mode-con`, `7-sunturn`, `8-sunend`). **Fixed inside `src/satpov2`** (`craft.css`, phones): the first run at 360 px found (1) the star mode's HUD covering the middle of the map, so that the Sun was under it: on a phone the HUD is the two buttons and the readout (the title is kept for screen readers only, not drawn), the buttons are 32 px high so that both fit one row at 360 px; (2) the stars credit wrapping into three lines and meeting the Constellations button at 360 px: it may take the full width under 420 px; (3) the Show the Sun label overlapping the HUD text after the turn at 360 px (gone with (1)). **View from here at 390 px** (the open item): the Fly to here button was under the satellite card; now the star card is above the satellite card (z-index) and is kept to 120 px: a real click on the button starts the flight at 390 px (button at (46,381)-(129,411), the element at its centre is the button) and at 360 px; the two cards still overlap by 22 px at 390 and 58 px at 360 (the star card's lower part covers the satellite card's upper part). Nothing needed `src/components` or the site header.

## 6. Regression table (real clicks; any failure is stated)

| | check | result |
|---|---|---|
| R1 | Earth chip, Navigate here, Show moons | PASS: Earth dot 37.44 px at (611, 282), Moon dot 23.4 px at (677, 201); glyph LRO+CAPSTONE lifted to (682, 220), 19.6 px from the Moon dot |
| R2 | satellite, View from here, Show moons | PASS: mode `globe`, engine hidden, no View-from-here element, Earth 37.44 px (611, 282), Moon 23.4 px (677, 201) |
| R3 | after a flight and after the return flight: Navigate here (planet, Earth, craft); mouse over the sky; second and third flight; Back to solar system | PASS: after the return finished, a chip and Navigate here reach Venus; after a flight, Earth (engine shown) and MRO (Mars, aim `mro`, 3.61) work; "three flights in one session", "HOVER over the sky then Back", "HOVER during the flight then chip Navigate", "Fly to here pressed twice quickly" pass; Back to solar system (top right) during the return ends it and starts the page's flight. (In the variant harness the rows "Back after ..." show STILL IN STAR MODE: they look 0.6 s into the 5 s return; the next chip click ended it and worked.) |
| R4 | Navigate here on a craft; navigations clear the others; no chip lit in star mode | PASS: MRO -> Mars, aim `mro`, 3.61; LRO -> Moon, aim `lro`, 3.61 (the craft's centring offset was not re-measured this round); the star card is gone after a chip's Navigate here; no chip lit during the flight (previous round, unchanged; `sp2-flysel`) |
| R5 | View from here: Moon disc, label, card; no Earth dot | PASS: Moon disc (779, 233), r 2.6 px, 323,012 km, lit 88 %, 0.62 degrees, a real click on its label opens the card; layers.bodies false in View from here (no Earth marker) |
| R6 | star mode | PASS for the glow (on in every flight), only the stars credit left, Back at (54, 213) with the Constellations note on and off (moved 0), Escape leaves at once (after the arrival), the camera faces the star (0 degrees) and never turns toward the Sun (the previous round's check, the profile is unchanged). **Note:** `b5.mjs` reported `restored = false` for the View from here start: expected since C3b2 (Fly to here leaves View from here); the Mars start `restored = true` after waiting the 5 s return |
| R7 | Find a star; Constellations; Show/Hide moons Jupiter; the System line to the Sun | PASS: Sirius card with Fly button and ring; Constellations pressed, 10 names; Mars and Jupiter Show and Hide moons: 0 of 689,208 pixels differ from the earlier rounds; System view: the line ends within 0.0 px of the Sun's centre in all 30 camera positions |
| R8 | never used: pages unchanged, flyto not requested | not re-run on a fresh server this round, UNCONFIRMED for pixels: the changes to the normal page are `skytools.ts` (the star line, only drawn with a star selected), `craft.css` (rules scoped to the star mode and to phones) and the tests; the flyto chunk is requested only from the button's click (`import('./flyto')` in `craft.ts`, unchanged) |

## 7. Chunks (bytes, `wc -c` of a clean build as `moonglobe.mjs` measures)

| chunk | now | limit |
|---|---|---|
| main | 237,007 | +0 of the post-merge baseline (was 244,772 before the merge) |
| v2 page | 63,962 | 64,000 |
| sky | 35,657 | 35,687 (+0; room 32) |
| craft | 31,976 | 32,000 |
| engine (`earthengine`) | 17,269 | none |
| flyto | 17,934 | **24,000: the labelled amendment of this round (proposed by the planner for the user's approval; it was 16,000 and 15,988 at the start)** |
| flydata / stardist | 553 / 2,383 | 10,000 each |

## UNFINISHED and unconfirmed
- Frames over 50 ms in software rendering remain in planet, Moon and craft views (task 3); their cause is outside the flight code (not JS) and unconfirmed on a real GPU.
- From a planet start the speed rises about 7 times in one frame where the 400 AU hand-over meets the straight-distance part of the profile (continuous but steep).
- Show the Sun was not tested at 20 degrees by a real drag (only 71 to 180 degrees); the "under 3 degrees" branch is by code only.
- R8 pixel comparison not re-run (see the table).
- Back during the pan or the outbound flight still leaves at once (the return flight is only after the arrival).
- The star line has none in the Earth engine view and View from here.
- (re)Locate: the v2 page was measured with `VITE_SHOW_RELOCATE` unset; the header with that flag has one more tab.

## What the final heavy gate round must check
earthsat/earthlook and the hand-off with Fly to here started from the Earth engine and its return; the Nav and Navintent gates for `sp2-nav` and the leave list (its Back is no longer in `LEAVE`); skytools (the star line polyline, the Escape stack, Find a star pan); craft (the keep-star branch); the flyto chunk size (24,000 amended limit) and the new `flyprofile.ts` exports; the unit tests `tests/flyprofile.test.ts`, `tests/starline.test.ts`, `tests/satpov2flag.test.ts` with and without `VITE_SHOW_RELOCATE`; the phone layouts at 360, 390 and 768 px with the (re)Locate tab on; a real GPU for frame times and the glow.

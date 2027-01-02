# SatPOV v2, round C3b2 (fixes): Fly to here is Navigate here; the star's line goes to the Sun

Branch `feat/satpov-v2-sky-orbits`, from head 6f5d208. Nothing is pushed, main is not merged. Numbers are from headless Chromium with software WebGL, the gate fixture and the synthetic craft/moon data of earlier rounds (`/tmp/craft2`: ExoMars TGO and Mars Express at Mars, LRO and CAPSTONE at the Moon; a synthetic YAHSAT 1A TLE). Frame times are relative. I report numbers and screenshot paths (`/tmp/c3b2`, `/tmp/c3b`); the look is Max's to judge.

Commits: 2c60253 (task 2), 36ebbd7 (task 1), and these notes.

## 1. Fly to here is Navigate here (report 1)

**Cause.** (a) Pressing Fly to here sent no `sp2-nav`, so the craft, the satellite and View from here, and the lit chip all stayed. (b) C3b made the camera turn to look back at the Sun during the flight (`toSun`, the turn in `poseA`); the user did not ask for it and rejects it.

**Changed** (`flyto.ts`, `flyprofile.ts`, `craft.ts`, `earthsat.ts`, `craft.css`):
- Fly to here dispatches `sp2-nav` with `keep: 'star'` before anything else (then waits 60 ms so the page settles). The craft layer now keeps the star card when the kept target is the star (+12 B in craft); the craft selection and the satellite are cleared by their existing listeners. In View from here, leaving it for the navigation no longer sends the `satview` close that clears the star (it was `clear()` in skytools: B3), so the star stays (engine chunk, no cap).
- No chip is lit while the mode runs (`sp2-flysel` on the host: the lit chip's background is off; the page's own focus is kept for the way back, so `aria-current` stays).
- **The camera never turns back.** The look-back code is removed. The camera moves on the straight line from where it was to the star (`share()` in `flyprofile.ts`: 0 to 1 over the 5 s, the old slow ease-in kept) and faces along it, the direction of travel, from the end of the pan to the arrival; at the arrival it still faces ahead (the Sun's ring and label, and the readout, are as before: the Sun is found by dragging). The page's own camera (planets, orbits, names, craft) still draws the first stretch, up to 400 AU from the Sun, then the star sky takes over from the same position and look (the three-star check below: 0 px). **Facing forward, the first 1.4 to 1.6 s show the system only where it lies ahead of the camera:** from the whole-system view the Sun is 24 degrees off the line of sight at the end of the pan, 68 degrees at 1 s; from Mars 134 and 156 degrees, from Earth 111 and 159: there the first 1.5 s show the star field with what planets, orbit lines or craft lie in that direction, not the Sun receding.
- From the Earth engine (Earth view, View from here) the engine's camera cannot pan (pan 0 ms); the camera turns to the star in the first 0.6 s of the flight (43 degrees off the star at the start of the flight, 2 degrees at 0.5 s, 0 at 1 s).

**What was selected before, what is left** (real clicks; the star chosen by Find a star; `/tmp/c3/n1.mjs`; cards counted in the DOM, a card can be hidden by the mode's own CSS):

| before the star is chosen | after the star is chosen | after Fly to here (pan, blinks, flight, arrival) |
|---|---|---|
| System view, the Jupiter chip's panel open, System chip lit | star card, ring; **panel closed by the star selection**; System lit | star card (hidden by the mode's CSS in the flight), ring until the arrival; no panel; **no chip lit** |
| Mars view, craft (MRO) selected, Mars lit | star card; **craft selection cleared by the star selection (as before)**; Mars lit | star only; craft none; no chip lit |
| Earth view, satellite YAHSAT 1A selected | star card; satellite cleared (B3: outside View from here a star replaces it) | star only; sat -1, mode `globe`; no chip lit |
| View from here with the satellite | star card and satellite card both | **star only: satellite -1, mode `globe` (left View from here, the engine's Earth view), star card and ring stay**; no chip lit |
| Show moons state | n/a: Show moons is left as it is; the button still says "Show moons" in the states above (the mode itself hides it) | |
| the Find a star box | closed by the pick | closed |
| a Moon card (only in View from here) | cannot coexist with the star card (selecting the Moon closes the star card) | n/a |

**Real-input results, one flight each from the System (panel open), Mars (craft), Earth (satellite) and View from here (satellite) start** (the angles are between the camera's forward direction and the direction to the destination star (Sirius), and to the Sun; `n1-<start>.log` in `/tmp/c3b2`):

| start | pan end | 0.5 s | 1 s | 2 s | 3 s | 4 s | 4.9 s |
|---|---|---|---|---|---|---|---|
| System: star / Sun | 0 / 23.8 | 0 / 25.9 | 0 / 67.8 | 0 / 179.8 | 0 / 180 | 0 / 180 | 0 / 180 |
| Mars: star / Sun | 0 / 133.9 | 0 / 136.9 | 0 / 156.3 | 0 / 180 | 0 / 180 | 0 / 180 | 0 / 180 |
| Earth view: star / Sun | 43.2 (no pan) | 2.1 / 141.6 | 0 / 159.6 | 0 / 180 | 0 / 180 | 0 / 180 | 0 / 180 |
| View from here: star / Sun | 43.2 (no pan) | 0.9 / 142.7 | 0 / 158.7 | 0 / 180 | 0 / 180 | 0 / 180 | 0 / 180 |

At the arrival the forward direction is the direction of travel (the Sun is 180 degrees behind in all four). Chip lit during the flight at every sample: none; cards: the star only (the satellite, craft and panel: none). Screenshots: `/tmp/c3b2/n1-<system|mars|earthsat|vfh>-0-before.png`, `-1-panend.png`, `-2-t500.png` ... `-2-t4900.png`, `-3-arrival.png`. The frame at 1 s from the System view faces Sirius with its ring and figure, with the orbit arcs of the outer planets passing in front of the camera (`n1-system-2-t1000.png`).

**The three flights** (System view, `/tmp/c3/fl.mjs`, real clicks, real timers):

| star | pan ms | blink ms | flight ms (first moving frame to arrival) | hand-over at | frames | largest gap | three in-view stars one frame before / after the hand-over |
|---|---|---|---|---|---|---|---|
| Rigil Kentaurus, 4.4 ly | 1,380 | 900 | 5,011 | 1,645 ms | 173 | 133 ms | (611,282)/(611,282), (646,296)/(646,296), (703,382)/(703,382) |
| Alnair, 101 ly | 1,337 | 912 | 5,008 | 1,500 ms | 178 | 110 ms | (466,562) / same, (462,189) / same, (1191,183) / same |
| HIP 26069, 1,035 ly | 1,038 | 912 | 5,022 | 1,421 ms | 190 | 113 ms | (514,250) / same, (872,212) / same, (288,127) / same |

Timing of the four starts above: pan 1,033 / 1,064 / 0 / 0 ms, blink 905 / 906 / 905 / 913 ms, flight 5,005 / 5,004 / 5,008 / 5,033 ms, largest gaps 139 to 232 ms (the engine starts). The readout at 1 s: 46, 56 and 84 AU (the first flights), at 2 s 4,981 AU, 1.27 ly, 9.53 ly; the arrival lines are as before.

## 2. The selected star's line (report 2)

**Cause.** `skytools.ts` `frame()` drew the line from the star to the projection of `ps.target - ps.pos`: the camera's aim point, which is the centre of the map (the focused body in a focus view; in the System view the Sun, which is why that view looked right). In the user's screenshot the end was at the exact map centre. So it joined the star to "the focused body" and, when that was off the centre or the Earth was shown with Show moons, to nothing real.

**What it connected, measured** (map 1222 x 564, centre (611, 282); `/tmp/c3/sl.mjs`; the Sun's drawn centre is computed from the page's pose and projection, the line's end from a dev hook on the line the sky draws):
- Old rule (end = the map centre whenever the centre is in front): the distance from its end to the Sun's drawn centre in the same frames as the new rule's rows below: Mars 311 px (Sun at (911, 199)), Jupiter 200 px (Sun at (786, 188)), Moon view 245 px (Sun at (406, 147)), Earth with Show moons 226 px (Sun at (408, 181)). In the System view the Sun is the map centre, so old and new agree. **These old-rule numbers are derived from the code (the end is the centre), not re-measured on the old build.**
- Earth with the engine showing (`sp2-eshown`): no line, as before (the engine has its own camera; nothing added).

**Changed.** The line goes from the star to the Sun (the origin) where it is drawn: the direction `-ps.pos` through the sky camera's own projection, and the part inside the map is drawn (Liang-Barsky, `src/satpov2/starline.ts`, unit tests `tests/starline.test.ts`). A Sun off the map: the line leaves the star toward it and stops at the map's edge; a Sun behind the camera: no line (no dead end); a star off the map: the visible part of the segment, if any. Same look (1.5 px white 0.35, no label: the overlay code is unchanged). Sky chunk: 35,687 B, 2 B under its +0 limit; room was made by two helpers in the same file with no behaviour change (one `get` for the three fetch-and-check calls, one `emit` for five `dispatchEvent` calls).

**Real-input checks** (the star selected through Find a star and the camera dragged with the real mouse; end-to-Sun distance in px):

| view | star | Sun on the map | result |
|---|---|---|---|
| System | Nunki (HIP 92855) | always at the map centre | line end (612, 283), 1.4 px from the Sun (1 px offset of the centre pixel) |
| Mars | Nunki | after 8 drags | end (913, 200), Sun (911, 199): **2.2 px** |
| Jupiter | Nunki | after 8 drags | end (788, 189), Sun (786, 188): **1.8 px** |
| Moon view | Nunki | at the pick | end (406, 148), Sun (406, 147): **0.6 px** (and 0.6 px again at another drag) |
| Earth, Show moons (not the engine) | Nunki | at the pick | end (409, 182), Sun (408, 181): **0.7 px** |
| Mars, Jupiter | | Sun off the map (left) | the end is on the map's left edge at x = 0 (e.g. Mars (0, 210) with the Sun at (-62, 208); Jupiter (0, 209) with the Sun at (-479, 198)), on the straight line to the Sun |
| Mars, Jupiter, Moon | | Sun behind the camera (the Sun's projection `null`) | no line (the dev hook `null` in all those frames) |

The "Sun on the map" cases need the star and the Sun both in the 60 degree field: Alphard (HIP 46390) is about 130 degrees from the Sun this month, so it never meets the Sun in view; Nunki is 10 degrees from it. Screenshots: `/tmp/c3b2/n-<view>-<label>.png` and `/tmp/c3b2/sl-*`. The earlier Mars result of 4.9 px (first version) was a bug of mine, a star off the map, fixed by clipping the whole segment.

## 3. Regression table (real clicks; any failure is stated)

| | check | result |
|---|---|---|
| R1 | Earth chip, Navigate here, Show moons | PASS: Earth dot 37.44 px at (611, 282), Moon dot 23.4 px at (677, 201), glyph "LRO+CAPSTONE" lifted to (682, 220), 19.6 px from the Moon dot |
| R2 | satellite, View from here, Show moons | PASS: mode `globe`, engine hidden, zoom, hint and imgnote gone, Earth 37.44 px (611, 282), Moon 23.4 px (677, 201) |
| R3 | after a flight: Back, chips, Navigate here (planet, Earth, craft), mouse over the sky, second and third flight | PASS: variants "start vfh", "Back after a click skip", "HOVER over the sky, then Back", "HOVER during the flight, then chip Navigate", "leave by chipnav / topback / findcraft / escape after arrival", "Fly to here pressed twice", "three flights in one session"; plus a flight, Back, chip Earth + Navigate here (engine shown) and Find spacecraft, MRO, Navigate here (focus Mars, aim mro, 3.61) |
| R4 | Navigate here on a craft; navigations clear the other selections | PASS: MRO -> Mars, aim `mro`, dist 3.61; LRO -> Moon, aim `lro`, dist 3.61; the star card is gone after a chip's Navigate here (the centre offset of the craft was not re-measured this round) |
| R5 | View from here Moon and Earth marker | PASS: Moon disc at (779, 233), r 2.6 px, 323,012 km, lit 88 %, 0.62 degrees, label found, a real click opens the Moon card; no Earth marker among the 9 markers drawn in View from here (layers.bodies false) |
| R6 | star mode | PASS for: Milky Way glow on (`glowOn` true in all flights), only the stars credit left on screen, Back at (54, 213) with the Constellations switch off and on (moved 0), no overlaps, Escape leaves. **Changed by task 1:** a start in View from here no longer comes back to View from here on Back (it was left for the navigation: the imagery credit, zoom, hint and satellite card do not return); the Mars start restores everything (`restored = true`) |
| R7 | Find a star; Constellations; Show/Hide moons Jupiter | PASS: Sirius card with Fly button and ring; Constellations pressed, 10 names; Mars and Jupiter Show and Hide moons: 0 of 689,208 pixels differ from the previous rounds (Jupiter, Io, Europa, Ganymede, Callisto shown) |
| R8 | never used: pages unchanged, no flyto request | PASS: System and Mars views differ from the pre-C3 baseline (18632dd) by 0 of 689,208 pixels (fresh server); Earth view 16,385 pixels (live imagery and clock: the control gave 17,653 earlier); no `flyto` or `flyprofile` request in a session where the button was not pressed |

## 4. Chunks (bytes, `wc -c` of a clean build as `moonglobe.mjs` measures)

| chunk | now | limit | last round |
|---|---|---|---|
| main | 244,772 | +0 | 244,772 |
| v2 page | 63,962 | 64,000 | 63,962 |
| sky | 35,687 | +0 (35,689) | 35,689 |
| craft | 31,976 | 32,000 | 31,964 |
| engine (`earthengine`) | 17,269 | none | 17,221 |
| flyto | 15,988 | 16,000 | 15,995 |
| flydata / stardist | 553 / 2,383 | 10,000 each | same |

## UNFINISHED and unconfirmed
- The Sun is in the first seconds' view only when it lies ahead (see task 1): from the Mars and Earth starts the first 1.5 s do not show it receding.
- A star in the Earth engine's view has no line (engine camera), as before.
- The old-build numbers for the star's line are derived, not re-measured.
- The star card is hidden by the mode's own CSS during the flight (as in C3b); in the DOM it is the only card. If the card should stay visible during the flight, that is a layout change I did not make.
- At 390 px in View from here the Fly button is under the satellite card (task of C3b, unchanged).
- flyto has 12 bytes of room, the sky chunk 2, the page chunk 38, the craft chunk 24.

## What the final heavy gate round must check
skytools (the star line, the card, the Escape stack with a stale `satview` entry after Fly to here from View from here), earthsat (`quiet` leave from View from here), craft (the `keep: 'star'` branch), the star mode's frame at a real GPU, Nav and Navintent (`sp2-nav` now also comes from Fly to here), earthlook/hand-off with a Fly to here started from the Earth view, the new unit tests, `tests/flyprofile.test.ts`, `tests/starline.test.ts`.

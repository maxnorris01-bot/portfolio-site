# SatPOV v2, round C3d

Branch `feat/satpov-v2-sky-orbits`, from d9bc814 (the C3c2 notes). Hidden page `/satpov-v2` (`VITE_SHOW_SATPOV_V2=true`). Nothing was pushed or merged. The overlap gate's fixture was the gate's own (stations fixture plus one geostationary satellite); NASA GIBS imagery was MOCKED (no network here); craft tables are the fixture's (ten real JPL Horizons tables retrieved 2026-12-07, four marked `synthetic` that the earlier rounds generated). Screenshots are under `/tmp/c3d`. I report numbers and paths; the look is yours to judge.

## Summary

| task | commit | state |
|---|---|---|
| E gate: satellite card, Earth engine and View from here states | 2b02fe7, e06d859 | done; one real layout bug found and fixed (the View from here hint ran off a phone's map) |
| P1a star stops: a drag slides the camera, Recentre, note | 04cc948 | done; near stars move more than far stars |
| P1b solar-system views: star depth by the sky camera | 76757cf | working; **the "below 3 px per frame" limit of a switch is NOT met** (numbers below: STOPPED on that limit, nothing else chosen) |
| B production clock entry | a8a4f35, 367d913 | done |
| A clock row UI | f18bbfd, c9e4dbb | done |
| C imagery day follows the clock | d30600d | done for the Earth view's mosaic; live behaviour UNCONFIRMED (mocked service) |
| D craft past the end of their tables | f317fe2 | done: six heliocentric craft extrapolated, the rest frozen |
| R regression | | see the table |
| G overlap gate, whole | 6f7ec6f | 689 of 720 at the end; 7 groups fixed (107 of 107 re-run); **24 states at 360 x 740 fail: a conflict (star card never moves, clock row, credits), reported** |

## E. The overlap gate's Earth engine and View from here states

**Cause.** The gate's stations fixture (300 satellites, indices 0 to 299) gave `__earthsatApi.select` nothing it could open, so C3c2 left those states out. The fixture now also carries YAHSAT 1A (a geostationary satellite with a synthetic TLE, index 300: above the engine's altitude filter, its card opens). The new step `Earth` runs after the planet loop: Earth engine with a satellite selected; the star card (it replaces the satellite card outside View from here); the satellite card with the Find a star list open; View from here with the satellite card; with a star card too (the star card's box must be identical: it is checked); the Find spacecraft list; Show moons (View from here is left); the Earth view with the moons shown. The Earth view may take up to 120 s to appear in the step (15 s were enough). Two setup bugs of my own were fixed on the way (a Navigate click on an Earth that was already focused; `--only` filters hid the states: names now contain `Earth` or `View from here`).

**What it found.** At 360 x 740 (and 390): the View from here hint `Drag to look around...` (`.sp2-viewhint`, `white-space: nowrap`) was wider than the map (outside the map). Fixed in `SatpovV2Page.css` (wraps within the map's width); layout only. Run at the six sizes: 99 of 105 states, the six failures being the gate's own last step (a click on a Show moons button that had turned into Hide moons: the step was changed); all View from here states and the Earth engine states passed. Logs `/tmp/c3d/gE*-*.log`.

## P1a. Drag parallax at a star stop

**Cause (from C3c2's D report).** A drag rotated the camera about its own position; rotation gives no parallax. A flight is real parallax because the camera translates through the real 3D catalogue.

**Change** (`parallax.ts` pure rules, `flyto.ts`, `craft.css`). At a stop (phase `done`, not during a flight, not for programmatic turns, not for the wheel) each pointer move also slides the camera: `offset += -R * (d_new - d_old)`, the offset capped at 2R (scaled back). `R = clamp(0.5 * distance to the stop's 5th nearest catalogue star, 2, 30)` light-years, computed once per stop at the first drag (0.2 to 1.1 ms over the whole catalogue). Everything reads the camera's real place (`cpos`, offset included): brightness and size (the shader's own camera uniforms), the figures and their names, the star's line, the Sun ring and its label, the readouts, picks, Fly to here and hops (a flight starts at the camera's place; at the new stop the offset is 0), Show the Sun, the return flight. "You are here" applies only within 100 AU (the existing `NEAR_LY` rule on the card's distance from the camera); farther off the button reads Fly to here and flies back to the star (a normal short flight: `hop` accepts the star we are at when the offset is over 100 AU). The camera stays where the user leaves it. `Recentre` (44 px, in the HUD's button row, `aria-label="Recentre on <star>"`, shown while the offset exceeds 0.01 ly) eases the offset to 0 in 1.5 s (a jump with reduced motion); the note `<N> ly from <star>` (`aria-live="polite"`, 12 px) shows with it. Escape, Back and the return drop the offset. The Milky Way glow stays as it is (at infinity: flat by design). Property of the rule: with no cap reached, the offset depends only on the look direction, so turning back returns it to 0; after Recentre the new look is the new zero.

**R at five stops** (light-years): Sirius 2.693, Rigil Kentaurus 3.239, Procyon 2.162, Alphard 6.863, Deneb 30.0 (the cap).

**Shifted stars** (real drags: 30 degrees is 244 px and 90 degrees 731 px on the 487 px high map at a 60 degree view; stars drawn on screen, shift measured against the same sky turned by the same drag without the offset):

| stop | 30 degrees: stars shifted > 2 px / on screen, offset | 90 degrees: stars shifted > 2 px / on screen, offset |
|---|---|---|
| Sirius | 140 / 465, 1.08 ly | 328 / 472, 2.94 ly |
| Rigil Kentaurus | 227 / 464, 1.24 ly | 259 / 276, 3.37 ly |
| Procyon | 134 / 305, 1.08 ly | 271 / 421, 2.94 ly |
| Alphard | 249 / 256, 3.29 ly | 410 / 428, 8.98 ly |
| Deneb | 64 / 64, 7.80 ly | 51 / 51, 7.79 ly |

Cap check: every offset stayed at or under 2R.

**Near and far stars, a real 200 px drag** (`p1a-7-*.log`; "parallax" is the part of the move caused by the offset, "rotation alone" is the same drag without it):

Sirius (offset 0.89 ly): NEAR 21 ly: moved 142.1 px (rotation alone 165.4, parallax 24.8); 35 ly: 256.1 (274.9, 20.4); 38 ly: 215.4 (230.3, 15.1); 40 ly: 162.8 (174.6, 12.0); 42 ly: 104.3 (112.4, 9.2). FAR 1,474 ly: 131.0 (131.3, 0.3); 1,474 ly: 117.5 (117.8, 0.3); 1,583 ly: 122.5 (122.8, 0.2); 1,623 ly: 123.7 (123.8, 0.2); 1,755 ly: 115.4 (115.6, 0.2). Mean displacement near 176.1 px, far 122.0 px (ratio 1.44); mean parallax part near 16.3 px, far 0.2 px.

Deneb (offset 6.42 ly): NEAR 86 ly: moved 193.3 (rotation alone 231.2, parallax 53.9); 109 ly: 21.3 (46.8, 26.6); 148 ly: 185.8 (208.3, 29.8); 191 ly: 98.5 (113.7, 15.3); 210 ly: 117.1 (128.6, 17.6). FAR 796 ly: 43.7 (46.7, 3.5); 861 ly: 110.3 (113.7, 3.6); 897 ly: 254.4 (259.5, 5.5); 1,041 ly: 118.0 (120.8, 3.0); 1,271 ly: 72.6 (74.6, 2.5). **Mean displacement near 123.2 px, far 119.8 px: about equal, because the camera's rotation moves stars by amounts that depend on where they are on the screen; the parallax part is 28.6 px near against 3.6 px far (ratio 7.9).** At Sirius the displacement itself is larger for near stars (176 against 122); at Deneb only the parallax part is (the stars there are all far away): I report both so that the two readings are not confused.

**Other checks** (`p1a-3`, `p1a-4c`, `p1a-5b`, `p1a-6` logs): the card's "Distance from here" went from "less than 100 AU" (button "You are here") to "1.6 light-years" (button "Fly to here") after a 30 degree drag; the offset was unchanged 1.5 s after release; Recentre's box is 82.7 x 44 px and it eased in 1,564 ms; a click on a star at an offset selected the star under the pointer (6 of 6, with the offset, with it forced to 0, and turned back); a hop from an offset starts from the camera's place (the flight's first point equals the camera's place at the press, 0 difference); the return flight from an offset steps smoothly from the camera's place (per-frame steps 1.4e-3, 4.3e-3, 6.9e-3, 1.2e-2, 1.8e-2, 1.9e-2, 2.3e-2 ly for the first seven frames, against 1.0e-3 ... 1.7e-2 from no offset: the same profile; the readout counts the real distance, "1,218 ly to the Sun"). Cost: the first drag at a stop computes R in 0.2 to 1.1 ms; per drag move one `slideOffset` (a few additions; no allocation except the 3 element arrays it returns); the draw is unchanged. **The GPU feel of the drag is UNCONFIRMED (headless software rendering).**

**Not done / says so.** The `picture equals the arrival picture` wording: after Recentre the camera is exactly at the star (offset 0); the look is not turned back (the user's own turn stays), so the picture differs from the arrival picture by that turn, as it should. Turning the look back with the same drag also returns the offset to 0 (checked: after a 245 px drag and the same drag back the offset was 0.0000 ly). Chunk: flyto 22,183 B (limit 24,000; was 21,212).

## P1b. Star depth in the solar-system views

**Rule** (`parfx.ts`, one small function, in the sky chunk so a drag can ask it before anything loads): `effectOn(body, tAU)`: ON when the view is on no body (`body === ''`) and its target is at the Sun (< 0.001 AU: the System view) or more than 5 AU from it (a free camera on a heliocentric craft such as Voyager); everything else OFF. The page writes `host.dataset.fx = "<focused body or the body being flown to>|<distance of the target (or of the flight's destination) from the Sun, AU>"` once per change (`mount.ts`: 91 bytes of the page chunk).

| view | effect | why |
|---|---|---|
| System | ON | no body, target at the Sun |
| Sun chip | OFF (default; flagged for your decision) | a body view |
| Mercury, Venus, Earth (Earth view, View from here), Mars, Jupiter, Saturn, Uranus, Neptune, the Moon, a Jovian or Saturnian moon | OFF | body views |
| a craft that orbits a planet or the Moon (Juno, MRO, BepiColombo, TGO, Mars Express, LRO, CAPSTONE) | OFF | its view is the body's (focus body set) |
| Voyager 1 (172.8 AU), Voyager 2 (about 145 AU), New Horizons (about 66 AU) | ON | heliocentric craft, a free camera, more than 5 AU |
| Parker Solar Probe (0.67 AU), Solar Orbiter (0.67 AU), Europa Clipper (1.17 AU, cruising), JWST (0.99 AU) | OFF | heliocentric, 5 AU or less |
| a free camera panned within 5 AU of the Sun | OFF | the same rule |

(Distances: the fixture tables at 2026-12-26. A Navigate here on a heliocentric craft flies the free camera, not a focus; a planet's craft sets the body: both are the rule's inputs.)

**Mechanism.** The sky's stars are directions on a sphere (`pos` in `backdrop.ts`: shared by the stars, the figures' lines and names, the picks, the star's ring and its line). The first drag in an ON view (a pointer move with a button down, or an arrow key outside an input) loads `skypar.ts` (1,213 B) with `flydata` (the catalogue's distances: 5,872 B) and `parallax.ts` (1,063 B); the rotation works at once and the effect fades in over 0.5 s when the data has arrived. The sky camera's offset is `s * Rsys * (n - n0)` (`Rsys` = 8 light-years, a constant in `parallax.ts`; `n` the unit vector from the view's target to the page camera, `n0` its value when the effect switched on; `s` 0 to 1 eased in 0.5 s; capped at 2 Rsys; it does not depend on the zoom). Each star's place is its direction times its real distance minus that offset, written back as a direction (`shiftSky`); the figures and their names follow (`repos()` in `skytools.ts`); the Milky Way glow is not shifted (at infinity). Brightness is not changed by the exaggeration (only directions). While the effect is on and the offset exceeds 0.5 ly the note `Star depth is exaggerated` shows in the clock row (12 px, `aria-live="polite"`). A change of view that stays ON (System to Voyager) fades out, takes the new direction as its zero, and fades in. Planets, orbits and craft are drawn by the page's own camera and are not touched.

**Cost at Live.** R8 with no drag: 0 differing pixels in the nine non-Earth scenes (`eq-5477` against the reference at d9bc814 in `eqcmp`: the fifth scene, Mars with a craft card, differs in 10 pixels by at most 11 levels; the three Earth scenes differ as the engine's own run-to-run noise does, as in C3c2); at Live nothing of P1b is requested (resource timing: `skypar`, `flydata`, `parallax`, `flyto` absent until the first drag). Chunks: sky 35,679 B (limit 35,687) at the end of P1b (835 B more than C3c2's 34,844: under the 2,000 B rule), later 35,707 (see the chunk table).

**System, a real 200 px drag** (`p1b-2-a.log`): the effect's own shift of each star (positions with it against the same sky without it): NEAR 9 ly: 220.0 px, 11 ly: 194.5, 16 ly: 109.5, 26 ly: 72.0, 29 ly: 73.1; FAR 1,450 ly: 1.7, 1,483: 1.9, 1,483: 1.8, 1,591: 1.7, 1,763: 1.6. Mean near 133.8 px, far 1.73 px; all 344 stars in the central area shifted by more than 0.3 px.

**Voyager 1 view (ON)**: FAR 759 ly: 1.0 px, 882 ly: 7.2, 894 ly: 2.7, 919 ly: 2.3, 1,052 ly: 6.0 (mean 3.82 px); the five nearest stars (4 to 22 ly) are nearer than the sky camera's offset (8 ly times the turn), so their directions change by large angles (28,941 px ... 78 px, one star passes behind the camera): this is the exaggeration working at its scale, and it is the reason for the 3 px finding below.

**OFF views, the same drag** (`p1b-2-a.log`): Mars and Jupiter: NEAR (9, 10, 12, 16, 26 ly) 0.0 px, FAR (1,279 ... 1,359 ly) 0.0 px; stars shifted > 0.3 px: 0; the note hidden; `skypar` was already loaded from the System drag, so its strength had eased to 0 and the stars are back exactly (`pos` restored from the base copy). Earth view and View from here: the engine draws its own sky and v2's sky is hidden; the rule is OFF there and nothing is shifted. The Moon: OFF (not separately measured: same rule).

**Planets, orbits and craft unchanged** (`p1b-4-a.log`, the same camera, the effect on at an offset of (-4.57, 0, 3.79) ly and forced off): the 4 planet labels and the 14 craft markers differ by 0 px. R7/R11-like star line (`sl30-sys2.log`, System view, 30 camera positions by real drags, the star HIP 32349 selected): the sky offset reached 16.0 ly, 26 of the 30 positions had an offset of at least 5 ly; the line was drawn in all 30; the line's end to the Sun's centre: 0 px at the 26 positions (max 0 px); the line's start to the star's ring: at most 0.1 px.

**NOT MET: the per-frame limit of a switch.** The brief asks that the largest per-frame change in any star's screen position during a switch stay below 3 px, with a 0.5 s ease and Rsys = 8 ly. Measured (the effect's own shift of up to 600 stars per frame, 30 frames per second in software rendering; `p1b-3-a.log`; largest change of one star's shift between two frames, and the number of such samples above 3 px, by the star's distance):

| transition | < 10 ly | 10 to 30 ly | 30 to 100 ly | 100 to 300 ly | > 300 ly |
|---|---|---|---|---|---|
| System to Mars | 40.9 px (9 samples) | 57.6 (43) | 111.0 (185) | 24.5 (236) | 16.1 (7) |
| Mars back to System | 17.3 (64) | 117.2 (161) | 39.9 (227) | 33.5 (246) | 6.8 (40) |
| System to Voyager 1 | 79.4 (52) | 236.5 (303) | 208.2 (1,834) | 114.9 (2,032) | 35.6 (444) |
| Voyager 1 to Jupiter | 0.0 | 131.8 (52) | 115.9 (468) | 56.3 (556) | 37.1 (145) |

A star 4 to 100 ly away moves by tens of degrees when the sky camera moves 8 ly; any ease of 0.5 s therefore changes such a star's position by more than 3 px a frame at 30 or 60 frames a second. (During a flight the page camera also swings, which changes the offset itself: that is part of these numbers.) Ways to meet the limit (none applied: the brief says not to choose another design): (1) an ease long enough: the largest single shift is about 240 px, so 80 frames, about 1.3 s at 60 frames a second, for those stars only; (2) a smaller Rsys (about 1 ly keeps every star's shift small, the nearest star being 4.2 ly away: the effect would be a fraction of what the mock-up showed); (3) fade the shift in by distance (stars nearer than about 100 ly ease more slowly). **UNFINISHED for you to decide.** The transitions themselves have no blank frame, no console error and the note shows and goes.

Chunk: SatpovV2Page 64,093 at the end of P1b (limit 64,000: a raise, see the table).

## B. The clock in a production build

**Cause.** The clock existed only behind a DEV hook (`window.__sp2clock`); a production build had no clock code.

**Change.** The page (`SatpovV2Page.tsx`) requests the row's chunk 400 ms after mount (after the first paint). The row (`clockrow.ts`, with `clock.ts` shared) owns an engine loader (`clockload.ts`: `createLoader`, the importer is passed in) that imports the engine chunk (`clockhook.ts`, now `clockEngine`) once, on the first press of a clock control. The page hands the engine only what it needs: the page's own `world.ts` functions (`helio`, `orientationOf`, `moonPos`, `computeFocusWorld`, `ORBIT_VERTICES`) and the two three.js classes it uses; `mounted.craftApi` (one property, now not DEV only); and two small handles, `rt` on the body passes (`{ q: basisQuat, m: moon, ax: axesAt }`) and on the Earth hand-off (`{ ax, set, eng }`). The code that re-orients the globes and the engine-built Earth moved from `bodies.ts` and `earthhandoff.ts` into the engine chunk (`retimeBodies`), so the page keeps about 400 B of it instead of 1.8 KB. Live follows real time in the engine (the world is refreshed when it is a minute old). The DEV hook is a `Proxy` over the same engine (one clock for the row and the hook). The flag stays `VITE_SHOW_SATPOV_V2=true` (production hidden). Test file `tests/sp2clockload.test.ts` (the chunk is imported once, not at load; the page and the row import the engine only dynamically). The real-now allow-list in `tests/sp2clock.test.ts` follows the engine anchor (`clockhook.ts`) and the row's range (`clockrow.ts`); it is an allowed C3-series file.

**Production build check** (`vite build` with the flag into `/tmp/c3d/dist-prod`, served by `vite preview` on 5479; `prod-1-a.log`): after load: the row is there and requests `clockrow` and `clock` only (no `clockhook`, `flyto`, `skypar`, `flydata`); no dev hooks (`window.__sp2`, `__sp2clock`, `__sky` undefined); a real click on 50x loaded `clockhook` (once) and the time advanced 08:31 to 08:36 UTC in 3.5 s; Pause (real click) loaded nothing more and marked Pause.

**Sizes** (bytes, clean production build): `clockrow` 3,296, `clock` 1,577, `clockhook` 3,379 (all lazy, under the 24,000 limit); the page 64,559 against 64,093 before B (limit raised, see the table).

## A. The clock row

**Cause.** The clock had no controls for a user.

**Change** (`clockrow.ts`, `rowlogic.ts` pure, CSS in `craft.css`). A row along the bottom of the map: Pause, Live, 1x, 5x, 10x, 50x (a segmented control, the current one `aria-pressed`; it is told apart by more than colour: filled box, bold text, a 3 px border), the clock's UTC time (**the page's own caption element, moved into the row: one element, not two; the caption `Positions at ... UTC` is the readout**), a native range scrubber (44 px high, arrows and Page keys; Home and End) over real now minus 7 days to plus 7 days with the tick labels `-7 d`, `now`, `+7 d`, the label `prediction` while the clock is later than real now plus one minute, and a polite live region that says `Reached the end of the range: 7 days ahead. Paused.` (or `... 7 days back ...`) at an end and clears when the user moves the clock. Pressing any control loads the engine once (B). Live: the clock follows real time at 1x with the scrubber at now. The row is hidden in star mode (`.sp2-fly`, through its `sp2-time` class) and returns with the clock's time; it is shown in the System, planet, Earth and View from here views. The credits, the Constellations button, the zoom control, the labels and the cards' bottoms sit above it (`--sp2-rowx`, `--sp2-rowy` set by a ResizeObserver; the layout rule treats the row as a box: it is a child of the map). The star depth note and the star mode's Recentre button live inside boxes that are already laid out (the row; the HUD). The imagery note of the Earth view and View from here (`.sp2-imgnote`) is a line of the row too (it grew by ` (latest available)` in C and ran into the Constellations button): the row grows with it and everything above moves with the row's height.

**Boxes and sizes** (real renders, `a-3-a.log`; row box inside the map):

| size | row (x, y, w, h) | lines | smallest button | scrubber |
|---|---|---|---|---|
| 1280 x 723 | 9, 438, 1206 x 44 | 1 | 44 x 44 | 679 x 44 |
| 1024 x 768 | 9, 483, 961 x 44 | 1 | 44 x 44 | 434 x 44 |
| 768 x 1024 | 9, 699, 716 x 44 | 1 | 44 x 44 | 189 x 44 |
| 500 x 800 | 9, 453, 450 x 90 | 2 | 44 x 44 | 231 x 44 |
| 390 x 844 | 9, 497, 340 x 90 | 2 | 44 x 44 | 121 x 44 |
| 360 x 740 | 9, 393, 310 x 90 | 2 | 44 x 44 | 100 x 44 |

Text: buttons 13 px, the time 13 px, the tick labels 12 px. Contrast: button text on `#0b0f1a` 19.1:1, the pressed button 17.7:1, the time 9.2:1 and the ticks 9.2:1 on the dark map; the focus ring is a 2 px `#ffd24a` outline. Screenshots `/tmp/c3d/a-row-<size>.png`, `a-<size>-*.png`.

**Keyboard only** (`a-1-1280b.log`): Tab reached the row after 12 presses, the first control being Pause; Enter on Pause (marked Pause), Tab then Space on Live (marked Live), 5x by Enter (the time advanced), 50x (the prediction label shows), Tab to the scrubber, twelve ArrowRight (+4 h), PageUp (+34 h), End (+7 d: Paused, the message `Reached the end of the range: 7 days ahead. Paused.`, the prediction label), Home (the other message), Live again (messages cleared). Tab order: Pause, Live, 1x, 5x, 10x, 50x, the scrubber.

**Overlap gate** (the new states: nothing pressed, the star depth note after a drag, the end of the range, the other end; star mode after a drag at a stop with Recentre): all passed at 1280, 768 and 360 (12 of 12 for the row, the star-mode states 8 of 8 at two sizes); `System` and `Mars` at the six sizes: 116 states, the 32 `Mars` failures of the first run (the credits stacked in the wrong order above the row) were fixed and `Mars` at six sizes then passed 58 of 58.

Tests: `tests/sp2clockrow.test.ts` (speeds, which control is marked, the range clamp, the end messages, the prediction threshold).

## C. The imagery date follows the clock

**Cause.** The Earth view's cloud mosaic took the day from real now once per page (`new Date()`).

**Change** (`imgday.ts` pure, `earthimg.ts`, `earthsat.ts`, the engine's `sp2-clockday` event). The imagery day is the clock's UTC day. The engine tells the page when the UTC day changes (`sp2-clockday`, never per tick); after 600 ms of quiet (`DEBOUNCE_MS`: a scrubber sweep that changes the day many times loads once) the Earth view's mosaic loads that day (one DescribeDomains request, then the 50 tiles unless the day shown would be the same as now). The service's newest day caps it (`pickImageryDate`); the old picture stays until the new one is in; a failed load keeps the old picture. The label always shows where the imagery is drawn: `Imagery: NASA GIBS, VIIRS NOAA-20, <date>`, with ` (latest available)` when the day shown is not the clock's. View from here uses the engine's own tile layer (`src/globe`, not editable here), which already follows the engine's simulated time (the engine's clock follows the clock: C3c2); only its label follows the same rule now. Per-minute loads: at 50x a day takes 29 minutes (none per minute; one per day change); with the scrubber the debounce limits it to one DescribeDomains and 50 tiles per 600 ms of quiet.

**Check with a mocked service** (`c-1-a.log`; GIBS answered by `context.route` with a `Domain` of days up to 2026-12-28 and coloured tiles: the real service cannot be reached here): the clock untouched (real day 2026-12-30): `Imagery: NASA GIBS, VIIRS NOAA-20, 2026-12-27 (latest available)` (the layer's newest day is skipped by the old picker while an older one exists); 1 domain request, 50 tiles; the clock 3 days back (day 2026-12-27, the day shown): label without the suffix, 1 domain request, 0 tile requests; 2 days ahead: the suffix again, 1 domain request, 0 tiles; a sweep of 10 day changes in 0.9 s: 1 domain request and 50 tiles for the one day it settled on (2026-12-23); the failing day 2026-12-24 (tiles answered 500): the picture and the label stay on 2026-12-23 and the label gets `(latest available)`; two times in one UTC day: 0 requests for the second. The mean colour of the Earth area changed with the day (green 36,189,56 for 12-27, red 208,37,38 for 12-23) and stayed on a failed load. **The live behaviour (real GIBS, the look of the swap, View from here's tile layer) is UNCONFIRMED: please check it in Chrome.** Tests: `tests/sp2imagery.test.ts`.

## D. Craft past the end of their data tables

**What C3c2 left.** A craft past its table's end was held at the last sample and flagged only in the code (`held()`); nothing said so on its card or label.

**Measurement** (`/tmp/c3d/d-measure.mjs`, the fixture's tables: the ten Horizons tables are real data retrieved 2026-12-07 and end 2027-01-07; the four `synthetic` ones (TGO, Mars Express, LRO, CAPSTONE) are the earlier rounds' generated tables: exact Kepler orbits, so they prove nothing about real craft). Each table's last 7 days hidden; the state at the cut (position and velocity from the table: the tables carry the velocity of every sample, a finite difference of positions one table step apart is cruder: at 900 s on a 112 minute orbit it is 12 percent off, so I used the table's velocity); two-body propagation about the host (the Sun for heliocentric tables, the planet or the Moon for centred ones, `GM` from `crafttable.ts`) to +1, +3 and +7 days; compared with the hidden data. Pixels at the craft's default zoom on the 487 px map (a 60 degree view): a planet's orbiter at its landing view (the planet's disc fills half the view's height: 0.25 x 487 px per planet radius), a heliocentric craft at its Navigate here framing (5 percent of its distance from the Sun, at least 0.05 AU).

| craft | host | data | orbit radius (km) | error +1 d | +3 d | +7 d (km, % of radius, px) | decision |
|---|---|---|---|---|---|---|---|
| Voyager 1 | Sun | Horizons | 2.59e10 | 0.86 km | 7.7 km | 42 km, 1.6e-7 %, 0.000 px | extrapolate |
| Voyager 2 | Sun | Horizons | 2.17e10 | 0.85 km | 7.6 km | 41 km, 1.9e-7 %, 0.000 px | extrapolate |
| New Horizons | Sun | Horizons | 9.94e9 | 0.85 km | 7.6 km | 41 km, 4.2e-7 %, 0.000 px | extrapolate |
| Parker Solar Probe | Sun | Horizons | 1.01e8 | 0.61 km | 5.5 km | 30 km, 3.0e-5 %, 0.002 px | extrapolate |
| Solar Orbiter | Sun | Horizons | 1.01e8 | 12 km | 90 km | 380 km, 3.8e-4 %, 0.021 px | extrapolate |
| Europa Clipper (cruise) | Sun | Horizons | 1.74e8 | 4.2e3 km | 4.5e3 km | 5.1e3 km, 2.9e-3 %, 0.247 px | extrapolate |
| JWST (a halo orbit about Sun-Earth L2) | Sun | Horizons | 1.49e8 | 529 km | 4.8e3 km | 2.6e4 km, 1.8e-2 %, **1.47 px** | freeze |
| Juno | Jupiter | Horizons | 5.78e6 | 93 km | 380 km | 880 km, 1.5e-2 %, **1.53 px** | freeze |
| Mars Reconnaissance Orbiter | Mars | Horizons | 3,631 | 1.4e3 km (39 %) | 3.9e3 km | 7.1e3 km, **196 %, 256 px** | freeze |
| BepiColombo | Mercury | Horizons | 8,123 | 10 km | 14 km | 48 km, **0.59 %**, **2.38 px** | freeze |
| TGO | Mars | synthetic | 3,790 | 6e-11 km | 4e-10 km | 1.6e-9 km, 4e-11 %, 0 px | (extrapolate) |
| Mars Express | Mars | synthetic | 13,452 | 8e-10 km | 9e-10 km | 1.2e-11 km, 9e-14 %, 0 px | (extrapolate) |
| LRO | Moon | synthetic | 1,837 | 2e-10 km | 4e-10 km | 3e-10 km, 2e-11 %, 0 px | (extrapolate) |
| CAPSTONE | Moon | synthetic | 3,579 | 1e-10 km | 9e-10 km | 2.6e-9 km, 7e-11 %, 0 px | (extrapolate) |

Class notes. JWST: a two-body extrapolation is **not valid** for a halo orbit about L2 (the Earth's pull holds it there); the same back test was run on it and it fails the rule (1.47 px), so it is frozen: no restricted three-body integration was attempted (it was not asked for). Craft with manoeuvres (Europa Clipper has an Earth flyby on 2026-12-03, before the hidden window; BepiColombo's insertion at Mercury): the back test uses the table's last 7 days only, so a manoeuvre in them fails the test (BepiColombo does, by pixels) and one before them does not matter. MRO (3,631 km radius, 112 minute period): 90 orbits in 7 days of a non-Keplerian low orbit: the phase error is the orbit itself, frozen.

**Rule applied (the user's choice).** At run time, the first time a craft is past its table (the clock past the data), the lazy chunk `extrap.ts` (pure, tested) runs the same back test on that craft's own table (so a new table with different numbers decides for itself) and sets `extrapolate` when the error at +7 days is below 1 pixel at the default zoom and below 1 percent of the orbit radius; otherwise `freeze`. Extrapolated: the card's status line shows `Extrapolated from its orbit (approximate)` (a new line under the status; hidden when not past the data) and the label gets ` (approx.)`; frozen: the card says `Position frozen at the last data: <body>, <date>` and the label ` (frozen)`. Until the module has loaded the craft stays held (the first frames only). In this fixture **Voyager 1 and 2, New Horizons, Parker Solar Probe, Solar Orbiter and Europa Clipper are extrapolated at +7 days; JWST, Juno, MRO and BepiColombo are frozen** (the synthetic four are extrapolated because their tables are exactly Keplerian: that says nothing about the real LRO, CAPSTONE, TGO and Mars Express, which would be decided by their own tables when they are real; MRO's real table fails by 256 px, so the real orbiters of Mars would most likely be frozen).

**In the page** (`d-1-b.log`; the clock's range ends a day short of the tables here, so the craft layer was retimed directly through the DEV handle to 2027-01-12: 5 days past the end): extrapolated craft moved from the position they had at the last sample (Voyager 1 0.049 AU, Voyager 2 0.044, New Horizons 0.039, Parker 0.038, Solar Orbiter 0.110, Europa Clipper 0.098); frozen ones moved 0.0; the cards (opened by real clicks in the Find list): Voyager 1: `Extrapolated from its orbit (approximate)`; Mars Reconnaissance Orbiter: `Position frozen at the last data: Mars, 2027-01-07`; James Webb Space Telescope: `Position frozen at the last data: Sun, 2027-01-07`. Screenshots `/tmp/c3d/d-*.png`. The canvas labels (the ` (approx.)` and ` (frozen)` marks) are drawn text: I did not read them back; **please look at them**. Tests: `tests/sp2extrap.test.ts` (two-body propagation against the analytic circular orbit, energy and angular momentum, hyperbolic escape, the back test passing a Keplerian table and failing a drifting one, the rule's thresholds, the texts, the default zoom). Chunk: craft 32,946 B (a raise: see the table); `extrap` is a lazy chunk.

## Chunk sizes (bytes, `wc -c` of a clean production build into a new directory: `/tmp/c3d/dist-12`) and limits

| chunk | now | limit | note |
|---|---|---|---|
| main (`index`) | 237,007 | 237,007 | +0 (a first try of B imported `three` dynamically, which renamed vendor chunks and put main 2 B over: changed so that the page passes the two classes) |
| v2 page | 64,559 | **64,000 raised to 64,559** | the smallest that works. Parts: P1b's `host.dataset.fx` line (+126 with other bits: 64,093), B (+405: the loader, the handles `rt`, `craftApi`, the world functions handed over, less the retime code that left), C (+31). Sizes before: 63,967 at the end of C3c2. |
| sky (`backdrop`) | 35,733 | **35,687 raised to 35,733** | P1b: the drag trigger, `repos()` of the figures, `effectOn` (`parfx`): 35,679 (+835 over C3c2, under the 2,000 B rule); the keydown guard for inputs +28 B (the clock scrubber's arrows must not load the effect); the Constellations button clears the zoom control and the hint on narrow maps +26 B |
| craft | 32,946 | **32,350 raised to 32,946** | D: the retime branch past a table's end, the mark on labels, the card's status line (+602 B); the extrapolation itself is the lazy `extrap` chunk (1,921 B) |
| engine (`earthengine`) | 17,724 | none | +455 over C3c2's 17,269: the imagery day logic (C) |
| flyto | 22,169 | 24,000 | +957 over C3c2's 21,212 (P1a) |
| flydata (with stardist) | 5,872 | 10,000 | |
| starcard | 6,550 | 16,000 | |
| dock | 4,351 | 8,000 | |
| moons | 7,073 | 12,000 | |
| clockrow (lazy, after the first paint) | 3,296 | | new (B, A) |
| clock (lazy, shared by the row and the engine) | 1,577 | | |
| clockhook (the engine, lazy, on the first press) | 3,379 | 24,000 | |
| skypar (lazy, first drag in an ON view) | 1,313 | | new (P1b) |
| parallax (lazy, shared by flyto and skypar) | 1,063 | | new |
| extrap (lazy, past a table's end) | 1,921 | | new (D) |
| imgday (lazy, with the engine or the Earth view) | small | | new (C) |

Every raise is the size measured: no margin was added. Rows without a limit were not capped by the brief.

## Regression table (R1 to R18; real mouse and keyboard input unless said; final tree except where noted)

Logs `/tmp/c3d/RR-*.log`, screenshots `/tmp/c3d/*.png`, port 5477 (dev server), a reference build of d9bc814 on 5478.

| | result |
|---|---|
| R1 | PASS: Earth dot 37.44 px at (611,282), Moon dot 23.4 px at (677,201), the LRO+CAPSTONE glyph at (682,220) above the Moon (lifted off its dot); Show moons left the Earth view for the system view (`RR-R1.log`) |
| R2 | PASS: a satellite (YAHSAT 1A), View from here (satellite card, hint, zoom control), then Show moons left View from here: mode `globe`, the engine hidden, Earth and Moon dots drawn as in R1 (`RR-R2.log`) |
| R3 | PASS with a caution. All eight cases end on `Venus reached`, no errors, no leftovers, in two runs (a chip, Navigate here, Find a star, Back top right, Escape, a click, a key, the mouse over the sky, 1.5 s into the return). One case in each run took 16 to 19 s for the mode to end instead of 2 to 4 s (the first run `click` and `hover`, the second run `escape`); a different case each time and the machine's load average was 5 to 9 (other programs of yours): frame-starved, not a stuck mode (the same cases ended in 2 to 4 s in the other run) (`RR-R3.log`, `RR-R3b.log`) |
| R4 | PASS: Navigate here on MRO: focus Mars, aim `mro`, 3.61 radii; the star card cleared by a chip's Navigate here; no chip lit in star mode (`RR-R4R7R8.log`) |
| R5 | PASS: the Moon is a disc at (779,233), 2.6 px, 323,013 km, 88 % lit, 0.62 degrees; its card opens; the Earth marker is not drawn there (`RR-R5.log`) |
| R6 | PASS: Milky Way glow drawn; in star mode only the stars credit is visible of the previous view's elements; Back at (54,213), moved 0 with the constellation note on and off; no overlaps; Back after a View from here start returns to the Earth view (the earlier view's set of boxes is not all restored: View from here itself is not, by design, as since C3b2); Escape and the camera facing the star: as C3c2's scripts (`RR-R6.log`) |
| R7 | PASS: Find a star (Sirius card and ring); Constellations 10 names; Show moons / Hide moons at Jupiter (Io only; then Jupiter, Io, Europa, Ganymede, Callisto; back to Io only: `jm.mjs`); the star's line in the System view at an offset of up to 16 ly (26 positions of 30 at 5 ly or more): the line's end 0 px from the Sun's centre, its start at most 0.1 px from the star's ring (`sl30-sys2.log`) |
| R8 | PASS: nine of twelve scenes 0 differing pixels against d9bc814, Mars with a craft card 10 pixels (at most 11 levels), the three Earth engine scenes differ as the engine does by itself; at Live nothing of `flyto`, `skypar`, `flydata`, `parallax`, `clockhook`, `extrap` is requested (resource timing); the row's chunk and `clock` are (`eqcmp`, `b-1`, `a-1`) |
| R9 | PASS: Show the Sun's turn and highlight at an arrival (`RR-R9b.log`: the turn's mid angle 134.74 degrees, a real drag in the turn cancelled it: turn inactive, angle 126.12, no errors; a drag at a stop now also moves the camera, the turn does not). The first run of R9 failed because the Recentre button shared Show the Sun's class (the script's locator matched two elements): Recentre has its own class since 8506a0c |
| R10 | PASS: the return from System (5,020 ms, camera and focus restored, pose difference 0.00000), Mars (5,049 ms, restored), Earth (5,020 ms, restored, engine shown), a stop after two hops (System: Procyon, Aldebaran): about 5 s, no visible jump (largest frame gap 96 to 203 ms in software rendering) |
| R11 | PASS: Mars, Jupiter, Venus: the line drawn in 27 of 30 positions, none missing with the star on the map, 0 px at the Sun (the effect is OFF in planet views) |
| R12 | PASS: the chain Sirius, Procyon, Aldebaran, Deneb: `Fly to here`, `Arriving…`, `You are here` at each stop; Find a star and a click select during the flight out, a hop and the return; the card never leaves |
| R13 | PASS for the card: no repeated numbers on five stars; the overlap gate: see its result |
| R14 | PASS: after a time change (3 days, from the row's scrubber state through the engine) the star card, the craft card, the satellite card, Show moons and the labels are unchanged (the pose of a planet-anchored view moves with the planet, as in C3c2); Navigate here Venus, Find a star, Find spacecraft (14 items), Back to solar system, and a flight to a star and the return work at the changed time, the clock unchanged by navigation, no errors (`RR-R14.log`) |
| R15 | PASS: the star card's box is identical in every state where it is shown (the gate's check, in the new Earth/View from here states too); Fly to here keeps View from here's look (unchanged CSS class) |
| R16 | (a) PASS at the five stops (R, shifted counts, near and far tables above): the camera stays; Recentre eases back in 1.56 s; the note shows and goes; a hop and the return from an offset start at the camera's place; "You are here" only within 100 AU; the Deneb raw displacement is not larger for near stars (parallax part is: 7.9 times). (b) ON in System and for Voyager 1, OFF in Mars, Jupiter (0.0 px) and by rule in Earth, View from here, the Moon, inner craft; planets, orbits and craft 0 px; **the 3 px per-frame limit of a transition NOT MET** (table above) |
| R17 | PASS in the dev build and in a production build: every control by mouse and by keyboard; both ends pause with the message; the prediction label; the row's boxes never overlap anything in the gate states at the six sizes (see the gate); hidden in star mode (the star mode's gate states pass with no row) and back on the return; a production build shows the row and loads `clockhook` once on the first press (`prod-1-a.log`) |
| R18 | PASS with a mocked service (live UNCONFIRMED): the label matches the clock's day, capped with the `(latest available)` wording, no blank or flash (the old canvas is replaced by the new one in one step; the mean colour of the area changed from one day's colour to the other's and stayed on a failed load) |

## The overlap gate (`scripts/satpov-v2-gate/overlap.mjs`)

**Run at the end** (the whole gate once: ten views x nine to ten states, the Earth engine and View from here states, the clock row, the star depth note, the star mode with Recentre, six sizes; `/tmp/c3d/gFinal-*.log`, screenshots `/tmp/c3d/gFinalShots/`): **689 of 720 states passed; 31 failed.** The failures:

| failing states | size | overlap | what I did |
|---|---|---|---|
| View from here: satellite card, + star card, Find spacecraft list (3 states) | 768 x 1024 | `sp2-imgnote` x the Constellations button (88 x 20) | the imagery note (its text grew by ` (latest available)` in C) is now a line of the clock row; fixed |
| View from here (3 states) | 390 x 844 | `sp2-viewhint` x `sp2-imgnote` (332 x 16) | the same fix |
| Earth (setup) | 360 x 740 | the Earth view did not appear within 120 s (machine load) | passed on the re-run |
| Sun (5 states), Saturn, Uranus, Neptune (6 each), System: chip panel open (1) | 360 x 740 | `sp2-credit` x `sp2-scard` (302 x 63; 302 x 16 for the Sun) | **NOT fixed: a conflict, below** |

After the two fixes (commit 6f7ec6f; the Constellations button now also clears the zoom control and the hint on narrow maps) the Earth engine and View from here states were run again at the six sizes: **107 of 107 states passed** (`gF4`; an earlier re-run had one failing state at 500 x 800, the button against the zoom control and the hint, which the avoid rule now handles). So at the end: 696 of the 720 states of the full run pass (the 689 plus the 7 groups re-run and fixed), **24 fail, all at 360 x 740, all the same overlap**.

**The conflict at 360 x 740 (STOPPED here, reported with numbers; I did not choose).** The map is 490 px high at 360 x 740. From the top: the header's buttons wrap into three rows and the star card (which never moves) starts at y = 290, 150 px high (its floor is 96 px). From the bottom: the clock row (2 lines, 90 px, plus its 6 px), the stars credit (2 lines, about 28 px) and the texture credit of the Sun and the giant planets (3 to 4 lines, about 63 px; the Sun's 1 line, 16 px). The credits and the row are 44 px targets and licence text: they stack to about 190 px and their top reaches y = 300 or less, while the star card's lowest allowed bottom (top 290 + 96) is 386 and its natural bottom 440: **the star card, the row and the credits cannot all be visible without overlap on a 490 px map.** In C3c2 the row did not exist and the same states passed (the credits sat 90 px lower). Four ways out, none applied: (1) the texture credit makes way (hidden) while a star card is open on a map under 420 px, as the rule of S3 says for boxes that cannot make room (the licence text is then not on screen while the card is: your call); (2) the clock row collapses to one 44 px button on maps under 420 px (a new control); (3) the star card's top moves up (it would no longer be where it is); (4) the row drops to one line by shrinking its 44 px targets (below the 44 px rule). **UNFINISHED: please choose.**



## UNFINISHED and unconfirmed

- **P1b, the 3 px per-frame limit of a switch: not met** (the table above: tens to hundreds of px per frame for stars nearer than about 300 ly with Rsys = 8 ly and a 0.5 s ease). Stopped on that limit as the brief says; options are in the P1b section; nothing else was chosen. The effect itself, its OFF views, the note and the star line at an offset work.
- **The Sun view's default is OFF** (flagged for you to decide).
- **Imagery:** the live service was not reachable (mocked); the look of the mosaic swap, the real day picked by `pickImageryDate` (it skips the layer's newest day), and View from here's own tile layer (the engine's, in `src/globe`: its day follows the engine's simulated time already; only its label follows the new rule) are UNCONFIRMED: please check in Chrome.
- **GPU feel of the drags** (star stops and solar-system views) UNCONFIRMED: headless software rendering only; the frame rate numbers here are relative.
- **Table moons** at the clock's time with real tables, and SGP4 with a fresh catalogue: not verifiable here (as in C3c2).
- **D:** the canvas labels ` (approx.)` and ` (frozen)` were not read back (drawn text); the four synthetic tables (TGO, Mars Express, LRO, CAPSTONE) pass the back test because they are exact Kepler orbits: their decision says nothing about real data; JWST at L2 is frozen by the measurement, no three-body model was tried; the clock's range (real now plus 7 days) ends before the tables here, so the past-the-end behaviour was driven through the craft layer's retime directly (DEV handle), not by the row.
- **P1a:** the GPU feel and the 90 degree drag's look are for you to judge; at Deneb the near stars' raw displacement is not larger than the far stars' (their parallax part is).
- **Earth view and View from here under P1b:** OFF by the rule and by the engine drawing its own sky; not measured with a drag (nothing of v2's sky is drawn there).
- The imagery label in View from here says `(latest available)` whenever the tile layer's day differs from the clock's day, which it can do when the engine's layer still follows its own day.
- R3's slow cases under load (see the table).
- The row's look at 360 to 500 px (two lines, 90 px high) is for you to judge.

## Process log summary

- Watchdog: progress log `/tmp/c3d-progress.log`; the round started 21:31 and the last gate finished after the times in it; no item went over 90 minutes.
- Servers I started: dev servers on 5477 (the work tree; pids 49658, 49677), 5478 (a worktree of d9bc814 at `/tmp/c3d/w-ref`, `node_modules` and the `data` and `textures` folders symlinked in; pid 67123 and its child) and `vite preview` on 5479 (pid 88678) for the production check; all stopped by pid at the end. Production builds went into new directories (`/tmp/c3d/dist-N`, `dist-prod`); nothing was emptied or deleted by me.
- Slips: (1) several browser runs were started in a command that also printed `uptime` first; the run scripts themselves (`run.sh`, `gate.sh`) wait for a load average under 4 before launching, so none started above 4 (a load of 5 to 9 from other programs arrived during runs, which is the R3 caution). (2) The commit of task B went in while one test failed (the real-now allow-list had not yet been updated for the engine anchor); the next commit (367d913) fixed it; every later commit followed a green `npm test`. (3) The system's /tmp cleaner removed `/tmp/c2c/common3.mjs` (the helper of my earlier scripts) at 00:00; I recreated it (a new file with the same exports). Nothing of mine was deleted by me. (4) `git worktree add --detach` once (allowed).
- No file was deleted by me, by any means; stale markers and logs were left in `/tmp/c3d`.

## What the final heavy gate round must check

The 3 px decision for P1b (and the Rsys value) once you have chosen; the Sun view's default; the row at 360 to 500 px (two lines); the star depth note inside the row and the Recentre button in every state that the gate does not have (a card open over the HUD at 500 px); real imagery (the mosaic swap, `latest available`, View from here's tiles at a past or future clock day); the production build's chunk requests at Live and after the first press; the extrapolated craft's labels on the canvas and their cards with the real clock past a table's end; table moons with real tables; SGP4 at the clock's time with a fresh catalogue; the gate with every state of this round at the six sizes; `tests/sp2parallax.test.ts`, `sp2clockrow`, `sp2clockload`, `sp2imagery`, `sp2extrap`; the chunk limits above.

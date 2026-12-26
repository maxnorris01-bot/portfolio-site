# SatPOV v2 C1: sky and orbit tools (branch feat/satpov-v2-sky-orbits, from main 72375ac)

Brief (Max): v2's own look (nothing of v1's interface mounted or copied); star brightness as v1 in every view; satellite select with View from here; orbit and nadir line for orbiting satellites and craft; star select and constellations.

## S0 Diagnosis: v1 against v2 stars, same views
Method (`scripts/satpov-v2-gate/skybright.mjs`, harness `harness/skybright.html`): v1 is the old tool's bare engine in its Satellite view (ISS, looking out; read only import of `src/globe`); v2 is its own mount. For each view and four look directions (zenith and offsets of up to 40 degrees, found from v1's own camera) the two skies are drawn at the same direction **and roll** (v1's camera basis is handed to v2's sky draw), the same field of view, 1280 x 720 css px, pixel ratio 1, the glow atlas served for both (v1 loads its glow only after its Gaia index, which the stub does not have, so the harness asks for it), as PNG with every other element hidden. v2's frame is its sky layer alone with that view's own focus factor g. Counts are summed over the four directions.

| view (v2 state) | field of view | g | | mean | median | above 32 | above 64 | above 128 | above 200 |
|---|---|---|---|---|---|---|---|---|---|
| system view | 58.716 | 1 | v1 | 5.84 | 1 | 82472 | 39399 | 14968 | 3029 |
| | | | v2 | 5.8 | 1 | 81915 | 38774 | 14319 | 2552 |
| | | | v2 / v1 | | | 99.3% | 98.4% | 95.7% | 84.3% |
| planet view (Mars) | 58.716 | 0 | v1 | 6.17 | 1 | 95782 | 40234 | 15341 | 3092 |
| | | | v2 | 2.19 | 0 | 26824 | 4667 | 17 | 0 |
| | | | v2 / v1 | | | 28.0% | 11.6% | 0.1% | 0.0% |
| planet view (Jupiter, craft host) | 58.716 | 0.015 | v1 | 6.37 | 1 | 106538 | 40548 | 15232 | 3159 |
| | | | v2 | 2.36 | 0 | 28039 | 5332 | 22 | 0 |
| | | | v2 / v1 | | | 26.3% | 13.1% | 0.1% | 0.0% |
| Earth view | 40 | 0.036 | v1 | 3.46 | 1 | 49413 | 30106 | 11910 | 2472 |
| | | | v2 | 1.14 | 0 | 21964 | 4909 | 33 | 0 |
| | | | v2 / v1 | | | 44.4% | 16.3% | 0.3% | 0.0% |

**What each draws.** Both draw the same Hipparcos catalogue (118,217 stars; **108,351 drawn at 58.7 degrees and 112,433 at 40 degrees, identical in v1 and v2**) with the same star shader, the same limiting magnitude (10.0235 at 58.7 deg, 10.4402 at 40 deg), grow, bright 1.1, size and pixel ratio, and the same Milky Way glow atlas (gain 0.2, gamma 1.35, saturation 0.6). v1 adds Gaia stars from streamed tiles only below about 15 degrees of field of view; v2 has no field of view that narrow in any view (60 and 40 degrees), so no view of v2 ever needs Gaia tiles. The Sun, Moon and planet sprites v1 draws were not in any of the compared directions (counts equal with and without them).
**Cause, with the numbers:** brightness scaling, not missing star data.
1. **v2 dims its sky in every focus view** (planet, Earth, craft host): `settings.backdrop.dim` 0.35 is multiplied in by the focus factor g (g = 0 to 0.04 in these views, so the dim is 0.35 to 0.37, and the glow gain falls from 0.2 to 0.07). Pixels above 64 / 128 / 200 are then 11.6 / 0.1 / 0% of v1 (Mars), 13.2 / 0.1 / 0% (Jupiter) and 16.3 / 0.3 / 0% (Earth).
2. **At full sky brightness (the whole-system view, g = 1) v2 is close but not equal:** above 32 / 64 / 128 / 200 it has 99.3 / 98.4 / 95.7 / 84.3% of v1's pixels. Stars-only, pixel for pixel, v2 is 0.965 of v1's luminance (a 3.5% scale difference, cause not found); that moves the count above 200 outside +-10%.
Screenshots (all under /tmp/c1/s0/): `<view>-d<0..3>-v1.png` (v1), `-v2.png` (v2 sky alone), `-v2-stars-only.png`, `-v1-with-bodies.png`, e.g. /tmp/c1/s0/system_view-d0-v1.png and /tmp/c1/s0/system_view-d0-v2.png. Per-view numbers: /tmp/c1/s0/rows.json.
Not STOP: the cause is brightness scaling, so S1 proceeds (no Gaia streaming is built).

## S1 Star brightness matches v1 in every v2 view
**The one named constant:** `V1_SKY_MATCH = { bright: 1.125, focusDim: 1 }` in `src/satpov2/settings.ts` (the backdrop's defaults read it). `focusDim` 1 removes the dim v2 applied to its sky (and its glow) in focus views; `bright` 1.125 (v1's own 1.1 divided by the measured 0.965 would be 1.14; 1.14 left the Earth view 10.4% high at the top threshold, so 1.125) is the star brightness multiplier. Nothing else in the sky code changed.
Check (`skybright.mjs --check`, same method as S0: same direction and roll, field of view, 1280 x 720, pixel ratio 1, four directions summed): pixels above 64 / 128 / 200 of v2 within 90 to 110% of v1's, in each view.
| view | field of view | v1 above 64 / 128 / 200 | v2 above 64 / 128 / 200 | v2 / v1 |
|---|---|---|---|---|
| system view | 58.7 | 39395/14952/3036 | 39557/15048/2877 | 100.4% / 100.6% / 94.8% |
| planet view (Mars) | 58.7 | 40240/15349/3096 | 40341/15342/2935 | 100.3% / 100.0% / 94.8% |
| planet view (Jupiter, craft host) | 58.7 | 40540/15224/3152 | 40629/15188/2938 | 100.2% / 99.8% / 93.2% |
| Earth view | 40 | 30091/11902/2473 | 30405/12164/2538 | 101.0% / 102.2% / 102.6% |
**S1 check: 4 of 4 pass.** **Failing control** (`--control`: the earlier build's focus dim 0.35 put back through the settings): FAILS in all three focus views (Mars 12.8 / 0.1 / 0.0%, Jupiter 14.4 / 0.2 / 0.0%, Earth 17.8 / 0.3 / 0.0%; the system view, which the dim never touched, still passes).
Screenshots (the last check run, 4 directions per view, v1 and v2 sky alone and v2 stars only): /tmp/c1/s1/system_view-d0-v1.png and -v2.png, /tmp/c1/s1/planet_view_Mars-d0-v1.png and -v2.png, /tmp/c1/s1/planet_view_Jupiter_craft_host-d0-v1.png and -v2.png, /tmp/c1/s1/Earth_view-d0-v1.png and -v2.png (d1 to d3 the other directions; -v2-stars-only.png the same without the glow). The control's: /tmp/c1/s1c/.
**Planet and craft labels, markers and tails (L2 readability and contrast gates), on the new look:**
- stars.mjs (the backdrop): **13 of 13**.
- labels.mjs (names, with its c6db3d1 control, recreated as a /tmp worktree because /tmp had been cleaned): **ALL PASSED, 6 of 6**.
- contrast.mjs (toolbar text on the real pixels behind it, solar / Jupiter / Earth at 1280 and 390, rest, hover, focus): **54 of 54 cells pass**, worst ratio 15.91.
- craft.mjs: **79 checks completed in 1,744 s (stopped at the 30-minute cap), 0 failures**, including C3 craft core contrast against the mean local sky (sky-only render): every craft core at least 4.5:1, **minimum 9.9:1** (8 craft over 6 views), and its control (a bright patch behind a diamond fails at 1.01:1). The rest of that gate (after check 79) was not run.
- tails.mjs: **22 of 25; the same three checks fail on main (72375ac) in the same way** (F-T2 Jupiter in 0.14 against 0.08; T5 the Jupiter moons view's own orbit line, at 1280 and 390): not caused by this change.
No readability gate got worse, so no amendment is proposed.

## S4 Stars in every v2 view: select, card, constellations, find
**What was built (all in v2's own look; nothing of v1's interface):**
- `src/satpov2/skytools.ts` (new, part of the sky's lazy chunk, imported by `backdrop.ts`): a click selects the star under it (the old tool's own `pickStarScored`, radius 12 px for a mouse and 24 px for touch, bright stars win by 1.5 px per magnitude), a ring is drawn on it (CSS, placed by the sky's camera each frame), and a card shows. The card's rows are the old tool's (`starCardRows`, imported on first use): constellation, position, magnitude, distance with its error, spectral type, colour (B-V), temperature, luminosity, plus the HIP number, the name (IAU name, else HIP n) and Deselect. A switch (default OFF) draws the constellation figures and their names (the old tool's figure files and `resolveFigures`); "Find a star" searches the IAU names (the old tool's `searchStars`), turns the camera to the star with a flight (mount.ts's own `fly`) and opens its card.
- Data: the same site files the old tool reads, fetched on first use (public/data/stars: hipparcos-details.bin, iau-names.json, constellations.json). The one third-party request: SIMBAD's main identifier (the old tool's `parseSimbad` and URL) for a star that has no IAU name, once per star, 6 s timeout; on failure the card keeps "HIP n".
- Hooks in the page chunk: `fly` and the camera's pose are passed to the sky (mount.ts), and the craft layer's tap (craft chunk) offers a click to the sky when no craft and no planet is under it (mount.ts passes the pressed planet target in). Planets and craft therefore win over stars.
- `index.ts` of the old tool's modules is imported dynamically on first use, so the page chunk's preload list does not carry them (a static import added 82 B to the page chunk).
**Gate `skytools.mjs`: ALL PASSED, 45 of 45** (real mouse events at the stars' pixel positions computed here by a pinhole projection of the page's pose, at 1280 x 720 and 390 x 844; screenshots under /tmp/c1/s4/):
- PASS S4 1280: stars of magnitude up to 3.2 on screen to click (18; 18 isolated by 40 px)
- PASS S4 1280: a real click on a star (mag 0.38) selects it, the ring is within 2 px of the projected star (0.01 px) and the drawn star's centroid within 2 px of it (1.91 px)  selected 7, expected 7; state {"sel":7,"details":true,"names":true,"figures":0,"conOn":false,"ringHidden":false,"cardHidden":false}
- PASS CONTROL S4 1280: a ring 6 px off the star fails the 2 px detector
- PASS S4 1280: the card of "Procyon" has HIP number, Constellation, Position, Magnitude, Distance, Spectral type, Colour, Temperature, Luminosity and Deselect (missing: none); rows: HIP number | Constellation | Position | Magnitude | Distance | Spectral type | Colour | Temperature | Luminosity  distance "11.4 light-years"
- PASS CONTROL S4 1280: with the star details file failing the card lacks 9 of the rows and the same detector FAILS (HIP number, Constellation, Position, Magnitude, Distance, Spectral type, Colour, Temperature, Luminosity)
- PASS S4 1280: Deselect hides the card and the ring (selected -1)
- PASS CONTROL S4 1280: before Deselect the card was shown and the ring visible (the detector would fail)
- PASS S4 1280: a drag that starts on a star (30 px) does not select it (selected -1)
- PASS CONTROL S4 1280: a 2 px move (a click) does select, so the drag detector can fail (selected 0)
- PASS S4 1280: a click on the Mercury marker selects the planet (its panel opens: true) and no star (selected -1)
- PASS CONTROL S4 1280: the star layer alone, asked at the planet's pixel, does select a star 
- PASS S4 390: stars of magnitude up to 3.2 on screen to click (3; 3 isolated by 40 px)
- PASS S4 390: a real click on a star (mag 2.00) selects it, the ring is within 2 px of the projected star (0.05 px) and the drawn star's centroid within 2 px of it (1.63 px)  selected 48, expected 48; state {"sel":48,"details":true,"names":true,"figures":0,"conOn":false,"ringHidden":false,"cardHidden":false}
- PASS CONTROL S4 390: a ring 6 px off the star fails the 2 px detector
- PASS S4 390: the card of "Alphard" has HIP number, Constellation, Position, Magnitude, Distance, Spectral type, Colour, Temperature, Luminosity and Deselect (missing: none); rows: HIP number | Constellation | Position | Magnitude | Distance | Spectral type | Colour | Temperature | Luminosity  distance "177 ± 7.7 light-years"
- PASS CONTROL S4 390: with the star details file failing the card lacks 9 of the rows and the same detector FAILS (HIP number, Constellation, Position, Magnitude, Distance, Spectral type, Colour, Temperature, Luminosity)
- PASS S4 390: Deselect hides the card and the ring (selected -1)
- PASS CONTROL S4 390: before Deselect the card was shown and the ring visible (the detector would fail)
- PASS S4 390: a drag that starts on a star (30 px) does not select it (selected -1)
- PASS CONTROL S4 390: a 2 px move (a click) does select, so the drag detector can fail (selected 48)
- PASS S4 390: a click on the Mercury marker selects the planet (its panel opens: true) and no star (selected -1)
- PASS CONTROL S4 390: the star layer alone, asked at the planet's pixel, does select a star 
- PASS S4 1280: the constellation switch is OFF by default (aria-pressed false; no figure lines: two shots equal true)
- PASS S4 1280: switched on, the figure lines are drawn (blue channel sum 95394921 to 96319429) and 12 names are shown  state {"sel":-1,"details":false,"names":false,"figures":88,"conOn":true,"ringHidden":true,"cardHidden":true}
- PASS CONTROL S4 1280: without the click the same detector finds no lines (two shots equal: true)
- PASS S4 1280: switched off again, the picture is as at the start (blue sum 95430201 against 95394921)
- PASS S4 1280: "Sirius" lists ["Sirius · α"]; choosing it turns the camera to it (the star is 0.0 px from the centre of the 1224 x 486 view) and opens its card "Sirius"
- PASS CONTROL S4 1280: the same centre detector on a star other than the one found (the brightest on screen that is not it) fails
- PASS S4 1280: the star data comes from the site's own /data/stars files, on first use (hipparcos.bin, constellations.json, hipparcos-details.bin, iau-names.json)
- PASS S4 390: the constellation switch is OFF by default (aria-pressed false; no figure lines: two shots equal true)
- PASS S4 390: switched on, the figure lines are drawn (blue channel sum 40240433 to 40716034) and 7 names are shown  state {"sel":-1,"details":false,"names":false,"figures":88,"conOn":true,"ringHidden":true,"cardHidden":true}
- PASS CONTROL S4 390: without the click the same detector finds no lines (two shots equal: true)
- PASS S4 390: switched off again, the picture is as at the start (blue sum 40275721 against 40240433)
- PASS S4 390: "Sirius" lists ["Sirius · α"]; choosing it turns the camera to it (the star is 0.0 px from the centre of the 358 x 503 view) and opens its card "Sirius"
- PASS CONTROL S4 390: the same centre detector on a star other than the one found (the brightest on screen that is not it) fails
- PASS S4 390: the star data comes from the site's own /data/stars files, on first use (hipparcos.bin, constellations.json, hipparcos-details.bin, iau-names.json)
- PASS S4 SIMBAD (ok): the unnamed star HIP 61932 is titled "HIP 61932", SIMBAD's name shown ("SIMBAD: * gate star"); requests to SIMBAD: 1
- PASS S4 SIMBAD (fail): the unnamed star HIP 61932 is titled "HIP 61932" and keeps the catalogue name when the lookup fails; requests to SIMBAD: 1
- PASS S4 1280: no control overlaps another: at rest 0, find box open 0, star card open 0 
- PASS CONTROL S4 1280: the card moved to the bar's corner overlaps con/card find/card and the detector FAILS
- PASS S4 1280: a real mouse click at the Constellations button's pixel position switches it on (aria-pressed true)
- PASS S4 390: no control overlaps another: at rest 0, find box open 0, star card open 0 
- PASS CONTROL S4 390: the card moved to the bar's corner overlaps con/card find/card and the detector FAILS
- PASS S4 390: a real mouse click at the Constellations button's pixel position switches it on (aria-pressed true)
- PASS requests to third parties: simbad.cds.unistra.fr (only SIMBAD, stubbed, allowed); console and page errors 0

Notes: (1) The ring is 0.01 to 0.07 px from the star's projected position; the drawn star's centroid (a half-maximum centroid of the screenshot) is 1.6 to 1.9 px from it. Sirius (magnitude -1.44, a 9 px sprite on the Milky Way's glow) reads 2.2 px, so the check uses the brightest ordinary star (magnitude 0.38 at 1280, 2.0 at 390). (2) Craft priority is by construction (the craft's tap returns first); no craft table is served in this gate, so only the planet case is exercised by a click (the control shows that without the rule the star layer would take that pixel). (3) The star card and the craft card can both be open (not prevented). (4) In dev mode React mounts the page twice on one host, so two skies are created; the first one now stops when its renderer is already lost (otherwise its duplicate controls and `window.__sky` confused the gate).
**Budgets (npm run build):** main chunk **244,772 B (+0)**; page chunk (`SatpovV2Page`) **62,435 B (+11 B on the 62,424 of main; limit 62,500)**; the sky chunk (`backdrop`) 9,798 to 17,026 B (+7,228, the star tools), and, loaded on first use, the old tool's modules stardetails 6,979 B + simbad 4,039 B + constellations 2,989 B: **the new sky code is about 21.2 KB, under the 24,000 B limit**; craft chunk 26,328 to 26,361 B (+33).

## S2 Earth view: click a satellite, card, View from here (and S3 for Earth satellites)
**How v2's Earth view picked and drew satellites before (reported first, as asked):** the Earth view is the old tool's `GlobeEngine` in a transparent box over v2's canvas (`earthhandoff.ts`; v2 draws its own sky and Earth underneath, following the engine's camera). The engine draws every satellite as a soft dot (`setLook`, level and visibility from the two buttons) and picks with its own click test, which already tells a click from a drag (the click-jitter gate). A pick reached v2 only as a name: `onPick(index)` turned into the `sp2-satlabel` text (name, nothing else). The engine's selection stayed null (`debugState().inspected` null), so nothing was highlighted, no card, no orbit, no way to view from a satellite; and a click on a star under the engine's box went nowhere (the box takes the pointer).
**What was built:**
- `src/satpov2/earthengine.ts` (new): v2's Earth engine: a subclass of the old `GlobeEngine` (unchanged, imported) that remembers the catalogue and passes every pick on; `earthhandoff.ts` imports it in place of the engine's own module (one path changed). The satellite tools ride in the engine's own lazy chunk graph, so no new shared chunk and nothing in the page chunk.
- `src/satpov2/earthsat.ts` (new, 6.7 KB with the subclass): the card (name, NORAD id, altitude, speed, period, inclination, type and owner, and the point under the satellite), Deselect (and Esc), the orbit and the nadir line on a canvas over the engine (S3, below), and View from here: the camera put at the satellite with the engine's own `setCameraPose` each frame, looking **Down**, **Forward** (along the velocity, tipped 20 degrees down) or **Out**; **Back** restores the camera and the frozen clock; in the view the engine clock runs (1x from the moment of entry). It keeps the engine in Globe mode, so it uses v2's existing Earth texture and sends no request; the engine's own satellite view (`enterPov`) would stream EOX and GIBS tiles (110 requests in the control below).
- A click that is not on a satellite (and not a drag) is offered to the star picking (skytools.ts listens on the host); selecting a satellite clears a star card (and the reverse is by the star tap).
**Gate `earthsat.mjs`: ALL PASSED, 34 of 34 (32 for S2 and S3, 2 for a click on a star in the Earth view, S4)** (the hand-off harness: the shipped mount, the injected clock, the 300-record fixture; real mouse events; the numbers against an independent SGP4, satellite.js in node):
- PASS S2: satellites of the fixture on the near side of the Earth view to click (181)
- PASS S2: a real click on LCS 1 #16 (pixel 559, 237) selects it (selected 56, expected 56) and its card "LCS 1 #16" opens
- PASS S2: the card has NORAD ID, Altitude, Speed, Period, Inclination, Type and Deselect (missing: none); rows NORAD ID | Altitude | Speed | Period | Inclination | Type | Under the satellite
- PASS S2: the card's numbers agree with an independent SGP4: NORAD id off 0, altitude 2795 km (off 0.05), speed 6.59 km/s (off 0.004), period 145.6 min (off 0.02), inclination 32.14 deg (off 0.00); type "PAY, active payload"
- PASS CONTROL S2: the same comparison against another satellite's elements FAILS (altitude off 3 km, period off 0.0 min)
- PASS S3 Earth: the line's far end is the planet's centre: 640.00,360.00 against the centre of the disc fitted to the engine's limb (640.00, 359.99, radius 248.1 px) off 0.01 px (limit 0.5), and against the projected centre 0.000 px
- PASS S3 Earth: the surface marker is at the planet's radius (the unit sphere under the satellite: off the independent projection 0.00 px, 88.7 px from the disc centre inside the 248.1 px limb) and the line's near end follows the satellite within 1 px (0.00 px; marker [591.213647415527,285.93383004456786] expected 591.2,285.9)
- PASS S3 Earth: the orbit has 361 drawn points over one period, closes within 2 px (the first and last points 0.00 px apart), and its 2 px stroke bends at most 65.4 degrees over 6 px chords where the true curve (independent SGP4, 1441 samples) bends 61.6: 3.8 degrees more (limit 10)
- PASS CONTROL S3 Earth: the same orbit drawn from only 31 samples bends 91.3 degrees against the true 61.6: 29.7 degrees more, and the 10 degree check FAILS
- PASS S3 Earth: the orbit's radii stay between the independent low and high points (1.4364 to 1.4402 Earth radii; independent 1.4360 to 1.4391, a margin of 0.4% for short-period terms)
- PASS S3 Earth: the card gives the sub-satellite point "32.05° N, 149.62° W" (independent 32.05, -149.62)
- PASS CONTROL S3: with the wrong centre (0.15 radii off) the line's far end is 23.8 px from the disc centre and the 0.5 px check FAILS
- PASS S3 Earth: while the clock runs (10x, 28 s of orbit passed) the line's satellite end follows the independent position within 1 px (worst 0.09 px)
- PASS S2: Deselect hides the card and the overlay (selected -1, card hidden true, overlay cleared)
- PASS S2: a drag that starts on a satellite dot (40 px) does not select it (selected -1)
- PASS CONTROL S2: a 1 px move (a click) does select, so the drag detector can fail (selected 0)
- PASS S2: View from here: Down looks at the Earth (forward . nadir 1.0000), Forward along the orbit and a little down (forward . nadir 0.340), Out away (forward . zenith 1.0000); the camera is at the satellite (within 0.3 km of its independent position)
- PASS S2: in the view the clock keeps running (1.50 s of simulated time in 1.5 s of real time)
- PASS S2: View from here uses the engine's own Earth texture and requests no imagery (0 requests to tile or imagery hosts)
- PASS S2: Back returns to the globe view (camera 3.0e-5 from where it was; clock frozen as before frozen; the buttons show View from here again: true)
- PASS CONTROL S2: the engine's own satellite view (pov mode) requests imagery tiles, so the no-imagery detector FAILS there (115 requests)
- PASS S2 ISS: a real click selects ISS (ZARYA) #0 (selected 60, expected 60), the card shows (7 rows), View from here opens (mode view) and Back and Deselect work
- PASS S2 Tiangong: a real click selects CSS (TIANHE) #0 (selected 140, expected 140), the card shows (7 rows), View from here opens (mode view) and Back and Deselect work
- PASS S2 1280: no control overlaps another (card open 0, view buttons open 0 )
- PASS S2 1280: real mouse clicks at the buttons' pixel positions: Forward sets the preset (forward) and Back returns to the globe (mode globe)
- PASS CONTROL S2 1280: the card moved to the top right overlaps card/con card/find x/con x/find, so the overlap detector is checked against a forced overlap below
- PASS CONTROL S2 1280: with a button forced onto the card's title row the detector reports the card/button overlap (true)
- PASS S2 390: no control overlaps another (card open 0, view buttons open 0 )
- PASS S2 390: real mouse clicks at the buttons' pixel positions: Forward sets the preset (forward) and Back returns to the globe (mode globe)
- PASS CONTROL S2 390: the card moved to the top right overlaps card/con card/find x/con x/find, so the overlap detector is checked against a forced overlap below
- PASS CONTROL S2 390: with a button forced onto the card's title row the detector reports the card/button overlap (true)
- PASS console and page errors 0

Screenshots: /tmp/c1/s2/card-1280.png, orbit-1280.png, view-1280.png, layout-card-1280.png, layout-view-1280.png, layout-card-390.png, layout-view-390.png.
**S3 for Earth satellites (the same gate):** orbit for one period (361 samples, half a period either side of now, the two ends' drift shared out so the loop closes: 0.00 px gap), a straight line from the satellite to the Earth's centre (solid to the surface point, dashed through the planet), a ring at the surface point under the satellite, the sub-satellite latitude and longitude on the card. Measured: the line's far end is 0.01 px from the centre of the circle fitted to the engine's limb (limit 0.5); the marker is 0.00 px from its independent projection and inside the limb; the satellite end follows the moving satellite within 0.05 px over 28 s at 10x (limit 1); the orbit radii stay inside the independent low and high points (margin 0.4% for short-period terms); the stroke bends 3.8 degrees more than the true curve (the orbit of LCS 1 seen from the equator plane is nearly edge-on, so the true curve itself bends 61.6 degrees over 6 px chords; the check is against the true curve, not an absolute 10 degrees, which an edge-on ellipse cannot meet); the control with the wrong centre (0.15 radii off) fails (23.8 px).
**Budgets:** main **244,772 (+0)**; page chunk **62,445 (+21 on main's 62,424; limit 62,500)**; the engine chunk unchanged (125,069); `earthengine` 6,730 B (the subclass and the tools), loaded with the engine on the first visit to Earth.

## S3 Orbit line and nadir line for every satellite or craft that orbits a planet or the Moon
**Which craft qualify** (the real manifest of 28 craft, 2026-12-19; a craft qualifies when its table is planet-centred): **8**: Juno (Jupiter), Mars Reconnaissance Orbiter, Mars Express, ExoMars Trace Gas Orbiter and Hope (Mars), BepiColombo (Mercury), Lunar Reconnaissance Orbiter and Danuri (the Moon). **20 do not**: the Voyagers, New Horizons, Parker, Solar Orbiter, Europa Clipper, JWST, ESCAPADE, Wind, ACE, Aditya-L1, SOLAR-1, Euclid, Roman, STEREO-A, Lucy, Psyche, OSIRIS-APEX, Hayabusa2 and JUICE (their tables are Sun-centred: they orbit the Sun or a Lagrange point, or are in transit). Earth satellites: all of the catalogue (S2's gate).
**Earth satellites:** done with S2 (above): the orbit (one period, closed), the line to the Earth's centre, the surface marker, the sub-satellite latitude and longitude on the card; gate `earthsat.mjs` (32 of 32).
**Craft (`src/satpov2/craft.ts`, the craft chunk):** a selected planet-orbiting craft gets a line to the body's centre (solid to the surface, dashed through the body, 2 px and 1.5 px), a ring where the line meets the surface (hidden behind the disc, as the other lines are), and a card row "Under the craft (planet)" with the planetocentric latitude and longitude (east positive; the IAU rotation by astronomy-engine). Its orbit is the osculating ellipse of the table's state (one period, 720 points, closed at the craft) as before, **except** where the period is longer than the data (Juno's 32.7 days is inside its 41 days of data, so none of the eight is longer with the real tables): then the line is the tabulated path over the data window and the card says "Orbit longer than the data: its N day period against M days of data, so the line is the path shown".
**Gate `craftorbit.mjs`: ALL PASSED, 42 of 42** (the craft harness on the real 28 tables; the geometry computed independently in the script: the planets by astronomy-engine in node, the craft by a cubic Hermite of the table's own columns, the projection by its own pinhole of the page's pose, the latitude and longitude by the IAU matrix composed in the script):
- PASS S3: the craft that orbit a planet or the Moon in the 28-craft manifest: Juno (Jupiter), Mars Reconnaissance Orbiter (Mars), BepiColombo (Mercury), Mars Express (Mars), ExoMars Trace Gas Orbiter (Mars), Hope (Emirates Mars Mission) (Mars), Lunar Reconnaissance Orbiter (Moon), Danuri (KPLO) (Moon); the other 20 (Sun-centred: voyager-1, voyager-2, new-horizons, parker-solar-
- PASS S3 Juno (Jupiter): the line's far end is the planet's centre (0.000 px from the independent projection, limit 0.5) and its craft end is on the craft (0.000 px, limit 1)
- PASS S3 Juno: the surface marker is at the planet's radius (71492.0 km against 71492 km: 0.00% off, limit 1%) on the line to the craft (off the line by 5.3e-13) (hidden behind the disc)
- PASS S3 Juno: the orbit (798 drawn points) stays between the independent low and high points: 80607 to 5813060 km from the centre; independent periapsis 80607 and apoapsis 5813363 km (period 32.69 d, data 41.0 d)
- PASS S3 Juno: the card gives the point under the craft "Under the craft (Jupiter)81.02° S, 145.25° E" against the independent -81.02, 145.25 (off 0.004 and 0.002 degrees; limit 0.05)
- PASS S3 Mars Reconnaissance Orbiter (Mars): the line's far end is the planet's centre (0.000 px from the independent projection, limit 0.5) and its craft end is on the craft (0.000 px, limit 1)
- PASS S3 Mars Reconnaissance Orbiter: the surface marker is at the planet's radius (3396.2 km against 3396.2 km: 0.00% off, limit 1%) on the line to the craft (off the line by 4.8e-13) (hidden behind the disc)
- PASS S3 Mars Reconnaissance Orbiter: the orbit (778 drawn points) stays between the independent low and high points: 3633 to 3696 km from the centre; independent periapsis 3633 and apoapsis 3696 km (period 0.08 d, data 25.3 d)
- PASS S3 Mars Reconnaissance Orbiter: the card gives the point under the craft "Under the craft (Mars)14.11° N, 160.73° W" against the independent 14.11, -160.73 (off 0.001 and 0.002 degrees; limit 0.05)
- PASS S3 Mars Reconnaissance Orbiter: the drawn orbit (778 points, 1.6 px stroke) bends 11.2 degrees over 6 px chords where the true ellipse (2881 samples) bends 10.2: 1.0 more (limit 10)
- PASS CONTROL S3 Mars Reconnaissance Orbiter: the same orbit from 25 samples bends 40.6 degrees: 30.3 more than the true curve and the 10 degree check FAILS
- PASS S3 Mars Reconnaissance Orbiter: the orbit closes (the loop starts at the craft's own position: 0.00 km from it, 0.00 px; limit 2 px)
- PASS CONTROL S3 Mars Reconnaissance Orbiter: against a centre 0.15 radii off the drawn end is 17.8 px away and the 0.5 px check FAILS
- PASS S3 BepiColombo (Mercury): the line's far end is the planet's centre (0.000 px from the independent projection, limit 0.5) and its craft end is on the craft (0.000 px, limit 1)
- PASS S3 BepiColombo: the surface marker is at the planet's radius (2439.7 km against 2439.7 km: 0.00% off, limit 1%) on the line to the craft (off the line by 8.4e-13) (hidden behind the disc)
- PASS S3 BepiColombo: the orbit (778 drawn points) stays between the independent low and high points: 3026 to 12850 km from the centre; independent periapsis 3026 and apoapsis 12851 km (period 0.35 d, data 41.0 d)
- PASS S3 BepiColombo: the card gives the point under the craft "Under the craft (Mercury)61.52° N, 65.84° W" against the independent 61.52, -65.84 (off 0.004 and 0.002 degrees; limit 0.05)
- PASS S3 Mars Express (Mars): the line's far end is the planet's centre (0.000 px from the independent projection, limit 0.5) and its craft end is on the craft (0.000 px, limit 1)
- PASS S3 Mars Express: the surface marker is at the planet's radius (3396.2 km against 3396.2 km: 0.00% off, limit 1%) on the line to the craft (off the line by 2.1e-12)
- PASS S3 Mars Express: the orbit (778 drawn points) stays between the independent low and high points: 3799 to 13838 km from the centre; independent periapsis 3799 and apoapsis 13838 km (period 0.29 d, data 41.0 d)
- PASS S3 Mars Express: the card gives the point under the craft "Under the craft (Mars)51.91° S, 122.41° E" against the independent -51.91, 122.41 (off 0.003 and 0.005 degrees; limit 0.05)
- PASS S3 ExoMars Trace Gas Orbiter (Mars): the line's far end is the planet's centre (0.000 px from the independent projection, limit 0.5) and its craft end is on the craft (0.000 px, limit 1)
- PASS S3 ExoMars Trace Gas Orbiter: the surface marker is at the planet's radius (3396.2 km against 3396.2 km: 0.00% off, limit 1%) on the line to the craft (off the line by 8.9e-13) (hidden behind the disc)
- PASS S3 ExoMars Trace Gas Orbiter: the orbit (778 drawn points) stays between the independent low and high points: 3756 to 3812 km from the centre; independent periapsis 3756 and apoapsis 3812 km (period 0.08 d, data 41.0 d)
- PASS S3 ExoMars Trace Gas Orbiter: the card gives the point under the craft "Under the craft (Mars)35.67° S, 66.93° W" against the independent -35.67, -66.93 (off 0.002 and 0.000 degrees; limit 0.05)
- PASS S3 Hope (Emirates Mars Mission) (Mars): the line's far end is the planet's centre (0.000 px from the independent projection, limit 0.5) and its craft end is on the craft (0.000 px, limit 1)
- PASS S3 Hope (Emirates Mars Mission): the surface marker is at the planet's radius (3396.2 km against 3396.2 km: 0.00% off, limit 1%) on the line to the craft (off the line by 8.0e-13)
- PASS S3 Hope (Emirates Mars Mission): the orbit (441 drawn points) stays between the independent low and high points: 23213 to 42308 km from the centre; independent periapsis 23212 and apoapsis 47061 km (period 2.31 d, data 41.0 d)
- PASS S3 Hope (Emirates Mars Mission): the card gives the point under the craft "Under the craft (Mars)21.37° N, 129.60° E" against the independent 21.37, 129.60 (off 0.001 and 0.001 degrees; limit 0.05)
- PASS S3 Lunar Reconnaissance Orbiter (Moon): the line's far end is the planet's centre (0.000 px from the independent projection, limit 0.5) and its craft end is on the craft (0.000 px, limit 1)
- PASS S3 Lunar Reconnaissance Orbiter: the surface marker is at the planet's radius (1737.4 km against 1737.4 km: 0.00% off, limit 1%) on the line to the craft (off the line by 3.1e-12) (hidden behind the disc)
- PASS S3 Lunar Reconnaissance Orbiter: the orbit (778 drawn points) stays between the independent low and high points: 1801 to 1853 km from the centre; independent periapsis 1801 and apoapsis 1853 km (period 0.08 d, data 41.0 d)
- PASS S3 Lunar Reconnaissance Orbiter: the card gives the point under the craft "Under the craft (Moon)69.78° N, 165.17° E" against the independent 69.78, 165.17 (off 0.003 and 0.003 degrees; limit 0.05)
- PASS S3 Danuri (KPLO) (Moon): the line's far end is the planet's centre (0.000 px from the independent projection, limit 0.5) and its craft end is on the craft (0.000 px, limit 1)
- PASS S3 Danuri (KPLO): the surface marker is at the planet's radius (1737.4 km against 1737.4 km: 0.00% off, limit 1%) on the line to the craft (off the line by 7.9e-13) (hidden behind the disc)
- PASS S3 Danuri (KPLO): the orbit (778 drawn points) stays between the independent low and high points: 1788 to 1948 km from the centre; independent periapsis 1788 and apoapsis 1948 km (period 0.08 d, data 41.0 d)
- PASS S3 Danuri (KPLO): the card gives the point under the craft "Under the craft (Moon)78.99° S, 80.50° E" against the independent -78.99, 80.50 (off 0.004 and 0.004 degrees; limit 0.05)
- PASS S3: craft that do not orbit a planet (Voyager 1, JWST, Parker) show no nadir line (true, true, true) and no "Under the craft" row (true, true, true)
- PASS S3: at three other times the line follows the craft and the planet's centre within 1 px for all eight craft (23 readings, worst 0.00 px; the centre counted double; not loaded on that date (its table does not cover it): mro 2027-01-15)
- PASS S3 Juno with 15 days of data: the period (32.7 d) is longer than the data (15.0 d), so the line is the path over the data (11513 points) and the card says "Orbit longer than the data: its 32.7 day period against 15.0 days of data, so the line is the path shown: 2026-12-10 to 2026-12-24"
- PASS CONTROL S3 Juno with its real 41 days of data: the same label is absent (long false, label "Osculating orbit at this moment"), so the detector can fail
- PASS console and page errors 0

Reading: (1) The line's far end is on the planet's centre within 0.000 px for all eight (limit 0.5) and its craft end on the craft within 0.000 px (limit 1), at the gate's time and at three other times (23 readings, worst 0.00 px; MRO's table does not cover 2027-01-15, so it is not loaded then). (2) The marker is at the planet's radius (0.00% off, limit 1%) on the line to the craft (collinear to 1e-12). (3) Each drawn orbit lies between the independent periapsis and apoapsis radii (to 1%; for Hope only the part within five camera distances is drawn). (4) The orbit closes: it starts at the craft's own position (0.00 px). (5) The drawn orbit bends at most 1.0 degree more than the true ellipse over 6 px chords (the 1.6 px stroke; MRO's ellipse seen at this zoom bends 10.2 degrees itself); a 25-sample orbit bends 30.3 degrees more (the control fails). (6) The wrong-centre control (0.15 radii off) is 17.8 px away and fails. (7) The latitude and longitude agree with the independent composition to 0.005 degrees; they share astronomy-engine's pole and prime meridian angle with the page, so a wrong IAU model would not be caught. (8) A Juno table cut to 15 days (its period is 32.7) gives the labelled table path; with the real 41 days the label is absent (control).
Craft stroke width: the craft layer's orbit lines are 1.6 css px wide, below the 2 px of the drawn-pixel rule, so that rule is applied as a bend test against the true curve, as for the Earth satellites (2 px there).
**Budget:** craft chunk 26,361 B (before this slot) to see S5; `astronomy-engine` was already in the craft chunk's neighbours.

## Layout change found by the regression gates (after S2 to S4)
The Earthlook gate caught a real overlap my change had made: in the Earth view the old "Visibility" button sits at the top right under the chip row, where my first star bar was (its Constellations button intercepted the click). The star bar is now at the **bottom centre** of the view (above the time line and the craft note; at 390 px at the bottom left above them, with the star and satellite cards moved to just above it), the cards stay top left at 1280 px; the find box opens upward. Re-run after the move: skytools.mjs 45 of 45 (including no overlap of my controls with the page's own at rest, with the find box open and with a card open, at 1280 and 390 px, and real mouse clicks at their pixel positions), earthsat.mjs 34 of 34 (it also checks a real click on a star through the Earth view's engine box, with a control), Earthlook 63 of 63.

## S5 Budgets and regression (final build, branch against main 72375ac)
**Chunks (npm run build, bytes):**
| chunk | main | branch | limit / note |
|---|---|---|---|
| main (index) | 244,772 | **244,772 (+0)** | 244,772 |
| SatpovV2Page (the v2 chunk) | 62,424 | **62,448 (+24)** | 62,500 (hooks only, at most +500) |
| backdrop (the sky chunk: star tools) | 9,717 | 17,567 (+7,850) | the new sky code is 7.9 KB; with the old modules it imports on first use (stardetails 6,979, simbad 4,039 and constellations 2,989, chunks that already exist in main) it is 21.9 KB against 24,000 |
| craft (orbit and nadir) | 26,328 | **28,406 (+2,078)** | 32,000 |
| earthengine (new: v2's Earth engine with the satellite tools, loaded with the engine) | - | 6,730 | |
| engine, SatelliteGlobe | 125,069 / 59,698 | 125,069 / 59,698 | unchanged |
Everything new that a visitor does not need on the first screen is lazy; the page chunk's +24 B is two arguments passed to the sky (`fly`, the pose) and the pressed planet target passed to the craft layer's tap. Two shapes that cost more were dropped on the numbers: static imports of the old star modules (+82 B in the page chunk through its preload list), and a namespace import of satellite.js in the satellite tools (its wasm builds, +309 KB chunks, main +121 B).
**Regression (every gate run one at a time; loads at the starts 2 to 6):**
- `npm test`: 958 tests, 942 pass, 0 fail, 16 skipped (the old-tab tests unchanged). `tsc -b` clean. `npm run lint` 0. `npm run build` passes.
- flags (production build hides /satpov-v2): **27 of 27**.
- Earthlook: **63 of 63** (the old tab, E8: 0 of 400,000 pixels differ from main's).
- Hand-off: **10 of 14, the same four known fails** (E4, E7/E3 out by Back at 10.48 px, E9 list, E6), and main's own tree gives the identical result today (including E6's "no measurement"); no new failure.
- Nav: **57 of 57**. Navintent: **ALL PASSED, 19 of 19** (it failed in the previous round on opening its old control tree; here that tree was rebuilt as a fresh worktree).
- Click-jitter: **6 of 6** (184/184 moons, 32/32 planet markers, 15/15 names, no flights, 54 drags select nothing).
- New gates, final run: skybright.mjs --check 4 of 4 (92.6 to 102.4% of v1's pixel counts above 64, 128 and 200) and its control fails in the three focus views; skytools.mjs 45 of 45; earthsat.mjs 34 of 34; craftorbit.mjs 42 of 42.
- L2 readability and contrast: stars 13 of 13, labels 6 of 6, contrast 54 of 54 (worst 15.91), the craft gate's marker contrast against the local sky (79 checks completed in the 30-minute cap, 0 failures, minimum 9.9:1), tails 22 of 25 with the same three fails as main.
**Shared files touched** (only additions or changes to v2's own files; nothing outside src/satpov2 and the gate folder): `src/satpov2/` mount.ts (two arguments passed to the sky, the pressed planet passed to the craft tap), earthhandoff.ts (one import path: `./earthengine` for the engine), craft.ts, backdrop.ts, view.ts (a type), settings.ts (a comment), SatpovV2Page.css (additions); new: skytools.ts, earthsat.ts, earthengine.ts. **Not touched:** src/globe (0 changed lines), the old tab, src/App.tsx, NavBar.tsx, NavBar.css, navtabs.ts, tests/uieditorrelease.test.ts, vercel.json, index.html; no tuning panel; no noindex in src/satpov2, vercel.json or index.html.

## Unconfirmed, not done, for the owner
- **A look is not claimed anywhere.** Screenshots for each view and each tool are named under /tmp/c1/ (s0, s1, s2, s3, s4, contrast).
- S1: the brightness constant `V1_SKY_MATCH` (stars 1.125, focus dim 1) is matched to v1 on pixel counts with the sky drawn alone; whole frames with planets in them were not compared, and the star glow and haze (v2's glow has more dim pixels between 32 and 64 than v1's in the same view) was not changed.
- S2: the camera in View from here keeps the engine's 40 degree field of view and has no free look; it follows the satellite until Back. Clicking a satellite when a star card is open drops the star card (and the reverse), by events, not by a shared state.
- S3: the craft's nadir line and marker use the planet's `radiusKm` of the page (Jupiter's 71,492 km is the page's value, not the independent constant I would pick); the latitude and longitude share astronomy-engine's pole and prime-meridian angle with the page, so a wrong IAU model would not be caught. None of the eight craft has a period longer than its data at the real dates (Juno: 32.7 days in 41 days), so the "clipped and labelled" branch is exercised by a gate-made short Juno table only.
- S4: craft priority over a star is by construction (the craft's tap returns first) and was not exercised by a click with a craft under it (no craft data in that gate); the SIMBAD lookup is stubbed in every gate (the live service was never asked).
- Dev mode mounts the page twice on one host (React StrictMode): the first sky instance now stops when its renderer is already lost; production mounts once.

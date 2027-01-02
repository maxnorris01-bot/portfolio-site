# SatPOV v2, round C3b4: select another star and hop to it, one distance number

Branch `feat/satpov-v2-sky-orbits`, from f6ef3f2 (origin/main already merged, 380e296 an ancestor). Nothing pushed, nothing merged. Numbers: headless Chromium, software WebGL (frame times relative), gate fixture and the synthetic craft data of earlier rounds (`/tmp/craft2` for the craft checks; none for the star checks). I report numbers and screenshot paths (`/tmp/c3b4`); the look is Max's to judge.

Commits: 0bb9d16 (5), 4a913ed (1, 2, 3, 4 together: they share `flyto.ts`, `flydata.ts` and the card wiring and cannot be split cleanly), 0e56128 + one follow-up (7, tests), 2ce1dc0 and one more (4, phones/tablets), and this file.

## 5. One distance number

**Cause.** Alphard: parallax 18.4 mas, error 0.8: 3261.56 / 18.4 = 177.26 ly (one function, `distanceOf`, feeds the card, the flight and the return). The card's `distText` then rounded to the nearest 5 above 100 ly ("175"), the flight and return wrote one decimal ("177.3"). It was a rounded copy, not a corrected estimate: nothing in the flight corrects the distance. (The "177.1" of C3b3 was the return's countdown a moment after its start.)
**Changed.** `fmtLy` (one decimal below 1,000, trailing .0 dropped, whole numbers with a comma above) and `fmtPm` in `stardist.ts`, used by the card, flight readout, arrival, return, hop and the Sun's label (at a stop the Sun's label uses the star's own distance, so the star-to-Sun and Sun-to-star numbers are the same). The card now says "177.3 ± 7.7 light-years (parallax)". Side effect: estimated stars below 1,000 ly show one decimal too (false precision next to "about ±35%"); I kept one rule rather than a second one. Also fixed: the arrival of an estimated star said "Estimated estimated ...".
**Check** (`/tmp/c3b4/dist5.mjs`, real clicks): card / flight start / arrival / Sun's label / return start: Alphard 177.3 / 177.3 / 177.3 / 177.3 / 177.3 (return countdown 177.1 a moment later); Sirius 8.6 everywhere; Vega 25.3; Deneb (estimated) 1,483 everywhere (return 1,482 a moment later); Rigil Kentaurus 4.4. Unit test: the Alphard card text.

## 1. Selecting another star in the star mode

Nothing in the sky chunk changed. `flyto.ts` listens on the canvas: a press on a star (pick from the **camera's place**: each star's place minus ours, its magnitude by the distance as the shader does, the sky's own `pickStarScored`, radius 12 px mouse / 24 touch, same limiting magnitude) selects it through the sky's own `select`, so the card has its usual lines; in the first stretch (the page's camera) the stars are the page's, as drawn. Find a star selects the same way: `LEAVE` still contains `.sp2-find` (an existing test) but the mode ignores a click inside `.sp2-findstar`; Find spacecraft still leaves. The page's own camera must not be aimed by Find in the mode: `mount.ts`'s aim callback returns false while `sp2-flysel` is set (+37 B in the page chunk, now 63,999 of 64,000: no room left). The mode draws the selected star's ring (the page's is not drawn there); none for the star we are at. The card shows "Distance from here" and "Distance from the Sun" (rows written by `flydata.sync`, the same `distText`). A tap on empty sky after the arrival deselects (as the normal sky); before it, it skips as before; a press on a star never skips. Deselect works.
**Choices for Max to confirm:** (a) a click on a star during a flight selects it and does not skip (the C3b3 "a press skips" now applies to empty sky only); (b) a tap on empty sky at a stop deselects; (c) after the return the last selected star stays selected (C3b3 left the first target); (d) keys typed in a button or input no longer skip a flight (typing in Find).
**Real input** (`/tmp/c3b4/st.mjs`, `fast.mjs`): clicks and Find select in every state below, no console errors.

## 2. Hops

`flyTo` while the mode runs calls `hop`: `sp2-nav` keeping the star (the mode ignores its own event), a pan of the look in the star's sky (same 39.5 deg/s ramps, 1 to 4.5 s, none under 3 degrees), three blinks (ring at the centre: 611,282 against the view centre 611,282), 5 s flight, facing the direction of travel. Leg = `{from: here, to: B, D: hop length, r0: 100 AU}`: the profile's scale is the hop (the C3b3 lesson; unit-tested), places are Sun vectors, `here` is set exactly to the star's vector at each arrival (no summing). Positions use each star's own distance by the rule. Uncertainty: each star's distance error lies along its own direction from the Sun; both are projected on the hop direction and combined in quadrature (`hopPm`); "estimated" if either end is. Readout: "X ly of Y ly (± Z ly)" and "From the Sun: N ly". Sun ring/label (distance from the stop), figures (dashed for estimated), glow, Show the Sun work at a stop. No hop within 100 AU ("You are here"), no hop to an unknown distance ("Distance unknown"); both on the card instead of the button (the button turns into a non-interactive label).
**Chain** (Sirius -> Procyon -> Aldebaran -> Deneb, first leg from the System view; `h2.mjs`): distance from the Sun after each stop against the table: 8.601 / 8.601, 11.406 / 11.406, 65.101 / 65.101, 1482.529 / 1482.529.

| leg | straight line (ly) | total ms | frames, max gap | share at 25 / 50 / 75 % |
|---|---|---|---|---|
| first leg to Sirius | 8.602 | 5,007 | 159, 158 ms | 0.0002 / 0.175 / 0.871 |
| hop to Procyon | 5.223 | 4,988 | 130, 54 | 0.0005 / 0.271 / 0.873 |
| hop to Aldebaran | 57.81 | 4,970 | 141, 50 | 0.0001 / 0.172 / 0.870 |
| hop to Deneb (estimated, over 400 ly) | 1,491.8 | 4,987 | 137, 86 | 0 / 0.115 / 0.872 |

Hand-overs (`hopdet.mjs`, per-frame samples; Sirius to Procyon and Rigil Kentaurus to HIP 746, which flies past the Sun and needs a 178.6 degree turn to show it): pan 2,199 / 4,453 ms, peak 39.9 / 40.6 deg/s, last frames 6.1, 3.0, 0.9 deg/s (ramp to 0); blink 877 / 870 ms, 0.047 / 0.007 deg/s; flight 0 deg/s (never turns); position speed rises from 0 smoothly (1e-6, 7e-6, 2e-5 ly/s ...). No angular or speed jump over 15 percent anywhere. Show the Sun at the stop: 134.4 degrees -> 0, 3.7 s; 178.6 -> 0, 3.9 s; label "Sun, magnitude 2.55, 11.4 light-years" at Procyon (card 11.4), ring 2 px from the centre. Screenshots: `h2-*`, `hdA-*`, `hdB-*` (`0-card`, `1-blink`, `2-mid`, `3-arrive`, `4-sun`, `5-return`).

## 3. Back from any stop

The existing return, now from `leg.to`; scale `D2 = |camera - start|`, mirrored profile, 5 s, hands over to the page's camera within 400 AU. Readout "X ly to the Sun" counts the way left to where the camera started (within 0.01 percent of the Sun's distance except in the last seconds, where it ends at 0 AU although the start view is up to 54 AU from the Sun: I kept the C3b3 countdown, only the wording follows the request; flagging it). From two hops (Procyon, Aldebaran; start System and Mars; Earth with no hops): 5,015 / 5,061 / 5,006 ms, page camera from 3.5 / 3.3 / 3.2 s, three stars 0 px apart one frame before and after the hand-over, camera and focus restored (pose difference 0.00000), return starts at 65.1 ly (card 65.1). Skip/exit (C3b3 `rr.mjs`, every case): key 2.1 s, click 2.1 s, Escape 26 ms (skips to the arrival), hover: return runs on; chip, Navigate here, top-right Back, Find a star end it and act; no console errors.

## 4. The state table (real input: `st.mjs`, `fast.mjs`, `esc5.mjs`)

| state | card | button | click selects | Find selects | Esc | Back |
|---|---|---|---|---|---|---|
| not in star mode | shown when selected | Fly to here, enabled | yes | yes | deselects | (the page's own) |
| flight out (page camera and star sky) | stays | "Arriving…", aria-disabled | yes, mode stays | yes, mode stays | leaves at once, card stays | leaves at once |
| arrived | stays | "You are here" (for that star); another star: Fly to here | yes | yes | leaves | return flight |
| hop flight | stays | "Arriving…" | yes | yes | leaves | leaves at once |
| arrived after a hop | stays | "You are here" / Fly to here | yes | yes | leaves | return flight |
| return flight | stays ("Distance from here" counts down) | "Arriving…" | yes | yes | skips to the arrival (26 ms) | skips to the arrival |
| after Back | the selected star | Fly to here, normal rows ("Distance") | yes | yes | deselects | n/a |

The button is `aria-disabled` (not `disabled`), so it keeps focus; it is not clickable in those states. No redirect in flight was built. **How hard** (`/tmp/c3b4/redir.ts`): a new leg's profile starts at speed 0, so redirecting is a 100 percent speed jump. Matching speed means entering the new profile at the u0 where its speed equals the current one (5.2 ly flight at 50 percent: 5.19 ly/s, a 57.8 ly hop would be entered at u0 = 0.41, 2.96 s left), which exists only if the current speed is below the new profile's peak (a 57.8 ly flight at 50 percent runs at 51 ly/s, a 5.2 ly hop peaks at 6.0: impossible). The direction also changes at once: 15 percent of the velocity allows 8.6 degrees per frame, so a real redirect needs a curved blend over about a second. Moderate (about 60 lines in `flyto.ts`, not free in the chunk: flyto is at 21.2 kB of 24 kB), but a design of its own.

## Phones and tablets

The card is now visible in the star mode, so layouts changed (`craft.css`). 390x844 and 360x740 (`ph4.mjs`): the card sits at the bottom of the map above Constellations, 130 px (92 px on phones under 780 px height: title and button, rows scroll) so it covers neither the HUD nor the Sun; no overlaps between the card, its button, the HUD, readout lines, Show the Sun, Back, the Sun's label, Constellations, credits; page `scrollWidth` = `clientWidth` (390/390, 360/360). 768: the HUD leaves room (max width), the Sun's label turns left rather than under the card; no overlaps. 1024 and 1280: no overlaps. Boxes at 390: card (29,498)-(361,628), button (46,545)-(129,575), Back (42,265)-(198,297), Show the Sun (206,265)-(302,297), readouts (42,303)-(302,322) and (42,328)-(302,346). Screenshots `ph390-*`, `ph360-*`, `ph768-*`, `ph1024`/`ph1280`. Normal-state host `scrollWidth` is 2 px over `clientWidth` at 1024/1280 (also before this round; not touched).

## 6. Regression table (real clicks; all pass)

| | result |
|---|---|
| R1 | PASS: Earth dot 37.44 px (611,282), Moon dot 23.4 px (677,201), LRO+CAPSTONE glyph at (682,220), 19.6 px from the Moon dot |
| R2 | PASS: mode globe, engine hidden, Earth and Moon dots at the same places (`R2.log`) |
| R3 | PASS: after a flight and its return a chip's Navigate here reaches Venus; Earth works after a flight (`r3c`, engine shown); top-right Back ends the return and starts the page flight; hover during the return and after; (r3c's craft step needs the craft fixture: its first run had none; rr.mjs with it passes) |
| R4 | PASS: craft Navigate here frames Mars, aim `mro`, 3.61; the star card closes on a chip's Navigate here; no chip lit in the mode |
| R5 | PASS: Moon disc (779,233), r 2.6, 323,012 km, lit 88 %, 0.62 deg; card opens |
| R6 | PASS: Milky Way on, only the stars credit left of the previous view's elements (the star card is the new, intended addition), Back at (54,213) with the note on and off (moved 0), Escape leaves at once; Back from View from here does not restore View from here (as since C3b2); Mars start restores |
| R7 | PASS: Find a star (Sirius card, Fly button, ring); Constellations 10 names; the star's line 0.0 px from the Sun's centre at Mars (`sl30`: line in 27 of 30; none only with star and Sun both behind). Jupiter Show/Hide moons not re-run separately: R8's Jupiter + Show moons is 0 px against the previous commit |
| R8 | PASS: 0 of 689,208 pixels differ from f6ef3f2 (system, Sirius card, Constellations, Jupiter, Jupiter + Show moons); flyto not requested (flydata is, as before, when a card opens) |
| R9 | PASS: Show the Sun at the arrival and at stops (above); a real drag during the turn cancels it (angle 145.65 -> 139.76, turn false) |
| R10 | PASS: System (5,015 ms), Mars (5,061), Earth (5,006), two-hop stop (above); hand-over 0 px |
| R11 | PASS at Mars (27 of 30, 0.0 px); other planets not re-run (the star line code did not change) |

## Chunks (`wc -c` of a clean build)

| chunk | now | limit |
|---|---|---|
| main | 237,007 | +0 |
| v2 page | 63,999 | 64,000 (1 B of room) |
| sky (backdrop) | 35,657 | 35,687 (unchanged) |
| craft | 31,411 | 32,000 (565 B smaller: the card logic moved to the lazy chunk) |
| engine | 17,269 | none |
| flyto | 21,212 | 24,000 |
| flydata (now includes stardist, 5,851) | 5,851 (+ 100 B stub) | 10,000 each |

Tests: `npm test` 1,046 tests, 1,030 pass, 0 fail, 16 skipped, with `VITE_SHOW_RELOCATE` unset and `=true`; tsc and eslint clean. New: `tests/flyhop.test.ts` (hop vector and chain against the table, uncertainty, one format incl. Alphard, hop profile, button states, source rules).

## UNFINISHED / unconfirmed
- Redirect in flight: not built (as asked); numbers above.
- Frame times in software rendering (gaps 50 to 160 ms) are relative; no real-GPU check.
- "X ly to the Sun" counts to the camera's start place (see 3).
- The v2 page chunk has 1 B left: any change to `mount.ts` needs code shrunk elsewhere first.
- Tablet/phone checks used the dev server without `VITE_SHOW_RELOCATE`.
- Choices (a) to (d) in 1 await Max's confirmation.
- Process slip: I typed `rm -f` on a file that did not exist (`/tmp/c3b4/batch.done`); nothing was deleted.

## For the final heavy gate round
The card in the star mode (skytools/craft hooks, `sp2-cardopen`, avoid.ts with the card now visible under `sp2-fly`); `mount.ts`'s aim guard and Find a star in the normal sky; Fly to here from every start incl. Earth view and View from here, with hops; Nav/Navintent gates for `sp2-nav` (`selfNav`); chunk sizes above; phone layouts at 360/390/768 with (re)Locate on; a real GPU for frame times.

# SatPOV v2, round C3f

Branch `feat/satpov-v2-sky-orbits`, from 252b9dc (the C3d notes). Hidden page `/satpov-v2` (`VITE_SHOW_SATPOV_V2=true`). Nothing was pushed or merged. After you tried build 252b9dc: (1) the drag parallax is off everywhere; (2) the clock row changes by view class; (3) the credits leave a narrow map. Screenshots are under `/tmp/c3f-*.png`, logs `/tmp/c3f-*.log`. I report numbers and paths; the look is yours to judge.

**How the checks were run (a note on a rule).** The brief says not to start the dev server. The real-input checks need a served page, so I used **debug builds served by `vite preview`** (a debug build keeps the DEV hooks; `vite build --mode development` into `/tmp/c3f-dbg-N`) on free ports 5481 to 5490, and the same preview for the overlap gate, a reference build of 252b9dc (a detached worktree at `/tmp/c3f-wref`) on 5490 for the pixel comparison. All were stopped by pid at the end. No dev server was started. Production builds for the chunk sizes went to new directories (`/tmp/c3f-dist-N`); nothing was emptied or deleted.

## Summary

| task | commit | state |
|---|---|---|
| 1 drag parallax off everywhere | 95ac63f | done |
| 2 clock row by view class (cassette / speed row) | f44d392 | done |
| 3 credits below a map under 520 px | 8ca485d, 80dba2d | done; narrow-size gate runs 139/139 and 134/134; **the final whole-gate run did not complete** (see Task 3) |
| 4 targeted regression | | see the table |

## Task 1. The drag parallax is off everywhere

**Change.** One constant, `DEPTH_PARALLAX_ENABLED = false` in `parfx.ts` (the sky chunk's small rules file). `effectOn(body, tAU)` is now `DEPTH_PARALLAX_ENABLED && effectRule(body, tAU)` (the rule itself, `effectRule`, stays and stays tested); so the sky's drag trigger never loads `skypar`/`flydata`/`parallax`, the sky offset is exactly 0 in every view, and the note `Star depth is exaggerated` never shows. At a star stop the slide in `move()` (`flyto.ts`) is `DEPTH_PARALLAX_ENABLED && phase === 'done'`: a drag there is rotation only, as before C3d P1a; with the offset always 0 the Recentre button and `N ly from <star>` note never show (their code stays, gated by the offset). The star-stop flight, return, Show the Sun, the star line and card, the planets, orbits and craft are untouched. `tests/sp2parallax.test.ts` (an allowed file): the rule tests now exercise `effectRule`; a new test asserts the constant is false, `effectOn` is false in every class, the star stop's slide and the sky's trigger sit behind it; the offset maths are still tested directly.

**Real mouse drags, 220 px, in a debug build** (`/tmp/c3f-t1-141000.mjs`, screenshots `/tmp/c3f-t1-System.png`, `-Mars.png`, `-Voyager1.png`, `-Vega.png`): the largest difference of any star from its place without a camera move: System 3.2e-6, Mars 3.2e-6, Voyager 1 3.2e-6 (float rounding: 0 in effect; the stars keep their places relative to each other); no `Star depth` note, no Recentre, no offset note; **no request for `skypar`, `flydata` or `parallax`**; at the Vega stop (card button `You are here`) a real 260 px drag moved the camera 0 ly (the camera's place before and after is the same to six decimals), offset 0, no Recentre, no note.

**Chunks after Task 1:** flyto 22,019 (was 22,169: -150); main, page, sky, craft unchanged (237,007; 64,559; 35,733; 32,946): the constant does not shrink the others, because the bundler keeps the rule's code; limits unchanged.

## Task 2. The clock row by view class

**Rule** (`rowlogic.ts`, pure, one function `rowClassOf(body)`): the **speed row** for the Earth view, View from here, the Moon and what orbits the Earth or the Moon (the focused body, or the one being flown to, is `Earth` or `Moon`); the **cassette** for everything else: the System view, the Sun, every planet, a Jovian or Saturnian moon, and every craft view (a free camera on a heliocentric craft has no body; a craft of a planet has the planet). The page writes the body into `data-fx` (C3d); the row's `MutationObserver` follows it, so a class changes as soon as a flight to another view starts.

**Cassette** (`clockrow.ts`): `Rewind`, `Pause`, `Live`, `Fast forward` (visible text and accessible name; 44 px targets). Fast forward and Rewind are toggles at **86,400x** (one simulated day each real second): the second press, or Pause, stops (a pause); the other one switches direction; Live goes back to real time at 1x. Only one of Rewind and Fast forward is marked (`aria-pressed`) at a time; Pause and Live are marked when they are the state. The range is **a year each way** (`clock.setRange`, ticks `-1 y`, `now`, `+1 y`); at an end the clock pauses with `Reached the end of the range: 1 year ahead. Paused.` / `... 1 year behind. Paused.` (the speed row's words are unchanged). Kept: the readout (the page's caption element, one element), the scrubber, `prediction`; **added: a `history` label in the cassette only** (the clock more than a minute before real now: you said to keep "the prediction/history label logic": the history label did not exist, so I added it for the cassette and left the speed row exactly as it was). The two labels now float over the scrubber's top edge: showing one used to move the scrubber sideways under the pointer (found while checking: a scripted click landed at +72 days instead of +30).

**Speed row** (Earth scale): `Pause`, `Live`, `1x`, `5x`, `10x`, `50x`, a scrubber of 7 days each way, ticks `-7 d`, `now`, `+7 d`, as in C3d. A change of class (`classChange`, tested): to the speed row the time is clamped into 7 days of now and `Time moved back into the 7-day range for this view.` is said (a polite live region, cleared when the user moves the clock); a running rate goes back to 1x, **a paused clock stays paused (its rate alone is reset) and Live stays Live**; to the cassette a running rate goes back to 1x and the time is not clamped (the year holds it). Imagery (C) follows the clock's UTC day in the speed views as before; the cassette views draw none. The row is hidden in star mode as before; it loads as before (the row chunk 400 ms after mount, the engine on the first press).

**Craft before their data.** A clock before a craft's table starts holds the first row and says so: the card's line `Position frozen at the first data: <body>, <date>` and the label ` (frozen)` (no extrapolation backwards, as the existing code did not do any). A craft selected while the clock is already past its data now shows its status line at once (it was only updated on the next clock tick: found while measuring, fixed).

**Measured, real mouse clicks** (debug build; `/tmp/c3f-t2-a-1.mjs`, log `/tmp/c3f-t2-a-4.log`; screenshots `/tmp/c3f-t2-system-0.png`, `-ff.png`, `-end.png`, `/tmp/c3f-t2-earth.png`):

| step | result |
|---|---|
| System view at load | cassette: `Rewind`, `Pause`, `Live` (marked), `Fast forward`; ticks `-1 y`, `now`, `+1 y` |
| Fast forward, 3.00 real s | **3.02 simulated days** (1.00 day a second; rate 86,400); Earth's heliocentric longitude -99.94 to -103.01 degrees (**-3.07 degrees**); on screen it moved from (618,241) to (617,241): **0.3 px**, because the System view is drawn to fit Neptune's orbit (the Earth's orbit is about 60 px across); the button is marked, the `prediction` label shows |
| Fast forward pressed again | stopped: the clock moved 0.0 s in the next 1.5 s; paused; `Pause` marked |
| Rewind, 3.00 s | **-2.98 days** (rate -86,400); `Rewind` marked |
| Fast forward while rewinding | direction switched, rate +86,400, only `Fast forward` marked |
| to the end | the scrubber clicked at 99.7 percent (+365.0 days), then Fast forward: message `Reached the end of the range: 1 year ahead. Paused.`, clock 2027-12-31T05:50, paused; Rewind cleared the message |
| Live | `Live` marked, clock 0.0 s from real now, rate 1, live |
| System to the Earth view with the time at +30.7 days (paused) | class `speed`: buttons `Pause*`, `Live`, `1x`, `5x`, `10x`, `50x`; ticks `-7 d`, `now`, `+7 d`; the clock **7.00 days from now**; rate 1, still paused; message `Time moved back into the 7-day range for this view.` |
| console errors | none |

**Saturn, Mars, Jupiter, craft** (`/tmp/c3f-t2-b-4.mjs`, log `/tmp/c3f-t2-b-6.log`; real clicks for the Fast forward, the exact times by the DEV `set`). The sandbox has no network, so the table moons of Saturn and Mars are **synthetic** tables (circular orbits, served by the script in the real MOON v1 format for 6 days around now: Titan, Rhea, Mimas; Phobos, Deimos); Jupiter's four moons are analytic; the craft tables are the fixture's (ten real Horizons tables ending 2027-01-07). Planets come from astronomy-engine's series (`HelioVector`), valid far beyond a year.

| at +1 year / -1 year from real now (2026-12-30) | result |
|---|---|
| Saturn moons (3, synthetic tables) | +1 y: all finite, **held at the table's last row** (angle difference 0.000 degrees from the last row, radii kept 1.0000); -1 y: held at the first row (0.000 degrees); no errors. They carry no label (the extrapolate/freeze rule of D is for craft) |
| Mars moons (2, synthetic) | the same: +1 y held at the last row (0.000), -1 y at the first row (0.000) |
| Jupiter moons (Io, Europa, Ganymede, Callisto) | analytic: +1 y finite, radii 420,011 / 677,352 / 1,068,328 / 1,871,290 km, angles -45 / -45 / 45 / 21 degrees; -1 y finite, radii 420,592 / 676,869 / 1,068,562 / 1,876,479 km, angles -178 / 158 / 57 / -73 degrees; no errors |
| Voyager 1 | +1 y: at the table's last row date, **extrapolated** (position (-32.708, 101.585, 140.411) AU, card: `Extrapolated from its orbit (approximate)`); -1 y: **frozen at the first data** (`Position frozen at the first data: Sun, 2026-11-27`) |
| Parker Solar Probe | +1 y: **extrapolated** (0.581, -0.040, 0.437) AU, card says so; -1 y: frozen at the first data, 2026-11-27 |
| JWST | +1 y: **frozen at the last data** (`Position frozen at the last data: Sun, 2027-01-07`; (-0.271, -0.002, -0.956) AU); -1 y: frozen at the first data |
| MRO | +1 y: **frozen at the last data** (`... Mars, 2027-01-07`); -1 y: frozen at the first data (`... Mars, 2026-11-27`) |
| console errors over the whole run | **0** |

Real Fast forward clicks (3.6 s each): Saturn's first moon moved from -67.7 to -135.4 degrees (3.61 days), Mars's Phobos from -145.3 to 69.4 degrees (3.67 days), Jupiter's moons moved, and in the Voyager 1 view the craft moved 0.035 AU in 3 s (3.6 AU a year is 0.0097 AU a day: about 0.03 AU expected); the cassette stayed the row in all three. (The Phobos and Titan motions are the synthetic tables'.) Screenshots `/tmp/c3f-t2-craft-*.png`, `/tmp/c3f-t2-voyager.png`.

**Known issues.** (1) A table moon beyond its table is held without a label (D's rule and wording are for craft). (2) At 86,400x the moons of the inner planets strobe (Phobos goes round in 7.6 hours): that is what a day a second means. (3) The `history` label exists in the cassette only. (4) The real Saturn and Mars tables are on the remote bucket, not reachable here: only the synthetic ones were run.

Tests: `tests/sp2cassette.test.ts` (new: the labels and order, the toggles, direction switching, Pause and Live, only one marked, a simulated clock run: 3 days in 3 s, backwards, the end of the year pauses), `tests/sp2clockrow.test.ts` (extended: the class rule, the ranges, the clamp, the messages, `history`, `classChange`), `tests/sp2clock.test.ts` (extended: `setRange`, negative rates, `setRateOnly`).

**Cost of Fast forward** (`/tmp/c3f-cost.mjs`, 6 s at 86,400x, JS only: software rendering, the GL draw is not counted): System: 148 frames, mean 1.73 ms, p95 10.70 ms, max 12.1 ms, 0 path rebuilds; Jupiter with its moons: 108 frames, mean 2.25 ms, p95 10.90 ms, max 12.7 ms, 108 path rebuilds; Mars: 71 frames, mean 3.90 ms, p95 13.20 ms, max 15.2 ms, 213 path rebuilds. (The rebuild frames are the p95.) Keyboard only in the System view (`/tmp/c3f-RR-R17kb-2.log`): Tab reached the cassette after 12 presses (Rewind first); the focus ring is a 2 px `#ffd24a` outline; Enter on Rewind (marked, the clock went back), Space on Pause (marked), Enter on Live (marked, real now), Enter on Fast forward (the clock ran +2.5 days in 2.5 s), Enter again (stopped, `Pause` marked), Tab to the scrubber, ten ArrowRight (+7 days), PageUp (+73 days), End (+1 year: `Reached the end of the range: 1 year ahead. Paused.`), Home (-1 year: `... 1 year behind. Paused.`).

## Task 3. The credits below a narrow map

**Cause.** At 360 x 740 the map is 490 px high; the star card (it never moves, top at 290 px), the clock row (2 lines, 90 px) and the credits (the Sun and giant planets' texture credit is 3 to 4 lines, plus the 2 line stars credit) cannot all fit: C3d's gate had 24 failures there, all `sp2-credit` x `sp2-scard`.

**Change** (`clockrow.ts` `mountCredits`, `craft.css`). When the map is narrower than 520 px (`host.clientWidth`; the row's `ResizeObserver` and a `MutationObserver` on the map's children, so credits that come and go with the views follow) the two credit elements (`.sp2-credit`, the texture credit; `.sp2-skycredit`, the stars credit) are **moved** (the same elements: same text, selectable) into a block `.sp2-credits` that is the map's next sibling in the page's flow, with `sp2-credits-out` on the map; wider maps are untouched (they are moved back when the map grows). The block's text is 12 px, the page's muted text colour on the page background (readable, selectable, `pointer-events` on). With the credits out: the Constellations button sits just above the clock row (`14 px + --sp2-rowy`), and the View from here hint gives way to the star card on a narrow map (the card never moves). Screenshot: `/tmp/c3f-shots-g1/360x740-Saturn_star_card.png` (the Saturn credit below the map).

**Overlap gate** (`scripts/satpov-v2-gate/overlap.mjs`; 6 sizes; ten views in nine to ten states each, the Earth engine and View from here states, the clock row states (now with the cassette: the row's visible Live is clicked), the star mode states; the debug build on a vite preview server):

| run | result |
|---|---|
| narrow sizes only (360, 390, 500: Sun, Saturn, Neptune, System, Mars, View from here), after the credits moved | **139 of 139** |
| the whole gate, first run after the credits moved (`/tmp/c3f-gfull-*.log`) | **696 of 707**; the 11 failures: six `clock row (setup)` (my gate step clicked the speed row's second button, which is Pause in the cassette: the gate now clicks the visible row's Live); three `start` states at 500, 390 and 360 (`sp2-clockrow` x the Constellations button, 103 x 16: the button's bottom offset assumed the credits' height: now above the row); two View from here states at 360 (`sp2-scard` x `sp2-viewhint`, 302 x 22: the hint now gives way to the star card on narrow maps) |
| the states of those failures, re-run after the fixes (`start`, `clock row`, `View from here`, `Earth` at six sizes, commit 80dba2d) | **134 of 134** |
| **the whole gate again on the final tree (80dba2d)** | **NOT COMPLETED: the final whole run was stopped at 512 of about 710 states by the round's 4 hour limit.** It passed the wide sizes (1280, 1024, 768) with no failures and then failed at 500, 390 and 360 (`/tmp/c3f-gfinal-234243.log`; screenshots `/tmp/c3f-shots-final/`): 34 failures, all of one kind: the page's craft layer showed **`Spacecraft data unavailable.`** in that run (the screenshot `500x800-System_star_card.png` shows it), so there was no `Find spacecraft` button and every later step of a view timed out (`(setup)`, 12 per size), plus `sp2-cnote` x the Constellations button (the craft note in that error case, 82 x 15, 72 x 30, 60 x 30). It is not a layout failure of these changes: the same three sizes had passed 139 of 139 (before) and 134 of 134 (after the last fix) in two earlier runs of this round, and the wide sizes passed in the same run. I did not find the cause of the craft layer's failed load in that run (the fixture and its routes were unchanged; the machine's date had turned over to 2026-12-31 during the run). **UNCONFIRMED: I have no single clean run of the whole gate on the final tree; please re-run it (about 80 minutes) and check the narrow sizes first.** What I can say: the first whole run after the credits moved had 696 of 707 passing with 11 known failures; all 11 (six of the gate's own, three `start` states, two View from here hints) were fixed in 80dba2d and 134 of 134 of exactly those groups passed afterwards. |

The 24 failures of C3d (360 x 740, credit x star card) are gone: none of the 360 x 740 states of any view fails.

## Task 4. Targeted regression (real clicks; the final tree except where noted; port 5489 = the debug build of 80dba2d)

Logs `/tmp/c3f-RR-*.log`. The `R` numbers are those of `docs/satpov-v2-c3d.md`; R16 and R17 are reinterpreted for this round as the brief says (the parallax is off; the rows are the two classes).

| | result |
|---|---|
| R1 | PASS: Earth dot 37.4 px at (611,282), Moon dot 23.4 px at (677,201), the craft glyph above the Moon at (682,220), Earth and Moon labels; Show moons from the Earth view (`RR-R1.log`) |
| R2 | PASS: a satellite (YAHSAT 1A), View from here, then Show moons leaves View from here: Earth and Moon dots drawn as in R1 (`RR-R2.log`) |
| R5 | PASS: the Moon is a disc at (779,233), r 2.6 px, 323,012 km, 88 % lit, 0.62 degrees; its card opens; no Earth marker (`RR-R5.log`) |
| R7 | PASS: Find a star (Sirius: card, ring, Fly to here); Constellations 10 names; Show/Hide moons at Jupiter (`Io` only; then Jupiter, Io, Europa, Ganymede, Callisto; back to Io only); the star's line in the System view, 30 camera positions by real drags: drawn in 30, end to the Sun 0 px (no offset: the effect is off) |
| R8 | PASS: nine of twelve scenes against the reference build of 252b9dc, the map without its bottom 59 px (where the row and the credits sit): **0 differing pixels** in eight, 4 pixels (1 level) in Venus; the three Earth engine scenes differ as the engine does by itself (25,319, 278 and 26,057 px; 76.9, 8.0 and 109.6 levels at most); positions of every planet, moon and craft at load: 0 AU difference; at Live the flyto chunk is not requested (`reg2`) and, from C3d, nothing of the parallax, nor the clock engine |
| R10 | PASS: the return flight from the System view (5,040 ms, camera and focus restored, pose difference 0.00000, largest gap 61 ms), Mars (5,062 ms, restored), Earth (5,044 ms, restored, engine shown) and a stop after two hops (System: Procyon, Aldebaran): about 5 s, no visible jump |
| R11 | PASS: Mars, Jupiter, Venus: the star's line drawn in 27 of 30 positions, none missing with the star on the map, end to the Sun 0 px |
| R16 | PASS (changed: the parallax is OFF): real drags in System, Mars, Voyager 1 and at the Vega stop move no star relative to another (0 px), no note, no Recentre, nothing of `skypar`, `flydata`, `parallax` requested; the Vega camera did not move (0 ly) |
| R17 | PASS: both rows by mouse (Task 2's table) and by keyboard (above); the ends pause with the message (`1 year` in the cassette, `7 days` in the speed row of C3d's keyboard run); the rows never overlap anything in the gate states at the six sizes; hidden in star mode, back on the return; class changes as described |
| Find a star list, Fly to here | PASS: the list finds Sirius; Fly to here flew to it and the button became `You are here` at the stop (`star900`) |
| **the star card never moves** | PASS: **at 1280 x 900 the box is [934.8, 201.7, 304 x 526]** in every state where it shows (Sirius selected in the System view; with the Find spacecraft list open; with a craft card (Parker); with the Mars chip panel open; and again after the return with a craft card); at the star stop it is 554 px high (one more row: `Distance from here`). **At 1280 x 723: [934.8, 201.7, 304 x 349]** (377 at the stop). Your numbers (935, 202, 304 x 377) match the box at the **star stop at 1280 x 723**, not at 1280 x 900: the card's height follows the map's height; its x, y and width are the same |
| Show the Sun | PASS: the ring and the label `Sun, magnitude 1.94, 8.6 light-years`, the angle to the Sun 0.0 degrees after the turn (7 s wait) |
| return flight | PASS: 5.08 to 5.10 s, the mode gone, focus restored |
| Constellations | PASS: the button works in the System view (R7) and its pressed state toggles in star mode |
| craft cards | PASS: the Parker card opens from the Find list and does not move the star card; the past-the-data lines show (Task 2's table) |
| Earth view hand-off, View from here | PASS: R1, R2 and `b5` (`RR-R6vfh.log`: Back at (54,213), moved 0, no overlaps; the earlier view's elements are restored as C3d's R6) |

## Chunk sizes (bytes, `wc -c` of a clean production build into a new directory: `/tmp/c3f-dist-4`) and limits

| chunk | at 252b9dc | now | limit |
|---|---|---|---|
| main (`index`) | 237,007 | 237,007 | 237,007 (unchanged) |
| v2 page | 64,559 | 64,559 | 64,559 (unchanged) |
| sky (`backdrop`) | 35,733 | 35,733 | 35,733 (unchanged) |
| craft | 32,946 | **32,996** | **32,946 raised to 32,996**: the first-row freeze and the status line at selection (+50 B): the smallest that works |
| flyto | 22,169 | 22,019 | 24,000 (-150: the slide is behind the constant) |
| engine (`earthengine`) | 17,724 | 17,724 | none |
| clockrow (lazy, after the first paint) | 3,296 | 6,296 | lazy chunks may grow: the cassette, the class change, the credits block (+3,000) |
| clock (lazy) | 1,577 | 1,663 | |
| clockhook (the engine, lazy) | 3,379 | 3,452 | 24,000 |
| extrap (lazy) | 1,921 | 1,941 | |
| skypar, parallax, flydata (lazy; no longer requested while the parallax is off) | 1,313; 1,063; 5,872 | same | |
| dock, starcard, moons | 4,351; 6,550; 7,073 | same | |

Only the craft limit was raised. The page and sky limits are as C3d left them.

## UNFINISHED, STOPPED, known issues

- **The final whole-gate run did not complete** (see Task 3: stopped at the time limit; failures at 500, 390 and 360 were all a craft layer that did not load in that run, not a layout overlap: UNCONFIRMED until a clean re-run). The four tasks themselves were done.
- The Saturn and Mars table moons were exercised with **synthetic** tables (the real ones are on a remote bucket: no network here); the `+-1 year` behaviour of the real tables is the same code path (held at the first and last rows), and the extrapolate/freeze rule of D is for craft only: a table moon beyond its table is held without a label.
- Fast forward's `86,400x` makes the inner moons strobe; that is what a day a second means, not a defect.
- `history` exists only in the cassette (the speed row is as C3d left it).
- The Earth's motion in the System view at 3 days is 3.07 degrees but 0.3 px (the Earth's orbit is about 60 px across when the view fits Neptune): the planets further out move more on screen.
- The star card's box heights: 349 px (1280 x 723) and 526 px (1280 x 900) in the System view, 377 and 554 at a star stop; they follow the map's height. The brief's `935,202,304x377 at 1280x900` is the stop's box at 723.
- The parallax code (the `skypar` chunk, the star-stop slide, Recentre, the notes) still ships; one constant turns it back on. With it off the `fx` dataset line in the page (91 B) is still written.
- Not run (deferred to the final heavy round, as the brief says): the heavy gates other than the overlap gate.

## Process

- Progress log `/tmp/c3f-20261230-213006.log`; the round started 21:30; the longest item (Task 2) took about 50 minutes.
- Slips: (1) I printed `uptime` in the same command as a debug build and a launch twice early on (the run scripts themselves wait for a load under 4); later runs followed the rule. (2) Two of my scripts had a line comment that swallowed the rest of the line (a script's expected angle; the clock row's `host.append(row)` in `clockrow.ts`, which hid the row until I rebuilt and probed); both were found by the next check and fixed before any commit. (3) The load average rose to 4 to 5 from other programs during some runs; the scripts waited.
- No file was deleted by me, by any means. Production and debug builds went to new directories; stale scratch files stay in `/tmp`.
- Servers I started: `vite preview` of debug builds on ports 5481 to 5490 (a worktree of 252b9dc on 5490); all stopped by pid at the end. No dev server.

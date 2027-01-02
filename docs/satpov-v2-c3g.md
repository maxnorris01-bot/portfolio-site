# SatPOV v2, round C3g

Branch `feat/satpov-v2-sky-orbits`, from 3205ee7 (the C3f notes). Hidden page `/satpov-v2` (`VITE_SHOW_SATPOV_V2=true`). Nothing was pushed or merged. The user's decision (final): "remove the time controls from solar system view and only have them for earth; if we are viewing earth and have a time offset, everything should go back to the live time once we navigate away from earth." Screenshots `/tmp/c3g-*.png`, logs `/tmp/c3g-*.log`. I report numbers; the look is yours to judge.

## What was lost, and what I used instead (read this first)

The system's `/tmp` cleaner ran at 00:00 on 2026-12-31 and removed everything older than three days that my earlier rounds' scripts depended on: **`/tmp/craft` and `/tmp/craft2` (the craft fixture: a curl of the live bucket: a manifest and 14 tables), `/tmp/glow-o7.jpg` (the sky's glow atlas mock) and `/tmp/d1/tle.json` (the geostationary satellite's TLE)**. There is no network here, so the live bucket cannot be fetched again. This most likely explains C3f's unfinished final gate run: the page showed "Spacecraft data unavailable." from the first narrow size on, consistent with the fixture having vanished around midnight, not with a layout failure (see "C3f's unfinished gate run" below; the exact moment is unconfirmed). For this round I regenerated:
- **a synthetic craft fixture** (`/tmp/c3g-mkcraft.mjs` writes `/tmp/c3g-craft-1`): the same 14 craft (names, slugs, classes, homes), real CRFT v1 binary tables, **circular orbits around now (from 20 days back to 20 days ahead)**, and a manifest saying so (entries are marked synthetic; Horizons data terms stay marked "unconfirmed"). Positions are not mission data, so any craft position or screenshot in this round differs from earlier rounds, and **the craft tables here end 20 days after now, so the extrapolate/freeze labels (D) cannot be reached inside the +-7 day range in this fixture**: their code is untouched and was checked in C3d and C3f with the real tables;
- a placeholder glow atlas (512 x 384, dark) and the TLE file (same content as before).
The craft glyph, the craft lists and the craft cards were therefore exercised on the synthetic fixture.

Serving: as in C3f, a debug build (DEV hooks kept) served by `vite preview` on free ports (5501, a reference worktree of 3205ee7 on 5510); no dev server was started; stopped by pid at the end.

## Summary

| task | commit | state |
|---|---|---|
| 1 time controls only at Earth scale | b042699 | done |
| 2 back to live when leaving Earth scale | b042699 | done (all routes below) |
| 3 tests | b042699 | done |
| 4 targeted regression and the reduced gate | | see the tables |

## Task 1. The time controls only at Earth scale

**Rule** (`rowlogic.ts`, one function): `earthScale(body, starMode)` is true for the Earth view, View from here, the Moon and what orbits them (the focused body, or the one being flown to, is `Earth` or `Moon`: View from here, a satellite of the Earth view and a craft of the Moon such as LRO all have that body) and false in star mode. Everywhere else (System, Sun, the planets, a planet's moons, an outer craft that is a free camera: Voyager 1 and 2, New Horizons, Parker, Solar Orbiter, Europa Clipper, JWST; a planet's orbiters such as Juno and MRO have their planet as body) **there is no clock row and no time readout at all, and the world runs on real time**.

**Removed** (code edited out; no file deleted): the cassette (Rewind, Fast forward at 86,400x), the year range (`YEAR_RANGE`, `setRange`, `span`, `setRateOnly`, the `-1 y`/`+1 y` ticks, the year end messages), the class change clamp and its message `Time moved back into the 7-day range for this view.`, the row classes (`rowClassOf`, `classChange`, `RANGE_MS`), the cassette's buttons, CSS and tests of removed behaviour. **Kept:** the speed row exactly as it was (Pause, Live, 1x, 5x, 10x, 50x, the scrubber of 7 days each way, ticks `-7 d`, `now`, `+7 d`, the `prediction` and `history` labels over the scrubber's top edge, the end-of-range message), the readout (the page's caption, one element, inside the row), and the craft layer's extrapolated and frozen labels (`extrap.ts`, `craft.ts`: a craft past its table end, and the `Position frozen at the first data` line before its table's start: both reachable inside +-7 days with real tables, e.g. MRO whose table ends 2027-01-04). The `history` label is now shown at Earth scale (it was in the cassette only in C3f; your list says to keep "prediction/history").

**How it hides** (`clockrow.ts`): the row stays mounted (its chunk loads as before, 400 ms after mount) and is `hidden` unless `earthScale(...)`; a `MutationObserver` on the map's `data-fx` (the page writes the focused body or the one being flown to) and `class` (star mode's `sp2-fly`) runs as a microtask, before the next paint, so the row is gone in the same frame the view changes (a flight to another body starts the change). The credits block and the other row machinery are untouched.

## Task 2. Back to live when leaving Earth scale

`transition(from, to)` (`rowlogic.ts`, tested): `keep` between two Earth-scale views, `reset` when leaving Earth scale, `none` otherwise. On `reset` the row calls the engine's `live()`: **offset 0, 1x, not paused, the scrubber at now, the world rebuilt at real time at once** (the engine's `goLive` and a full `apply`; the imagery day follows the real UTC day again through the existing day event). Entering Earth scale from elsewhere needs nothing: the clock is live there already, by the rule.

**Real mouse checks** (`/tmp/c3g-t1.mjs`, `c3g-t1c.mjs`, `c3g-t1f.mjs`; logs `/tmp/c3g-t1-b.log`, `-t1c.log`, `-t1f.log`; debug build; the clock read through the DEV hook, in seconds from real now):

| route | result |
|---|---|
| System view at load | no row, no readout (`.sp2-time` visible: 0) |
| Earth view | row `Pause`, `Live*`, `1x`, `5x`, `10x`, `50x`; ticks `-7 d`, `now`, `+7 d`; readout `Positions at 2026-12-31 17:32 UTC` |
| (a) Earth, +3 days by the scrubber | readout `Positions at 2027-01-03 19:07 UTC` (clock +264,902 s = 3.07 days), label `prediction` |
| (a) the Mars tab (right after the click: the flight has started) | **row gone, readout gone** (`.sp2-time` visible: 0); clock offset 0, rate 1, not paused, live; the world's time -0.5 s from now; **Mars's position differs from a fresh page load's by 1.08e-6 AU** (both seconds apart: the real-time position) |
| (a) in the Mars view | no row; clock live (world time follows real time) |
| (a) the Earth tab again | row back, `Live*` marked, readout `Positions at 2026-12-31 17:32 UTC`, clock offset 0 (starts live) |
| (b) Earth +3 d -> View from here | offset **kept**: +264,902.4 s before, +264,902.3 s after; row visible, rate 1, not paused; label `prediction` |
| (c) Earth +3 d -> Find spacecraft -> Voyager 1 -> Navigate here | the flight starts about 1 s after the click (the Earth engine hands over first): **at that moment the row disappears and the clock is live** (offset 0, rate 1, live); in the Voyager view and on arrival: no row, clock live (`data-fx` `\|172.666`); screenshot `/tmp/c3g-t1c-voyager.png` |
| (f) Earth +3 d -> Find spacecraft -> Lunar Reconnaissance Orbiter (an Earth-scale craft: body Moon) -> Navigate here | focus `Moon` on arrival; the row stays; **offset kept** (+264,902.4 s before, during and 12 s after) |
| (d) Earth +3 d -> Find a star (Sirius) -> Fly to here | in star mode: the row hidden; **the clock is live at once** (offset 0, rate 1); after Show the Sun and the return flight: the Earth view, row back, `Live*`, readout `Positions at 2026-12-31 17:34 UTC`, the clock live |
| (e) Earth, paused at -2 days (clock -176,602 s, `Pause*` marked) -> the System tab | row gone; **not paused**: rate 1, live, the world's time -0.5 s from now (the world moved from the -2 day place: Earth displaced 3.57e-2 AU); 10 s later the clock is still live, offset 0 |
| the browser back button | **the page adds no history entry per view**: `history.length` was 2 at load and 2 after all of the above, so there is no back-button route between views to test |
| console | the full route run printed one `404 (Not Found)` for a resource (not the clock); a separate run of the Voyager and LRO routes with a 404 logger printed none |

`tests/sp2earthonly.test.ts` holds the route table (17 routes) and the keep/reset rule in pure logic; `tests/sp2clockrow.test.ts` and `tests/sp2clock.test.ts` were updated; `tests/sp2cassette.test.ts` (a file this branch added) now tests the rule: no cassette word is left in code, the range is 7 days, no row outside Earth scale.

## Task 3. Tests

`npm test`: **1,089 pass, 0 fail** (VITE_SHOW_RELOCATE unset); tsc and lint clean. Existing test files edited: `tests/sp2clock.test.ts`, `tests/sp2clockrow.test.ts`, `tests/sp2cassette.test.ts` (rewritten as said), all allowed; `tests/sp2parallax.test.ts` not touched this round; the new file is `tests/sp2earthonly.test.ts`.

## Task 4. Targeted regression (real clicks; the final tree; the debug build of b042699 on port 5501; the craft fixture is the synthetic one)

Logs `/tmp/c3g-RR-*.log`. The `R` numbers are those of `docs/satpov-v2-c3d.md` (R16 and R17 as reinterpreted in C3f).

| | result |
|---|---|
| R1 | PASS: Earth dot 37.4 px at (611,282), Moon dot 23.4 px at (677,201), the craft glyph above the Moon **lifted off its dot** (the LRO+CAPSTONE glyph at (678,182), 19 px above the Moon dot: the synthetic LRO and CAPSTONE orbits differ from the lost real-data fixture's, whose glyph was at (682,220)); Earth and Moon labels; Show moons from the Earth view (`RR-R1.log`) |
| R2 | PASS: a satellite (YAHSAT 1A), View from here, Show moons leaves View from here: the Earth and Moon dots drawn as in R1 (`RR-R2.log`) |
| R5 | PASS: the Moon is a disc at (779,233), r 2.6 px, 323,012 km, 88 % lit, 0.62 degrees; its card opens; no Earth marker (`RR-R5.log`) |
| R7 | PASS: Find a star (Sirius: card, ring, Fly to here); Constellations 10 names; Show/Hide moons at Jupiter (`Io` only; then Jupiter, Io, Europa, Ganymede, Callisto; back to `Io` only); Navigate here on MRO: focus Mars, aim `mro`, 3.61 radii; the star's line in the System view, 30 positions by real drags: drawn in 30, end to the Sun 0 px |
| R8 | PASS for the map: against a reference build of 3205ee7, **the top 300 px of the map is identical in all nine non-Earth scenes (0 differing pixels)**; the whole map differs by 7,360 to 43,207 pixels because the clock row, its readout and the credits sit at the bottom of the map in the reference (the Constellations button, the credit lines and the readout moved down: the row is gone outside Earth scale, by design); the three Earth engine scenes differ as the engine does by itself (54,248, 42 and 54,744 px in the top 300 px); positions of every planet, moon and craft at load: 0 AU difference; at Live the flyto chunk is not requested and nothing of the parallax is |
| R10 | PASS: the return flight from the System view (5,018 ms, camera and focus restored, pose difference 0.00000, largest gap 67 ms), Mars (5,037 ms, restored), Earth (5,052 ms, restored, the engine shown) and a stop after two hops: about 5 s, no visible jump |
| R11 | PASS: Mars, Jupiter, Venus: the star's line drawn in 27 of 30 positions, none missing with the star on the map, end to the Sun 0 px |
| R16 | PASS (the parallax is off): real drags in System, Mars, Voyager 1 and at the Vega stop: no star moves relative to another (0 px), no note, no Recentre, nothing of `skypar`, `flydata`, `parallax` requested; the Vega camera did not move (0 ly); the System drag is rotation only |
| R17 | PASS: the speed row at Earth scale by mouse; **the Earth view at 50x (real click): 301 simulated s in 6.0 real s = 50.1x**, rate 50, `50x` marked, the readout advanced, 0.13 ms of JS per frame, no errors (`RR-speed50.log`, screenshot `/tmp/c3g-speed50.png`); the keyboard run of C3d/C3f's rows was not repeated (the speed row's code is unchanged) |
| the new rule | PASS (Task 2 table): no row outside Earth scale; the clock back to live on every route that leaves it; the offset kept between Earth-scale views |
| Find a star list, Fly to here | PASS: the list finds Sirius; Fly to here flew there and the button became `You are here` at the stop |
| **the star card's box** | PASS: never moves: **at 1280 x 900 it is [934.8, 201.7, 304 x 554]** in every state (Sirius in the System view; with the Find spacecraft list open; with a craft card; with the Mars chip panel open; at the star stop; after the return with a craft card); **at 1280 x 723 it is [934.8, 201.7, 304 x 377]**, also in every state, the stop included. (C3f's boxes were 526 and 349 at 900 and 723: the System view has no row now, so its height cap no longer reserves for one; your 304 x 377 is the 723 value.) |
| Show the Sun | PASS: the ring and the label `Sun, magnitude 1.94, 8.6 light-years`, the angle to the Sun 0.0 degrees after the turn |
| return flight | PASS: 5.07 s, the mode gone, focus restored |
| Constellations | PASS in the System view (R7) and its pressed state in star mode |
| craft cards | PASS: the Parker card opens from the Find list and does not move the star card |
| Earth view hand-off, View from here | PASS: R1, R2 and `b5` (`RR-R6vfh.log`: Back at (54,213), moved 0, no overlaps; the earlier view's elements restored as before) |
| the 500 px layout | PASS: the reduced gate below (credits below the map, no overlaps, the row fits in the Earth view) |

**The reduced overlap gate** (`scripts/satpov-v2-gate/overlap.mjs`, widths 500, 390 and 360 only, the Earth view and the System view only: `--only "Earth,System"`, `/tmp/c3g-gred-*.log`): **67 of 67 states passed**, no failures (screenshots `/tmp/c3g-shots-red/`). The gate's `clock row` step was changed for this round to the Earth view (System has none: its state asserts that); the full gate was not run (it is the first item of the next round).

## C3f's unfinished gate run: the cause

C3f's final whole-gate run stopped with failures from 500 px on, all with the page showing "Spacecraft data unavailable." The craft layer's request for its manifest is answered by the gate's `craft-on.mjs` preload from `CRAFT_DIR` (`/tmp/craft2`); a missing file is answered 404, which the page shows as that message. **`/tmp/craft2` was emptied by the system's `/tmp` cleaner around midnight on 2026-12-31 (the directory's modification time is 00:00; its `tables` folder is empty and the manifest is gone), during or just before that run** (it began at 23:42; the failures start at the 500 px size, which loaded its page last). I cannot pin the exact moment (the 768 px size should have loaded after 00:00 by my reckoning and passed): that part is UNCONFIRMED. What is certain: the fixture directory was empty when I looked, `craft-on.mjs` answers a missing file with a 404, and the page's message for a failed craft request is exactly that text. So those 34 failures are, most likely, not layout failures. With the synthetic fixture the same narrow sizes pass in this round's reduced gate (67 of 67; Earth and System), and C3f's earlier narrow runs passed 139 of 139 and 134 of 134 with the real fixture. In this round the page showed "Spacecraft data unavailable" **never** while the synthetic fixture was served (the gate log has no such message); it showed it in C3f's last run, once the fixture files had gone.

## Chunk sizes (bytes, `wc -c` of a clean production build into a new directory: `/tmp/c3g-dist-1`)

| chunk | at 3205ee7 | now | limit |
|---|---|---|---|
| main (`index`) | 237,007 | 237,007 | 237,007 (unchanged) |
| v2 page | 64,559 | 64,559 | 64,559 (unchanged) |
| sky (`backdrop`) | 35,733 | 35,733 | 35,733 (unchanged) |
| craft | 32,996 | 32,996 | 32,996 (unchanged; the extrapolate/freeze and first-row code stays: reachable at Earth scale with real tables) |
| flyto | 22,019 | 22,019 | 24,000 |
| engine (`earthengine`) | 17,724 | 17,724 | none |
| clockrow (lazy) | 6,296 | **4,391** | lazy |
| clock (lazy) | 1,663 | **1,577** | lazy |
| clockhook (the engine, lazy) | 3,452 | **3,379** | 24,000 |
| extrap, skypar, parallax, flydata, starcard, dock, moons | unchanged | unchanged | |

No limit was raised or lowered.

## UNFINISHED, STOPPED, known issues

- **The full overlap gate was not run** (the brief: the next round's first item). The reduced one passed 67 of 67.
- **The craft fixture is synthetic** (the original was lost: see the first section): craft positions differ from earlier rounds, and the extrapolated/frozen labels (D) are not reachable in +-7 days with it (its tables end 20 days after now); they were last checked with the real tables in C3d and C3f and their code is untouched here.
- The route list had one more route in the brief, "the browser back button if the page uses history for views": the page adds no history entry per view (`history.length` 2 before and after), so there is none to test.
- Leaving Earth scale by a flight to another view resets the clock when the flight starts (not at arrival), for a flight from the Earth engine view about a second after the click (the engine hands over first): the clock is live from then on.
- A 404 was logged once in one full route run (`c3g-t1-b.log`: a resource other than the clock, not identified; the other runs logged none).
- The `history` label now shows at Earth scale too (new in the speed row).

## Process

- Progress log `/tmp/c3g-20261231-092745.log`; the round ran from 09:27; the longest item (the regression batch) took about 30 minutes.
- Slips: none found against the rules. The system's `/tmp` cleaner removed my earlier scratch fixtures (not me); I regenerated them as new files (a new craft fixture directory, a placeholder glow atlas, the TLE file).
- No file was deleted by me, by any means: code was removed by editing; no source or test file was deleted. Debug and production builds went to new directories.
- Servers I started: `vite preview` on 5501 (the build under test) and 5510 (a reference worktree of 3205ee7); both stopped by pid at the end. No dev server.

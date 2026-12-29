# SatPOV v2, round C3c: no overlaps, the star card, and the clock

Branch `feat/satpov-v2-sky-orbits`, from 50e9ee4 (C3b4 notes; origin/main merged, 380e296 an ancestor). Nothing pushed, nothing merged. Part U (interface) first, then part C (clock). Numbers are from headless Chromium with software WebGL; fixtures: the glow atlas `/tmp/glow-o7.jpg`, the synthetic craft tables `/tmp/craft2`, the stations fixture `tests/fixtures/objects-stations-2026-10-10.json`. Screenshots are under `/tmp/c3c`; the look is Max's to judge.

# PART C, task 1: inventory of everything that reads the time

Method: `grep` of `src/satpov2` for `Date.now()`, `new Date(`, `performance.now()` and for every use of `time`, `world.time`, `computeFocusWorld`, `computeWorld`, `computeSatellites`, plus the C3 Part 2 investigation (docs/satpov-v2-c3.md), re-read against the code at 50e9ee4. The world is built once from one `Date` (`SatpovV2Page.tsx` -> `clockFrom(location.search)` in `world.ts:131-134`: `?t=<ISO>` or real now at mount, `mount.ts:23`), and `mount.ts:24` calls `computeFocusWorld(time)`.

## A. What is built from the load instant (and must follow a clock)

| # | where | what is built from the instant | follows the clock? |
|---|---|---|---|
| 1 | `world.ts:120-127` `computeWorld(time)` | every planet's position (`helio`) and its orbit loop: `ORBIT_VERTICES` points over one period starting AT `time` (`world.ts:124`) | yes: positions each frame; the loop is built around the instant and is rebuilt when the clock leaves the drawn part |
| 2 | `world.ts:111-117` `computeFocusWorld` | planet orientation (`orientationOf(name, time)`), the planet's `track` (the dense-near-the-planet closed loop, `world.ts:97-109`), `trackU`, `satellites` (Galilean moons: `computeSatellites`, `world.ts:51-60`, vertices around `time`), the Moon (`moonPos(time)`, `orientationOf('Moon', time)`) | yes |
| 3 | `mount.ts:56-57` | the caption "Positions at YYYY-MM-DD HH:MM UTC", written once from `time` | yes (shows the clock's time) |
| 4 | `mount.ts:79` -> `moonglobe.ts:56-72` | moon globes take `time` and `t0 = d.time.getTime()`; `moonglobe` has `setClock(ms)` (used by the gates) | yes |
| 5 | `mount.ts:114` -> `earthhandoff.ts:36-37,113` | `axesAt(time)` (Earth's axes for the engine) and `engine.setClock({ kind: 'frozen', atMs: time.getTime() })` | yes (engine clock set from our clock) |
| 6 | `bodies.ts:118-149` | `engineEarth(world.time, sunDir)`: Earth's look (axes at the instant, the Sun direction for lighting) | yes |
| 7 | `mount.ts:170` `readHost` -> `moons.ts:58-82` | table moons (Mars, Saturn, Uranus, Neptune): read once per host at `time.getTime()`, offsets by `hermite()` inside the table window, absent outside | yes (query at the clock's time) |
| 8 | `craft.ts:61` (`world.time`, `ms`), `craft.ts:82` | each craft's position at `ms` from its table, orbit paths and trails built around it, the "Data until" row | yes |
| 9 | `mount.ts:489` -> `topnav.ts` (`time`) | the chip panels' texts (positions as of the time) | yes |
| 10 | `sun.ts:19` | Carrington longitude of the Sun's disc for a time in ms | yes (read for the clock) |
| 11 | `earthsat.ts:103,175,195` | SGP4 `state(t)` for the selected satellite at `engine.simTimeMs()`; its orbit path (`t - period/2 ... t + period/2`, `earthsat.ts:175`) is rebuilt every 400 ms (`:195`) | yes: already driven by the engine's clock |
| 12 | `earthsat.ts:128` | View from here: `engine.setClock({ kind: 'scrub', speed: 1, anchorSimMs: e.simTimeMs(), anchorRealMs: Date.now() })` | yes: the anchor becomes the clock's time and rate |

The seven modules that keep derived copies of the instant: `craft.ts` (`world.time`, `ms`, tables read), `moons.ts` (tables read so far), `moonglobe.ts` (`t0`), `earthhandoff.ts` (`axes`), `bodies.ts` (`engineEarth(world.time)`), `topnav.ts` (`time`), `tails.ts`/`frames.ts`/`labels.ts` (through `world.planets[i].pos`, shared by reference: about 43 references in 8 files).

## B. The direct reads of real "now" and what each becomes

| where | read | decision |
|---|---|---|
| `craft.ts:82` | `Date.parse(ref.coverage_end) < Date.now()`: a table that ended before real now is skipped at load | stays on REAL now: it decides whether a data table is stale at all (data freshness), not where a craft is. The clock decides positions; a table that ended before real now has nothing to show for any clock time. |
| `earthsat.ts:71-76` | `setToday(engine, new Date(), clouds)`: the imagery day is real today | stays on REAL now in C3c (no imagery date this round: C3d adds it); justified: the imagery is "latest available", not the simulated day |
| `earthsat.ts:128` | `anchorRealMs: Date.now()` | becomes the clock (the engine's scrub clock is anchored to the clock's time and rate) |
| `earthsat.ts:195`, `earthhandoff.ts:114-177`, `skytools.ts:269-271`, `mount.ts:25` | `performance.now()` | all are durations, frame throttles or animation timers, not dates: stay |
| `flyto.ts` | `performance.now()` | animation timers: stay (the star mode never reads a date) |
| `world.ts:134` `clockFrom` | `now()` at mount when no `?t=` | becomes the clock's initial time (real now at load, or `?t=`) |
| `SatpovV2Page.tsx` | creates the `Date` | becomes the clock's creation |
| TLE age (`earthsat.ts`, the catalogue's epoch) | not read today | n/a; the age against the clock is reported in task 3 |

`backdrop.ts:24` (`new Date('2000-01-01T12:00:00Z')`) is the J2000 constant of the star frame: a constant, not a clock.

## C. Star mode and Sun direction
`flyto.ts` draws stars from direction/distance catalogues: time-independent (no proper motion in the data), and in the star mode the world is not drawn. Its Sun direction ("Show the Sun", the Sun's ring) is the origin of the star frame: time-independent. The clock keeps its time and rate while the mode runs; the world on the return shows the clock's current time (task 3 checks it).

## D. Existing facts the design relies on
Planets/Sun/Moon/orientations: astronomy-engine, any date. Jupiter's moons: ephemeris, any date. Table moons and craft tables: a window (`hermite()` returns null outside, and `craft.ts:82` skips a table whose end is before real now). SGP4: no hard end, accuracy falls with the days from the TLE epoch.


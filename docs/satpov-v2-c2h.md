# SatPOV v2 C2h: craft of a landed body, Navigate here on a craft, one clear for every navigation

Method: headless Chromium, real clicks, craft fixture on. The sandbox has no network and the saved manifest (`/tmp/craft`) has only Juno, MRO and BepiColombo as craft of a body, so `/tmp/craft2` adds four SYNTHETIC craft with synthetic Kepler tables (ExoMars TGO and Mars Express at Mars, a circular and an elliptical lunar orbiter at the Moon): the numbers for those four are for stand-ins, not real orbits. Time `?t=2026-12-26T20:00:00Z`. "Before" is the unchanged head `b2f31c9`. Scripts and screenshots: `/tmp/c2h/`. The Moon has no chip, so the Moon landings of check B use the dev hook `focusOn('Moon')` (everything else is real clicks). You judge the look.

## Task 1: cause (report 1)
`craft.ts` `visible(focused)` draws a craft when `c.chip === focused`, or it is selected, or a flight is running and the craft is `centred` (orbits a body). `chipOf()` (crafttable.ts) counts a Moon orbiter on the **Earth** chip ("A16 (Q3): a Moon orbiter counts on the Earth chip"). During the flight to the Moon the `lastFl && c.centred` clause shows it; once landed the focus is `Moon`, `'Earth' !== 'Moon'`, the clause is gone, and the craft vanish. Mars works because its craft's chip is `Mars` = the focus. The same mismatch cleared a selected lunar craft on landing (`selected.chip !== focused` in `draw()`).
Fix: match the focus to the body the craft orbits too: `c.chip === focused || c.planet === focused` (and the same test in the selection rule). The system view is unchanged (no focus).
Check B (after landing with a real chip click + Navigate here; Moon by hook), craft in the data against craft drawn with a name:

| Host | In the data | Drawn with names before | Drawn with names after | Note |
|---|---|---|---|---|
| Mercury | 1 (BepiColombo) | 1 | 1 | |
| Mars | 3 (MRO, TGO, Mars Express) | 3 | 3 | |
| Jupiter | 1 (Juno) | 0 | 0 | Juno is 5.3 million km out, 1,497 px below the view: not on screen, in either version |
| Moon | 2 (synthetic LRO, CAPSTONE) | 0 (2 during the flight) | 1 (LRO) | CAPSTONE (7,409 km from the Moon's centre) is 1,473 px below the view |

Screenshots `/tmp/c2h/{before,after}-r1-<host>.png`.

## Task 2: Navigate here on a craft of a body
Before (real clicks): from the Mars focus, MRO selected, Navigate here: the chip became System, focus null (a free camera at a distance far out, as in the report), MRO at the centre (612, 283 in the page's 1224x566 canvas, whose centre is (611, 282)). From System the same.
After: `FocusState` has an optional `aim` (the craft's slug); the focus looks at the craft (`fcentre`), orbiting it; `focusOn(name, aim)` is the one flight (lockPlan, flightMs, focusPose, landOf, as for a chip). From another view the distance is the host's landing distance (3.606 radii, the same as a chip navigation to Mars, Jupiter, the Moon); from the same body the distance, azimuth and elevation are kept and only the centre moves. A craft that orbits nothing (Voyagers) keeps the free-camera flight. The craft's orbit and card stay (the selection is kept by the `keep` slug in the navigation event). Craft position goes through the new `posOf` of the craft layer, so the focus follows the craft as it moves.

Check C (real clicks; the page reads the dev hooks only to report): offset of the craft from the canvas centre, distance in radii of the look-at point (before / after), chip:

| Start view | Craft | Chip after | Focus after | Distance | Craft offset from centre | Card / orbit / selected |
|---|---|---|---|---|---|---|
| Mars | MRO | Mars | Mars, aim MRO | 3.606 then 3.606 (0.0%) | 1.4 px (the canvas centre is 1 px off the page's) | yes / 3 lines (the selected one full) / yes |
| System | MRO | Mars | Mars | 3.606 (a chip navigation to Mars from System lands at 3.606) | 1.4 px | yes |
| Jupiter | MRO | Mars | Mars | 3.606 | 1.4 px | yes |
| Earth | synthetic LRO | no chip lit (the Moon has none; not System) | Moon | 3.606 | 1.4 px | yes |
| System | synthetic LRO | none lit | Moon | 3.606 | 1.4 px | yes |
| Jupiter | Juno | Jupiter | Jupiter | 3.606 | 1.4 px | yes |
| System | Juno | Jupiter | Jupiter | 3.606 | 1.4 px | yes |
| Mars | synthetic TGO | Mars | Mars | unchanged (0.0%) | 1.4 px | yes |
| Mars | synthetic Mars Express | Mars | Mars | unchanged (0.0%) | 1.4 px | yes |
| System | Voyager 1 | System | free camera | n/a | 1.4 px | yes (today's behaviour) |
| Mars | Voyager 2 | System | free camera | n/a | 1.4 px | yes (today's behaviour) |

The host is framed by the same distance as a chip landing (its disc about half the view height for a craft close to it); I did not measure the host's offset from the centre. Screenshots `/tmp/c2h/after-c-<start>-<craft>.png`.

## Task 3: navigation routes and their clear call
Before: a chip change cleared the star card, the star list and the satellite (a MutationObserver on the active chip in `skytools.ts` sending `sp2-refocus`, heard by `earthsat.ts`); the craft layer cleared its selection only in `draw()` when the focus changed and the craft's chip differed (so a lunar craft, chip Earth, survived an Earth navigation: report 3); a navigation that keeps the chip cleared nothing.
After: `mount.ts` `navClear(keep)` sends one event `sp2-nav`; the craft layer (clears its selection unless it is the `keep` craft; clicks the star card's own Deselect), `earthsat.ts` (deselects the satellite and its lines) hear it. The old chip observer stays as it was. Routes found:

| Route | Code | Clear |
|---|---|---|
| Chip click | opens the panel only (no navigation) | none needed |
| Navigate here on a body's panel (and the chip's own flight) | `focusOn` | `navClear()` |
| Navigate here on a craft of a body | `focusOn(host, slug)` | `navClear(slug)` (the craft stays) |
| Navigate here on a deep-space craft; Show spacecraft | `fly` | `navClear(slug)` / `navClear()` |
| Back to solar system | `back` | `navClear()` |
| The reset (`onReset`) | `onReset` | `navClear()` |
| Find a star | the star list; no focus change | the star card opening clears a selected craft (`sp2-cardopen` `star`); the satellite stays in View from here (the view is the satellite's, a star pick never leaves it) |
| Find spacecraft row | selects only, the camera stays | not a navigation |
| Double-click on a body | not present in `mount.ts` | n/a |
| Earth engine "zoom out" (`onZoomOut`) | leaves the engine, same body | unchanged (no clear) |

Check D (real clicks; the craft chosen from the Find spacecraft list first):

| Route | Before | After |
|---|---|---|
| Lunar craft selected, then Earth chip + Navigate here (report 3) | craft still selected, card open, 3 orbit lines | not selected, no card, orbit lines of the planet's own craft only (3, none selected), chip Earth |
| Same with the Mars chip | not run | not selected, no card |
| Back to solar system | not run | not selected, no card, 0 lines |
| Navigate here on another craft (MRO) | n/a | MRO selected, lunar craft not |
| Find a star | not run | craft not selected, no card, star card open |

## Checks E and F
E (real input): Back to solar system, Show moons / Hide moons (Jupiter: names Io, Europa, Ganymede, Callisto appear), the Moon disc, name and card of the previous round (name shift (173, -7) against disc (173.2, -7.4), click opens "Distance from satellite 323,010 km | Lit fraction 88% | Apparent size 0.62 deg", Escape leaves View from here), planet names (Earth, Jupiter, Saturn, Uranus, Neptune after Back): all as before. F: `npm test` 942 pass 0 fail; `tsc -b` and eslint clean.

## Chunk sizes (bytes, `wc -c` of the build output)
| Chunk | Before | After | Limit |
|---|---|---|---|
| main | 244,772 | 244,772 (+0) | 244,772 |
| v2 page | 63,337 | 63,628 | 64,000 |
| sky | 35,689 | 35,689 (+0) | 30,000, not amended, already over |
| craft | 29,359 | 29,582 | 32,000 |
| engine | 17,088 | 17,126 | none |
The repo's own size check is the Moons gate (`moonglobe.mjs`), a heavy gate not run this round; it also still holds a craft limit of 26,328 that the craft chunk has exceeded since earlier rounds, so it would fail on that line regardless.

## Unconfirmed
- Synthetic tables stand in for TGO, Mars Express and the lunar craft; real tables may differ in size and period.
- The Moon has no chip, so the "chip becomes the host" for a lunar craft means no chip is lit (not System).
- The host disc's offset from the centre after a craft navigation was not measured.
- Craft with `chip` different from their body other than the Moon (none in the saved data) would follow the same rule.

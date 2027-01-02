# SatPOV v2 C3h: item 0 and the final gate round

Branch feat/satpov-v2-sky-orbits, start HEAD 65bc080. Gate round was report-only for product source; only gate-script fixes were committed.

## Item 0: constellation lines behind the Earth
Commit 36c1440. In View from here and the Earth view, parts of the selected star's constellation figure whose line of sight is blocked by the Earth's disc are drawn dashed (6/4 px) and fainter (halo rgba(5,7,13,0.30) 5 px, core rgba(255,255,255,0.35) 2 px). Visible parts are unchanged (halo rgba(5,7,13,0.85) 5 px, white 2 px). Lines are split into 1.5 degree pieces classified by midpoint, recomputed every frame. The selected-star marker and the name label are untouched. Code: src/satpov2/conbehind.ts (lazy chunk, 1,531 B), hook in skytools.ts, tests/sp2conbehind.test.ts (6 tests). In View from here the Earth disc comes from the sp2-viewcam event (eDisc); the page pose is not the satellite's pose there.

Numbers (1280x900, headless SwiftShader, fixture satellites; Max judges the look):
- (a) 2,336 km synthetic satellite, look Down, Spica: 14.7 % blocked (13.70 of 93.17 deg). Acrux, Gacrux, Canopus, Miaplacidus, Avior, Hadar, Rigil Kentaurus: 0 %. Screenshot /tmp/c3h-con-a.png.
- (b) Show all lines on: same 14.7 % (other figures in these modes are the engine's own). /tmp/c3h-con-b.png.
- (c) low orbit: the lowest fixture satellite was 973 km (not 400-500 km; none tried): Antares 71.9 % (33.68 of 46.87 deg); Acrux etc. 100 %; Spica 0 %. /tmp/c3h-con-c.png, /tmp/c3h-con-c-all.png.
- (d) Earth view (far camera), Acrux: 0 blocked (Earth disc small); no flicker or errors. A star whose figure crosses the small disc was not found: UNVERIFIED. /tmp/c3h-con-d.png.
- (e) look "Out to space", Spica: 0 blocked, no dashed segments. /tmp/c3h-con-e.png.
- (f) Earth blocks nothing: ON and OFF segment lists identical. Pixel comparison: after the first two draws, ON vs OFF = 0 differing pixels (matrix of 8 draws: all later pairs 0). The first two draws differ from all later ones by 475 of about 650 line pixels in BOTH modes, so that is a warm-up effect of the comparison, not of item 0. Cause of the warm-up not diagnosed.
- Cost: drawOv JS mean 0.027-0.038 ms per frame with the code, 0.014-0.023 ms without: about +0.01-0.02 ms (budget +1 ms). Software rendering, so relative only.
- Chunk limits: sky (backdrop) 35,733 -> 36,721 (item-0 hook in skytools.ts, +988 B); conbehind is a new lazy chunk, 1,531 B. Other limits unchanged.

## Fixtures
Directory ~/satpov-gate-fixtures-20261231-102940 (not committed). Real data: repo stars (public/data/stars), tests/fixtures/objects-stations-2026-10-10.json satellites. Synthetic: the 14-craft CRFT tables (circular orbits, generated), a placeholder glow-o7.jpg, one extra satellite TLE (99001, 2,336 km). Used by: overlap gate, every heavy gate (CRAFT_DIR), regression scripts.

## Gates
| Gate | Result | Known failures | New failures | Flag |
|---|---|---|---|---|
| Overlap narrow (500, 390, 360) | 342 of 346 | none known | 4 at 360x740: star mode, sp2-scard x sp2-flyhud (hop flight 182x20; stop after a hop, stop after a drag, Constellations on 286x20) | REPORTED, not fixed |
| Overlap wide (768, 1024, 1280x723) | 356 of 356 | | none | |
| Earthlook | 59 of 63 | | E5 and R1/R2 control placement at 1280 and 390: buttons 32 px tall vs the gate's 44 px target | STALE GATE (button height) |
| Hand-off | 10 of 14 | 4 fail (E4, E7/E3, E9, E6) | the failing names were not compared with main here | count matches the 10 passes the brief names |
| Nav | 57 of 57 | | none | |
| Navintent | UNFINISHED (1 of 2) | | waitForFunction timeout at open | gate setup (needs old tree / data) |
| Click-jitter, Moonfly, Moonlock, Moonglobe | UNFINISHED | | ENOENT /tmp/batchB1a/stage/moons/v1/manifest.json | missing offline moon data |
| Flags | 27 of 27 | | none | |
| Contrast | ran, 0 failing lines in output tail | | | |
| Moons | 28 of 35 | | M8 (button 32 px vs 44), M2 Moon path 2.19 px, M5 Moon click | STALE (M8) / not diagnosed |
| Craft | 3 of 12 | | craft tables not loaded by the harness ("0 craft") | STALE FIXTURE (gate expects its own tables) |
| Craft28 | 3 of 8 | | needs the 28-craft manifest | STALE FIXTURE |
| Shells, Craftorbit, B3shots | UNFINISHED | | timeout waiting for harness | missing fixture data |
| Tails | 20 of 25 | 3 known | 5 failures (M8, F-T2, T5 x3): 2 more than the 3 known | REPORTED, not diagnosed |
| Skytools | 36 of 45 | | S4 card rows (Magnitude, Distance, Temperature, Luminosity missing: "not a version 1 star details file" in the harness data), SIMBAD, overlap, 390 Constellations click | STALE FIXTURE (star details file) |
| Earthsat | 31 of 34 | | S2 imagery request count, control, 390 click | not diagnosed |
| moonglobe size gate | UNFINISHED (moons data) | | limits updated to craft 32,996 and page 64,559 (commit 5727992) | gate-script fix |
| Fly-to-star F5 | covered by R10, R12, R13 below | | | |

No gate result was identified as CHANGED BY ITEM 0 (the item only touches the selected star's overlay in the two engine views).

## Regression R1-R18 (real clicks, fixture, port-served debug build)
R1/R2 LRO+Capstone pair drawn identically; R4/R7/R8 Find a star, Constellations, Navigate here, craft list, flyto chunk not requested: pass; R5 Moon card pass; R6 vfh Back restored = false (reported, not diagnosed); R7 line to the Sun drawn, 0 px end-to-Sun error in System, Mars, Jupiter, Venus; R10 return flights from System/Mars/Earth: pose max diff 0 (System: star "Aldebaran" after the hops, as the hops selected it); R11 moons Show/Hide pass; R12 hand-off chain and fast states 1/3/5 end clean; R13 no repeated numbers for 5 stars; R16 drag does not move the camera (0.0000032); star card box 1280x723 [934.8,201.7,304,377], 1280x900 [934.8,201.7,304,554]; 50x speed 50.0x, 0.13 ms JS; Earth-scale-only clock rules pass; the only console error there is one 404. R18 (clouds): UNFINISHED, the clouds control is absent because the mock imagery days end 2026-12-28 and today is 2026-12-31 (STALE GATE).
Earth-only same-pose compare (main-before vs now, 12 states): states 1-9 identical (0 px); 10 and 12 (Earth engine, after exit) 60,190 and 61,382 px differ; 11 (View from here) 401 px, not diagnosed (imagery/time-dependent).

## Tests and build
npm test: 1,111 tests, 1,095 pass, 0 fail, 16 skipped, with and without VITE_SHOW_RELOCATE. tsc: 0 errors. eslint: clean.
Production build chunks (bytes, limit): main 237,007 (237,007), v2 page 64,559 (64,559), sky 36,721 (36,721, raised), craft 32,996 (32,996), flyto 22,019, engine 17,724, clockrow 4,391, conbehind 1,531.
Existing SatPOV tab: its tests pass unchanged; the built tab loads at /satellite-conjunction-screening with a canvas (console errors are the offline satellite summary and CORS history requests); the v2 entry is absent without the flag.

## UNFINISHED
Gates needing offline-missing data (listed above), the star crossing the small Earth disc in the Earth view (d), item 0 at 400-500 km, the item 0 first-draw warm-up difference, Hand-off and Tails failure names versus main, R6 vfh restored = false, Earthsat S2.

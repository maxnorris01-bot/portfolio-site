# SatPOV v2 round A17: moon radii, orientation and shapes

Read on 2026-12-20. Values are copied from the pages named here; a value not read from a source is marked `unconfirmed`.

## T1 mean radii (km)

Source: NASA/JPL Solar System Dynamics, "Planetary Satellite Physical Parameters", https://ssd.jpl.nasa.gov/sats/phys_par/ (read 2026-12-20; the page carries no update date). Column "Mean Radius (km)", described on the page as the "Radius of a sphere with the equivalent volume of the planetary satellite". Each row cites Archinal et al. (2018), Celest. Mech. Dyn. Astron. 130:22 (the IAU WGCCRE report, 2015). The page has no triaxial column.

The check `scripts/satpov-v2-gate/moonradii.mjs` reads the table rows below (lines that start with `| R |`): name, value in the viewer, status.

| Row | Moon | Mean radius km | Sigma km | Status | Value in the code before A17 |
|---|---|---|---|---|---|
| R | Moon | 1737.4 | 0.1 | source | 1737.4 |
| R | Io | 1821.49 | 0.50 | source | 1821.6 |
| R | Europa | 1560.80 | 0.30 | source | 1560.8 |
| R | Ganymede | 2631.20 | 1.70 | source | 2634.1 |
| R | Callisto | 2410.30 | 1.50 | source | 2410.3 |
| R | Phobos | 11.08 | 0.04 | source | 11.08 |
| R | Deimos | 6.2 | 0.24 | source | 6.2 |
| R | Mimas | 198.20 | 0.40 | source | 198.2 |
| R | Enceladus | 252.10 | 0.20 | source | 252.1 |
| R | Tethys | 531.10 | 0.60 | source | 531.1 |
| R | Dione | 561.40 | 0.40 | source | 561.4 |
| R | Rhea | 763.50 | 0.60 | source | 763.8 |
| R | Titan | 2574.76 | 0.02 | source | 2574.7 |
| R | Hyperion | 135.00 | 4.00 | source | 135 |
| R | Iapetus | 734.30 | 2.80 | source | 734.5 |
| R | Phoebe | 106.50 | 0.70 | source | 106.5 |
| R | Miranda | 235.8 | 0.7 | source | 235.8 |
| R | Ariel | 578.9 | 0.6 | source | 578.9 |
| R | Umbriel | 584.7 | 2.8 | source | 584.7 |
| R | Titania | 788.9 | 1.8 | source | 788.9 |
| R | Oberon | 761.4 | 2.6 | source | 761.4 |
| R | Triton | 1352.60 | 2.40 | source | 1353.4 |
| R | Proteus | 208.00 | 8.00 | source | 210 |

Changed from the code's from-memory values: Io, Ganymede, Rhea, Titan, Iapetus, Triton, Proteus. No value is unconfirmed.

## Orbit line wording

The 18 moons from the MOON v1 tables show a two-body ellipse through the table position (not a tabulated path); their info box says "A two-body ellipse through the table position". The Moon and the Galilean moons show a path sampled over one period from astronomy-engine; their box says so.

## T3 orientation (IAU pole and prime meridian) and shapes

Report: Archinal, B. A., et al. (2018), "Report of the IAU Working Group on Cartographic Coordinates and Rotational Elements: 2015", Celestial Mechanics and Dynamical Astronomy 130, article 22, doi 10.1007/s10569-017-9805-5.

**The report itself was not read:** its Springer page redirected to a login page and the USGS Astrogeology working-group page refused the fetch (HTTP 403), both on 2026-12-20. The values below were read on 2026-12-20 from NASA/JPL NAIF's text kernel https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc, whose header says "The principal source of the data is a published report by the IAU Working Group on Cartographic Coordinates and Rotational Elements" and cites the report above as reference [1]; the file is dated "By: Nat Bachman (NAIF) 2022 December 27". They are the file's numbers, not checked against the report. (The file labels its Moon rows as 2009-report values; the Moon is not drawn from them: it keeps astronomy-engine's orientation and its own globe.)

Model: pole right ascension `ra = ra0 + ra1 T`, declination `dec = dec0 + dec1 T` (T in Julian centuries, `d` in days from J2000, 2000-01-01 12:00 UTC taken as TDB), prime meridian `W = W0 + Wd d` (Phobos also `+ 9.536137031212154e-09 d^2`), plus periodic terms where the table says so: `ra += A sin(theta)`, `dec += B cos(theta)`, `W += C sin(theta)`, `theta = theta0 + theta1 T`. The body's +X is the prime meridian, its pole is +Z (north), as in the report.

The gate `scripts/satpov-v2-gate/moonglobe.mjs` reads the `| O |` rows below and recomputes each basis independently.

| Row | Moon | ra0 | ra1 | dec0 | dec1 | W0 | Wd | Periodic terms applied | Radii a b c (km), blank = sphere | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| O | Io | 268.05 | -0.009 | 64.50 | 0.003 | 200.39 | 203.4889538 | none | | source (NAIF file) |
| O | Europa | 268.08 | -0.009 | 64.51 | 0.003 | 36.022 | 101.3747235 | none | | source (NAIF file) |
| O | Ganymede | 268.20 | -0.009 | 64.57 | 0.003 | 44.064 | 50.3176081 | none | | source (NAIF file) |
| O | Callisto | 268.72 | -0.009 | 64.83 | 0.003 | 259.51 | 21.5710715 | none | | source (NAIF file) |
| O | Phobos | 317.67071657 | -0.10844326 | 52.88627266 | -0.06134706 | 35.18774440 | 1128.84475928 | none | 13.0 11.4 9.1 | source (NAIF file) |
| O | Deimos | 316.65705808 | -0.10518014 | 53.50992033 | -0.05979094 | 79.39932954 | 285.16188899 | none | 7.8 6.0 5.1 | source (NAIF file) |
| O | Mimas | 40.66 | -0.036 | 83.52 | -0.004 | 333.46 | 381.9945550 | yes | 207.8 196.7 190.6 | source (NAIF file) |
| O | Enceladus | 40.66 | -0.036 | 83.52 | -0.004 | 6.32 | 262.7318996 | none | | source (NAIF file) |
| O | Tethys | 40.66 | -0.036 | 83.52 | -0.004 | 8.95 | 190.6979085 | yes | | source (NAIF file) |
| O | Dione | 40.66 | -0.036 | 83.52 | -0.004 | 357.6 | 131.5349316 | none | | source (NAIF file) |
| O | Rhea | 40.38 | -0.036 | 83.55 | -0.004 | 235.16 | 79.6900478 | yes | | source (NAIF file) |
| O | Titan | 39.4827 | 0 | 83.4279 | 0 | 186.5855 | 22.5769768 | none | | source (NAIF file) |
| O | Hyperion | none | none | none | none | none | none | none | 180.1 133.0 102.7 | source (NAIF file: "The IAU report does not give an orientation model for Hyperion.") |
| O | Iapetus | 318.16 | -3.949 | 75.03 | -1.143 | 355.2 | 4.5379572 | none | | source (NAIF file) |
| O | Phoebe | 356.90 | 0 | 77.80 | 0 | 178.58 | 931.639 | none | 109.4 108.5 101.8 | source (NAIF file) |
| O | Miranda | 257.43 | 0 | -15.08 | 0 | 30.70 | -254.6906892 | none | | source (NAIF file) |
| O | Ariel | 257.43 | 0 | -15.10 | 0 | 156.22 | -142.8356681 | none | | source (NAIF file) |
| O | Umbriel | 257.43 | 0 | -15.10 | 0 | 108.05 | -86.8688923 | none | | source (NAIF file) |
| O | Titania | 257.43 | 0 | -15.10 | 0 | 77.74 | -41.3514316 | none | | source (NAIF file) |
| O | Oberon | 257.43 | 0 | -15.10 | 0 | 6.77 | -26.7394932 | none | | source (NAIF file) |
| O | Triton | 299.36 | 0 | 41.17 | 0 | 296.53 | -61.2572637 | yes | | source (NAIF file) |
| O | Proteus | 299.27 | 0 | 42.91 | 0 | 93.38 | 320.7654228 | none | 218 208 201 | source (NAIF file) |

Periodic terms applied (theta in degrees, T in centuries; amplitudes in degrees as ra, dec, W):

- Mimas: theta = 177.40 - 36505.5 T: 13.56, -1.53, -13.48; theta = 316.45 + 506.2 T: 0, 0, -44.85.
- Tethys: theta = 300.00 - 7225.9 T: 9.66, -1.09, -9.60; theta = 316.45 + 506.2 T: 0, 0, 2.23.
- Rhea: theta = 345.20 - 1016.3 T: 3.10, -0.35, -3.08.
- Triton: theta = k (177.85 + 52.316 T), k = 1 to 9: ra -32.35, -6.28, -2.08, -0.74, -0.28, -0.11, -0.07, -0.02, -0.01; dec 22.55, 2.10, 0.55, 0.16, 0.05, 0.02, 0.01, 0, 0; W 22.25, 6.73, 2.05, 0.74, 0.28, 0.11, 0.05, 0.02, 0.01.

**Periodic terms NOT applied** (the file lists them; they are left out to keep the chunk small): Io, Europa, Ganymede, Callisto (largest coefficient 1.086 degrees, Europa); Phobos (largest 1.78 degrees in ra; the W terms are small); Deimos (3.09 degrees in ra); Miranda (4.41 degrees); Ariel, Umbriel, Titania, Oberon (0.3 degrees or less); Proteus (0.70 degrees). The Uranus and Neptune planet angles and the Mars angles (30 of them, quadratic) are not in the code. These moons are drawn with their pole and prime meridian to within those amounts (largest: Miranda about 4.4 degrees, Deimos about 3.1 degrees). Titan, Iapetus, Enceladus, Dione and Phoebe have no periodic terms in the file for the quantities used here (Enceladus, Dione, Iapetus, Phoebe: "NOT IN FILE"). The file's Ariel and Oberon `NUT_PREC_PM` and Miranda's `NUT_PREC_DEC` rows were not fully captured in the read, which is a further reason they are left out.

**Shapes.** A moon is a triaxial ellipsoid when its file radii differ by 5 percent or more of the mean, (a - c) / mean >= 0.05: Mimas 8.7 percent, Phobos 40 percent, Deimos 42 percent, Hyperion 76 percent, Phoebe 7.1 percent, Proteus 8.2 percent. Not ellipsoids: Iapetus (a = b = 745.7, c = 712.1, 4.6 percent, just under the line), Miranda 3.2 percent, Enceladus 3.3 percent, Tethys 2.3 percent, and the rest under 1 percent. Their cards say "Simplified shape" only for the six ellipsoids; the others are spheres of the JPL mean radius. The ellipsoids use the file's a, b, c (km) as written, so their size differs a little from the mean radius shown on the card (Phobos: a = 13.0 against a mean of 11.08). Hyperion has no rotation model: the card says "Orientation not modelled" and its ellipsoid sits in a fixed frame (long axis along the ecliptic x axis).

The file's radii (a b c) for the other moons, for the record: Io 1829.4 1819.4 1815.7; Europa 1562.6 1560.3 1559.5; Mimas as above; Enceladus 256.6 251.4 248.3; Tethys 538.4 528.3 526.3; Dione 563.4 561.3 559.6; Rhea 765.0 763.1 762.4; Titan 2575.15 2574.78 2574.47; Iapetus 745.7 745.7 712.1; Miranda 240.4 234.2 232.9; Ariel 581.1 577.9 577.7; Triton 1352.6 (three times).

## T4 textures: none shipped

No moon texture is shipped in A17, and `docs/imagery-credits.md` has no new record. The brief allows a USGS Astrogeology or NASA global map only where the licence statement has been read in full. On 2026-12-20 the USGS Astrogeology map pages I tried (https://astrogeology.usgs.gov/search/map/jupiter-voyager-and-galileo-global-mosaics, .../saturn-cassini-global-mosaics, .../mars-moons-phobos-deimos) answered HTTP 403 Forbidden to the fetch tool, and the page addresses I guessed with curl returned the site's front-page shell (12,188 bytes) with no map or licence text; the CKAN API address returned 404. No licence statement was read, so no map was downloaded. Each of the 22 moons without a map has a plain shaded globe and its card says "No global imagery" (the Moon keeps its existing LROC map). The texture slot (a credit line shown while a map is on screen, a fetch on focus) was not built, since there is nothing to show.

## Orbit and clock notes

The viewer's clock does not run on the page: the positions are those of the `?t=` time, so a landed view has nothing to follow on the live page. The follow is built in anyway: a landed moon's centre is asked for every frame, and the dev-only `__sp2.clock(ms)` (loads the globes chunk, then moves the moons to that time while the planets stay where the viewer has them) is what the gate uses to show the focus frame follows (A17 T2: 6 h on, the disc is still centred). For the Moon and the Galilean moons the dev clock uses astronomy-engine through `computeSatellites`; for the 18 table moons it uses the MOON v1 table kept by the moons chunk (`offsetAt`).

Limits of the globe pass: it is drawn after the view with the depth cleared, only for the moon focused or being flown to and only within 400 of its radii; so the host planet is never drawn in front of the moon's globe (a moon passing behind its planet near the camera would be drawn wrongly), and the moon's orbit line is covered by the disc where it passes the globe.

## Chunk record (production build, bytes; baseline c555150 in brackets)

main 244,772 [244,772]; v2 (SatpovV2Page) 62,496 [61,996]; moon globes (new, lazy) 4,397 [none]; moons 3,806 [2,896]; craft 26,328 [26,328]; shells 9,019 [9,019]; sphere 7,052 [7,052]; wire 4,433 [4,433].

The v2 chunk is 496 B over its 62,000 B limit and inside the labelled raise to 62,500 B: the hooks are in mount.ts (centre and radius of a moon from its record, reading a table moon's host before the flight, the focused moon's host for the moon markers, the globe pass call, the lazy globe load, dev-only clock setter) and topnav.ts (the Navigate here button for every moon the viewer knows). The globe chunk may not import look.ts or three's WebGL module itself (either would split the shared chunks and move main by 39 B), so mount passes look.ts's `softLambert` in.

## Amendments (for approval)

- A1: for the six ellipsoids the "disc centred within 2 px" pixel check is 36 px (5 percent of the view height), because a close-up silhouette of a tilted ellipsoid is not symmetric about its centre (measured worst 22.3 px, Deimos). The projection of the true position is centred within 0.01 px for all 23, and the 17 spheres are within 0.01 px in the pixels too.
- A2: for the six ellipsoids the pixel size check accepts any disc between the shortest and longest published semi-axis over the mean radius (+/- 0.05 of the view height); the pose-based check, which uses the mean radius, is +/- 0.05 for all 23.
- A3: v2 chunk 62,496 B (limit raised to 62,500 B as the brief allows for hooks).
- A4: no textures (T4, see above); no texture slot or credit line was built.
- A5: periodic terms of the IAU report applied only for Mimas, Tethys, Rhea and Triton (list above); the others are linear terms only.

## A17b: arrival pulse for moons, easier selection, real moon maps

### U1 Arrival pulse
A flight to a moon has the A13 lock: during the 1.2 s hold the moon's name (DOM opacity, craft.ts's pulse) and marker (its shader's `uDim`, set by `moons.ts lock`) ease between 100% and 45%, 2.5 pulses a second, three pulses; the marker is drawn at half size and grows to full over the last 30% of the travel (`userData.k`, read by bodies.ts); none under reduced motion. The target moon's host shows its moons from the start of the flight (`moons.ts on`; the Moon's own flights are unchanged), so the marker and name are there. The pulse formula is `1 - 0.55 (0.5 - 0.5 cos(6 pi h))` as in craft.ts (the craft chunk is at its limit, so the marker's copy lives in the moons chunk). Gate: `scripts/satpov-v2-gate/moonlock.mjs`.

### U2 Selecting moons
`moons.ts pick`: a moon is hit within its marker radius (9 css px times the marker-scale setting) + 14 px, at least 22 px for touch, or on its name's text box; planets and the Sun keep 12 px; where areas overlap the nearest marker centre wins; a drag (6 px or more) still drags and does not select. Gate: `moonlock.mjs`.

### U3 Maps
Files in `public/textures/moons/<moon>.jpg` (19; none for Hyperion, Phoebe, Proteus; the Moon keeps its LROC map), loaded the first time a moon's globe is drawn (focused or flown to); a failed load keeps the plain shaded globe. Sources, credits, hashes and sizes: `docs/imagery-credits.md`. The six Saturn moons use the Cassini colour maps (all six passed; no greyscale fallback shipped). Phobos and Deimos: greyscale maps times the constant multiplier `REDDISH` = (1.00, 0.86, 0.74) in moonglobe.ts (one place, applied to the linear colour; indicative, not measured colour). Hyperion, Phoebe, Proteus: plain grey (0x808080, 0x484848, 0x484848). Gate: `moontex.mjs`.

Orientation. The gazetteer (planetarynames.wr.usgs.gov, read on 2026-12-20) lists Saturn, Jupiter and Mars moons in planetographic west longitude and the Uranus moons (planetocentric) and Triton (planetographic) in east longitude; east = -west. Each map is equirectangular, north up. "Left edge" is the east longitude at the map's left edge (east to the right); the offsets are read by eye from overlays of the gazetteer features on the map (crater circles at true size), so they are good to about 2 to 3 degrees. The centre of every map is the left edge + 180 degrees.

| Moon | Map | Left edge (east, adopted) | Features used (gazetteer lat, lon) | Offset measured from the adopted edge | Status |
|---|---|---|---|---|---|
| Mimas | Cassini colour 2048x1024 | 0 | Herschel (1.38 S, 111.76 W), Arthur (35.4 S, 196.04 W), Morgan, Lucas | within 1 deg | confirmed |
| Enceladus | Cassini colour | 0 | Zumurrud (22.23 S, 182.05 W), Mustafa (30.76 S, 184.95 W), Hassan (31.57 S, 188.91 W) | about 2 deg in longitude, 3 deg in latitude (small craters) | confirmed, lower confidence |
| Tethys | Cassini colour | 0 | Odysseus (32.82 N, 128.89 W), Penelope (10.83 S, 249.22 W), Melanthius, Antinous | within 1 deg | confirmed |
| Dione | Cassini colour | 0 | Evander (57.0 S, 145.0 W), Andromache (5.85 N, 288.36 W) | within 3 deg | confirmed |
| Rhea | Cassini colour | 0 | Mamaldi (14.0 N, 184.0 W; basin rim), Inktomi (14.1 S, 112.1 W) | within 4 deg | confirmed, lower confidence |
| Iapetus | Cassini colour | 0 | Engelier (40.5 S, 264.7 W), Gerin (45.6 S, 233.0 W), Namon | within 3 deg | confirmed |
| Titan | JPL/USGS grey | 0 | albedo features only: Xanadu (15 S, 100 W), Shangri-La (10 S, 165 W), Belet (5 S, 255 W) | within about 10 deg (no sharp features) | confirmed coarsely |
| Io | JPL | -180 | Pele (18.71 S, 255.28 W), Loki Patera (13.01 N, 308.79 W) | within 2 deg | confirmed |
| Europa | JPL | -180 | Callanish (16.7 S, 334.5 W), Pwyll (25.2 S, 271.4 W) | within 3 deg | confirmed |
| Ganymede | JPL | -180 | Tros (11.14 N, 27.26 W), Osiris (38.0 S, 166.31 W) | within 3 deg | confirmed |
| Callisto | JPL | -180 | Valhalla (14.7 N, 56 W), Asgard (32.2 N, 139.9 W) | within 2 deg | confirmed |
| Phobos | JPL | -175 | Stickney (1 N, 49 W), Reldresal, Clustril, Drunlo | the map is 5 deg east of -180 (Stickney read 5 deg off; the shape is not a sphere); adopted -175 | confirmed, 5 deg shift applied |
| Deimos | JPL | -180 | Voltaire (22.0 N, 3.5 W), Swift (12.5 N, 1.8 W) | within 3 deg; direction taken from the series (the two craters are 2 deg apart in longitude) | confirmed, direction UNCONFIRMED |
| Ariel | JPL partial | -180 | none at crater level; 26 of 26 gazetteer features fall on imaged pixels at -180 (38% at 0), the canyon system lies where Kewpie, Korrigan, Brownie and Pixie Chasmata put it | not measured | UNCONFIRMED |
| Umbriel | JPL partial | -180 | Wunda (7.9 S, 273.6 E), Vuver (4.7 S, 311.6 E) | within 3 deg | confirmed |
| Titania | JPL partial | -180 | none at crater level; 17 of 18 features on imaged pixels at -180 (28% at 0); the linear scarps near Rousillon Rupes and Messina Chasmata are about right | not measured (10 deg or worse) | UNCONFIRMED |
| Oberon | JPL partial | -180 | Hamlet (46.1 S, 44.4 E), Othello (66.0 S, 42.9 E), Macbeth (58.4 S, 112.5 E) | within 3 deg | confirmed |
| Miranda | JPL partial | -180 | Elsinore Corona (24.8 S, 257.1 E), Arden Corona (29.1 S, 73.7 E), Inverness Corona (66.9 S, 325.7 E) | within 4 deg (coronae are large) | confirmed |
| Triton | JPL partial | -180 | none identified; 59% of the 64 named features fall on imaged pixels at -180 (64% at -165, 0% at 0) | not measured | UNCONFIRMED |

Direction (east to the right) was confirmed by two features well apart in longitude for every map above except Deimos, Ariel, Titania and Triton.

### Chunks (production build, bytes)
Main 244,772 (limit 244,772); SatpovV2Page see the report (limit 62,500); moon globes (limit 14,000); moons (limit 12,000); craft 26,328 (limit 26,328).

## A17c: voids filled, colour for the greyscale maps, brightness check

### V1 Voids
`scripts/moon-maps/build.mjs` detects each map's unmapped pixels (near-black, all channels <= 8, regions of at least 0.05% of the map; Callisto and Deimos also their flat blank areas) and fills them with the mean tone of the mapped pixels, the edge feathered over 6 px; no detail is invented. Mask previews (white = unmapped) are in `~/Desktop/Projects/moon-imagery-src/masks/<moon>.png`, outside the repo. Unmapped share: Iapetus 0.20%, Callisto 34.53%, Deimos 22.03%, Ariel 61.25%, Umbriel 58.86%, Titania 62.32%, Oberon 61.27%, Miranda 56.83%, Triton 79.82%. Every other map has no void (0.00%): Mimas, Enceladus, Tethys, Dione, Rhea, Titan, Io, Europa, Ganymede, Phobos. Europa, Ganymede and Titan have large smooth, low-detail areas, but they are mapped (blurred low-resolution data), not blank, and are kept as they are. Info boxes of the filled maps add "Partial coverage: unmapped areas shown as a plain average tone."

### V2 Indicative colour
Titan, Europa, Ganymede, Callisto and the five Uranian moons are recoloured from their greyscale maps with the constants at the top of `build.mjs` (basis for each in `docs/imagery-credits.md` and in the info box row). Unchanged: the six Cassini colour maps, Io, Triton, Phobos and Deimos (tint at render time), the Moon, Hyperion, Phoebe, Proteus. The rule that left the greyscale maps grey is withdrawn by the owner (2026-12-20).

### V3 Brightness (report only, no change)
Mean luminance (0..255, Rec. 601 on sRGB values) of the shipped map, of the rendered disc (central square, 30% of the view height, at the landing view: lit and shaded parts together), and the cosine of the phase angle at that view (+1 = the camera sees the lit side; the camera arrives from the host's direction, so the Saturn moons are seen mostly on their night side). Published visual geometric albedo: NASA NSSDC Planetary Fact Sheets, Jovian, Saturnian, Uranian and Neptunian satellites (https://nssdc.gsfc.nasa.gov/planetary/factsheet/joviansatfact.html and the saturniansatfact, uraniansatfact and neptuniansatfact pages), read 2026-12-21; Phobos and Deimos: UNCONFIRMED (no page read).

| Moon | Map luminance | Rendered disc luminance | cos(phase) at the landing view | Visual geometric albedo (NSSDC) |
|---|---|---|---|---|
| Mimas | 123.3 | 32.3 | -0.71 | 0.6 |
| Enceladus | 120.7 | 29.6 | -0.72 | 1.0 |
| Tethys | 116.5 | 26.2 | -0.80 | 0.8 |
| Dione | 123.3 | 36.1 | -0.70 | 0.7 |
| Rhea | 115.2 | 30.5 | -0.37 | 0.7 |
| Iapetus | 106.0 | 12.2 | -0.71 | 0.05 / 0.5 |
| Titan | 128.3 | 46.0 | -0.19 | 0.22 |
| Io | 143.4 | 122.0 | 0.55 | 0.62 |
| Europa | 192.2 | 141.9 | 0.90 | 0.68 |
| Ganymede | 152.4 | 114.8 | 0.90 | 0.44 |
| Callisto | 89.2 | 65.3 | 0.86 | 0.19 |
| Phobos | 98.2 | 72.0 | 0.78 | UNCONFIRMED |
| Deimos | 107.5 | 78.5 | 0.80 | UNCONFIRMED |
| Ariel | 114.8 | 61.2 | 0.22 | 0.39 |
| Umbriel | 161.8 | 107.5 | 0.45 | 0.21 |
| Titania | 103.2 | 92.8 | 0.95 | 0.27 |
| Oberon | 100.3 | 59.0 | 0.34 | 0.23 |
| Miranda | 134.0 | 85.9 | 0.41 | 0.32 |
| Triton | 113.3 | 75.3 | 0.50 | 0.72 |

The Saturn moons' maps average 105 to 125 yet their discs render at 12 to 36 because the view is of the night side; the maps themselves are not darker than the others. Albedo and map brightness do not track each other (the maps are contrast-stretched by their makers); no brightness change was made.

### V4 Arrival pulse flake
Five more runs of `moonlock.mjs --only Titan,Mimas,Phobos,Io,Triton` (25 flights, machine load 1.9 to 11): the name and the marker pulsed three times in every flight; the flake did not reproduce and no code was changed. The most likely cause is the A13 label rule, which hides a name that would overlap another marker or name during the pan (the gate turns the view until the name shows before it flies).

## A17d: clicks, mirror fill, arrival direction

### D1/D2 Clicks (owner: hovering a name enlarges it, the click does nothing, several tries)
Both suspected causes reproduce (scripted mouse events, 23 moons in their host views and 8 planets in the system view, `scripts/satpov-v2-gate/clickjitter.mjs`; the page's own per-press trace, kept out of every commit, read `moved`, the hovered name and the pick at release):
1. **Drift.** A press-to-release path of 6 px or more was dropped as a drag (`moved >= TAP_PX`).
2. **The hovered name's hit box vanishes.** A hovered name is replaced by the highlight label, whose box is not where the name was; the hover pick then failed at the same pointer position (trace: hovered "Mimas", moved 0, pick at release null), the label went away, the name came back, and a click in between was lost. The same happened to the view turning under a drifting pointer (the release pick found another target or none).
Control (ce83989), moons selected after hovering the name (of 23): 0 px of jitter 7, 2 px 7, 4 px 8, 6 px 3, 8 px 0, 9 px 0, 1 px wiggle 23, 6 px with wiggle 8. Planet markers (of 8): 0 to 4 px 8, 9 px 0. Planet names (of 5): 0.
Fix: a mouse click may drift 10 px (touch stays 6); what is under the pointer at the press is what a click selects; a hovered name's box is the union of the label's box and the name's last box; planet names are targets too (moons chunk `pick`, plus 4 lines in mount.ts). All moons, planet markers and planet names select at every tested drift from 0 to 9 px; drags of 12 and 20 px select nothing and turn the view; no click flew the camera.

### D3 Mirror fill for the five Uranian maps
Each column is reflected about its own top edge (median over 51 columns), folded again at the last row, the seam smoothed, then recoloured. Before/after previews: `~/Desktop/Projects/moon-imagery-src/masks/<moon>-before-after.png`. The mirrored part is a copy, not imagery.

| Moon | Reflection row, median (range) of 720 | Real | Mirrored | Plain tone | Shipped |
|---|---|---|---|---|---|
| Ariel | 409 (375 to 592) | 38.75% | 61.03% | 0.22% | 169189 B (quality 0.6) |
| Umbriel | 410 (345 to 509) | 41.14% | 58.58% | 0.27% | 102109 B (quality 0.6) |
| Titania | 428 (381 to 536) | 37.68% | 62.09% | 0.23% | 150782 B (quality 0.6) |
| Oberon | 418 (362 to 562) | 38.73% | 61.04% | 0.24% | 108178 B (quality 0.6) |
| Miranda | 406 (367 to 458) | 43.17% | 56.57% | 0.26% | 146544 B (quality 0.6) |

### D4 Arrival direction (report)
45 Navigate here flights (23 from the system view, 22 from the host's landed view; the Moon from the system view only): from the start of travel to landing the camera's azimuth sweep about the destination is 0.00 degrees in every flight, the elevation sweep 0.00 degrees except Ariel from Uranus (0.64), and the view direction does not turn at all in the travel (largest per-frame turn 0.000 degrees; no flip). The lock before the travel (pan and hold) turns the view by up to 131 degrees in total (Rhea from Saturn; 119 Iapetus, 112 Umbriel) at the existing cap of 0.63 degrees per frame (about 40 degrees a second); that is the A13 target lock, not a flip. Script: `scripts/satpov-v2-gate/moonarrive.mjs`.

### D6/D7
`select.mjs` now runs its control step against a tree built at 25f8a8c under /tmp: 4 of 4 checks (the control fails the click detector in 6 of 7 views). Europa, Ganymede and Callisto rows now read "JPL Solar System Simulator texture, NASA/JPL-Caltech" with no spacecraft names.

## A17e: orbit-line hook diagnosis (interim; two-hour stop reached)

### E1 The Deimos hairpin did not reproduce; the candidate causes are excluded
Measured on the real /satpov-v2 route (frozen A15b measure, DPR 2) for all 23 moons: vertex 0 of every moon line is 0.000 km from the moon (drawn vertex too) and the moon is 0.000 km from the polyline, so a wrong nu0, a sign error or a start offset are excluded; float32 is excluded (the camera-relative error is about 1 m against 66 px/km at the landing view). Vertex spacing near the moon: Deimos 409.5 km, Phobos 163 km (thousands of px at the landing view, so the vertices next to the moon are off screen), Mimas 3,290, Titan 21,470, Moon 1,794 km. Corners over the limit: 0 in 276 landing views (23 moons x 6 directions x 1280 and 640 px); 1 in 2,520 views (Phobos, 36.7 degrees on 1.6 and 1.8 px segments, 56 px from the moon, not reproducible on replay: it depended on the accumulated drag state); 0 in 2,280 views with the camera on the orbit's tangent through the moon (offsets 0 to 16 degrees, 5 distances); 0 in 288 views arriving from Mars by Navigate here from 12 directions at 6 zooms. The moon's tail (a Catmull-Rom curve through the same vertices) leaves the line by at most 1.1 px within its first 150 px, at 0.3 to 0.5 degrees.
### The hook that does reproduce
`scripts/satpov-v2-gate/moonorbit.mjs` (all 23 lines, 8 directions, 640 and 1280 px, four fixed dates; the moon tables cover only 2026-12-10 to 2027-01-20, so the A15b dates leave the 18 table moons n/a) finds one 1 to 3 px hook: Europa on 2026-03-01, 34.1 degrees on segments of 1.2 and 2.2 px, 41 px from the moon, where the line's opacity ramps from 0.02 to 0.6 over four vertices (the start of the visible, faded stretch). The same signature (1 to 2 px segments, 34 to 115 degrees, 0.45 to 0.9 px off the straight run) is the whole failing list of the corner gate at 1280 px today: Earth drag 7 (115.0 degrees, 1.1 and 1.0 px, 0.89 px sag, 1,176 px from the planet), Moon zoom 2x (48.0, 1.2 and 1.1 px, 0.46 sag), JWST landed (53.7, 1.0 and 1.1 px, 0.47) and JWST zoom 2x (51.9, 1.0 and 1.0 px, 0.45). Whether this is the owner's hairpin is UNCONFIRMED; the root cause (refine() inserting 1 px segments where the fade ramp or the projected curve is steep) is not found and no code was changed (rule: stop when the reported hairpin does not reproduce).
### E4 corner gate, QUICK form (1280 px, today; the 640 px and fixed-date sessions did not fit the time)
152 states, 4 fail (above). Control 3f0326a fails Mercury (6 of 16 states, worst 75.8 degrees) and Saturn (3 of 16, 101.3 degrees) and not Mars (0 of 16 at today's clock; it failed on earlier dates: a clock dependence is likely, UNCONFIRMED). The `passes through its object within 1 px` check fails on a state with no projected object (null), worst measured 0.00 px.
### E8 frame time
Titan 120.8 ms against Saturn 110.9 ms, ratio 1.089 at load 1.87 (limit 1.10).

## A17f: the bent moon tail (found with rendered pixels)

The A17e projected-vertex measure could not see it, and its "camera on the tangent" sweeps never set the camera (setState is ignored while a body is focused; the camera must be freed with reset() first). Rendering the frame with and without each object, `scripts/satpov-v2-gate/moonpixel.mjs` found it on the real page (Mars chip, Navigate here, Deimos, then looking about the moon): the thick white line with a rounded or sharp bend 200 to 600 px from the moon is the moon's TAIL (createTail), not its orbit line. Deimos, 1,404 states (36 azimuths x 13 elevations x 3 zooms, 1650 px, DPR 1): 93 states bent over 10 degrees on the control (f94f95e), worst 161.7; vertex measure 0 in all of them. Two causes in tails.ts: (1) the tail's length comes from the on-screen orbit radius, which is huge when the camera is near the orbit, so it walked 26,000 km (599 segments) and showed the orbit's far part folded end on (the line has had a path-distance fade since A15b, the tail had none): the walk now stops at 5 camera distances of depth, the line's own limit (bodies.ts passes it); (2) every `break` in the sampling loop left only the inner loop, so after a gap (a sample behind the camera, or the cut falling inside a multi-thousand px step) the outer loop joined later orbit vertices to the last sample with a long streak (the last point was at 10,695, -7,851 px): `break walk` now leaves both loops, and a cut inside a step longer than 8 px ends the tail at the last sample. v2 chunk 62,495 B (limit 62,500; dev-only read-outs in bodies.ts are no longer filled in the production build, which paid for the fix).
Fixed tree, tail-only verdict, 1650 px DPR 1, azimuth step 20, zooms 1 and 0.55: Io, Titan, Phobos, Mimas, Deimos 0 bent of 468 each (before the labelled break: Io 38, Titan 2, Phobos 1, Mimas 2). Deimos full 1,404 states: 0 bent after the depth cap (before: 93). Control, tail-only: Io 32 of 468 bent (worst 151.2). NOT RUN: control for the other four moons with the tail-only verdict, 1280 px and DPR 2, Phobos/Mimas at the finer step, Moon, planets and craft lines (same drawing path for the tail: planets use the `linear` branch, which the labelled break also covers; not measured), moontex, moonlock, moonfly, moonglobe, moonradii, select, clickjitter, the moon-orbit gate and F4. The line's own pieces are reported by the gate, not judged (the line's two limbs cross and the centre-line fit merges them).

## A17g: a moon's tail fades out where it ends early

Owner (eae02c7): the tail "just abruptly ends". Reproduced with rendered pixels (Phobos, Deimos, Io, Titan, Mimas; 1650 px, DPR 1; azimuth step 20, elevations -60 to +60 step 20, zooms 1, 0.55, 0.4; 1,890 states): on eae02c7 the free end of every tail that is cut early sits at full brightness (96 to 100% of peak in the rendered profile; vertex alpha 99% of peak at the last vertex in 1,125 of 1,125 tails on Phobos, Deimos and Io). Cause: the A17f depth cap, the cut inside a long step and the near plane all end the walk before the tail's length, where the opacity (1 - arc/L)^1.6 is still high.
Fix (tails.ts): a tail that ended before its length now fades linearly to nothing over its last 30 segments or 30% of them (about 60 px or more), or over all of a shorter tail; tails that reach their length are unchanged. The dev-only read-outs (drawn, ownLine, ownTail, satLine) are no longer returned by the production build (the gates read them through bodiesDev on the dev server), which paid for it: v2 62,424 B (limit 62,500).
moonpixel now also reads the tail's vertex alphas: fixed, 0 of 1,878 tails (10 segments or more) end above 5% of their peak and none has a step over 15%; the control (eae02c7) fails: 1,125 of 1,125 end above 5%. No bends (0 of 1,890 states). The rendered brightness profile (per-bin maxima include the strip's feather and the blend beneath) is reported, not judged: 116 of 144 pieces still read above 5% at the last bins with the linear ramp.
Final code: moonglobe 9/9 (first-load requests equal to the control), moonradii 5/5, select 4/4, moontex 15/15, moonlock 9/9, moonfly 12/12 (ratio 1.097 at load 10.4), npm test 942 pass, eslint clean. NOT RUN: clickjitter, moonorbit (Europa 2026-03-01 hook from A17e not re-measured), the low-load frame-time run, planet and craft tails in the states where they draw (the ramp applies to every tail that ends early), the Moons and Labels gates, Earthlook, the tail check, the corner gate's 640 px and fixed-date sessions.

## A17h: owed gates on 8bb7a34 (no product source changed)

- clickjitter: HEAD 6 of 6; control ce83989 3 of 6 (moons 56 of 184, planet markers 24 of 32, planet names 0 of 15; drags and no-fly pass).
- moonorbit (vertex measure, unchanged limits): 8 of 13 on HEAD. Failures: today 1280 Io 25.5 degrees on 1.2 and 2.1 px segments 57 px from the moon; today 640 Titania 1.1 degrees (limit 1) on 54 and 24 px; 2026-12-12 Triton 59.7 on 1.1 and 2.9 px, 3 px from the moon; 2027-01-15 Io 102.3 on 1.4 and 1.1 px, 3 px from the moon; 2026-03-01 Europa 34.1 on 1.2 and 2.2 px, 41 px from the moon (the A17e case); 1.0 to 1.4 degrees (Moon, Dione, Miranda, Titania) on segments of 25 to 66 px. New `--pixel` mode (frame with and without the line, +-40 px window around the flagged vertex): at 7 of the 8 flagged views no stroke pixels fall in the window (the spot is behind the globe); Europa 2026-03-01 has a drawn stroke 5.5 px wide with a 7.7 degree bend (under 10); screenshot /tmp/a17h/pix-Europa-2026-03-01-1280-dir2.png.
- Planet tails (`tailpixel.mjs`, same mask threshold 3 on c555150, eae02c7, HEAD): no bend over 10 degrees on any tree (615 states each). System-view tail length identical on all three (Jupiter 32 px mean; Mars and Earth system tails do not draw at the standard view on any tree). Focused-planet sweep (180 states each; the tail never draws in the landed view): mean length Mars 444 / 444 / 434 px, Jupiter 323 / 321 / 313, Earth 478 / 478 / 473 (c555150 / eae02c7 / HEAD: 1 to 2.5% shorter than c555150). Vertex opacity at the end: c555150 up to 40.6% (Mars), 16.5% (Jupiter), 62.3% (Earth) of peak in 165 tails above 5%; eae02c7 189 tails; HEAD 0. Craft draw no tail object (canvas strokes in craft.ts).
- Frame time (Titan vs Saturn, limit 1.10): 1.108 at load 1.83, 1.095 at 2.53, 1.091 at 2.29 (earlier: 1.101, 1.043, 1.096, 1.089, 1.097 at 10.4).
- Regression on HEAD: moonpixel 3 PASS (1,890 states, 0 bent; 0 of 1,881 tails end above 5%; 0 steps; pixel profile INFO 110 of 151 above 5%), moontex 15 of 15, moonlock 9 of 9, moonglobe 9 of 9 (first-load requests equal), moonradii 5 of 5, select 4 of 4, npm test 942 pass, eslint clean; chunks main 244,772, v2 62,424, moon globes 5,094, moons 6,575, craft 26,328.
- Corner gate QUICK (1280 px, today; 640 px and fixed dates NOT RUN): 4 of 152 states fail: Earth drag 7 83.2 degrees (1.0 and 1.1 px, 1,179 px from the planet), JWST landed 99.2 (1.1 and 1.1 px), JWST zoom 2x 68.7 (1 and 1 px), Moon zoom 0.5x 3.7 (16.1 and 7.6 px). Control 3f0326a fails Mercury 6 of 16 and Saturn 3 of 16, not Mars (0 of 16). NOT RUN: Moons and Labels gates, Earthlook.

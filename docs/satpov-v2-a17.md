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

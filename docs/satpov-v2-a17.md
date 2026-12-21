# SatPOV v2 round A17: moon radii, orientation and shapes

Read on 2026-12-20. Values are copied from the pages named here; a value not read from a source is marked `unconfirmed`.

## T1 mean radii (km)

Source: NASA/JPL Solar System Dynamics, "Planetary Satellite Physical Parameters", https://ssd.jpl.nasa.gov/sats/phys_par/ (read 2026-12-20; the page carries no update date). Column "Mean Radius (km)", described on the page as the "Radius of a sphere with the equivalent volume of the planetary satellite". Each row cites Archinal et al. (2018), Celest. Mech. Dyn. Astron. 130:22 (the IAU WGCCRE report, 2015). The page has no triaxial column.

The check `scripts/satpov-v2-gate/moonradii.mjs` reads the table rows below (lines that start with `| R |`): name, value in the viewer, status.

| R | Moon | Mean radius km | Sigma km | Status | Value in the code before A17 |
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

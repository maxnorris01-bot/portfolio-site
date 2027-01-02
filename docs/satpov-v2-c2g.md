# SatPOV v2 C2g: the Earth and Moon markers in View from here, the Moon as a true disc

Amendment: page chunk limit 62,500 to 64,000 (labelled amendment approved by the user on 2026-12-26). The size check that wrote 62,500 (`scripts/satpov-v2-gate/moonglobe.mjs`, the only place in the repo, apart from docs) now says 64,000; nothing else in it changed. The sky chunk's limit (30,000) is NOT amended and the chunk does not grow.

Method: headless Chromium (SwiftShader), real mouse clicks/drags/wheel, craft fixture on, the gate fixture plus the synthetic YAHSAT 1A of the previous round (52.7 E, 35,775 km; no network). "Before" is the unchanged head `cace74f` in a worktree on one dev server, "after" the working tree on another. Scripts and screenshots are under `/tmp/c2g/`. Times used: 02:00, 08:00, 14:00, 20:00, 23:00 UTC on 2026-12-26 and the page's real now. The load was 3 to 9 during some runs (the harness waited up to 5 minutes for 4 and then went on). The user judges the look.

## Why the engine's Moon phase disc is not shown in View from here
`drawMoon()` (`src/globe/engine.ts:2829`, called at about line 3858) paints the phase disc onto a canvas texture for the **Sky view**: an observer on the ground, `skyBodyList`, the Moon as a marker point whose size comes from `markerSizePx` (a fixed pixel size by magnitude, not the true angular size), the lit limb turned toward the Sun's place on the dome. The engine's globe/Earth view, which is what runs under View from here, never creates that marker, and the disc is a fixed-size sprite, not a sphere of true size. v2 has its own Moon sphere (`moonCopy`, bodies.ts, in the Earth pass, true radius in Earth radii, lit by the Sun's direction), but `backdrop.ts` sets the layer `bodies: false` while View from here is on ("v2's own globes stay out of the picture under the engine"), so the sphere was never drawn there; only the Moon's marker dot was, and that dot was the unexplained glow (docs/satpov-v2-d1.md).

Approach chosen (smallest): reuse v2's `moonCopy` sphere. View from here is detected as `layers.bodies === false` (nothing else sets it), so `backdrop.ts` (sky chunk) did not change. The sphere is drawn on `sp2-canvas` under the engine canvas, so the engine's opaque Earth hides it when it is behind the Earth, and it is a real sphere lit by the Sun's direction, seen from the satellite's own position, so size, place and phase come from the geometry and not from a formula.

## What changed per task
1. `bodies.ts`: the Earth pass uses `pose.up` (fallback `[0, 1, 0]`); `render()`'s pose type has `up?`. Roll error was 10.7 degrees after one 60 px drag and 63.1 after six (D1).
2. `bodies.ts`, `view.ts`: `placeAttachments(cam, visible, vfh)`: the native Earth marker is hidden while `layers.bodies === false` (View from here), in every Look; the solar views and the Earth views are unchanged.
3. `bodies.ts`, `view.ts`: in View from here the Earth pass also draws `moonCopy` and the Moon's marker, which keeps a small glow (0.8 of the marker size) only while the disc is under 8 px across. No new objects.
4. `labels.ts`, `mount.ts`, `view.ts`: the Earth-view branch passes `moons: 'Earth'` while View from here is on (the Moon's name exists through the same path as the planets' names). The names now use the pose v2 itself drew with (`view.lastPose`) and its field of view. Reason: the pose built from the engine through `earthaxes` differs from the one the backdrop uses by about 0.36 degrees (precession): 3.6 to 5.7 px at 60 degrees and hundreds of px at 1 degree. This also moves the planet and Sun names (C2f) onto their dots. `mount.ts` sends the Moon's screen place, radius, distance, lit fraction and apparent size to the page as `sp2-moon`; `labels.ts` takes a `grow` size so the name clears a large disc.
5. `earthsat.ts`: a Moon card (`sp2-scard sp2-mooncard`, same look as the star card), and a capture-phase tap handler on the engine box: a tap on the disc (radius +3 px, at least 12 px) or on the "Moon" name opens the card, stops the event, so no star is picked, and closes any star card (the card's own Deselect). The Moon card closes when a star card opens, on Deselect, and when View from here is left. It uses the page's Escape stack (`sp2-cardopen`).
7. `earthsat.ts` `noteTick()`: when Look is Out, the loading line is hidden (only while "Loading today's imagery" would show: tiles drawn 0 and not offline). Down and Ahead unchanged.
8. Budgets (below).

## Task 6: audit of View from here (T = 2026-12-26 20:00 UTC, Look Down; the other looks differ only in what is in front of the camera)
Canvases on the page: `sp2-canvas`, the engine canvas, `sp2-xf`, `sp2-ovcv`, `sp2-satcv` (`sp2-craft` is not present in this run; the craft layer draws no sprite in View from here).

| Canvas | Object | World position | On screen | Labelled | Selectable | Action |
|---|---|---|---|---|---|---|
| sp2-canvas, sky scene | star glow sphere (1,225 vertices), star Points (118,217 vertices) | at the camera | whole view | n/a | stars: yes (tap picks the nearest star) | none |
| sp2-canvas, solar pass | Sun body (sphere 4,753 vertices) + corona plane + glow marker 58.8 px | 0.984 AU | (825, 344) | "Sun" | no: a real click picks the nearest star | none |
| sp2-canvas, solar pass | planet markers: Mercury 23.4 px (1.44 AU), Venus 23.4 (0.61), Mars 23.4 (0.96), Jupiter 18 (4.67), Saturn 18 (9.30), Uranus 18 (18.6), Neptune 18 (29.9) | AU | one marker per planet, each at its label when on screen (Mercury (838, 313)); the others were off screen or behind the camera in this snapshot | yes, when on screen | no (a real click on Mercury's dot picked a star, HIP 88560) | none |
| sp2-canvas, Earth pass | Moon sphere (true disc) + Moon glow marker only under 8 px | 52.9 Earth radii | off screen here | "Moon" when on screen | yes (this round) | new |
| sp2-canvas, Earth pass | two `LineSegments` (2,016 and 96 vertices) at the Moon's position | 52.9 Earth radii | not measured | no | no | NOT hidden: they are lines, not markers; they are the Earth pass's orbit/tail strips and were already drawn before this round; reported, not changed |
| sp2-canvas, Earth pass | Earth marker | 6.6 Earth radii | (was at the screen centre, drifting with a drag) | no | no | HIDDEN (task 2) |
| engine canvas | Earth sphere + two 4,225-vertex meshes (atmosphere/shading layers) + one Points object of 301 satellite dots | at the origin | the Earth disc and the satellite dots | no names | no: the engine's pick is off in View from here | none (the dots are the "Satellites" layer, which has its own toggle) |
| sp2-satcv, sp2-ovcv, sp2-xf | 2D overlays | n/a | 0 pixels drawn in View from here in this snapshot (xf has opacity 0) | n/a | n/a | none |

Diameters (computed from the real distances at the satellite and a view 564 px high; the drawn marker sizes are fixed): at 58 degrees the Sun is 4.8 px; at 1 degree 305.5 px. Planets (true size, px): 58 degrees: Mercury 0.01, Venus 0.07, Mars 0.02, Jupiter 0.10, Saturn 0.04, Uranus 0.01, Neptune 0.01; 1 degree: Mercury 0.73, Venus 4.25, Mars 1.53, Jupiter 6.47, Saturn 2.70, Uranus 0.59, Neptune 0.36. The planets are drawn only as 18 or 23.4 px marker dots, whatever the zoom; only the Sun and the Moon are discs. A real click on the Sun's dot or on Mercury's dot selects no body: it opened the card of the nearest star (HIP 89915 and HIP 88560). Nothing was hidden by the audit.

## Checks
**A. Before and after** (6 times of day, Down/Ahead/Out, drag 0 and after six real 60 px upward drags: 36 cases): Earth-pass Earth marker objects visible: before 24 (this includes the cases where the marker was off screen; on screen it sat at (612, 283) at drag 0 in Down and drifted to (977, 411) after six drags at 14:00), after 0. The "bright pixels in a 16x16 box" figure is not a usable test at the Earth disc's centre (the Earth itself is bright there: 137 pixels before and after at 08:00 Down), so the object count and the screenshots (`/tmp/c2g/a-before-*.png`, `a-after-*.png`) are the proof.

**B. Moon position and size** (T = 23:00 UTC, Look Out; astronomy-engine Moon and Sun, the satellite's position, projected through the engine's own look camera):
- Position, drag 0: predicted (778.3, 233.4); drawn sphere centre (778.6, 233.4); the name/click place (778.6, 233.4): 0.3 px. After six 60 px drags: predicted (842.1, −190.9), drawn (842.5, −190.8): 0.4 px (target 3 and 7 px). 14:00 Down: predicted (413.6, −134.4), drawn (413.3, −134.4); after six drags (−162.2, −2181.6) against (−164.0, −2182.5): 2.0 px. After 16 drags the Moon is behind the camera in both the prediction and the drawing (pitch limit), so no number exists there.
- Diameter against the computed angular size (0.616 degrees, 323,010 km from the satellite): zoom 60: expected 5.3 px, drawn 5.3 by the event (8 to 10 px measured on the screenshot including the glow); zoom 20: 17.2 expected, 17 measured; zoom 10: 34.7 expected, 34 to 35 measured; zoom 2: 173.8 expected, 170 to 175 measured; zoom 1: 347.6 expected, 345 to 349 measured. At 60 degrees the measured 8 to 10 px counts the small glow, the disc is 5.3.
- Phase: computed lit fraction 0.879 (the card shows 88%). The drawn sphere has a soft Lambert terminator and an ambient level (the unlit side is not black), so its lit area cannot be measured sharply: by brightness threshold the lit share reads 0.67 to 0.98. Not confirmed numerically. Lit-limb direction on screen (centroid of the bright pixels): −103.8 degrees against the Sun's direction −102.5 degrees (1.3 degrees apart).

**C. Name and click** (T = 23:00, Out; `/tmp/c2g/c-label.png`, `c-dragged.png`, `c-zoomed.png`, `c-moon-card.png`, `c-moon-after-star.png`): the "Moon" name sits right of the disc at (791, 227). A real drag of 150 px left moves the name by (173, −7) and the disc by (173.2, −7.4); five stars 23 to 34 px from the Moon moved (177, −11), (182, −8), (167, −10), (184, −7), (184, −6). Three wheel notches (60 to 39.4 degrees): the disc's distance from the centre and all five stars scale by 1.61; the disc radius goes 2.6 to 4.2 px. A real click on the disc: the Moon card opens, with `Distance from satellite 323,010 km`, `Lit fraction 88%`, `Apparent size 0.62°`, no star was picked (a star card that was open closed). The phase name is not computed by the v2 code and is omitted. A real click on the "Moon" name does the same. With a star selected (Procyon, by a real click) a click on the Moon closes the star card and opens the Moon card; a click on the star then closes the Moon card and opens the star card again. The satellite card stays open throughout. Deselect clears the Moon card. Escape with the Moon card open leaves View from here first (the Moon card closes with it, the satellite card stays); a second Escape deselects the satellite.

**D. Occlusion:** T = 2026-12-18 03:00 UTC (the Moon centre is 5.25 degrees from the Earth's centre, the Earth's disc has a radius of 8.7 degrees; astronomy-engine and the TLE). The Moon event is flagged hidden; a 16x16 box at the Moon's place on the screenshot has mean 115.4, max 214 with the Moon's canvas on and the same 115.4 and 214 with it hidden: the Moon adds nothing to the picture (alone, without the engine canvas, the same box has mean 15.1 and max 175). The sphere is drawn, the Earth covers it. `/tmp/c2g/d-2026-12-18-engine-on.png`. Partial cover (Moon on the limb) was not found with a clean measurement.

**E. Labelled planets and Sun, before and after** (30 fixed-time cases; the "real now" cases were left out because the page's own clock moved between the two runs): 42 on-screen dots compared, largest move 1.0 px, none above 2 px; the set of names is the same in every case. The names themselves moved by up to 5.1 px (they now sit on the dots, see task 4). Solar-system view and Moon focus: 0 of 689,208 pixels changed (levels above 8). Earth view after the chip and "Navigate here": 35,274 pixels (5.1 percent) differ, all inside the live Earth disc (cloud and tile loading); a control (two runs of the unchanged code) differs by 16,094 pixels (2.3 percent) in the same place, and 0 pixels differ outside the disc in either comparison, so the changed pixels are the live Earth imagery; not separable further. Screenshots: `/tmp/c2g/v-{before,before2,after}-{system,earthchip,moon}.png`. The Earth's own marker is still drawn in the solar-system view (one Earth-coloured marker object visible before and after, 1 and 1).

**F. Exit and re-enter:** entry 1 and entry 2 of View from here: Earth marker objects 0 and 0, Moon sphere drawn, Moon at (778.6, 233.4) both times; after Exit, "Back to solar system": the Earth marker object is visible again (1).

**G. "Loading today's imagery":** with the tile hosts delayed by 25 s: unchanged code: Look Out right after View from here opens, the line stays "Loading today's imagery" at 1.3, 5.3, 9.3, 13.3 and 17.3 s; new code: hidden at the same times. Back to Down and then Ahead: "Loading today's imagery" shows again (unchanged). With normal tile loading both versions showed the credit line throughout.

**H.** `npm test`: 942 pass, 0 fail. `tsc -b` and `eslint src/satpov2`: clean.

## Chunk sizes (bytes, from `dist/assets` after `npm run build`; measured with `wc -c`, not by running the gate that holds the limits)
| Chunk | Before | After | Limit |
|---|---|---|---|
| main | 244,772 | 244,772 (+0) | 244,772 |
| v2 page | 62,485 | 63,337 | 64,000 (amended from 62,500) |
| sky (`backdrop`) | 35,689 | 35,689 (+0) | 30,000, not amended, already over before this round |
| craft | 29,359 | 29,359 (+0) | 32,000 |
| engine (`earthengine`) | 15,272 | 17,088 (+1,816) | none set |

The engine chunk grew by 1,816 B (the Moon card, the tap handler, the Out rule in `earthsat.ts`). The brief lists 15,272 under "unchanged"; if that is meant as a cap, the Moon card code can move to the craft chunk (it has about 2,641 B of room). Not done without your word.

## Gates
Updated, not run: `scripts/satpov-v2-gate/moonglobe.mjs` (the page chunk limit only). Not run (final gate round): Earthlook, Hand-off, Nav, Navintent, click-jitter, flags, contrast, readability, Moons, moonfly, moonlock, craft, corner, shells, tails, skytools, earthsat, craftorbit, moonglobe.

## Unconfirmed or open
- The drawn lit fraction (soft terminator and ambient) cannot be measured sharply; only the direction and the computed value are reported.
- A Moon half behind the Earth's limb was not tested; the click and name are blocked once the Moon's centre is inside the Earth's disc.
- The two `LineSegments` in the Earth pass (2,016 and 96 vertices) are drawn in View from here and unlabelled; not touched.
- The Moon's brightness and the unlit side use v2's existing Lambert material (ambient 0.35); whether that reads well is yours to judge.
- The moons/Earth-pass `moonsFor` flag is stale in View from here; the new code does not depend on it.

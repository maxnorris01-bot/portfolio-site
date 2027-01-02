# SatPOV v2 D1: the unlabelled glowing object in View from here (YAHSAT 1A)

Report only: no file under `src/` or `scripts/` was changed. Method: headless Chromium (SwiftShader), real mouse clicks and drags, dev server `VITE_SHOW_SATPOV_V2=true npm run dev` on port 5199 (pid 96300, stopped at the end). Scratch scripts and screenshots are under `/tmp/d1/`. The sandbox cannot reach the real catalogue, so the page was served the gate fixture with one object added: a synthetic YAHSAT 1A (NORAD 37393) TLE built to sit at 52.7° E, altitude 35,775 km (sub-satellite 0.04° N, 52.7° E). Times used: the page's real now (2026-12-27 03:37 UTC) and `?t=` values on 2026-12-26 (02:00, 08:30, 14:00, 17:00, 20:30, 23:00). At the real now, nothing unlabelled was in view (Down: Saturn and Neptune dots, both labelled), so the object was reproduced at other times of day. The machine load was 5–9 during most runs (above the 4 limit); the numbers are positions, not timings.

## Verdict
The object is a v2 **planet marker sprite** in the **Earth body pass**: the **Moon's marker** (grey/white, 23.4 px, 50–61 Earth radii away) and the **Earth's own marker** (blue, 23.4 px, 6.6 radii, at the Earth's centre). They are drawn by `src/satpov2/bodies.ts` (`pointMarker`, attached by `attach()` at line 175–179, placed by `placeAttachments`, drawn by the pass in `render()`), on the `sp2-canvas` under the engine canvas. The Earth pass sets its camera with `camera.up.set(0, 1, 0)` (`bodies.ts:272`), ignoring the satellite camera's `up`. The solar pass (`view.ts:137`, `camera.up.set(...(pose.up ?? [0,1,0]))`) and the star sky use the right up. So in the Earth pass every object off the optical axis is rolled about the screen centre by the difference between the look camera's up and world up, and that roll grows as the view is pitched.

## 1. Reproduction (real input)
`/tmp/d1/c.mjs`, `e.mjs`, `s.mjs`: select YAHSAT 1A, real click on View from here, real clicks on the Look buttons, screenshots `/tmp/d1/s-<time>-{down,forward,outward}.png`. At 14:00 UTC Down, the unlabelled Moon marker is at scene px (1074, 266) (page px about (1103, 412)): a small white glow to the right of the Earth with no name (`s-2026-12-26T140000Z-down.png`). The Earth marker is at (612, 283), behind the Earth disc, until the view is dragged (see 3d). I did not see the very large glow in Max's screenshots; its size here is the 23.4 px marker size, as for Venus and Earth.

## 2. Elimination (each switched off alone, then restored)
Method: a 16×16 px box around the object on a real screenshot; "before / off / restored" counts of pixels brighter than 120 (of 256). State A: Moon marker at (1074, 266), no drag. State B: Earth marker at (769, 348) after three real 60 px drags up. (State A's box also holds star glow, so its numbers are noisier; the clear signals are in B.) Script `/tmp/d1/el.mjs`.

| Switched off | State A (Moon) | State B (Earth) | Meaning |
|---|---|---|---|
| `sp2-canvas` hidden | page background shows (256/256 bright) | same | everything v2 draws is on this canvas |
| engine canvas | 13→12 | 9→9 | not drawn by the engine |
| `sp2-craft` | canvas absent here | absent | not the craft layer |
| `sp2-satcv` | 13→14 | 9→9 | not the satellite overlay |
| `sp2-ovcv` | 13→12 | 9→9 | not the star overlay |
| `sp2-xf` | 12→11 | 9→9 | no |
| layer `markers:false` | 13→2 (mean 50.8→22.7) | 9→0 (mean 29.4→11.7) | **it is a marker** |
| layer `sun:false` | 14→15 | 9→9 | not the Sun |
| layer `orbits:false` | no change in the object | 9→8 | no |
| star Points (`__sky.points`) | 47→49 | 9→9 | not a star |
| sky glow sphere (`__sky.sphere`) | 47→45 (mean 68→59) | 9→9 | no (only the Milky Way glow) |
| solar-pass planet marker sprites hidden | 45→43 | 9→9 | not a solar-pass planet marker |
| Sun glow/body hidden | 43→43 (mean 66→56) | 9→9 | not the Sun |
| **Earth-pass markers hidden** | **43→35 (mean 65→49)** | **9→0 (mean 29.3→11.7)** | **this is it** |
| all single-vertex Points | 41→33 | 9→0 | same |

Objects whose projected position lands within 20 px of the object, projected with the camera that is used to draw (captured from `renderer.render`, i.e. the look camera, fov 60, aspect 2.163) — state A (14:00 Down) before the first drag: the only object near (1074, 266) is a one-vertex `Points` (grey, colour (0.58, 0.58, 0.58), `uSize` 23.4, world distance 61.29 Earth radii) in the Earth-pass scene. State B: the one-vertex `Points` (blue (0.07, 0.37, 1.0), 23.4 px, distance 6.61 radii) in the same scene. Projection with a "system camera" (position of the satellite, looking at Earth's centre, up from the engine, fov 40, which is what the under-layer used before B1) puts the Moon marker's direction elsewhere; I report this one only as the old fixed 40° behaviour: v2 no longer uses it (`backdrop.ts:86–95` renders v2's picture with the satellite's camera), so I did not rebuild it.

## 3. Direct answers
**(a) Which object, which function.** `pointMarker(color, px)` (`bodies.ts:62`), instanced by `attach()` (`bodies.ts:173`, called for every body at line 179, one copy per frame in `chain(body)`; the Earth-frame copies of the Earth and Moon markers). Drawn by `bodies.render()` (`bodies.ts:239`, camera set at line 270–273). The glow is the marker fragment shader; size `MARKER_PX × settings.markerInner` = 23.4 px.

**(b) Body, star or other.** A body. The white one is the Moon (marker colour 0.58 grey) and the blue one is the Earth (marker colour (0.07, 0.37, 1)). Direction check against the Moon's computed direction from the satellite (astronomy-engine GeoVector minus the satellite, projected through the engine's own camera, which I validated on the Sun: marker vs prediction within 1 px at drag 0 and within 7 px after 16 drags):
- 14:00 Down: marker (1074, 266), predicted (414, −134). Distance from the satellite 61.29 Earth radii in both, so it is the Moon rotated about the screen centre by about 113° (angle of the marker relative to the centre −2°, of the prediction −115°; both 462 px from the centre).
- 23:00 Out: marker (612, 109), predicted (778, 233): 207 px apart.
So the Moon marker is **not at the Moon's direction** (not "the Moon where the Moon is"), which is why it looks like an unexplained object. The Earth marker is right only at the screen centre: Down, no drag: (612, 283) against the engine's Earth centre (612, 283).

**(c) No label, no selection.** Labels (`labels.ts`, fed by `mount.ts`'s Earth branch) exist for the planets and Sun; the Earth label is hidden by the "a name never sits on a globe" disc rule and the Moon's name is only a target while its host is the focus (`moons`), which the Earth-view branch no longer passes. The marker is a non-interactive sprite: a real click on it (cursor stays `auto`) did not select it. The click selected the nearest catalogue star instead (a star card opened, a "Mars" label stayed). Picking only exists for engine satellites (the engine's pick) and stars (`skytools` tap); v2's solar-view picking is off while the engine is shown.

**(d) Why it moves differently from the stars.** Six real drags of 60 px up in Down (14:00, `/tmp/d1/g.mjs`, `g3.mjs`), screen shifts per drag in px (x, y):
- Stars (5 within 160 px of the centre, indices 62, 121, 242, 254, 308): (−1..3, −54), (0, −56), (−3, −57), (1, −57), (3, −57) at drag 1, growing to (−12..19, −61..−107) at drag 6. They track the engine camera (the Earth disc centre moves (0, −55) at drag 1, (0, −82) at drag 6).
- Earth marker: (50, 22), (52, 21), (55, 22), (61, 21), (68, 21), (79, 21). It moves to the right and slowly down, i.e. away from the Earth disc, and after drag 6 it is at (977, 411) while the disc centre is at (612, −104).
- Moon marker: (105, 21), (135, 20), (184, 19), (274, 17), (460, 14), (966, 6): leaves the view by drag 8.
Camera check (`g2.mjs`): the Earth-pass camera rotates by the same angle as the engine camera (6.39° per drag, 38.56° vs 38.34° at drag 6) but the rotation of (Earth-pass camera × engine camera⁻¹) drifts by 10.68°, 21.33°, 31.93°, 42.44°, 52.83°, 63.06° (it is 0 for the star pass): a roll error that is a function of the pitch. The solar-pass Sun marker stays within 1–7 px of the engine-camera prediction for 16 drags.
Look-up limit: the engine's pitch limit is reached at drag 14 for both: the Earth centre stops at (612, −6629), the Earth marker at (7517, 596), the Moon marker had left the view at drag 8. So they stop together; the marker only "appears to stop" because it has by then been carried far off screen and its last motion is small (21 px per drag vertically) next to the stars' 55–100. In Out at 23:00 the Moon marker moves (−59, −17) at drag 1 and leaves the view (x −21307) by drag 13; the prediction moves (+3, −56).

## 4. Ghost planet markers
Per look, listed from the scene dumps (14:00, 17:00, 20:30, 23:00, 02:00, 08:30): no planet is drawn twice. Each solar-pass planet marker (Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune) appears once, in the solar scene, at the position of its label (e.g. 14:00 Down: Mars marker (512, 140), label Mars; 14:00 Out: Saturn (619, 194) and Neptune (606, 250), both labelled). A marker without a label is either off the label area (14:00 Down, Jupiter (477, 12): under the header) or in the Earth pass (Earth, Moon). The Earth-pass Earth/Moon markers are the only "second" copies; the solar-pass Earth marker is hidden (`view.ts:173`). So no planet has a second on-screen position.

## 5. Proposed fix (not applied)
`src/satpov2/bodies.ts`, line 272: `camera.up.set(0, 1, 0)` → `camera.up.set(...(pose.up ?? [0, 1, 0]))`, and widen the type of `render()`'s `pose` parameter at line 239 to `{ pos: Vec3; target: Vec3; up?: Vec3 }` (`view.ts` already passes the full pose). The frames only translate and scale, so the same up applies in every frame. Effect: the Earth marker stays at the Earth disc centre (behind it), the Moon marker sits at the Moon's true direction (a white dot still without a label, which is a separate choice), and the roll drift goes away. Chunks: `bodies.ts` is bundled in the v2 page chunk (62,485 B, limit 62,500): the change is about 14 B (62,499 expected, so it fits with 1 B to spare; I did not build it). Main (244,772), sky (35,689) and craft (29,359 of 32,000) do not change. If the 62,500 limit is missed, trim elsewhere in `view.ts`/`bodies.ts`.

## 6. "Loading today's imagery" while looking Out (not fixed)
`src/satpov2/earthsat.ts` line 66–68, `noteTick()`: in View from here, every frame (`frame()` at line 145), `want = offline ? "Couldn't load…" : st.drawn > 0 ? "Imagery: NASA GIBS…" : "Loading today's imagery"`. The initial text is also set at line 62. With the Look set to Out the Earth is behind the camera, so no tile is wanted or drawn and `st.drawn` can be 0 (when Out is chosen before the first tiles arrive, or after they are evicted), so the loading text never gives way. It should be hidden whenever `preset === 'outward'` (no Earth in view; also when the Earth is off screen in the other looks) and shown again for Down/Ahead only. I could not reproduce it here: in my run Out kept the credit line "Imagery: NASA GIBS, VIIRS NOAA-20, 2026-12-26" with 2 tiles drawn for 20 s after an immediate Down→Out (`/tmp/d1/im.mjs`), so this item's trigger (zero tiles drawn) is UNCONFIRMED.

## Unconfirmed
- The very bright, large glow in Max's screenshots was not reproduced at that size; a glow of the same colours at the same kind of position was.
- A real YAHSAT 1A TLE was not available (no network); the synthetic one has the same orbit class and altitude.
- The "system camera" projection is described but not computed (see section 2).
- State A's elimination numbers include star glow and are noisy; state B's are clean.

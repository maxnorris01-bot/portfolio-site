# SatPOV v2 Moons A: checkpoint 1

Branch `feat/satpov-v2-moons-a`. Gates run headless (Playwright, SwiftShader); the scratch main is an archive of main's tip.

## Amendment 7: the tail fade by distance, and planet tails only in the solar-system view

### Why amendment 6 failed in Safari, measured
Measured on the amendment 6 build with the fake clock at 60 fps, the focused tail takes **0.22 s (Neptune), 0.22 s (Saturn) and 0.23 s (Jupiter) to fall from 0.9 to 0.1** in the 4 s flight in. The disc grows from 20 to 80 px in the last few percent of an exponential approach, so the fade was smooth per frame and too short to read as a fade. The amendment 6 gate (F-T2) checked only the largest change per frame (0.07 to 0.08, within its limit), never how long the fade lasts, so a very short smooth fade passed. It also only looked at the focused planet, so the other planets' tails staying on screen (level 1.00 for every other outer planet while landed on Neptune) was not tested.

### The fix (committed)
- `src/satpov2/view.ts`, `src/satpov2/mount.ts`: one factor g multiplies every planet's tail. With no target (whole-system and inner-system zoom) g = 1. With a target (a flight to a body, from a body, or a focus; a flight between two bodies uses both, taking the smaller g; Back uses the body it leaves) g falls linearly in log d, then smoothstep, from 1 at d = 2a to 0 at d = TAIL_NEAR * a, d the camera's distance to the target and a its orbit radius ((nearest + farthest distance from the Sun) / 2; for the Moon it is Earth's, 1 AU). In a focus view g = 0, so no planet tail is drawn, the focused planet's own and every other's; the moons' tails in the Show moons view are separate and unaffected; the orbit rings are unchanged. The focused planet's own-pass tail still exists but receives the same g (it is 0 once landed; the pass takes over from the solar pass at 3,000 radii, where g is small for the outer planets and about 0.45 for Earth under the earlier 0.01 rule, so it is kept for continuity).
- Deviation: the specified end of the range, 0.01 a, gave a 0.9 to 0.1 fade of 0.92 s (Neptune), 0.78 s (Saturn) and 0.78 s (Jupiter), under the 1.0 s gate. The end is now 0.0005 a. Landing is at 3.6 radii, which is inside that for every planet (Jupiter 1.7e-3 AU against 2.6e-3 AU), so g is 0 on landing. Earth's hand-off at 25 radii is at g about 0.02 and v2 stops drawing there anyway; the Earth hand-off gate is unchanged (11 of 16, the same five fails).
- Result: 0.9 to 0.1 takes **1.18 s (Neptune), 1.20 s (Saturn), 1.23 s (Jupiter)**; the largest change per frame is 0.01.
- Reset has no flight (the camera jumps to the whole-system view), so the tails come back at once there; Back and the System chip fly out and fade them in over the flight.
- Whole-system start of a flight: Neptune is about 50 AU from the camera, inside its 2a = 60 AU, so its tail starts at 0.99 and wobbles by 0.01 in the first frames.

### Gates (tails.mjs, 31 of 31), each with a failing control
- F-T4: the level falls from 0.9 to 0.1 in at least 1.0 s (1.18 to 1.23 s). Control: the amendment 6 build, 0.22 to 0.23 s, fails.
- F-T5: landed on Neptune, Saturn or Jupiter every planet's tail level is 0 and no tail pixel is drawn; after Back every planet is back at its whole-system level (1 for the outer four, the inner four have no tail there). Control: the amendment 6 build (other planets at level 1.00 when landed) fails.
- F-T1 (never rises, starts near 1, is 0 at landing with no tail pixel), F-T2 (largest change per frame 0.01, limit 0.08) and F-T3 (back at 1 after Back) pass. Labelled amendment: F-T1 and F-T2 tolerate a 0.01 wobble and a start of 0.95 or more, because the fade is by distance and the camera swings in the first frames. Control for F-T2 (the pre-amendment 6 build, a change of 1.00) still fails.
- The gate reads a planet's own-pass tail only while that pass is active (the object keeps stale values after).
- T3 clutter, T5 moons, S1, S2, T6 and the amended baked values: pass unchanged (brightness gate 19 of 19).

### Regression (the gates that the changed files touch)
| Gate | Branch |
|---|---|
| npm test, tsc, lint, build | 936 pass, pass |
| flags, flags control | 27 of 27 each |
| Moons gate | 40 of 40 |
| Tails gate | 31 of 31 |
| Brightness gate | 19 of 19 |
| solar | 17 of 17 |
| focus | F3, F8 fail (baseline) |
| landing | 15 of 16, Saturn 390 fails (baseline) |
| hand-off | 11 of 16, the same five known fails |
| nav | 54 of 54 |
The rings, imagery, contrast, drag and L3 gates were not re-run (no changed file affects them).

### Chunks
Main chunk 244,772 B, +0 B. v2 chunk 41,312 to 51,810 B: **+10,498 B, 2 B under the 10,500 B cap** (amendment 6 ended at +10,175 B). Astronomy-engine chunk 71,355 B (+5,453 B, unchanged).

### Renders
`/tmp/satpov-v2-moons-a-shots/amend7/` at 2x, canvas only: the flight in to Neptune at 1, 2, 3 and 4.3 s (`flight-neptune-25/50/75/100`) and `jupiter-show-1280` (five in all, as the list asked for four frames and one more). With this fade the Neptune tail is already gone by the 2 s frame: it fades over roughly 0.7 s to 2 s of the flight.

### Tuning panel
Untouched and uncommitted (`src/satpov2/tunepanel.ts` and the two added lines in `src/satpov2/SatpovV2Page.tsx`); every commit used explicit paths.

## Amendment 6 (final): Max's values baked, the tail fades out on zoom-in, full regression chain

### Part 1: Max's tuned values are the committed defaults
`src/satpov2/settings.ts` DEFAULTS are now exactly his panel JSON (inner ring 1.2 css px, outer ring 2 css px at brightness 1.3, inner markers 1.3, Sun 2.45, Jupiter tail 1.2/1.1, Saturn 1.3/1.05, Uranus 1.1/1.45, Neptune 1.7/1.35, tail length 2, chips 1.15 / 15 px / centre). Verified with `verify-bake.mjs`: the whole-system view and Jupiter with Show moons rendered at 2x (1280x640), the previous build with the panel values applied against the baked defaults: 3,276,800 pixels each, 0 channel values differ (largest difference 0 of 255). The panel's Reset now returns to these baked values (checked: after a Reset the chip alignment reads `center`).
- Resulting tail lengths (formula (6 + 0.14 R), times tail length 2, times each planet's size) at 1222 px wide: Jupiter 30.3 px, Saturn 47.6, Uranus 70.3, Neptune 166.5 (it runs off the bottom of the view); Mercury to Mars have none (ramp 0 to 0.04).
- Moons: Jupiter's tail settings for every moon tail; the Galilean moon rings follow the outer-orbit settings, the Moon's ring and marker the inner settings.
- Chip alignment centre uses `justify-content: safe center`; at 390 px the strip still scrolls and both ends are reachable (gate: first chip 6 px in at scroll 0, last 6 px in at the end).
- Baked values that made a gate fail (values kept, gate amended with a label and a failing control):
  - T6 width: the outer ring is 2 css px and tails are 3.6 css px times their size, so Uranus is 1.98 times its ring (Jupiter 2.1, Saturn 2.5, Neptune 2.1). The limit goes from 2.5 to 1.8; the control (a tail at the ring's width and colour, 0.85 to 1.1 times) still fails.
  - T5 own line dimmed: Max's outer brightness 1.3 puts the dimmed Jupiter line at 17 above the background (limit 16). The limit goes to 20; undimmed it is 234 and still fails.
  - V3 marker diameter spread: Mercury's marker is 1.3 times larger, so the spread is 0.63 against 0.5. The limit is 0.5 times the largest marker multiplier (0.65); the new control (a marker that grows with the zoom, 2.85 px) fails.
  - N1 chip font: the nav gate allowed 12.5 px; Max's is 15. The limit is 15.5; the control (20 px) fails.
  - M3 (unchanged-view comparison with main) also leaves the Sun out (2.45 times larger), as it already left out markers and orbit lines. M3 has no control of its own.
  - The larger Sun passes the clutter gate (T3: nearest tail pixel to the Sun 37.4 px at 1222 wide, 26.2 at 390; to another planet's marker 29.3 and 20.6; to a label 47.0 and 26.2). The doubled tails pass T3.

### Part 2: the tail fades out as the disc grows
- Cause of the abrupt disappearance: when a planet becomes the focus (within 3,000 radii) its orbit line moves into its own pass and the solar-pass tail was simply hidden, and the solar pass could not draw it that close anyway (its near plane). Now the focused planet's tail is drawn in its own pass from its track (`bodies.ts`, `tails.ts` with a linear walk and one segment per 1.5 px), and every planet's tail is multiplied by f = 1 - smoothstep(20, 80, D), D the planet's disc diameter in px (view.ts). It works for the flight in, the flight out (Back, Reset, System chip), and wheel and pinch zoom, since it reads the camera each frame. Moons' tails are not affected. In the Show moons view the focused planet's own tail is hidden (it would run through the moon orbits), like its own line is dimmed.
- Earth: v2 stops drawing when the engine takes over at 25 radii; there D is about 62 px (fov 40), so the tail has faded to f = 0.22, not to zero.
- At D between 20 and 80 px the focused planet's tail is long (the formula's R is the on-screen size of the whole orbit, so it grows as you zoom in): see the 50% frame of the flight render.
- Gates (tails.mjs, 27 of 27), frame-stepped with a fake clock: F-T1 flying in on Neptune, Saturn and Jupiter the tail level never rises as the disc grows, starts at 1, ends at 0 with no tail pixel at landing (242 frames each); F-T2 the largest frame-to-frame change is 0.08 (Neptune), 0.07 (Saturn, Jupiter) in and out (limit 0.08); F-T3 after Back the tail is back at level 1 with luminance 233 to 247 at its head. Control: the build before the fade (the tail vanishes on focus) changes by 1.00 and fails F-T2.
- T1 and T5 gate changes (labelled): the expected length is the formula times the baked tail length and size; a tail that runs off the view is judged on its on-screen part; T1's controls (path shifted 3 px: 126 strays, 3 of 4 tails fail) still fail.

### Part 3: full regression chain, branch against main
| Gate | Branch | Main |
|---|---|---|
| npm test, tsc, lint, build | 936 pass, pass | same |
| flags, flags control | 27 of 27 each | n/a |
| Moons gate | 40 of 40 | n/a |
| Tails gate (M8, T1 to T3, F-T1 to F-T3, T5) | 27 of 27 | n/a |
| Brightness gate (B1 to B3, T6, S1, S2) | 19 of 19 | n/a |
| solar | 17 of 17 (V3 and its new control) | 15 of 16 (V7, known) |
| focus | F3, F8 fail | F3, F8 fail |
| landing | 15 of 16, Saturn 390 fails | same |
| rings | Cassini, C inner, R4 low tilt | same |
| hand-off | 11 of 16, the five known fails | same five |
| nav | 54 of 54 | |
| imagery, imagery-preview, pr5d, rings-preview, drag | pass | |
| contrast (run twice) | 58 of 78, 58 of 78: the same three rows (drop-down, Back, Show moons focus ring) | 50 of 66 |
| L3 | 16 of 20 (O2, O5 x3, equal to main's numbers) | |
Run once with failures, then fixed and re-run: the chain's first pass had moons.mjs crash (it imported tails.ts, which now imports strips; the constants are read from the source text), solar V3 and nav N1/N5 (the baked values above). The older gates V4, F5, F2, L3 O1, O3 and O4, which measure ring pixels, passed unamended (V4 and the others at the same baseline as before); M2 was amended in amendment 3 and again here only for how it reads the constants. Nothing else failed beyond the baseline.

### Part 4: chunks (over the 10,000 B cap)
Main chunk 244,772 B, +0 B. v2 chunk 41,312 to 51,487 B: **+10,175 B, 175 B over the 10,000 B cap** (amendment 5 ended at +9,437 B; this round +738 B: the own-pass tail and the fade). Astronomy-engine chunk 71,355 B (+5,453 B, unchanged). v2 CSS 4,200 B. Nothing was trimmed.

### Renders (8 of 8)
`/tmp/satpov-v2-moons-a-shots/amend6/` at 2x, canvas only: `whole-1280`, `whole-390`, `jupiter-show-1280`, `inner-1280`, and the flight in to Neptune at 1, 2, 3 and 4.3 s of its 4 s (`flight-neptune-25/50/75/100`, taken with a fake clock): the long tail at 25%, the same tail longer and thicker at 50%, gone at 75% with the disc up, no tail at landing.

### Tuning panel
Still uncommitted and untouched: `src/satpov2/tunepanel.ts` and the two added lines in `src/satpov2/SatpovV2Page.tsx` (a comment line and the `if (import.meta.env.DEV ...)` line). It works on the baked defaults (20 sliders, persistence, Reset to the baked values; 0 page errors) and is still absent from production builds.

### Bent or unverified
- The v2 chunk is over the cap by 175 B.
- The long focused-planet tail between 20 and 80 px of disc follows the formula (the orbit's on-screen size grows with the zoom); Max may want it shorter in that range.
- Headless software renderer at 2x, not Safari.

## Amendment 5 (smooth tails, antialiased strips, one settings object; checkpoint before the full chain)

### Part A: what changed (committed)
- `src/satpov2/strips.ts` (new): every orbit line (planets, moons, the focused planet's own line) and every tail is a camera-facing strip with a feathered edge (about 1 css px), mitred at the joints so neighbouring segments neither overlap nor leave gaps (the first version overlapped and double-blended, which showed as a 35% ripple in the line; fixed). The grid stays a GL line. The near-plane clipping in doubles is unchanged.
- `src/satpov2/tails.ts`: the tail fades continuously, alpha = (1 - s)^1.6 over its length, times the ramp; the path is a Catmull-Rom curve through the orbit's vertices with a point at least every 2 css px of arc, cut exactly at the length. Length formula, ramp, semi-major radius and colours are unchanged (ring 30% white, tail 70% white).
- `src/satpov2/settings.ts` (new): one settings object, defaults = the current look, read every frame: inner and outer orbit thickness (css px, default 1.2) and brightness; inner and outer planet marker size; Sun size and brightness; per planet tail size and brightness for Jupiter, Saturn, Uranus, Neptune; global tail width and length; chip bar scale, font, alignment (CSS variables `--sp2-chip-scale`, `--sp2-chip-font`, `--sp2-chip-justify` set from the settings; the chip CSS uses them). A change calls `settingsChanged()`, which redraws.
- Choices for the moons: the Galilean moons' rings follow the outer-orbit settings and their markers the outer marker size; the Moon's ring and marker follow the inner-orbit settings; every moon's tail (including the Moon's) uses Jupiter's tail settings. The focused planet's own line follows its inner or outer setting.
- Deviation: the brief's tail default was 2.5 css px, but T6 needs the tail at least 2.5 times the ring's width and the ring is 1.2 css px, so the tail default is 3.6 css px (it measured 2.2 to 2.4 times the ring at 2.5, 3.6 gives 2.7 to 3.9). Max tunes it with the width sliders.
- Visual effect: a ring is now a feathered 1.2 css px (2.4 device px at 2x) strip, so the rings look heavier than the 1 px lines of amendment 4; the ring brightness slider and the thickness slider are the dials.

### Gates (committed): results at this checkpoint
- Brightness and tail gate `bright.mjs`, 19 of 19: B1 rings 3:1 (Mercury 3.84 the thinnest, then 4.11 Neptune), B2 tail head 4.5:1, B3 marker core 7:1, T6 head against ring at least 1.8 times (3.4 to 4.7) and width at least 2.5 times (2.7 to 3.9), S1 smoothness, S2 antialiasing (planets, Jupiter moons view, Earth moons view). Controls that fail: ring opacity 0.26, every ring at 0.04, a tail at the ring width and colour (width 0.85 to 1.1 times), the old three-step tail (S1 max step 0.48 to 0.72 of the head excess), a uniform tail (ends abruptly, step 1.0 to 1.08), a hard-edged line (S2: 1 level across the ring).
- S1: along each tail, every 3 css px at 2x, the excess over the ring beside it never rises away from the body (5% of the head excess tolerated) and the largest step between neighbours is at most 25% of the head excess; the 25% rule is for tails of 24 px and over (Uranus 0.17, Neptune 0.12, Ganymede 0.24, Callisto 0.15, the Moon 0.18); on the shorter tails (Jupiter, Saturn, Io, Europa: 0.29 to 0.46) a 3 px step is a quarter of their length, so only "never rises" applies. Labelled.
- S2: the ring has 3 to 4 distinct levels across it (cross-section, best of three points), the tail 4 to 6.
- `tails.mjs`, 23 of 23: M8 button visibility, T1 (path within 1 px, coverage up to the visible end of the fade, visible end within 3 px of the formula, no strays), T2 ramp, T3 clutter (29.3 px at 1222 wide, 20.6 at 390), T5 moons view (tails, own line dimmed, other orbits dimmed and restored). Controls: path shifted 3 px (24 stray pixels, 4 of 4 tails fail), tails on every orbit (T2, T3), buttons shown (M8), no dimming (T5).
- Labelled amendments to the new gates: T1 and T5 judge the tail's end where the continuous fade drops to the visibility floor (luminance 2) instead of at the length, and coverage up to 1 px short of that; the three-step ratio checks are replaced by S1 (and by "the flux falls along the tail" in T1); the stray mask is the strip's half width wider; the T1 and T5 uniform-opacity controls moved to S1 because the three-step tree is gone (the old three-step tree, build `df3b138`, is the S1 control).
- unit tests 936 pass, tsc, lint, build pass, flags 27 of 27 and its control 27 of 27. The full regression chain was not run, as agreed.

### Chunks (over the 9,000 B cap)
Main chunk 244,772 B, +0 B. v2 chunk 41,312 to 50,749 B: **+9,437 B, 437 B over the 9,000 B cap** (amendment 4 ended at +6,686 B; this round +2,751 B: the strip module with its shader and the joiner is about 1.5 KB, the settings object and its uses about 0.6 KB, the Catmull-Rom tail builder the rest). Astronomy-engine chunk 71,355 B (+5,453 B, unchanged). v2 CSS 4,019 B to about 4.3 KB. Nothing was trimmed.

### Part B: tuning panel (dev only, uncommitted)
Files (left in the working tree, not in any commit): `src/satpov2/tunepanel.ts` (new) and one added line in `src/satpov2/SatpovV2Page.tsx` (`if (import.meta.env.DEV && ?tune=1) import('./tunepanel')`). The old hook (`devtune.ts` and its edits to `tails.ts` and `look.ts`) is gone; its query values (`ring`, `tail`, `marker`, `taillen`, `tailw`) no longer work; only `?tune=1`. Open the page at localhost with `?tune=1`: a collapsible panel, bottom right, with sliders in four groups (Orbits, Planets and Sun, Tails by planet, Chips; ranges as asked), a numeric readout each, Reset, Copy settings (clipboard plus a text area with the JSON), values saved in localStorage in a try/catch. Checked in dev: 20 sliders, the alignment select moves the chip strip (`safe center`), a slider moves the settings JSON, the values survive a reload, Reset restores `left`; 0 page errors. Production check: a build with both files in place has none of the panel's strings (`Tuning (dev)`, `sp2-tune`, `tunepanel`) in any chunk, no panel chunk is emitted, and the v2 chunk is byte-identical in size to the committed build (50,749 B). The only hit for "Copy settings" is the unrelated existing SkyTuningPanel chunk.

### Older gates that measure ring pixels and will need amendments (not run this round)
- solar.mjs and harness: V4 (line positions against the true path; the ring is now a 2.4 device px strip with a feather, V4's 1 px thresholds and 1 px line model), V3 (marker windows; the solar harness already removes tails, it must also give the strips a width it can find), V1 and V2 if they read orbit lines.
- focus.mjs: F5 (a line's pixels against the projection) and F2 (stillness cells) read line or marker pixels.
- moons.mjs: M2 (line through the marker within 1 px, fade samples on a 1 px line; the fade is now the tail's continuous profile), M1 (markers with orbits off: expected unchanged), M3 (compare with main with orbits and markers off: unchanged).
- l3.mjs: O1 rendered (ring and tail luminance samples in a 3 px radius), O3 closest-pair (marker against nearest line), O4 (names against lines).
- contrast.mjs (labels over lines), drag.mjs and nav.mjs only if they screenshot lines.
Each amendment must be labelled with a failing control, as before.

### Renders (3 of 6)
`/tmp/satpov-v2-moons-a-shots/amend5/`: `whole-1280`, `neptune-tail-crop` (3x pixel enlargement of the 2x whole-system render), `jupiter-show-1280`; 2x, canvas only.

## Amendment 4 (Max's look: the rings are better but the tails are gone)

### Diagnosis, measured at device pixel ratio 2, 1280 px wide
The "1.7 times" was the opacity ratio (tail head 1.0 over ring 0.6). In rendered relative luminance the head was already 2.4 to 3.0 times the ring beside it (Jupiter 2.98, Saturn 2.44, Uranus 3.00, Neptune 2.92; moons 2.87 to 2.98). What made the tail vanish was its width and colour: tail and ring were both 1 device px wide (width ratio 0.5 to 2.0 by the measure, mean about 1.0) and nearly the same colour, so at 2x a tail just looked like a slightly brighter piece of the ring.

### Fix
- Tails are quad strips, not GL lines: 5 device px wide (the ring stays a 1 px line), `TAIL_WIDTH` in `src/satpov2/tails.ts`; centred on the true orbit path (the vertex shader offsets each segment's ends perpendicular to its projected direction, so the path stays within 1 px); colour = the body's colour mixed 70% towards white (the ring keeps 30%). Steps 1.0, 0.65, 0.3, ramp, formula, lengths, ring opacity and ring colour are unchanged. Implementation: one ShaderMaterial per tail with an `opacity` accessor so the dimming and the gate still work; 6 vertices per piece, rebuilt each frame as before. This round added 1,177 B to the v2 chunk.
- 4 px first measured 2.36 to 2.42 times the ring on three orbits (the ring itself measures 1.0 to 1.6 px wide by area over peak, because of antialiasing), so it is 5.
- T6 (bright.mjs, 11 of 11): tail head luminance against the ring beside it, tail width against the ring's, three decreasing steps above the ring (each at least 1.2 times the next on tails of 30 px and over). Measured: head 2.9 to 4.8 times the ring (planets), 3.6 to 6.7 (moons); width 3.1 to 5.0 times the ring (planets), 3.1 to 4.4 (moons); steps about 620/360/140 (relative luminance units times 1000) on every orbit. Controls: a tail at the ring width and colour fails (width 0.5 to 2.0 times), and the amendment 3 build fails (width 0.5 to 2.0 times).
- The control "the current build (tail 1.7 times)" fails on width, not on head luminance: in luminance the old head was already over 1.8 times the ring.
- B2 (tail head against the background) is now 15.9 to 18.0:1 (was 10.1 to 15.2); B1 and B3 unchanged.
- Detector amendments (labelled in the harness or gate): the stray-pixel mask in tails.mjs grows by the strip's half width (2.5 px at ratio 1), with a new control (the path shifted 3 px must show stray pixels, and does); the T3 visible-tail threshold goes from 10 to 20 in luminance, because Mars's tail (ramp 0.04) is now a wider, whiter strip at luminance 10 to 15, about 4% opacity; the control's full tails are over 60 and still fail. T1, T2, T3 (nearest tail pixel to another planet's marker 29.3 px at 1222 wide, 20.6 at 390; the Sun 37.4 and 26.2; a label 57.2 and 34.4), T5, the L3 gate (16 of 20) and the label contrast gates pass as before.
- Mars: its tail is at ramp 0.04 (4% opacity), a faint white strip beside the ring; the ramp was not to be changed, so it stays. Max can see it in the whole-system render at 2x (near Venus's marker the gate counts it only above luminance 20).

### Regression chain, branch against main
| Gate | Branch | Main |
|---|---|---|
| npm test, tsc, lint, build | 936 pass, pass | same |
| flags, flags control | 27 of 27 each | n/a |
| Moons gate | 40 of 40 | n/a |
| Tails gate | 25 of 25 | n/a |
| Brightness gate (B1 to B3, T6) | 11 of 11 | n/a |
| solar | 16 of 16 | 15 of 16 (V7, known) |
| focus | F3, F8 fail | F3, F8 fail |
| landing | 15 of 16, Saturn 390 fails | same |
| rings | Cassini, C inner, R4 low tilt | same |
| hand-off | 11 of 16, the five known fails | same five |
| nav, imagery, imagery-preview, pr5d, rings-preview, drag | pass | |
| contrast (two runs) | 58 of 78 both times | 50 of 66 |
| L3 | 16 of 20 (O2, O5 x3, equal to main's numbers) | |
Contrast, 58 against the earlier 60: not run-to-run variation. Two runs on this build gave 58 and 58, with the same three failing rows (drop-down, Back, Show moons focus ring), but they differ in which viewport carries the worst Back ring value (jupiter 390 against earth 390), so cell values do move a little. The earlier 60 was measured before the Back button fix; with Back hidden on the whole-system view the cells that used to pass on a drawn Back are gone, which accounts for the two cells. My amendment 3 note called it run-to-run variation; that was wrong.

### Chunks (over the cap)
Main chunk 244,772 B, +0 B. v2 chunk 41,312 to 47,998 B: **+6,686 B, 186 B over the 6,500 B cap** (amendment 3 ended at +5,509 B; this round +1,177 B). The biggest contributor to this round is the strip shader and its per-frame quad builder in tails.ts; the whole of the tails module is now about 6.3 KB of source. Astronomy-engine chunk 65,902 to 71,355 B (+5,453 B, unchanged). v2 CSS 4,019 B. Stopped here as instructed.

### Renders (4 of 4)
`/tmp/satpov-v2-moons-a-shots/amend4/`: `whole-1280`, `inner-1280`, `jupiter-show-1280` (2x, canvas only, buttons and labels hidden) and `neptune-tail-crop` (3x pixel enlargement of the 2x whole-system render around Neptune: the bright head, the two dimmer steps, the thin ring).

### Tuning hook (not committed), now with `tailw`
Uncommitted in the working tree: `src/satpov2/devtune.ts` (new), edits to `src/satpov2/tails.ts` and `src/satpov2/look.ts`. Query values, all multipliers (default 1): `ring`, `tail` (opacity), `marker` (core size), `taillen` (length), `tailw` (width, on the 5 px strip). Dev only (`import.meta.env.DEV`); a production build with the hook has none of the names in any chunk and the v2 chunk is 48,010 B, 12 B above the committed 47,998 B.

### Bent or unverified
- The v2 chunk is over the amendment's cap by 186 B; nothing was trimmed.
- The tail width is 5 device px at any pixel ratio (2.5 css px at 2x; at ratio 1 it is 5 css px, thick); Max can judge, and `tailw` tunes it.
- T6's width uses area over peak, which is noisy on 1 px lines (ring 1.0 to 1.6 px).
- Numbers are from the headless software renderer at 2x, not Safari.

## Amendment 3 (Max's look in Safari at 2x: still too dark)

### Brightness by rendered luminance (replaces T4)
- Why the old rule missed it: T4 measured opacity (0.26), not rendered luminance, and the gate rendered at 1x in a software renderer. A 1 device px line is half as thick at 2x, and the dim colour (0.55 of the planet's) with alpha 0.26 on a near-black background was close to invisible. WCAG 1.4.11's 3:1 against this background needs a relative luminance of about 0.105, which Neptune's blue only reaches near full colour.
- New gate `scripts/satpov-v2-gate/bright.mjs` (6 of 6), device pixel ratio 2, 1280 px wide view, WCAG relative luminance against the clear colour: ring, median over each orbit's samples of the brightest pixel across the line, every orbit at least 3:1 (the four inner orbits are measured in the inner view, ten times closer, because at the whole-system view they sit inside the Sun's glow); tail head 1 to 4 px from the body at least 4.5:1; marker core at least 7:1. Controls: ring opacity 0.26 fails (1.5 to 1.9:1), every ring at 0.04 fails (1.05:1).
- Final values (src/satpov2/tails.ts, look.ts): ring opacity 0.6 (Mercury and Venus 0.5); line colour = the planet's colour mixed 30% towards white (was 0.55 of the colour: the colour had to change too, since Neptune's blue cannot reach 3:1 dimmed); tail steps 1.0, 0.65, 0.3 times the ramp; marker core mixed 55% towards white (was 30%; Neptune's core was 5.2:1). Started at ring 0.75 / 0.6 inner (5.1 to 8.6:1) and came down to the lowest that keeps margin.
- Measured: ring contrast Mercury 3.84, Venus 4.09, Earth 4.54, Mars 4.45, Jupiter 5.05, Saturn 5.74, Uranus 5.75, Neptune 4.11 (the lowest margin is Mercury, 28% over 3). Tail head at full strength: Jupiter 13.1, Saturn 15.1, Uranus 15.2, Neptune 10.1. Marker core: 8.8 (Neptune) to 13.8.
- Labels and Sun glow: T3 clutter passes (nearest tail pixel to another planet's marker 30.7 px at 1222 wide, 21.1 at 390; the Sun 38.7 and 26.6; a label 57.2 and 34.4), the L3 gate is at its baseline (16 of 20), and the nav and contrast gates (label contrast) are at theirs. Max's judgement of "too bright" is still his; the tuning hook below is for that.

### Tail length reading
R is the orbit's on-screen semi-major axis (half the longest width of its projected path). At 1222x565: Mercury 3.5 px, Venus 6.6, Earth 9.1, Mars 13.8 (ramp 0.04, no visible tail), Jupiter 47.4 (tail 12.6 px), Saturn 88 (18.3), Uranus 185 (31.9), Neptune 307 (49.0). T1 length tolerance is 3 px (measured ends 12.5, 18.0, 31.5, 48.5 against 12.6, 18.3, 31.9, 49.0), T2 and T3 follow with the same definition. T3 counts tail pixels above 10 in luminance (Mars's tail at ramp 0.04 is about 4 and is not a tail the eye sees); the control's full tails are over 60 and still fail. T1/T5 step ratios (0.65 and 0.3) are judged on tails of 30 px and over. Controls: 3 px off the path, uniform opacity, tails on every orbit, all fail.

### Show moons also dims the focused planet's own line
`bodies.setDimOwn` drops the line through Jupiter or Earth to opacity 0.08 of its 0.6 head, about 0.05; restored with the other dimming on Hide moons, Back, Reset and any flight. T5 (25 of 25 in tails.mjs with the rest): brightest pixel of that line 9 above the background (limit 16; undimmed 120), measured with every other part switched off, which also covers stray pixels of that line. Control: the build without the dimming fails (peak 120, other orbits at 0.6).

### Back button
`.sp2-back[hidden] { display: none; }` (the same `.btn` display defect). The gate (tails.mjs) now reads the computed display of Back as well: absent at load and after Back, present in the Earth and Jupiter focus views. Control: the build without both CSS rules shows both buttons on the whole-system view and fails.

### Detector amendments (labelled in the gate or harness; none loosened without a failing control)
- moons.mjs M2: ring and tail numbers from the constants (opposite the ring 0.5 to 0.7); near/opposite ratio at least 1.4 (the 0.6 ring makes the head over ring 1.7 in opacity; it was 3 against the 0.26 ring); control, uniform opacity (1.0 to 1.33), fails.
- l3.mjs O1 rendered: ratio at least 1.4 for every orbit (was 3, Jupiter 2.4); control, uniform orbits (1.00), fails.
- moons.mjs M3: compares with main with the orbit lines and the markers off (the markers' whiter core is gated in B3 and M1). M3 is a comparison with main and has no failing control of its own.
- tails.mjs: T4 removed (replaced by bright.mjs); T3 tail pixel threshold 10; step ratios judged on tails of 30 px and over.
- harness: `dpr` query (device pixel ratio), `devRgb`, `shootMarkers`, `shootOwn`, semi-major truth.

### Regression chain, branch against main
| Gate | Branch | Main |
|---|---|---|
| npm test, tsc, lint, build | 936 pass, pass | same |
| flags, flags control | 27 of 27 each | n/a |
| Moons gate | 40 of 40 | n/a |
| Tails gate | 25 of 25 | n/a |
| Brightness gate (new) | 6 of 6 | n/a |
| solar | 16 of 16 | 15 of 16 (V7, known) |
| focus | F3, F8 fail | F3, F8 fail |
| landing | 15 of 16, Saturn 390 fails | same |
| rings | Cassini, C inner, R4 low tilt | same |
| hand-off | 11 of 16, the five known fails | same five |
| nav, imagery, imagery-preview, pr5d, rings-preview, drag | pass | |
| contrast | 58 of 78; failing rows: drop-down, Back, Show moons (focus ring only) | 50 of 66 |
| L3 | 16 of 20 (O2, O5 x3, equal to main's numbers) | |
Contrast: the same focus-ring defect rows as before; the Grid focus row now measures 12.9 (it was 1.06) and Back's ring is 1.06 where it was 1.33, which is run-to-run variation of which control holds the ring in a cell; there are 20 failing cells against 18 before, all in the focus-ring rows. No new failures beyond the baseline.

### Chunks
Main chunk 244,772 B, +0 B. v2 chunk 41,312 to 46,821 B: **+5,509 B, 491 B under the new 6,000 B cap**. This round added 102 B. Astronomy-engine chunk 65,902 to 71,355 B (+5,453 B, unchanged). v2 CSS 3,942 to 4019 B.

### Renders (3 of 6)
`/tmp/satpov-v2-moons-a-shots/amend3/`: `whole-1280`, `inner-1280`, `jupiter-show-1280` (.png), 2x, canvas only, buttons and labels hidden.

### Tuning hook (not committed)
For Max's Safari tuning at localhost, left uncommitted in the working tree: new `src/satpov2/devtune.ts`, edits to `src/satpov2/tails.ts` and `src/satpov2/look.ts`. URL query `?ring=&tail=&marker=&taillen=` (multipliers, default 1; for example `?ring=1.3&marker=1.5`). Active only when `import.meta.env.DEV` is true. A production build with the hook in place has no `taillen`, `tuneRing` or reader code in any chunk (checked) and the v2 chunk is 46,839 B, 18 B above the committed 46,821 B (the clamps). To remove it later: delete `devtune.ts` and `git checkout src/satpov2/tails.ts src/satpov2/look.ts` (after the final values are baked in).

### Bent or unverified
- The ring rule uses the median over each orbit's samples, not the single brightest pixel; the minimum samples are lower (1.4 to 4.6) where a 1 px line falls between device pixels.
- The Mercury ring margin is the thinnest (3.84 against 3).
- M3 has no failing control (it compares with main).
- Brightness numbers are from the headless software renderer at deviceScaleFactor 2, not Safari.

## Amendment 2 (Max's decisions after the real page and the mockups, 2026-12-05)

### Part 1: the Show moons button on the whole-system view
- Cause: the site's `.btn` rule (`display: inline-flex`) beats the `hidden` attribute, so a hidden `.sp2-moons` was still drawn. The button was created hidden and `syncUi` set the attribute correctly; only the rendered display was wrong. Fix (src/satpov2/SatpovV2Page.css): `.sp2-moons[hidden] { display: none; }`.
- Why the earlier gate missed it: the L3 harness page does not load `src/index.css`, so `.btn` had no `display` there and `hidden` worked; and the checks read the `hidden` property, not the rendered display. The harness now carries the `.btn` display rule and the gate reads the computed display and the box.
- The same defect is on main for the Back button (`.sp2-back`, hidden but drawn on the whole-system view). Not touched here; Max's call.
- Gate (tails.mjs): absent at load, during the flight back out of Earth and Jupiter, after Back, after the System chip, after Reset, for the Moon and Saturn; present in the Earth and Jupiter focus views. Control: the build without the CSS fix shows the button on the whole-system view and fails all of them.

### Part 2: the L3b look (tails and brighter rings)
- New `src/satpov2/tails.ts`: ring opacity 0.26 (Mercury and Venus 0.20), tail steps 0.9, 0.55, 0.2 over three equal thirds of 6 + 0.14 R px, ramp smoothstep(10, 40, R). R is the orbit's on-screen radius, taken as half the smallest width of its projected path (the semi-minor axis of the ellipse it makes on screen). That is the reading that gives Max's numbers at the page's 1222x565 whole-system view: Neptune tail 34 px (R 201), Uranus 22, Saturn 13.5, Jupiter 9.9 (ramp 0.65); Mercury to Mars R 2 to 8 px, no tail. A view that sees an orbit edge-on gives it no tail.
- The tail is a separate line object per orbit, rebuilt each frame along the true orbit path (cut exactly at its length and at each step); the rings are static. Moons use the same module in their host's pass; the focused planet's own orbit line (own pass) is unchanged, so in Show moons Jupiter's own line still crosses the frame at the old brightness.
- Show moons dims the other planets' ring lines and tails to 0.05 (`setDimOthers`); restored on Hide moons, Back, Reset and in any flight.
- Gate tails.mjs, 24 of 24, each with a failing control:
  - T1 path within 1 px (every sample), length within 1.5 px of 6 + 0.14 R, no stray pixels, steps 0.61 and 0.22 of the first (judged on tails of 20 px and over; shorter ones must be monotonic). Controls: 3 px off the path (4 of 4 fail), uniform opacity (fails).
  - T2 ramp: no tail pixels under 10 px (0 lit on their paths), full strength from 40 px (worst 0.13 off), in between within 0.15 of smoothstep. Control: tails on every orbit (9 of 9 cells show a tail under 9 px).
  - T3 clutter at 1222 and 390 px: nearest tail pixel to another planet's marker 30.7 px (21.1 at 390), the Sun 38.7 (26.6), a label 60.4 (36.4), the chip bar 99. Control: tails everywhere come within 2.2 px of a marker and 2.5 px of the Sun.
  - T4 ring opacity 0.26 (0.20 for Mercury, Venus); marker core against the brightest ring at least 3:1 (lowest 3.86, Neptune). INFO, not a rule: against ring plus tail together, Saturn, Uranus and Neptune drop to 1.45 to 1.64 (the tail starts at the marker and is as bright as 0.9 of its colour). The L3 closest-pair rule is in the L3 gate (unchanged, passes).
  - T5 moons: same tail checks for Io, Europa, Ganymede, Callisto and the Moon in the Show moons view (1280 and 390 px, Earth and Jupiter); moon rings 0.26; other planets' lines 0.05; restored at the start of the Hide flight and after it. Controls: uniform tail opacity, other orbits left undimmed.
- Amendments to earlier detectors (all labelled in the harness or gate, thresholds kept, controls still fail):
  - moons.mjs M2: the opacity numbers come from the L3b constants (at the moon at least 0.5, opposite the 0.26 ring); fade samples start inside the tail; the uniform-opacity control (0.6 ring, no tail) fails (ratios 1.00 to 1.32).
  - moons.mjs M3: the comparison with main is made with the orbit layer off.
  - l3.mjs O1 rendered: samples start inside the tail; Jupiter's limit 2.4 instead of 3 (its tail is at 0.65 strength at this zoom; measured 2.68, others 3.55 to 3.60); the uniform control (1.00) still fails.
  - solar-harness.js: tails are removed from the solar gate's views (V3 counted the draw call of each appearing tail as a pop); V4's line accuracy is unchanged and passes.
  - l3-harness.js: the `.btn` display rule (part 1).
  - Not amended and passing: V4, F5, F2, M1, F-gates.

### Part 3: luminance diagnostic (whole-system view at 1222x565, 2026-01-01, `scripts/satpov-v2-gate/diag.mjs`; no product change)
| Tree | frame mean | frame p95 | orbit-line pixels mean (p95) | marker pixels mean (p95) |
|---|---|---|---|---|
| main | 7.32 | 7.0 | 28.5 (74.9), 5,423 px | 40.0 (111.2), 1,388 px |
| branch before part 2 (670cec0) | 7.32 | 7.0 | 28.3 (73.1), 5,424 px | 37.7 (109.7), 1,384 px |
| branch after part 2 | 7.32 | 7.0 | 29.0 (53.2), 5,426 px | 37.7 (110.0), 1,388 px |
Luminance is Rec. 709 on canvas values; orbit-line pixels are those that change when the orbit layer is off. The frame is background almost everywhere (p95 is the background). The ring is a little brighter on average and the old bright 0.6 head is gone (p95 falls).

### Part 4: regression chain, branch against main
| Gate | Branch | Main |
|---|---|---|
| npm test, tsc, lint, build | 936 pass, pass | same |
| flags, flags control | 27 of 27 each | n/a |
| Moons gate | 40 of 40 | n/a |
| Tails gate (new) | 24 of 24 | n/a |
| solar | 16 of 16 | 15 of 16 (V7, known) |
| focus | F3, F8 fail | F3, F8 fail |
| landing | 15 of 16, Saturn 390 fails | same |
| rings | Cassini, C inner, R4 low tilt | same |
| hand-off | 11 of 16, the five known fails | same five |
| nav, imagery, imagery-preview, pr5d, rings-preview, drag | pass | |
| contrast | 60 of 78, the same four rows as before (incl. Show moons focus) | 50 of 66 |
| L3 | 16 of 20 (O2, O5 x3, equal to main's numbers) | |
No new failures beyond the baseline.

### Chunks (the cap is exceeded)
Main chunk 244,772 B, +0 B. v2 chunk 41,312 to 46,719 B: **+5,407 B, 2,335 B over the 3,072 B cap** (it was +2,995 B before this round). Nothing was trimmed. This round added 2,412 B: the new tails module (about 5.0 KB of source: the per-frame projected-width radius, the three-step tail builder, the screen projector) is the largest part, then its use in the solar and body passes, `setDimOthers` and the exposed parts. The earlier 2,995 B are Moons A itself (satellites in world.ts, the moon lines and markers in bodies.ts, picking, labels, the Show moons button). Astronomy-engine chunk 65,902 to 71,355 B (+5,453 B, unchanged, JupiterMoons). The v2 CSS grew 59 B (3,942 to 4,001 B). Max decides the new cap.

### Renders (6 of 10)
`/tmp/satpov-v2-moons-a-shots/amend2/`: `whole-1280`, `whole-390`, `inner-1280`, `jupiter-show-1280`, `jupiter-show-390`, `earth-show-1280` (.png), canvas only, buttons and labels hidden.

### Bent or unverified
- The tail radius definition (projected semi-minor axis) is my reading of Max's numbers; edge-on views give no tails.
- T5 does not check strays (the focused planet's own orbit line is drawn in its own pass and is not part of the shot).
- Jupiter's own orbit line in Show moons is not dimmed (Max asked for the other planets).
- The Back button's hidden-but-drawn defect on the whole-system view is on main and untouched.
- Part-3 numbers are from the headless software renderer.

## Amendment 1 (Max's decision after the renders: landing too zoomed out)
- M4 replaced: landing is unchanged for every planet (PR 4d: 50% of the height, 3.606 radii at 1280x800; Earth 4 R with the engine, 1.1 R without). The auto-frame is removed. The PR 4d landing gate, F1 and the Jupiter landing row are back to their original text (landing.mjs and focus.mjs are identical to main). Landing re-run: 15 of 16, only the known Saturn 390 row fails.
- M8, "Show moons" button (`.sp2-moons`, in the bar beside Back and Reset, `btn btn-secondary`, 44 px tall at every width): shown in the focus view of Earth and Jupiter only (also during the flight to them); hidden for other planets and for the Moon. A click flies along the current direction in 1.5 s to the framing distance (outermost moon orbit fits with a 10% margin, planet centred: Earth 136.8 R and Jupiter 57.1 R at 1280x800, 269.7 and 112.6 R at 390x844), with the elevation raised to at least 25 degrees. The button then reads "Hide moons"; a click returns to the landing distance and restores the elevation. A drag or a wheel interrupts the Show moons move (a drag also interrupted flights before; the wheel did not, so this is new for these moves only); the move back in to Earth's hand-in is not interruptible, like the landing flight. Back, Reset, the chip bar, the drop-down and Navigate here clear the toggle. From the engine view on Earth the click leaves the engine as Back does, then flies out; Hide moons flies back in and the engine takes over (gated in the hand-off harness).
- Gate (moons.mjs, 40 of 40): M4 landing unchanged (4 cases); M8 Show moons distance within 1% of the framing distance, fit margin at least 10%, planet within 1 px of the centre, at least 25 degrees, 1.5 s (4 cases); Hide moons within 1% of the landing distance and elevation restored (4 cases); button at least 44 px tall (4 cases); keyboard (Enter), wheel interruption, accessible name flips (button role, name is the text); Back clears the toggle; absent for Saturn, Mars and the Moon. Control: a build with the button hidden on Earth fails the visibility check (the click times out). M1 to M3 and M5 pass, with their controls failing as required. M1, M2 and M5 now get their framing through the Show moons button.
- Probe fixes kept (hand-off and contrast): harmless when the camera already starts inside the hand-in. They act only when the engine is not shown 8 s after landing, and the harness zoom only runs beyond 30 R. Hand-off result is the baseline's (below).
- Contrast gate: the new button adds 12 cells (78 in all). The original 66 cells are unchanged at 50 passes; the new button passes 10 of its 12 and fails its focus-ring row (ring 1.33:1, the same row failure the Back and Reset buttons have). New failing row: "Show moons | focus".

## Amendment 1 results, branch against main
| Gate | Branch | Main |
|---|---|---|
| npm test, tsc, lint, build | 936 pass, pass | same |
| flags, flags control | 27 of 27, 27 of 27 | n/a |
| Moons gate | 40 of 40 | n/a |
| solar | 16 of 16 | 15 of 16 (V7, known) |
| focus | F3, F8 fail | F3, F8 fail |
| landing | 15 of 16, Saturn 390 fails | same |
| rings | Cassini, C inner, R4 low tilt | same |
| hand-off | 11 of 16, the five known fails | the same five |
| nav, imagery, imagery-preview, pr5d, rings-preview, drag | pass | |
| contrast | 60 of 78 (the original 66 cells: 50) | 50 of 66 |
| L3 | 16 of 20, same four as before (equal to main's numbers) | |

Chunks: main 244,772 B, +0 B. v2 chunk 41,312 to 44,307 B: +2,995 B, margin 77 B under the 3,072 B cap. Astronomy-engine chunk 65,902 to 71,355 B (+5,453 B raw), unchanged by this amendment (Max's separate call).
Renders (6): `/tmp/satpov-v2-moons-a-shots/amend1/{earth-1280,jupiter-1280,jupiter-390}-{landing,show-moons}.png`, canvas only, buttons and labels hidden; landing taken after choosing the planet in the drop-down (the same focusOn call as Navigate here).

Earlier checkpoint text below is superseded where it describes the auto-frame, the Earth 137 R landing and the Jupiter landing row tolerance.

## Hand-off diagnosis (extension step 1)
Cause: (a), the probes assumed the old landing. Earth now lands at about 137 R, outside the 25 R hand-in, so the probes that fly to Earth and wait for the engine never saw it.
- Default mode, 7 of 12 on main, on the branch with Earth forced back to the old landing, and on the branch with the probe fix: the same five failures (E4, E7/E3 out by Back, E7 kept, E9 list, E6 slow).
- Preview mode: main 10 of 15; the branch before the probe fix 7 of 15 (the five plus E2 five cycles and E13 twice, which waited for the engine at landing); after the fix 10 of 15, the same five.
- Probe fix (labelled in the code): after the flight, the probe zooms in as the wheel does until the engine takes over. Control: the E3 "no camera matching" control still fails as required. The GlobeEngine and the hand-off code are untouched.
- Contrast gate: the same probe fix (it timed out waiting for the engine); 50 of 66, the same failing set as main.

## The Moon marker (step 2)
The existing native Moon marker is kept and shows on Earth focus (and in flight within about 50 R of Earth); it is hidden at the whole-system view and for other focuses (M3). The Moon has no second marker. M1 is met by that marker: core within 0.18 px of astronomy-engine, size 5.81 px constant within 0.01 px, contrast 9.71. It was measurable at 3 of 5 zooms (the others were crowded or out of frame). No deviation from M1. The Moon's orbit line and label are new.

## Gates, branch against main
| Gate | Branch | Main | Same? |
|---|---|---|---|
| npm test | 936 pass | 936 | yes |
| tsc, lint, build | pass | pass | yes |
| flags and control | 27 of 27, 27 of 27 | n/a | |
| Moons A gate (M1 to M5) | 25 of 25 | n/a | |
| solar | 16 of 16 | 15 of 16 (V7, scratch main has no git history) | known |
| focus | 18 of 20, F3 and F8 fail | F3 and F8 fail | yes |
| landing | 15 of 16, Saturn 390 fails | 15 of 16, Saturn 390 fails | yes |
| rings | Cassini, C inner, R4 low tilt | same three | yes |
| hand-off (preview) | 10 of 15, five fail | 10 of 15, five fail | yes |
| nav | 50 of 50 | | |
| imagery, imagery-preview, pr5d, rings-preview, drag | pass | | |
| contrast | 50 of 66 | 50 of 66 | yes |
| L3 | 16 of 20 | | see below |

L3: the four failures (O2, O5 for Uranus, Jupiter, Saturn) compare against pre-L3 main; the branch numbers equal the scratch main's (for example grid 17.46 against 17.46), so they are not caused by this branch.

Controls: M1 positions offset 3 px fail; M2 uniform opacity and line shifted 3 px fail; F2 and F3 controls fail as required.

## M4 and the PR 4d landing re-run
- Earth lands at 136.8 R (1280x800) and 269.7 R (390x844); Jupiter at 57.1 R and 112.6 R. The outermost orbit fills 69% (1280) and 88 to 89% (390) of the half-view; the planet is 0.00 px from the centre.
- New expectation: Earth and Jupiter land where the outermost moon orbit fits with a 10% margin (distance = a * distanceForFill(min(1, w/h)/1.1)); other planets keep the 50% rule. The F1 gate expects those distances.
- Landing gate Jupiter row: expects the disc height of that distance (3.0% at 1280, 2.5% at 390). The disc is 17 to 22 px, so the pixel measure includes up to 6 px of marker glow; the row allows up to 6 px above the expectation (bent; M4 in moons.mjs measures the fit exactly).

## Chunks
Main chunk 244,772 B, +0 B. v2 chunk 41,312 to 43,482 B: +2,170 B, margin 902 B under the 3,072 B cap. Bent: the shared astronomy-engine chunk grows 65,902 to 71,355 B (+5,453 B raw, +2,379 B gzip) because JupiterMoons is now imported; the engine and planets chunks load it too. Counting it, v2-attributable growth is 7,623 B raw, over the cap.

## Other M6 items
No new network requests or data files; no noindex in `src/` or `vercel.json`; 0 console and page errors in every gate; flag-off DOM text unchanged (flags 27 of 27).

## Files changed
Shared, all in `src/satpov2/`: `world.ts`, `bodies.ts`, `view.ts`, `camera.ts`, `mount.ts`, `labels.ts`. Gate: new `moons.mjs`; edits to `landing.mjs`, `focus.mjs`, `handoff.mjs`, `contrast.mjs`, `harness/handoff-harness.js`, `harness/l3-harness.js`.

## Renders (M7)
`/tmp/satpov-v2-moons-a-shots/`: `{main,branch}-{earth,jupiter,moon-flight}.png`, 6 screenshots, canvas only with labels hidden (the three view buttons remain in the frame). Branch Jupiter is a small disc with edge-on moon orbits (the default focus elevation); that is the look to judge.

## Bent or unverified
- Astronomy chunk growth above (over the 3 KB cap if counted).
- Jupiter landing row tolerance (above).
- Headless fps not measured; Max runs Safari fps.
- Moon measured at 3 of 5 zooms for M1.
- Time: the extension was used for the hand-off, contrast and chain work.

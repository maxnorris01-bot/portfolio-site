# SatPOV v2 PR 4 rules (locked)

Locked before any code. These rules and numbers are not edited after this commit. If a definition proves wrong, the report says so and Max decides. Any amendment goes in its own file and its own commit, labelled as made after seeing results.

Branch `feat/satpov-v2-earth-handoff` from `main` at b4e86ea. Baseline on the untouched branch: `npm test` gives 948 tests, 932 pass, 16 skipped, 0 fail. The bucket answered a read-only HEAD for `objects/current.json` with 200 from this machine (13:03), so E10's real-data smoke is planned.

## Rules

- **E1 Engine and old tab (standing rule).** The `src/globe/engine.ts` diff against `main` is additions only: exactly `setCameraPose(position, up, target)` (also zeroes the controls' momentum) and `pause()` / `resume()` (cancel and restart the animation frame; paused draws 0), listed line by line; new tests for the two methods in a NEW test file (no existing test edited). Existing tests pass unchanged (same count and 0 failures as the baseline, plus new ones). The old SatPOV tab, headless with the fixture, behaves the same before and after (globe loads, a satellite can be picked: run the identical script on a build of `main` and on the branch). Every shared file touched is listed (expected: `src/globe/engine.ts` and nothing else outside `src/satpov2/` and the gate).
- **E2 Lifecycle.** Five enter-and-leave cycles of the v2 page with Earth chosen each time: 0 console and page errors; at most 2 WebGL contexts alive at once; the count returns to its starting value after a forced garbage collection; JS heap grows at most 20%. The engine is mounted once per page visit and disposed on leaving.
- **E3 Hand-off continuity.** At the hand-off distance (25 radii), in and out: Earth's disc centre within 2 px, diameter within 2%, Sun and Moon directions within 1 degree, the terminator checked by the analytic method (each side's own Sun vector projected through its own camera as rendered) PLUS a visual comparison of the last v2 frame and the first engine frame (screenshots); same clock instant and same field of view; the jump across the hand-off at most 1 px. **Control that must fail on purpose:** a hand-off with NO camera matching (the engine at its default view shown right after the v2 frame) must FAIL E3. If it passes, the check cannot see the problem: STOP and report to Max.
- **E4 No pops.** The engine's catalog dots are hidden at the hand-off and ramped in through the public `setColors` alpha over at least 6 frames: no single-frame change in dot-pixel count above one sixth of the final count; v2's orbit lines are off before the hand-off (checked by pixel colour in the last v2 frame).
- **E5 Earth rotation.** v2's Earth uses the engine's `earthRotationY(gstime)` and the engine's day/night shader and textures; the spin of v2's Earth matches the engine's rotation within 0.01 degrees at the hand-off. PR 3's F6 check for Earth is changed to compare with the engine's convention (the other eight bodies stay with astronomy-engine): a labelled gate maintenance change in its own commit.
- **E6 Slow engine.** With the engine's data load delayed by 3 s (harness), a flight to Earth completes with no hang and 0 errors; v2 keeps its placeholder Earth until the engine is ready, then hands off with the E3 limits (including the jump at the delayed hand-off) and the E4 ramp.
- **E7 Return trip.** Back, or zooming out past 25 radii, hands back with the E3 limits; the engine is paused again (0 engine draws once paused, counted from outside); the report states what the engine keeps or resets (mode, clock, selected satellite); the selected satellite is CLEARED when Back is pressed.
- **E8 Input ownership.** Scripted drags are answered by exactly one controller, the visible one; a pose set right after a drag does not get rotated by leftover momentum.
- **E9 Earth view contents.** In the engine view: satellites visible, drag and wheel zoom work, picking a satellite shows its name (from the engine's callback) and picking works with the fixture; v2's focus list and Back button remain usable above the engine canvas; 0 errors.
- **E10 Data.** Headless gate runs use the fixture (a few hundred records in the shape the loader expects, as in the seam test), and the report says exactly what was stubbed. ONE real-data headless smoke on port 4173 with a flag-on build: the engine loads the real catalog (at least 15,000 objects), the hand-off works, 0 errors (skip and say so if the bucket is not reachable from the sandbox).
- **E11 Performance (Max runs it).** On Max's Mac in Safari at native resolution, with readouts on a harness page (not shipped): the solar view with the engine mounted hidden and paused: median at least 50 fps and 5th percentile at least 30; the Earth view (engine shown, real data when run on localhost:5173 or 4173): median at least 30 fps and within 20 percent of a bare-engine baseline measured on the same page at the same camera.
- **E12 Build and regressions.** Build with typecheck and lint pass; the main entry chunk grows at most 1 KB gzip (the engine stays in lazy chunks); no sabotage or test-only code in the shipped chunk (general layer or hand-off switches like PR 3's `setLayers` are allowed, but declared in the report); PR 1's flag check (27 of 27) with its control, PR 2's solar gate (17 of 17) and PR 3's focus gate still pass, with Earth cells adjusted ONLY through a harness-only option that disables the hand-off (so PR 3's placeholder Earth checks stay meaningful) plus the E5 change; flag-off DOM text of Home and the SatPOV page identical to a build of `main` (temporary `git worktree` OUTSIDE the repo, removed after); no `noindex`, `useNoIndex` or `X-Robots-Tag` anywhere in `src/` or `vercel.json`.
- **E13 Layout.** Flag on: the v2 page, the engine canvas and the controls fit at 1280 px and 390 px with no overflow or sideways scroll from the v2 page itself (the nav wrap at 390 px with the flag on is the known temporary state: do not fix it). Flag off: `check:layout` equals the baseline.
- **E14 Caps.** At most 60 minutes, 10 screenshots, ONE labelled iteration (keep the first run in the report), a mandatory checkpoint after the control, no server left running.

Pass: E1 to E9, E12 and E13 headless, E10's real-data smoke if the bucket is reachable, plus Max's E11 in Safari. The terminator is judged by the analytic check plus visual comparison (Max's accepted decision; no pixel-terminator metric).

## Operational definitions (mine)

**Set-up.** Headless Chromium from the cached Playwright, SwiftShader flags.
- A new harness page, `scripts/satpov-v2-gate/harness/handoff.html`, never built. It is served by `vite dev` from `scripts/satpov-v2-gate/handoff.mjs` on 127.0.0.1:4463.
- The harness mounts the shipped `mountSolarView` in a 1280x720 CSS px box, pixel ratio 1, with a WebGL renderer it creates (`antialias: false`, `preserveDrawingBuffer: true`), so lines keep their exact colour for E4.
- Clock: `?t=2026-01-01T00:00:00Z`, and the flight clock is injected (16.67 ms a frame).
- Preview runs (E2, E8 ownership, E9 above-canvas, E13) use a flag-on build served by `vite preview` on 4463.
- In every headless run, requests to the bucket are answered from the fixture by Playwright request interception.

**Hand-off distance and hysteresis.**
- **In:** while Earth is focused or being flown to, when v2's camera is at most **25 Earth radii** from Earth's centre and the engine is ready, the engine takes over at that same pose.
- **Out:** when the engine camera's distance from the centre reaches **27 radii** (zooming out; the engine's limit is 30), or Back is pressed.
- With the hand-off on, Earth's focus lands at **4 radii** instead of 1.1. Below 25 radii the flight continues in the engine: each frame the flight pose goes through `setCameraPose`.
- v2 renders at the engine's **40 degree** vertical field of view near Earth: it eases from 60 degrees at 100 radii or more to 40 degrees at 30 radii or less. Both sides therefore use 40 degrees at the hand-off.
- v2's orbit lines and grid are off inside 100 Earth radii while Earth is the focus or the flight's destination.
- **Engine ready** = its catalog is set, its day and night textures are loaded, and it has drawn one frame. Readiness and the return pose are read from the engine by a read-only cast in `src/satpov2/` (no engine edit), declared in the report.

**Axes.** One fixed rotation maps v2 (ecliptic J2000 as x, z, −y) to the engine's scene (equator of date as x, z, −y): `CombineRotation(Rotation_ECL_EQJ, Rotation_EQJ_EQD(t))`, as the seam's `v2ToEngine`. The camera's position relative to Earth (in radii) and its up vector go through this rotation. The target is Earth's centre.

**E3 measurement.**
- **Frames:** the last v2 frame is read right after v2 renders it. The first engine frame is read inside the engine's render, through a harness wrapper on the engine renderer's `render` (a measurement cast).
- **Disc:** the seam's method. Pixels not of the clear colour 0x05070d (|dr|+|dg|+|db| > 6), largest 8-connected component, its boundary pixels, Kåsa circle fit with up to 5 rejections of points more than 1.5 px off. Centre difference in px; diameter difference in % of the v2 diameter.
- **Sun and Moon directions:** v2's Sun direction from Earth (−Earth's position) and the Moon (Moon − Earth), mapped into engine axes. Compared with the engine's `sunDirectionScene(t)` and the engine's Moon direction (`geocentricDirection(geocentricBodies(t).moon, j2000ToDateMatrix(t))`, the seam's code path).
- **Analytic terminator:** each side's Sun vector (v2: its globe's `sunDir` uniform in v2 axes; engine: `earthUniforms.sunDir`) is transformed by its own camera's view matrix as rendered. Screen angle = `atan2(y, x)`. Difference at most 1 degree.
- **Visual:** the last v2 frame and the first engine frame are saved as screenshots, both in and out (4 shots).
- **Jump:** the hand-off is made at an identical pose (the engine's first frame uses the pose of v2's last frame), so the jump is the disc-centre difference between those two frames. Pass = at most 1 px.
- **Same clock and FOV:** the engine's `debugState().simMs` equals v2's clock instant, and both cameras' FOV is 40 degrees (cast read on the engine side).
- **Out:** the same measurement, between the engine's last frame at 27 radii (zoom out) or the Back pose and v2's first frame at that pose.
- **Control:** the harness replaces `setCameraPose` on that engine instance with a no-op before the hand-off. The engine shows its default camera (0, 1.6, 5.6). It must FAIL E3 (predicted: diameter about 4 times v2's).

**E4.** Both measured on the hand-in.
- **Dot-pixel count (brightness-weighted):** Σ over pixels outside the fitted disc (radius + 3 px) of max(0, luma − luma(clear)) / 255, on each engine frame from the hand-off until 10 frames after the ramp ends. Final = the value 10 frames after the ramp.
- **Ramp:** `setColors` alpha k/8 over 8 engine frames, k = 0 to 8.
- **Pass:** no frame-to-frame change above final / 6.
- **Orbit lines:** in the last v2 frame, pixels within 4 of any orbit line colour (the dimmed planet colours) = 0. The grid colour is checked the same way.

**E5.** v2's Earth: a group carrying the inverse axes rotation, holding a mesh built as the engine's (`SphereGeometry(1, 96, 64)`, the engine's shaders from `daynight.ts`, the same textures and tint 0xc4c4c4) with `rotation.y = earthRotationY(gstime(t))`.
- **Spin match:** the v2 globe's world prime-meridian axis, mapped into engine axes, against the engine Earth's (cast read: `earth.rotation.y` applied to +X). Pass = at most 0.01 degrees.
- **The PR 3 F6 maintenance:** for Earth, compare with this convention instead of astronomy-engine's IAU spin.

**E6.** The fixture response for `objects/current.json` is delayed 3,000 ms. Pass:
- the flight to Earth lands at 4 radii in v2, on its placeholder Earth, while the engine is not ready;
- when it is ready, the hand-off happens at the current pose with the E3 limits and the E4 ramp;
- 0 errors, and the flight has ended within 10 s of starting (no hang).

**E7.**
- **Return by Back and by zoom-out:** E3's limits on the out side.
- **Paused:** 0 draw calls on the engine's WebGL context over 1 s after the return. Counted by an init script that wraps `drawArrays` and `drawElements` (and their instanced forms) on every WebGL context and attributes them to the canvas.
- **Kept or reset:** checked after a full return and a second hand-in:
  - mode: the engine's `viewMode` (cast read), expected `globe`;
  - clock: `debugState().simMs`;
  - selected satellite: `debugState().inspected`. A satellite is picked before Back; after Back, `inspected` must be null (Back calls the public `clearSelection()`).

**E8.**
- **Engine shown:** a 200 px mouse drag on the visible engine canvas changes the engine camera direction (cast read) and leaves v2's focus state unchanged.
- **v2 shown:** the same drag changes v2's focus state and leaves the engine camera unchanged.
- **Momentum:** a fast drag on the engine (released while moving), then at once `setCameraPose(P)`, then 20 engine frames. Pass = the engine camera stays within 0.01 degrees of P.
- **Ownership on the preview page:** checked at a fixed scroll position after motion ends. `elementFromPoint` at the canvas centre is the visible canvas.

**E9.** On the harness, engine shown at 4 radii:
- **Satellites visible:** dot-pixel count above 0.
- **Drag and wheel:** a mouse drag changes the camera direction; 5 wheel steps change `debugState().cameraFromCentre`.
- **Pick:** the harness projects one fixture satellite's current position (cast read of the engine's positions and camera) and clicks there. The engine's `onPick` fires, and v2's satellite label shows that record's `name`.
- **Usable above the engine:** `elementFromPoint` at the focus list's and Back button's centres returns them; choosing Mars from the list while the engine is shown hands back and flies to Mars; Back returns to the solar view.

**E10.**
- **Fixture:** `tests/fixtures/objects-stations-2026-10-10.json`'s 15 records × 20 copies = 300. The NORAD ids and the mean anomaly (TLE line 2, columns 44 to 51) are changed, as in the seam. It is served as `{ ...file, objects }` for `objects/current.json`. Every other bucket request is answered 404 and listed in the report.
- **Smoke:** a flag-on build served by `vite preview --port 4173`, opened at `http://localhost:4173/satpov-v2`, real network.
  - Pass = the `objects/current.json` response's `objects.length` is at least 15,000;
  - the flight to Earth hands off (the engine canvas becomes visible);
  - 0 console and page errors.

**E11.** The harness page `handoff.html?mode=fps` (full window, native resolution) has three buttons, each 10 s, showing the median and 5th-percentile fps, the canvas size and the pixel ratio:
- **Solar view (engine hidden, paused):** the whole-system view turning, after Earth has been chosen once and returned, so the engine is mounted. It also shows the engine draws during the run (should be 0).
- **Earth view:** engine shown at 4 radii, turning 0.2 degrees per frame through `setCameraPose`.
- **Bare engine:** v2 unmounted, a fresh `GlobeEngine` alone in the same box at the same camera and turn.

The fixture is used on 4463. When the page is served by `npm run dev` on 5173 it uses real data unless `?fixture` is given. Pass (Max): the solar view at least 50 / 30 fps; Earth view median at least 30 fps and at least 0.8 × the bare-engine median.

**E1 old tab.** The identical script on a build of `main` and on the branch (flag off), at 1280x720, with the fixture:
- open `/satellite-conjunction-screening`, wait for the engine canvas and 2 s of frames;
- count the non-background dot pixels (> 0 = loaded);
- click the brightest isolated dot near the canvas centre (found from a screenshot);
- record whether the page's selection UI shows any fixture record's name.

Pass = the same outcome on both (loaded; a name shown, or the same "no name" on both).

**E12 option.** The shipped mount takes `{ earthHandoff?: boolean }` (default true), declared as a general hand-off switch. PR 3's focus harness passes `earthHandoff: false` (the one harness edit), and PR 3's F6 Earth uses the E5 convention (the one gate edit, in its own commit).

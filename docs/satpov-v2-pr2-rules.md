# SatPOV v2 PR 2 rules (locked)

Locked before any code. These rules and numbers are not edited after this commit. If a definition proves wrong, the report says so and Max decides.

BASE: `feat/satpov-v2-skeleton` at 7569c54 (PR 1 not merged yet). BASE baseline `npm test`: 948 tests, 932 pass, 16 skipped, 0 fail.

## Rules

- **V1 Positions.** Each planet marker sits where astronomy-engine puts it at the clock time, within 1e-9 AU (world units). The ecliptic grid's normal is within 0.01 degrees of the true ecliptic pole.
- **V2 Stillness (spike 2's P2).** At a fixed set of 8 camera targets and zooms, from the whole system to inside Mercury's orbit: drift 0.00 px AND true-projection error at most 1 px (the true projection is computed independently in doubles). **Control that must fail on purpose:** a sabotage build whose frame origins are rounded to float32 must fail V2. If it passes, the check cannot see the problem: STOP and report to Max.
  - **Amendment (Max, 2026-11-28, before any code).** Float32 rounding moves a position by at most about 1e-6 AU (Neptune). That is more than 1 px only with the camera within about 3e-4 AU (about 2 radii) of the object, so the 8 product cells barely react to the sabotage. Two harness-only **close cells** are added: camera 1.1 radii from Uranus and 1.1 radii from Neptune, set by the harness, outside the page's zoom limits. The **real build must pass the 2 close cells** (drift 0.00 px, true-projection error at most 1 px). The **float32 sabotage must FAIL there**: the control fails when either close cell fails. The sabotage's numbers at the 8 product cells are reported too, and the report says that those cells have almost no sensitivity to float32 sabotage: the close cells are where the control has teeth.
- **V3 Smooth zoom.** A scripted zoom from the whole system (about 35 AU across) in to about 0.05 AU from the Sun, and back: 0 lost-marker frames, no marker step above 0.5 px per frame beyond the zoom's own motion, no z-fighting or popping, markers constant size (diameter within 0.5 px across the run).
- **V4 Orbit lines.** Each of the eight lines passes through its planet's marker within 1 px, and stays within 1 px of the true path (sampled from astronomy-engine) at the whole-system view and the inner-system view. Depth-correct against the Sun and the markers (shared pass, near-plane clipping as in spike 2).
- **V5 Ecliptic grid.** AU rings, on by default, with a toggle. At edge-on and tilted camera angles it produces no stray pixels (count them as spike 2 counted ring pixels).
- **V6 Controls.** Mouse drag and wheel, and touch drag and pinch, work; only v2's controller answers input; orbit, zoom and pan stay inside limits; a reset button always returns to the whole-system view; names appear on hover or tap (no selection or flight yet); 0 console and page errors.
- **V7 Clock.** The view reads real "now" and accepts `?t=<ISO time>` for tests (the harness fixes the clock). It does not touch the existing clock module (that is PR 8).
- **V8 Performance (Max runs it).** On Max's Mac in Safari at native resolution: median at least 50 fps and 5th percentile at least 30 fps over a 10 s run, with an on-page readout (median and 5th percentile after a button press; the page runs at native resolution) such as spike 2's `spike2.html`. Headless frame rates are relative only: report them as such. The readout is part of the harness page, not the shipped page (see V9).
- **V9 Old tab and build (standing rule).** Existing tests pass unchanged: same count and 0 failures as the BASE baseline plus the new ones; no existing test edited. Diff against the BASE shows additions only for existing files (list every shared file touched and every changed line, as PR 1 did). Flag off: rendered DOM text of Home and of the current SatPOV page is identical to a build of `main` (temporary `git worktree` OUTSIDE the repo, removed after). Build with typecheck and lint pass; the main entry chunk grows at most 1 KB gzip versus the BASE; the v2 code (including astronomy-engine and three if not shared) is in the lazy v2 chunk(s); no sabotage or test-only code in the shipped chunk (grep the built chunk). `scripts/satpov-v2-gate/flags.mjs` and its control still pass (K1 to K3 as amended, K5), updated only by additions.
- **V10 Layout.** Flag on: the canvas fills the page content box at 1280 px and 390 px with no overflow or sideways scroll from the v2 page itself. The nav at 390 px with the flag on is a KNOWN temporary state from PR 1's amended K7 (both SatPOV tabs in the nav): do not fix it. Flag off: `check:layout` equals the BASE result (known product-cards crash on main is compared, not fixed; run it alone, not alongside builds).
- **V11 Caps.** At most 45 minutes, 8 screenshots, ONE labelled iteration (keep the first run's results in the report), a mandatory checkpoint after the sabotage control, no server left running.

Pass: V1 to V7 and V9 to V10 headless, plus Max's V8 in Safari. The hand-off jump rule is not in this PR (PR 3).

## Operational definitions (mine)

**Set-up.** Headless Chromium from the cached Playwright (`PLAYWRIGHT_DIR`), SwiftShader flags as in `CLAUDE.md`. The checks for V1 to V7 run on a harness page (`scripts/satpov-v2-gate/harness/solar.html`), served by `vite dev` from `scripts/satpov-v2-gate/solar.mjs` on port 4463 and never part of `vite build`. The harness page mounts the same `mountSolarView` function the shipped page uses, at 640x360 CSS px with pixel ratio 1 and a 60 degree vertical field of view, with `?t=2026-01-01T00:00:00Z` unless a rule says otherwise. The sabotage is a harness-only world, passed into the same view, whose planet positions and orbit vertices are `Math.fround`-ed (the "frame origins": every object's own origin). The shipped code has no sabotage switch. Background = the view's clear colour; a "lit" pixel is any pixel whose RGB differs from the clear colour by more than 8 in some channel.

**Whole-system view (the reset view).** Target the Sun, azimuth 20 degrees, elevation 35 degrees, distance `31 AU / tan(min(vfov, hfov) / 2)`, so Neptune's orbit (about 60 AU across; the brief's "about 35 AU across" read as the scale of the system) fits the shorter side of the view. At 640x360 that is 53.7 AU.

**True projection.** The harness's own double-precision pinhole projection (no three.js): forward = normalise(target − camera), right = normalise(forward × (0, 1, 0)), up = right × forward, `k = h / 2 / tan(vfov / 2)`, screen = (w/2 + k·(d·right)/(d·forward), h/2 − k·(d·up)/(d·forward)). Positions are recomputed in the harness from astronomy-engine (`HelioVector`, `Rotation_EQJ_ECL`, axes mapped (x, z, −y)), not read from the view.

**Marker centroid.** Rendered with only the markers layer on (grid, orbits and Sun off). Centroid = brightness-weighted mean of lit pixels in a ±8 px window around the true projection. Found = centroid exists and lies within 3 px. A marker counts as measurable when its true projection lies at least 12 px inside the canvas and at least 14 px from every other marker's projection.

**V1.** For each planet, the view's world position (the doubles the view renders from) against the harness's own astronomy-engine computation at the same time. Pass = every component within 1e-9 AU. Grid normal = the grid object's local +Y axis, through its rotation, against the true ecliptic pole. The pole is computed as the normal of Earth's orbital plane: the cross product of Earth's heliocentric EQJ positions at t and t + 91.3 days, mapped the same way. The ecliptic of date and the orbital plane differ by arcseconds, well under 0.01 degrees. Pass = angle at most 0.01 degrees.

**V2: the 8 product cells** (camera position, target):
1. the whole-system view;
2. target the Sun, distance 15 AU, azimuth 20, elevation 35;
3. target Jupiter, 3 AU from it in the same direction;
4. target the Sun, 3 AU (inner system);
5. target Earth, 0.5 AU from it;
6. target Mars, 0.2 AU from it;
7. camera 0.3 AU from the Sun (inside Mercury's orbit), 10 degrees above the ecliptic on the Sun-to-Venus azimuth, looking at Venus;
8. camera 0.05 AU from the Sun (azimuth 20, elevation 35), looking at Mercury.

**V2 close cells** (amendment): camera 1.1 radii (Uranus 25559 km, Neptune 24764 km) from the planet's centre in the direction (azimuth 20, elevation 35), looking at the planet's centre.

Each cell: 60 renders with the camera still. For every measurable marker: drift = largest distance of a centroid from the first frame's centroid; true-projection error = distance from the first centroid to the true projection. The cell value is the worst marker. Pass = drift rounds to 0.00 px (below 0.005) and error at most 1 px. The cell's target planet must be found, or the cell fails.

**V3.** Target the Sun, azimuth 20, elevation 35. Distance log-uniform with smoothstep easing from the whole-system distance down to 0.05 AU over 600 frames, then back over 600 frames (1201 frames). Markers-only layer. Tracked markers on a frame = the measurable planet markers that are also outside the Sun's projected disc plus 4 px.
- Lost-marker frame = a frame where a tracked marker is not found.
- Step error = |measured centroid displacement − true-projection displacement| between consecutive frames, for markers tracked in both. Pass = at most 0.5 px.
- Diameter = 2·sqrt(Σ weight / π), with weight = (pixel − background) / (marker colour − background) in the marker colour's strongest channel, clamped to [0, 1]. Pass = per marker, max − min at most 0.5 px over the run.
- Popping = the draw-call count (`renderer.info.render.calls`) changing between consecutive frames. Pass = 0 changes.
- z-fighting = a second full-scene pass over the same path, every 20th frame where the Sun's projected disc radius is at least 6 px: lit pixels inside the disc (radius − 2 px) whose colour is not the Sun's, meaning something behind the Sun bleeding through. Nothing lies between the camera and the Sun on this path. Pass = 0 pixels.

**V4.** Views: the whole-system view and the inner-system view (cell 4). For each planet a harness world with only that planet, orbits layer only.
- Through the marker: the nearest lit pixel centre to the planet's true projection. Pass = at most 1 px.
- True path: 90 samples at times (k + 0.5)/90 of the orbital period after t, computed by astronomy-engine, between the line's vertices. A sample counts when it is at least 2 px inside the canvas, in front of the camera and outside the Sun disc. Each needs a lit pixel centre within 1 px of its true projection. Pass = every counted sample.
- Depth: full scene with the camera 0.05 AU from the Sun at elevation 3 degrees, azimuth 20, looking at the Sun. There, grid rings and orbits behind the Sun project across the disc. Count lit non-Sun pixels inside the disc (radius − 2 px). Pass = 0. Markers of planets behind the Sun are part of the same count.

**V5.** Grid layer only.
- Poses: target the Sun, azimuth 20, at the whole-system distance and at 3 AU; edge-on elevations 0, 0.1 and 0.5 degrees and tilted 10, 35 and 80 degrees (12 renders).
- Allowed mask = pixels within 1.5 px of the true rings. Rings are 1, 2, 5, 10, 20, 30 and 40 AU, each sampled at 2048 points, projected in doubles, segments behind the camera skipped.
- Stray pixel = a lit pixel outside the mask, the same idea as spike 2's ring pixels off the ring line. Pass = 0 in every render.
- Toggle: the grid button turns it off (0 lit pixels with grid-only on) and on again (the same lit count as before), and it is on at mount.

**V6.** On the harness page (it mounts the shipped view and controls), reading the controller's state (target, distance, azimuth, elevation). Inputs are real Playwright mouse events and CDP touch events (`Input.dispatchTouchEvent`).
- Works = mouse drag changes azimuth or elevation; the wheel changes distance; shift-drag or right-drag moves the target; one-finger touch drag changes azimuth or elevation; a two-finger pinch changes distance.
- Limits = distance in [0.02 AU, 3 × the whole-system distance], elevation in [−85, 85] degrees, target within 45 AU of the Sun. Driven to every limit with 400 wheel steps each way, a 4000 px drag up and down, and a 20000 px pan; the state stays inside.
- Reset = after mixed inputs, the reset button gives exactly the whole-system state.
- Names = hovering the mouse over Earth's projected marker shows a label reading "Earth"; a touch tap on Mars shows "Mars"; moving away (mouse) hides it.
- Ownership, on the flag-on preview build at `/satpov-v2` (the shipped page):
  - a wheel over the canvas changes the canvas pixels and leaves `scrollY` unchanged;
  - a wheel over the page header (outside the canvas) does not change the canvas pixels;
  - a mouse drag over the canvas leaves no text selection;
  - a touch drag on the canvas does not scroll the page;
  - the page has one canvas and one WebGL context;
  - the reset button makes the canvas pixels identical to the first frame's (fixed `?t=`).
- Console and page errors are counted over every harness and preview run in V6. Pass = 0.

**V7.**
- With `?t=2026-01-01T00:00:00Z` the view's clock is exactly that instant, and the page's time caption shows it.
- Without `t`, the view's clock is within 5 s of the harness's `Date.now()` at load.
- An invalid `t` falls back to now with no error.
- `git diff BASE` shows no change to `src/globe/clock.ts`.

**V8 readout.** The harness page's "Run 10 s" button renders the whole-system view, with the camera's azimuth turning 0.2 degrees per frame, at native resolution and full window. It shows the median and 5th-percentile fps of the frame intervals, the canvas size and the pixel ratio. Headless numbers are reported as relative only.

**V9 extras.**
- Entry chunk = the `index-*.js` that `index.html` loads, gzip with Node's `zlib.gzipSync`, against the BASE build.
- The v2 chunks = files whose names start with `SatpovV2` (plus any chunk only they import).
- Grep of every shipped JS chunk for `fround`, `sabotage`, `harness` and `solar.html`: pass = 0 hits.
- `main` and BASE are built from `git worktree`s in the scratchpad, outside the repo, each removed after with `git worktree remove`.

**V10.** Flag-on preview at 1280x720 and 390x844 on `/satpov-v2`. Canvas box = `.sp2-view`'s content box (1 px), and `.sp2-view`'s width = the page container's content width (1 px). `.sp2-page`'s scrollWidth is at most its clientWidth. The document's sideways scroll is reported but is not counted against v2 when its source is the nav (PR 1's known K7 state). `check:layout`, flag off, alone: compared with the BASE worktree's run by its output lines up to the end or the known crash.

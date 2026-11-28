# SatPOV v2 PR 3 rules (locked)

Locked before any code. These rules and numbers are not edited after this commit. If a definition proves wrong, the report says so and Max decides. Any amendment goes in its own file and its own commit, labelled as made after seeing results.

Branch `feat/satpov-v2-planet-focus` from `main` at 730e4fc. Baseline on the untouched branch: `npm test` gives 948 tests, 932 pass, 16 skipped, 0 fail.

## Rules

- **F1 Flights.** Scripted flights from the solar view to each of the 9 bodies (Mercury to Neptune plus the Moon) at 0.1 radii above the surface and back, plus one direct Earth-to-Mars flight through the solar view. Each lands where specified and returns, with 0 console and page errors.
- **F2 Stillness.** At checkpoints for every body (whole system, 100 radii, 10 radii, 1.1 radii): drift 0.00 px and true-projection error (computed independently in doubles) at most 1 px. **Control that must fail on purpose:** a sabotage build that rounds positions or frame origins to float32 must FAIL F2 (above 1 px) at harness-only cells 0.5 radii from Uranus and from Neptune, set by the harness outside the page's zoom limits, using spike 2's probe method; the real build must pass the same cells at 1 px or less. These cells are fixed now because PR 2's control needed two amendments at 1.1 radii. If the control still passes, STOP and report to Max.
- **F3 Smoothness and the hand-off jump rule.** The jump across each hand-off frame is at most 1 px with the tracked body deliberately OFF-centre; the focused body's per-frame step never exceeds 3 times the median step; nothing pops in or out except declared hand-offs. Controls: the naive single-scene build from spike 1 must still fail, and the float32 sabotage must produce a visible jump at a hand-off.
  - **Deviation from the brief, made by Max before the build (2026-11-28, before any code): F3's float32 sabotage control does not gate.** Hand-offs are at 3,000 radii. Rounding a frame origin to float32 moves it by about 1e-6 AU (about 170 km, about 0.007 radii at Uranus and Neptune, less nearer the Sun). Seen from 3,000 radii that is about 2e-6 rad, **about 0.001 px** at 640x360. Float32 rounding therefore cannot make a visible jump at a 3,000-radii hand-off. F3's gating control is the naive single-scene build only. The sabotage build's hand-off jumps are still measured and reported, without gating. The report says this contradicts the spike 2 report's claim of 1 to 4.7 px sabotage jumps at hand-offs, and gives the geometry. The float32 control stays in F2 at the 0.5-radii cells and must still fail there.
- **F4 Saturn's rings.** No z-fighting with the planet, including edge-on (0 stray ring pixels); the front half passes in front of the planet and the back half behind it, checked by pixel colour.
- **F5 Orbit line.** A planet's own orbit line is hidden where it passes behind the sphere and visible where it passes in front, checked by pixel colour at Earth and Jupiter.
- **F6 Orientation.** Pole direction and spin for all 9 bodies match astronomy-engine's values to within 0.01 degrees.
- **F7 Frame consistency.** A point 1.5 radii from any planet lands in the same place in the solar frame and in that planet's frame, within 1e-3 radii.
- **F8 Moon nesting.** A flight from the Earth view to a Moon close-up works through every hand-off (solar, Earth, Moon) with the F3 jump limit. The Moon frame is sized from its distance to Earth; state the hand-off distances in the report.
- **F9 Controls and UI.** A focus list of 9 names (keyboard reachable) and a click on a marker focus the body; a "Back to solar system" button; in focus, mouse and touch drag orbit around the body and wheel and pinch zoom within limits (never inside 1.05 radii); the PR 2 hover labels and reset still work; only v2's controller answers input; 0 console and page errors.
- **F10 Performance (Max runs it).** On Max's Mac in Safari at native resolution: median at least 50 fps and 5th percentile at least 30 fps over 10 s, in the solar view and in a Jupiter close-up, with placeholder textures only (the 8k texture test belongs to PR 5). The readout is part of the harness page, not the shipped page. Headless frame rates are relative only: report them as such.
- **F11 Old tab and build (standing rule).** Existing tests pass unchanged: same count and 0 failures as the baseline on the untouched branch plus new ones; no existing test edited. Diff against `main` shows additions only for existing files (list every shared file touched and every changed line; none are expected beyond `src/satpov2/` and the gate). Flag off: rendered DOM text of Home and of the current SatPOV page is identical to a build of `main` (temporary `git worktree` OUTSIDE the repo, removed after). Build with typecheck and lint pass; the main entry chunk grows at most 1 KB gzip; v2 code stays in the lazy v2 chunk(s); no sabotage or test-only code in the shipped chunk (grep the built chunk); PR 1's flag check (27 of 27) with its control still passes; PR 2's gate (V1 to V7) still passes (regression). No `noindex`, `useNoIndex` or `X-Robots-Tag` anywhere in `src/` or `vercel.json`.
- **F12 Layout.** Flag on: the canvas and the new controls fit at 1280 px and 390 px with no overflow or sideways scroll from the v2 page itself (the nav wrap at 390 px with the flag on is a known temporary state: do not fix it). Flag off: `check:layout` equals the baseline (known product-cards crash on main is compared, not fixed).
- **F13 Caps.** At most 60 minutes, 10 screenshots, ONE labelled iteration (keep the first run's results in the report), a mandatory checkpoint after the controls, no server left running.

Pass: F1 to F9, F11 and F12 headless, plus Max's F10 in Safari.

## Operational definitions (mine)

**Set-up.** As in PR 2: headless Chromium from the cached Playwright, SwiftShader flags. A new harness page `scripts/satpov-v2-gate/harness/focus.html`, served by `vite dev` from `scripts/satpov-v2-gate/focus.mjs` on 127.0.0.1:4463, never built. 640x360 CSS px, pixel ratio 1, 60 degree vertical field of view, `?t=2026-01-01T00:00:00Z`. Lit pixel = more than 8 off the clear colour in some channel.
- The harness attaches magenta probe points (spike 2's probe method) to bodies through the view's general `attach` API. The page uses the same API for the planet markers.
- Probe weight per pixel = max(0, min(r, b) − g) / 255; centroid in a ±12 px window around the true projection; found = total weight at least 0.2.
- **True projection:** the harness's own double pinhole projection (as PR 2), with positions recomputed from astronomy-engine in the harness: `HelioVector`, and for the Moon `GeoMoon` added to Earth's `HelioVector`, rotated by `Rotation_EQJ_ECL` and mapped (x, z, −y).
- The sabotage is a harness-only world whose body positions (the frame origins) and orbit vertices are `Math.fround`-ed. The naive build is a harness-only port of spike 1's `naive.js`: one scene in Earth radii from the Sun, positions baked into float32 vertices, near 0.01 and far 1e7, no frames.

**Frames (mine).**
- Planet frame: origin the planet's centre, unit its radius. It becomes active when the camera is within 3,000 radii of the nearest planet, and is released beyond 3,300 radii.
- Moon frame: nested in Earth's. Active when Earth's frame is active and the camera is within `IN = 0.25 × the Earth–Moon distance at the clock time`. Released beyond `OUT = 1.1 × IN`.
- A body's attached objects (its marker, the harness probes) are drawn in the deepest active frame of its chain (Moon → Earth → solar).
- A hand-off is a frame becoming active or inactive. The view reports each one for the frame it happens on.

**F1.** Through the shipped mount, with the clock injected (16.67 ms a frame):
- Solar view → `focus(body)` → wait for the flight to end → `back()` → wait, for each of the 9 bodies.
- Then `focus('Earth')`, `focus('Mars')` (the direct flight), `back()`.
- **Lands** = at the end of each focus flight the camera is 1.1 radii from the body's centre (0.1 radii above the surface), within 1e-9 radii, and looks at the centre. The state is "focused" on that body.
- **Returns** = after `back()` the state equals the whole-system view exactly (as PR 2's reset).
- 0 console and page errors over all flights.

**F2.** For each of the 9 bodies, with only that body's probes attached: a magenta probe M at 1.5 radii from the centre, in the direction U rotated 20 degrees, as in spike 2. U = (azimuth 20, elevation 35).
- The 4 checkpoints:
  - whole system: the PR 2 whole-system view;
  - 100 radii: camera at body + 100 radii along U, looking at the centre;
  - 10 radii: the same at 10 radii;
  - 1.1 radii: camera at body + 1.1 radii along U, looking at M.
- Each checkpoint: 60 still renders. Drift = largest centroid movement from the first frame. Error = distance from the first centroid to M's true projection. Pass = drift below 0.005 px and error at most 1 px (36 cells).
- **Control cells:** camera 0.5 radii from Uranus's and from Neptune's centre along U, looking at the centre, measuring a magenta probe attached at the centre (offset 0). The sabotage must give error above 1 px in at least one of the two cells. The real build must give at most 1 px in both, with drift 0.00.

**F3.** Harness flights for each of the 9 bodies, in and out, 600 frames each way: camera distance log-uniform with smoothstep easing from the whole-system distance to 1.1 radii.
- The camera looks at a point offset from the body's centre, perpendicular to the view, by `tan(12°) × distance`. The tracked probe (M at 1.5 radii, plus a probe at the centre for distances above 20 radii) therefore stays about 12 degrees off-centre. That is about 85 px at 640x360.
- Measured per frame: the probe's centroid against its true projection.
- **Step error** = |measured displacement − true displacement| between consecutive frames.
- **Jump at a hand-off** = the step error on a hand-off frame. Pass = at most 1 px.
- **Median step** = the median of the measured per-frame steps in a window of ±4 frames, floored at 0.5 px (spike 2's M8). Pass = no step above 3 × that.
- **Pop** = the draw-call count changing on a frame that is not a hand-off frame. Pass = 0.
- **Naive control:** the Earth flight on the naive build must show at least one lost frame, one step error above 1 px, or one step above 3 × median.
- The sabotage build's hand-off jumps are measured and reported, not gated.

**F4.** Saturn, camera 8 radii out at elevation 25 degrees above the ring plane.
- Front: the pixel at the projection of the point 1.7 radii from the centre in the ring plane, on the camera's side, must be ring-coloured. Back: the same point on the far side must not be.
- Ring-coloured = within 6 of the ring colour in every channel (the ring is unlit).
- Edge-on: 30 renders at elevations 0.2 + 0.002k degrees. In the planet's disc (radius × 0.9), pixels farther than 2 px from the ring's image line that are ring-coloured are stray. Pass = 0.

**F5.** Earth and Jupiter. The camera is 6 radii out, in the direction of the orbit's forward tangent tilted 25 degrees up, looking at the centre.
- The point 2 radii along the forward tangent (between the camera and the planet) must have a line-coloured pixel within ±1 px.
- The point 2 radii along the backward tangent (behind the sphere) must not.
- Line-coloured = within 4 of the orbit line's colour (unlit).

**F6.** For each of the 9 bodies, the globe's local +Y (pole) and +X (prime meridian) in world axes, read from the view.
- Pole error = angle to astronomy-engine's `RotationAxis(...).north`, mapped.
- Spin error = the difference between the angle of local +X about the pole, from the IAU node direction Q = (−sin α, cos α, 0) mapped, and `spin`, wrapped to ±180 degrees.
- Pass = both at most 0.01 degrees.

**F7.** For each planet, P = centre + 1.5 radii along the M direction (AU doubles).
- The view's own conversion to that planet's frame (radii), against the harness's (P − true centre) / radius.
- The round trip back to AU, against P, in radii.
- Pass = both at most 1e-3 radii.

**F8.** Through the shipped mount, with the injected clock: solar view → `focus('Earth')` → `focus('Moon')` → `back()`.
- The hand-offs logged in order must include Earth in, Moon in, Moon out and Earth out.
- On every hand-off frame, the step error of the marker of the body being flown to, against its true projection, is at most 1 px.
- Plus F3's off-centre Moon flight.
- The report states `IN` and `OUT` in km and Moon radii.

**F9.**
- **Focus list:** a `<select>` with exactly the 9 names. Reached with Tab from the canvas's buttons; choosing Mars with the keyboard (ArrowDown and Enter, or `selectOption`) starts a flight that lands at Mars.
- **Marker click:** a mouse click (no drag) on Jupiter's projected marker focuses Jupiter.
- **Back button:** labelled "Back to solar system", visible only while focused; it returns to the whole-system view.
- **In focus:**
  - mouse drag and one-finger touch drag change azimuth or elevation around the body;
  - wheel and pinch change the distance;
  - 400 wheel steps in give a distance of at least 1.05 radii and never less;
  - 400 steps out give at most 2,500 radii.
- PR 2's hover label (Earth at the inner view) and Reset still work.
- **Ownership,** on the flag-on preview at `/satpov-v2`, compared only at a fixed scroll position (`scrollTo(0, 0)`) after scrolling has stopped (scrollY unchanged over 300 ms):
  - a wheel over the canvas leaves `scrollY` unchanged and changes the canvas;
  - a wheel over the header leaves the canvas as it was.
- 0 console and page errors over all F9 runs.

**F10.** The harness page `focus.html?mode=fps` has two buttons:
- **Solar view 10 s:** the whole-system view turning 0.2 degrees per frame.
- **Jupiter close-up 10 s:** focused on Jupiter at 1.5 radii, turning 0.2 degrees per frame.

Each shows the median and 5th-percentile fps, the canvas size and the pixel ratio, at native resolution, full window.

**F11 and F12.** As PR 2's V9 and V10, against `main`'s build (entry chunk, page text) and the baseline (`check:layout`, from a `main` worktree). PR 1's `flags.mjs` and its control, and PR 2's `solar.mjs` (V1 to V7) are rerun unchanged. F12 adds: the `.sp2-bar` (its buttons and the focus list) lies inside `.sp2-view` at both widths.

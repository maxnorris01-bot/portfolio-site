# SatPOV v2 PR 3 checkpoint (2026-11-28): the controls FAIL as required, step 2 goes ahead

`node scripts/satpov-v2-gate/focus.mjs --control` (harness at 640x360, `?t=2026-01-01T00:00:00Z`, 60 still frames per cell).

## F2 float32 control (cells fixed at 0.5 radii in the locked rules)

The camera is 0.5 radii from the centre along (azimuth 20, elevation 35), looking at a magenta probe at the centre (spike 2's probe method).

| Cell | Real build | Float32 sabotage |
|---|---|---|
| Uranus, 0.5 radii | drift 0.00 px, error **0.24 px**: pass | drift 0.00 px, error **1.28 px: FAIL** |
| Neptune, 0.5 radii | drift 0.00 px, error **0.20 px**: pass | drift 0.00 px, error **1.81 px: FAIL** |

The sabotage fails both cells. The real build passes both.

## F3 naive control (spike 1's naive single-scene build, ported into the harness)

The off-centre Earth flight (12 degrees off-centre, 1201 frames) on the naive build: **FAILS as required**. The probe is lost on 169 frames and the worst step error is 2.05 px.

## Float32 sabotage hand-off jumps (measured, not gated: the rules' deviation)

| Flight (off-centre) | Hand-offs | Largest jump at a hand-off |
|---|---|---|
| Earth | 2 | 0.06 px |
| Uranus | 2 | 0.0044 px |
| Neptune | 2 | 0.03 px |
| Moon | 4 | 0.06 px |

As predicted before the build (about 0.001 px from rounding alone), the float32 sabotage makes no visible jump at a 3,000-radii hand-off. This contradicts the spike 2 report's claim of 1 to 4.7 px sabotage jumps at hand-offs.

The same sabotage runs also show many lost-probe frames (161 to 515) and 2 "pops" per flight. I have not yet run the real build's flights. The pops are probably the harness's own centre probe being attached and detached at 20 radii, which changes the draw-call count. That would be a harness issue; step 2 will show whether the real build has the same.

## Existing lines touched (against `main` 730e4fc)

Shared files outside `src/satpov2/` and the gate: **none**. `App.tsx`, `NavBar.tsx`, `navtabs.ts`, `vercel.json`, Home, `src/globe/`, existing tests, `flags.mjs`, `measure.mjs`, `solar.mjs` and its harness are untouched.

v2 files changed (all within `src/satpov2/`):

- `SatpovV2Page.css`: +23, 0 removed (the bar wraps; focus-list style).
- `camera.ts`: +36, 0 removed (focus state, limits, flight maths).
- `world.ts`: +46, −3. Changed lines:
  - the astronomy-engine import (more names);
  - `Planet` gains optional `orient` and `track`;
  - `World` gains optional `moon`.
- `view.ts`: +36, −8. Changed lines:
  - the `world` import (adds `BodyName`);
  - `Layers` gains optional `bodies`;
  - `createSolarView` gains an optional 4th parameter `opts`;
  - the `layers` initial value adds `bodies: true`;
  - the solar near-plane loop skips the active planet (with `bodies` only);
  - an orbit is hidden while its planet's frame is active;
  - the old markers are hidden when the body passes draw markers.
  - Without `opts.bodies` the PR 2 view behaves as before.
- `mount.ts`: +98, −11. Changed lines:
  - the imports;
  - the `mountSolarView` signature (optional `opts`);
  - `computeFocusWorld` instead of `computeWorld`;
  - the bar contents (adds the focus list and Back);
  - the view is created with `{ bodies: true }`;
  - the pick targets add the Moon;
  - `draw` uses `currentPose()`;
  - drag, pinch and wheel branch for focus and flights;
  - a tap or click focuses the body;
  - Reset also clears focus and flight.

New files:
- `src/satpov2/frames.ts`, `src/satpov2/bodies.ts`
- `scripts/satpov-v2-gate/focus.mjs`
- `scripts/satpov-v2-gate/harness/focus.html` and `focus-harness.js`

## Later note (after the report)

The real build's flights did show the same pattern (lost probe frames). The cause is my F3 path definition: the 1.5-radii probe leaves the screen below about 2.2 radii. The "pops" were the harness's own probe changes, fixed in iteration 1. Amendment 1's diagnostic, with the probe at the body's centre, is within the F3 limits: 0 lost, hand-off jumps ≤ 0.0085 px. The scored F3 stays FAIL. See the session note.

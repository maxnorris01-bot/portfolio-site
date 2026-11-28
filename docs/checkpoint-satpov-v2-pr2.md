# SatPOV v2 PR 2 checkpoint (2026-11-28): STOP, the control PASSED

## V2 sabotage control: it PASSES, so the check cannot see the problem

`node scripts/satpov-v2-gate/solar.mjs --control` uses the harness world with every planet position and orbit vertex `Math.fround`-ed, `?t=2026-01-01T00:00:00Z`, 640x360, 60 degree vertical field of view, 60 still frames per cell. **No cell fails.**

| Cell | Drift (px) | True-projection error (px) | Markers measured (worst) |
|---|---|---|---|
| P1 whole system | 0.00 | 0.04 | 4 (Neptune) |
| P2 Sun 15 AU | 0.00 | 0.03 | 2 (Jupiter) |
| P3 Jupiter 3 AU | 0.00 | 0.0000 | 1 (Jupiter) |
| P4 Sun 3 AU | 0.00 | 0.03 | 5 (Earth) |
| P5 Earth 0.5 AU | 0.00 | 0.0000 | 1 (Earth) |
| P6 Mars 0.2 AU | 0.00 | 0.04 | 2 (Venus) |
| P7 0.3 AU from the Sun, looking at Venus | 0.00 | 0.04 | 2 (Mars) |
| P8 0.05 AU from the Sun, looking at Mercury | 0.00 | 0.03 | 2 (Venus) |
| **C Uranus, 1.1 radii** (amendment) | 0.00 | **0.62** | 1 (Uranus) |
| **C Neptune, 1.1 radii** (amendment) | 0.00 | **0.88** | 1 (Neptune) |

The 8 product cells have almost no sensitivity to float32 sabotage (0.03 to 0.04 px), as predicted before the rules were locked. The two close cells are where the control was meant to have teeth. At this date, though, the float32 rounding of Uranus's and Neptune's positions moves their markers by only 0.62 and 0.88 px at 1.1 radii: under the 1 px gate. Spike 2's 1.06 and 1.20 px came from a different measured point (a probe 1.5 radii from a float32-rounded planet-frame origin) and a different set-up. The error grows as 1 / distance, so with this sabotage a close cell would fail 1 px only with the camera nearer than about 0.97 Neptune radii or 0.68 Uranus radii. Those cameras are inside the planet; PR 2 draws no planet bodies, only markers.

I have not run the real build's V2 (or anything else in step 2). The brief says to stop here.

### Options for Max (the rules are locked, so any change is your amendment)

1. Move the close cells nearer. For example, 0.5 radii: predicted about 1.4 px for Uranus and 1.9 px for Neptune with the sabotage. The camera sits inside where the body will be, but PR 2 draws markers only.
2. Keep the cells and use a coarser sabotage that still models "origins not in doubles". For example, round the camera position to float32 as well as the object origins, or keep only 20 mantissa bits. Its failure would then be predicted, not measured.
3. Accept that float32 origins are invisible at PR 2's scale. Record the control as "cannot fail in PR 2", and move the float32 control to PR 3, where per-planet frames and close-ups make it bite (spike 2 failed there).

## Existing lines touched (against the BASE 7569c54)

Shared files: none. `App.tsx`, `NavBar.tsx`, `navtabs.ts`, `vercel.json`, Home, the current SatPOV page and engine, and every existing test and gate file are untouched.

PR 1's own v2 files, which exist at the BASE:

- `src/satpov2/SatpovV2Page.css`: +43 lines, 0 changed (overlay, label, button and caption styles; `touch-action: none` on the canvas).
- `src/satpov2/SatpovV2Page.tsx`: +8, −22. The blank-canvas body is replaced by the mount, as the brief asks ("Replace PR 1's blank canvas").
  - Removed: the `CLEAR` constant and its comment, the old doc comment (2 lines), and the renderer set-up (`setPixelRatio`, `setClearColor`, the canvas class, `appendChild`).
  - Removed: the `draw`, `ResizeObserver` and `ro.disconnect()` lines, and `renderer.domElement.remove()`. These are now in `mount.ts`.
  - Added: imports of `mountSolarView` and `clockFrom`, the new doc comment, the `mountSolarView(...)` call and `mounted.dispose()`.
  - The page still creates the one `new THREE.WebGLRenderer(` and calls `renderer.dispose()` and then `renderer.forceContextLoss()` on unmount. PR 1's test `tests/satpov2flag.test.ts` requires this (it reads the page's source), so the page owns the WebGL context and passes it to the mount.

New files: `src/satpov2/world.ts`, `camera.ts`, `view.ts`, `mount.ts`, `scripts/satpov-v2-gate/solar.mjs`, `scripts/satpov-v2-gate/harness/solar.html` and `solar-harness.js`.

## After amendment 2 (Max, after this checkpoint): close cells at 0.5 radii, the control FAILS as required

`docs/satpov-v2-pr2-rules-amendment-2.md` (5ce4a27). The same `--control` run with the close cells at 0.5 radii:

| Cell | Drift (px) | True-projection error (px) |
|---|---|---|
| P1 to P8 (product) | 0.00 | 0.00 to 0.04 (unchanged) |
| **C Uranus, 0.5 radii** | 0.00 | **1.42: FAIL** (predicted 1.36) |
| **C Neptune, 0.5 radii** | 0.00 | **1.85: FAIL** (predicted 1.94) |

The control fails V2 at both close cells, so step 2 goes ahead. The 8 product cells barely react to float32 rounding; the close cells are where the control has teeth.

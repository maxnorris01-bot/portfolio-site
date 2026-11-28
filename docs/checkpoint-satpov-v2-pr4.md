# SatPOV v2 PR 4 checkpoint (2026-11-28): the E3 control FAILS as required, step 2 goes ahead

## E3 control: hand-off with no camera matching

`node scripts/satpov-v2-gate/handoff.mjs --control`: 1280x720, pixel ratio 1, fixture data, `?t=2026-01-01T00:00:00Z`. The harness turns that engine's `setCameraPose` into a no-op, so at the hand-off the engine shows its default camera (0, 1.6, 5.6).

| E3 item | Control | Limit |
|---|---|---|
| disc centre | **3.42 px** | 2 px (and the jump: 1 px) |
| diameter | **322.11%** (v2 80.54 px, engine 339.97 px) | 2% |
| terminator, analytic | **87.38 deg** | 1 deg |
| Sun / Moon direction | 0.0073 / 0.0000 deg | 1 deg |
| FOV | 40 / 40 deg | equal |
| same clock instant | yes | yes |
| hand-in at | 23.81 radii (flight frame 189 of 241; the first frame inside 25) | |

**FAIL, as required.** It fails on the diameter, the terminator, the centre and the jump. Sun, Moon, FOV and clock do not depend on the camera, so they match. 0 console and page errors. Stubbed: `objects/current.json` only (the fixture, 300 records).

## Existing lines touched

`src/globe/engine.ts`: **31 lines added, 0 removed or changed**, as one block inserted before `debugState()`:

1. a doc comment (4 lines);
2. `setCameraPose(position, up, target = [0, 0, 0])`:
   - `this.camAnim = null` (stops a running camera animation);
   - sets `controls.target`, `camera.position`, `camera.up`, then `camera.lookAt(target)`;
   - zeroes TrackballControls' momentum by cast: `_movePrev = _moveCurr`, `_zoomStart = _zoomEnd`, `_panStart = _panEnd`, `_lastAngle = 0`;
3. a new field `private handoffPaused = false`;
4. `pause()`: if not already paused, sets the flag and calls `cancelAnimationFrame(this.raf)`;
5. `resume()`: if paused and not disposed, clears the flag and sets `this.raf = requestAnimationFrame(this.frame)`.

`dispose()` and the frame loop are unchanged.

New test file: `tests/globeengine-handoff.test.ts`, 3 tests: the pose and momentum; pause and resume; `dispose()` still not forcing context loss.

No other existing file outside `src/satpov2/` and the gate is touched. Inside `src/satpov2/`:

- `bodies.ts`: +34 / −2. The two changed lines:
  - Earth's globe is the engine-built one;
  - `orientation()` reads the Earth mesh's world quaternion.
- `camera.ts`: +2 / −2. `project()` takes an optional FOV (its signature line and its `k` line).
- `view.ts`: +6, 0 removed (`setFov`).
- `mount.ts`: +57 / −9. The changed lines:
  - the imports;
  - the `MountOptions` type;
  - the flight type (adds `body`);
  - the Earth landing distance;
  - `focusOn` and `back` leave the engine first;
  - Reset leaves the engine;
  - `onGrid` keeps its own state;
  - the label projection uses the view's FOV.
- `SatpovV2Page.css`: +32, 0 removed.

New files:
- `src/satpov2/earthaxes.ts` and `earthhandoff.ts`;
- `scripts/satpov-v2-gate/handoff.mjs`;
- `harness/handoff.html` and `handoff-harness.js`.

## Mounting without edits: what I found

- The engine mounts unmodified in its own box (`new GlobeEngine(box, day, { onTick, onPick }, night)`), with the public `setClock` (frozen at v2's instant), `setCatalog`, `setColors` (the dot ramp), `clearSelection` (Back) and `debugState().cameraFromCentre` (the zoom-out hand-back at 27 radii).
- Pausing must happen outside the engine's own callbacks. The frame loop re-arms its animation frame after `onTick`. v2 therefore pauses from a microtask, which runs after the frame function returns, so `cancelAnimationFrame` cancels the re-armed frame.
- **Two private fields are read by cast in shipped code (`src/satpov2/earthhandoff.ts`), read-only, no writes:**
  - the engine's `camera` (position and up), for the return pose after the visitor has dragged in the engine view;
  - `earthUniforms.dayMap.value.image.complete` and `nightTextureReady`, so v2 hands in only once both textures are drawn.

  The engine has no public getters for these. The rules allow only `setCameraPose`, `pause` and `resume`. A later PR could add read-only getters (for example `getCameraPose()` and `texturesReady()`) and remove the casts. Max decides.
- The harness reads more privates for measurement only (renderer, camera, Sun uniform, Earth mesh, view mode). Those casts are in the harness, not in shipped code.

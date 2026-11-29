# SatPOV v2 PR 5e rules (locked)

Locked before any code. These rules and numbers are not edited after this commit. Amendments go in their own file and commit, labelled as made after seeing results.

Branch `feat/satpov-v2-drag-fix` from `main` at `bb401f6`. Baseline tests: 936 pass, 0 fail.

## Rules

- **D1 Reproduce first.** Before any fix, a harness reproduces Max's report on the unfixed code: click a planet, press and drag during the flight (view does not turn), then drag again after landing (it turns). It also tries the first drag on an already landed planet and the first drag in the solar view after load. If the first drag fails in a case the guess does not explain, the cause is different: say so at the checkpoint; do not fix a guess.
- **D2 Fix.** A drag that starts during a flight and is still held when the flight lands carries on into a normal orbit from the landing position. A drag that ends before landing does nothing, and the flight is not disturbed.
- **D3 No jump.** After landing, the view turns by the pointer's travel since landing only (0.005 rad per pixel in a focus, within 1%). Movement during the flight is not added up and applied at once.
- **D4 First drag works.** Mouse and touch: the first drag on a landed planet and the first drag in the solar view after load each turn the view on the first try (control: the same test on the unfixed code fails in the flight case).
- **D5 Nothing else changes.** Drag in the solar view, drag after landing, shift or right-button pan, two-finger pinch, wheel during a flight (still ignored), tap on a marker (still focuses), and a tap during a flight (does not start another flight) keep their behaviour, each with a check.
- **D6 Regressions.** PR 1 flag check 27/27, PR 2 17/17, PR 3 (textures off), PR 4, PR 4d (by silhouette), the PR 5, 5b and 5c gates (known items only: PR 3 16/18, PR 4d landing 15/16, PR 5c R4 shimmer); tests, build, typecheck and lint pass; `check:layout` still needs Playwright on Max's Mac (say it was not run); list every existing line touched; nothing outside `src/satpov2/` except docs and the gate; no `noindex`, `useNoIndex` or `X-Robots-Tag` in `src/` or `vercel.json`; no attribution lines.
- **D7 Max's look.** Not headless: Max clicks a planet and drags at once, then again after waiting, with mouse and trackpad; the first drag turns the view without a jump.
- **D8 Caps.** As above; ONE labelled iteration (keep the first run in the report); a checkpoint after the reproduction.

Pass: D1 to D6 headless, plus Max's look.

## Operational definitions (mine)

### The harness and how a drag is made

**Page:** `scripts/satpov-v2-gate/harness/drag.html`, served only by `vite dev` from `scripts/satpov-v2-gate/drag.mjs`, never built. It mounts the shipped `mountSolarView` in a 1280 × 720 box with `{ now: () => window.__T, textures: false, earthHandoff: false }`.

**Input:** drags and taps are **real browser input**, not hand-made `PointerEvent`s.
- **Why:** `onDown` calls `canvas.setPointerCapture(pointerId)`, which throws for a pointer the browser does not know is active. A hand-made `PointerEvent` would therefore abort the handler before it records the pointer, failing for a reason the real page never meets.
- **Mouse:** Playwright's `page.mouse` (down, moves in 10 steps, up), `pointerType` "mouse".
- **Touch:** CDP `Input.dispatchTouchEvent` (touchStart, touchMove × 10, touchEnd) in a context with `hasTouch`, `pointerType` "touch".
- **Two-finger pinch:** two CDP touch points.

### The clock and when a flight ends

`window.__T` (ms) is the flight clock. Every test starts at `__T = 0`.
- **A flight starts** at the tap or select, with t0 = `__T`.
- **Mid-flight:** `__T = t0 + 1500`.
- **Landing:** `__T = t0 + 4100` (FLIGHT_MS is 4000), then one `M.draw()`. That frame ends the flight, as the page's own frame loop does.
- **The real frame loop** keeps running; it can only end the flight once `__T` passes t0 + 4000.

### "Turns the view"

- **In a focus:** `M.focus.az` or `M.focus.el` changes, read through the existing `focus` accessor.
- **In the solar view:** `M.state` (az, el or target) changes.
- **Threshold:** "turned" means a change of at least 0.1 rad for a 100 px drag, where 0.5 rad is expected.

### "No jump" (D3)

- **Mouse:** a drag pressed mid-flight moves 50 px, the flight lands while it is held, then it moves 100 px more to the right.
- **Expected:** focus.az(after) − focus.az(at landing) = 100 × 0.005 = 0.5 rad, within 1% (0.495 to 0.505).
- **Reference:** az at landing is read right after the landing frame, before any further move.
- **A jump shows as:** the 50 px moved during the flight added at once, giving 0.75.
- **Repeat:** the same with touch.

### Cases (D1 and D4)

Each case is run with mouse and with touch.
- **(a) Drag during the flight, released before landing:** a tap on the Mars marker starts the flight; a 100 px drag mid-flight is released, then it lands.
  - **Expected:** the flight lands at its planned pose (focus equals the flight's target focus), and the drag changed nothing.
- **(b) Drag held across landing:** the D3 test.
- **(c) First drag on an already landed planet:** `M.focusAt('Mars', landing distance)`, then one 100 px drag; it must turn by 0.5 rad ± 1%.
- **(d) First drag in the solar view after load:** one 100 px drag; `M.state` must change.

### Control (D4)

- **The unfixed code:** `scripts/satpov-v2-gate/harness/mount-main.ts`, a copy of `main`'s `src/satpov2/mount.ts` (`git show main:src/satpov2/mount.ts`, with only its `./` imports rewritten to `/src/satpov2/`).
- **How:** the harness mounts it when the page has `?code=main`. History is never edited.
- **Must FAIL:** the flight case on the unfixed code, in whichever form the reproduction shows fails. The checkpoint names that form.

### D5 checks (each before and after the fix, numbers compared)

| Behaviour | Check |
|---|---|
| Solar drag | 100 px drag changes `M.state` az (orbit) |
| Drag after landing | the 0.5 rad of (c) |
| Shift pan, right-button pan | a 100 px drag with shift held, and with button "right", moves `M.state.target` and leaves az unchanged |
| Two-finger pinch in a focus | spreading two touch points from 100 to 200 px apart halves `focus.dist` (within 5%, before the zoom clamp) |
| Wheel during a flight | ignored: the landed focus equals the planned one |
| Tap on a marker in the solar view | starts a flight to that body (`M.flying` true, then `M.focus.body` after landing) |
| Tap during a flight | on another planet's marker, does not start another flight: the landed body is still the first one |

**Pass:** every D5 check gives the same outcome on the fixed code as on the unfixed code.

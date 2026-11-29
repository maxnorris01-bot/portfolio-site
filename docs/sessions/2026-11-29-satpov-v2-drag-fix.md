# 2026-11-29 SatPOV v2 PR 5e: the first drag after landing on a planet

## Time

- Start 10:11:10. Branch, head `bb401f6` and a clean tree confirmed. Baseline tests: 936 pass, 0 fail.
- Step 0 (rules): 10:11:10 to 10:12:21
- Step 1 (harness, reproduction, checkpoint): 10:12:21 to 10:14:05. STOPPED: the guess holds only in part, and D2 as written is already main's behaviour.
- Max's decision (option 1, grab mid-flight; taps kept), amendment 1, fix, gate, D1 to D8: 10:15:53 to 10:25:19.

About 15 minutes in all (cap 30); each step under 15.

## Verdict: PARTIAL. The grab works and the first drag now turns the view, but D3's "no jump" fails when the grab happens far from the planet (the focus distance clamp). Max's look remains.

## Cause

`onMove` ignored every drag while a flight was running (`if (flight) { p.x = x; p.y = y; return }`), and flights last 4 s. Max's first drag was made during the flight, so it did nothing. A drag held across landing already carried on with no jump (checkpoint), so the brief's original D2 was already `main`'s behaviour. By Max's decision (amendment 1), a drag during a flight toward a body now grabs the camera.

## What changed

`src/satpov2/mount.ts`, +12 / −2. The changed lines:
- **The flight type:** gains `fromBody?: string`.
- **`focusOn`:** the flight records `fromBody` (one added line, and the one line that creates the flight).
- **`onMove`:** 8 lines added before the unchanged `if (flight)` line. A drag beyond the tap limit during a flight toward a body ends the flight at `currentPose()` and sets `focus` from it (body, distance, azimuth, elevation, through `clampFocus`). The grabbing move itself does not turn the view.
- **Not grabbed:** flights back out (`kind 'out'`) and flights to or from Earth.

No other file in `src/` changed.

**Gate (new):** `scripts/satpov-v2-gate/drag.mjs`, `harness/drag.html`, `harness/drag-harness.js`, and `harness/mount-main.ts` (the control copy of `main`'s mount.ts).

## Rules table (fixed code vs the control, main's mount.ts)

| Rule | Control (main) | Fixed (first and only run) |
|---|---|---|
| D1 reproduce | — | Checkpoint, on code identical to main: a drag during the flight is ignored; the second drag after landing turns 0.5 rad; held across landing 0.500 (mouse) and 0.475 (touch); the first drag on a landed planet and in the solar view work. |
| D2 grab (amendment 1) | **FAILS as required**: no grab in any of the 4 cases (mouse and touch, at 1500 and 300 ms); the flight lands on plan | **PASS**: grabbed in all 4 cases; the flight stops (flying false), the focus is Mars, the view orbits. Case (a): released drag leaves the camera where it was grabbed. |
| D3 no jump | — | **FAIL (clamp), as amendment 1 asked to report.**<ul><li>**Camera direction from Mars:** 0.000° in all cases.</li><li>**View direction:** 0.000° at 1500 ms, **1.219° at 300 ms** (limit 0.5).</li><li>**Distance:** **−97.9%** at 1500 ms and **−99.9%** at 300 ms. The camera is still about 119,000 and 2.3 million Mars radii out, and `clampFocus` pulls it to the 2,500-radii focus limit.</li><li>**Turn after the grab:** mouse 0.500 rad per 100 px; touch 0.450.</li></ul> |
| D4 first drag | Case (a) on main: ignored (flight lands on plan) | Mouse and touch:<ul><li>**First drag on a landed planet:** 0.500 rad.</li><li>**Solar view:** az +0.500.</li><li>**Drag mid-flight:** grabs and turns.</li></ul> |
| D5 nothing else | same numbers | Same numbers as main:<ul><li>**Shift and right-button pan:** target moves 8.61, az unchanged.</li><li>**Pinch in a focus:** dist × 0.5547.</li><li>**Pinch during a flight:** ignored, lands on plan.</li><li>**Wheel during a flight:** ignored.</li><li>**Tap on a marker:** starts a flight.</li><li>**Tap during a flight:** starts a new flight, landing on Jupiter (amendment 1, kept).</li><li>**Flight back out and flight to Earth:** not grabbed, land as planned.</li></ul> |
| D6 regressions | — | <ul><li>PR 1 27/27.</li><li>PR 2 17/17.</li><li>PR 3 16/18 (known).</li><li>PR 4 `--round2`: the two accepted artefacts.</li><li>PR 4d 15/16 (Saturn at 390, 35.6%, known).</li><li>PR 5 imagery I3 PASS. PR 5/5b imagery-preview 13/13.</li><li>PR 5c rings: R2 and R4 known items only, R5 passes. Rings-preview 6/6.</li><li>Tests 936 pass, 0 fail. Typecheck and lint pass.</li><li>**`check:layout` was not run** (it needs Playwright on Max's Mac, as stated).</li><li>No noindex. Nothing outside `src/satpov2/`, the gate and docs.</li></ul> |
| D7 Max's look | — | Max (commands below). |
| D8 caps | — | See below. |

## Notes

- **Touch 0.45 and 0.475 (not verified):** Chrome holds back touch pointer moves within its slop distance. The grab therefore happened at the +20 px move, and the remaining 90 px turned exactly 0.450 (0.005 per pixel). The checkpoint's 0.475 fits the same explanation. Real touch on a phone is not verified.
- **The clamp jump:** the focus model cannot sit beyond 2,500 radii, so grabbing early in a flight from the solar view moves the camera most of the way in at once.
- **Options for Max:**
  - **(a)** grab only once the flight is within the focus limit (earlier drags still ignored);
  - **(b)** let a grabbed focus keep its real distance until the next zoom;
  - **(c)** accept the jump.
- **The view-direction shift at 300 ms (1.22°):** the flight's target is not yet the body's centre, while the focus always looks at the centre.
- **Earth flights:** not grabbed. Grabbing them was not tested, so I make no safety claim. The hand-off from Earth was not exercised headless; the code refuses by `fromBody`.

## Caps

- **Time:** about 15 of 30 minutes.
- **Tests:** twice.
- **Typecheck and lint:** once each.
- **Iterations:** 0.
- **Screenshots:** 0.

**Bent:**
- **Builds:** the PR 1 flag check builds two variants (off and on), where the brief says one build.
- **eslint pre-checks** on the new files and on `mount.ts` before the lint run.
- **The drag gate ran three times** (checkpoint reproduction, fixed, control). These are its required runs.
- **The checkpoint stopped for Max**, as required.

## Max's commands

```
cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev
```

1. Open `http://localhost:5173/satpov-v2`.
2. Click a planet and drag at once (mouse, then trackpad). The flight stops and the view turns from there. **Watch for the jump closer when you drag early in the flight.**
3. Click a planet again, wait until it lands, and drag: it turns as before.
4. Stop with Ctrl+C.

## Could not verify

- Real mouse and trackpad feel.
- Safari.
- Phone touch (including the touch-slop explanation of 0.45 and 0.475).
- The hand-off from Earth with a drag.

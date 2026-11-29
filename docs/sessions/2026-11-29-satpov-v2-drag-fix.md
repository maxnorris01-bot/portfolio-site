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

## Iteration 1 (amendment 2: a grabbed view keeps its real distance), 10:30:23 to 10:40:21

**Verdict after iteration 1: PASS headless for D2, D3 (mouse), D4, D5, D6, D9, D10 and D11.**
- **Open:** touch reads 0.923 of the expected turn. This is a measurement lag, not verified. The 0.3 s grab shifts the view direction by 1.22°, which is reported, not gated.
- **Remaining:** Max's look.

**What changed** in `src/satpov2/mount.ts` (now +20 / −5 against main). Every existing line touched:
1. **The flight type** gains `fromBody?: string` (amendment 1).
2. **`focusOn`'s flight creation** records `fromBody` (amendment 1), with one added line computing it.
3. **The orbit line in `onMove`:** `clampFocus` became `orbitClamp`, which keeps a distance beyond 2,500.
4. **The pinch line in `onMove`:** `zoomClamp(... dist × k)` became `zoomFocus(focus, k)`.
5. **The wheel line in `onWheel`:** `zoomClamp(... dist × k)` became `zoomFocus(focus, k)`.

**Added lines:**
- the grab block in `onMove` (8 lines, amendment 1; amendment 2 removed its clamp);
- the helpers `far`, `orbitClamp` and `zoomFocus` after `zoomClamp` (5 lines).

For a focus inside the limit, `orbitClamp` is `clampFocus` and `zoomFocus` is the old `zoomClamp(dist × k)`, so normal behaviour is unchanged. The D5 numbers are identical.

## Rules table, after iteration 1 (first run, amendment 1, kept above)

| Rule | Control (main's mount.ts) | First run (amendment 1) | Iteration 1 (amendment 2) |
|---|---|---|---|
| D2 grab | FAILS as required: no grab in all 6 cases; case (a) lands on plan | grabbed, distance clamped | **PASS**: grabbed in all 6 cases (mouse and touch at 0.3, 1.5 and 3.5 s) |
| D3 no jump | — | **FAIL**: distance −97.9% (1.5 s) and −99.9% (0.3 s) | **PASS (mouse)**:<ul><li>**Distance:** 0.000% at all times; grabbed at 2.34 million, 119,255 and 7.3 radii.</li><li>**Direction from Mars:** 0.000°.</li><li>**Turn:** 1.0000 × 0.005 rad/px.</li></ul>**View direction:** 1.219° at 0.3 s, 0 at 1.5 and 3.5 s. **Touch:** 0.9231 (see notes). |
| D4 first drag | case (a) ignored | — | landed planet 0.500; solar view turns; mid-flight grabs. Mouse and touch. |
| D5 | — | same as main | **same numbers as main** (pans 8.61, pinch 0.5547, wheel and pinch during a flight ignored, tap starts a flight, tap during a flight starts a new one (Jupiter); back-out and Earth flights not grabbed) |
| D6 | — | known items only | **known items only**:<ul><li>PR 1 27/27, PR 2 17/17, PR 3 16/18.</li><li>PR 4: its two accepted artefacts.</li><li>PR 4d 15/16 (Saturn at 390, 35.6%).</li><li>PR 5 I3 PASS; imagery-preview 13/13.</li><li>PR 5c: R2 and R4 known, R5 passes; rings-preview 6/6.</li><li>Tests 936 pass, 0 fail; typecheck and lint pass.</li><li>`check:layout` not run.</li><li>No noindex; nothing outside `src/satpov2/`, the gate and docs.</li></ul> |
| D9 zoom beyond the limit | no grab | — | **PASS**:<ul><li>From 119,255 radii: wheel in × 0.9048 (expected e^−0.1 = 0.9048); wheel out × 1 (stopped).</li><li>Pinch × 0.5000, no snap to 2,500.</li></ul> |
| D10 Back and Reset | no grab | — | **PASS**: Back flies and lands in the solar view; Reset returns to the solar view; 0 errors |
| D11 render and orbit | no grab | — | **PASS**:<ul><li>**Mars marker:** luma 105 against background 7, at the view centre (0 px off).</li><li>**After a 100 px orbit:** still at the centre (0 px off).</li><li>**Screenshot:** `docs/shots-satpov-v2-pr5e/grabbed-mars-1500ms.png`.</li></ul> |

## Notes (iteration 1)

- **Touch 0.9231 (not verified):** the turn read 120 of the 130 px moved after the grab. One 10 px touch move was not yet applied when read, the same one-event touch lag as the 0.475 and 0.45 earlier. Chrome delivers touch pointer moves with the next frame. Phone touch is not verified.
- **The 0.3 s grab's view direction moves 1.22°:** the focus looks at the body's centre while the early flight's target is elsewhere.
- **Elevation:** an orbit after a grab still limits the elevation as before. A grab above the elevation limit would move the view at the first orbit move. No grab case hit that.

## Caps (whole PR)

- **Time: about 30 minutes, over the 30-minute cap by a few minutes** (10:11:10 to after 10:40). Amendment 2's D6 rerun of every gate took 7 minutes.
- **Iterations:** 1 (amendment 2).
- **Screenshots:** 1 of 2.

**Bent:**
- **Gates ran twice:** amendment 1, then iteration 1.
- **Tests three times:** baseline, after amendment 1, after iteration 1 (the brief says twice).
- **Builds:** two flag-check build pairs.
- **The drag gate ran six times:** reproduction, first run, control, iteration 1, control crash, control rerun. **The control crashed once**: no grab on main left the far-view checks with no focus. They were guarded and the control rerun.
- **eslint pre-checks.**

## Max's commands

```
cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev
```

1. Open `http://localhost:5173/satpov-v2`.
2. Click a planet and drag at once (mouse, then trackpad). The flight stops where the camera is, and the view orbits the planet from there, at that distance.
3. Scroll in to come closer smoothly. Scrolling out does nothing while you are beyond the normal limit.
4. Click a planet, wait for it to land, and drag: as before.
5. Stop with Ctrl+C.

## Iteration 2 (amendment 3: Max's Safari log, the real cause), 10:49:56 to 10:58:29

**The real cause (Max's Safari log, trackpad, planet picked from the focus dropdown):** after the native select popup, the first drag's pointerdown went to the popup. The canvas got only pointermove events (buttons = 1) and a pointerup. `onMove` drags only with a pointer registered by `onDown`, so those moves were treated as hover and nothing turned. **The headless gate could not see this:** headless Chromium cannot reproduce Safari's native select popup. The fix below is tested with hand-made pointer events that have no pointerdown, but **Max's look in Safari is the real test.**

**Fix** (`src/satpov2/mount.ts`, +8 lines in `onMove`'s no-pointer branch, no existing line changed):
- **When:** a mouse move with the primary button held, an untracked pointerId, and no other tracked pointer.
- **What it does:** registers the pointer and `down` as `onDown` would (pan only with shift), and tries `setPointerCapture`, which throws for a synthetic or inactive pointer.
- **That move turns nothing;** the next moves drag normally (including amendment 1's grab of a flight).
- **Not adopted:** touch and pen. They were not observed in the log, and adopting a touch stream the page did not start could start an unwanted drag.

**Against main:** now +28 / −5. The existing lines touched are the same five as iteration 1 (the flight type, `focusOn`'s flight creation, the orbit, pinch and wheel lines). Added: the grab block (8), the far-view helpers (5), `fromBody` (1), and the adoption (8 including comments).

## Rules table, iteration 2

| Rule | Control (main's copy) | Fixed |
|---|---|---|
| **D12 adopted drag** (no pointerdown) | **FAILS as required:** solar 0.000, focus 0.000, flight not grabbed | **PASS:** solar 0.500, landed focus 0.500, flight grabbed then 0.500 |
| D12 hover (buttons 0) | no turn | **no turn** (0 and 0) |
| Normal drag (real input, cases c and d) | 0.500 | **0.500** (mouse and touch) |
| D2, D3 grab (amendments 1 and 2) | no grab | unchanged from iteration 1: distance 0.000%, direction 0.000°; mouse turn 1.0000 × 0.005/px; view direction 1.219° at 0.3 s; touch 0.923 (one-event lag, not verified) |
| D5 | — | **same numbers:** pans 8.61; pinch 0.5547; pinch and wheel during a flight ignored; tap starts a flight; tap during a flight starts a new one (Jupiter); back-out and Earth flights not grabbed |
| D9, D10, D11 | no grab | **PASS** (wheel in 0.9048, out 1, pinch 0.5000; Back and Reset to the solar view; Mars marker 105 vs 7, centred, 0 px) |
| D6 | — | **known items only:**<ul><li>PR 1 27/27, PR 2 17/17, PR 3 16/18.</li><li>PR 4: the two accepted artefacts.</li><li>PR 4d 15/16.</li><li>PR 5 I3 PASS; imagery-preview 13/13.</li><li>PR 5c: R2 and R4 known, R5 passes; rings-preview 6/6.</li><li>Tests 936 pass, 0 fail; typecheck and lint pass.</li><li>`check:layout` not run.</li><li>No noindex; nothing outside `src/satpov2/`, the gate and docs.</li></ul> |

## Caps, iteration 2 (20 extra minutes granted)

- **Time:** about 9 of the 20.
- **Extra runs:** the drag gate twice (fixed and control); every gate, tests, typecheck and lint once more (a fourth test run in the PR); one more flag-check build pair.
- **Screenshots:** no new ones.

## Max's look (Safari first, then Chrome)

```
cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev
```

1. Open `http://localhost:5173/satpov-v2` in Safari.
2. Pick a planet from the focus dropdown, then at once press and drag on the canvas with the trackpad: the first drag should turn the view (grabbing the flight if it is still flying).
3. Repeat after it lands, and with a planet clicked on the canvas.
4. Repeat in Chrome.
5. Stop with Ctrl+C.

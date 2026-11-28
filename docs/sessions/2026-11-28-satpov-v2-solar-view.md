# 2026-11-28 SatPOV v2 PR 2: the solar system view

Rules: `docs/satpov-v2-pr2-rules.md` (locked in 836501c, with amendment 1), plus `docs/satpov-v2-pr2-rules-amendment-2.md` (5ce4a27, made by Max after the checkpoint). Checkpoint: `docs/checkpoint-satpov-v2-pr2.md`.

**Verdict: FAIL on one V6 item in the recorded run, and V8 is pending Max.** V1 to V5, V7, V9 and V10 pass headless. The failing V6 item is "a wheel over the header leaves the view": the gate compared canvas screenshots taken at different scroll positions while the header wheel's scroll was still running. A diagnostic run (no code change) found that, at the same scroll position, the header wheel leaves the view unchanged, the canvas wheel changes it, and the canvas wheel never scrolls the page. The one iteration was already used, so the gate's result stands and Max decides.

**About the float32 control.** The 8 product cells barely react to float32 rounding (0.03 to 0.04 px with the sabotage). The close cells are where the control has teeth. At 1.1 radii (amendment 1) the sabotage reached only 0.62 and 0.88 px and passed. At 0.5 radii (amendment 2) it fails, while the real build passes.

## What changed

- New, under `src/satpov2/`:
  - `world.ts`: astronomy-engine positions in AU doubles, orbits starting at the clock time, and `?t=` parsing.
  - `camera.ts`: the orbit camera in doubles, limits, the whole-system view and a double projection.
  - `view.ts`: one camera-relative pass. Per-frame near and far planes, orbit and grid lines clipped against the near plane in doubles, a Sun sphere, constant-size soft markers.
  - `mount.ts`: canvas, pointer controller (mouse and touch), hover and tap names, Reset view and Grid buttons, time caption.
- Changed PR 1 v2 files:
  - `SatpovV2Page.tsx`: the page still creates and releases the one WebGL renderer (PR 1's test requires that) and mounts the view.
  - `SatpovV2Page.css`: overlay styles.
- Gate files (not shipped):
  - `scripts/satpov-v2-gate/solar.mjs`
  - `scripts/satpov-v2-gate/harness/solar.html` and `solar-harness.js`
- Screenshots: `docs/shots-satpov-v2-pr2/`, 6 files.

Shared files touched: **none**. `App.tsx`, `NavBar.tsx`, `navtabs.ts`, `vercel.json`, Home, `src/globe/`, every existing test, `flags.mjs`, `measure.mjs` and the `check:layout` files are unchanged against the BASE. Changed lines in PR 1's v2 files are listed in the checkpoint: `SatpovV2Page.tsx` +8 / −22, `SatpovV2Page.css` +43 / −0. No new unit tests: the gate covers the new code, and adding tests would have needed a third suite run.

## Rules table (headless Chromium, SwiftShader, 640x360 harness unless noted)

| Rule | First run | Final (iteration 1) |
|---|---|---|
| V1 positions | PASS: worst 0 AU difference; grid normal 0.0034 deg from the ecliptic pole | same |
| V2 stillness, real build | PASS: 10 of 10 cells, drift 0.00 px, worst error 0.04 px (close cells 0.00 px) | same |
| V2 control (float32) | amendment 1 (1.1 radii): **passed**, Uranus 0.62 px, Neptune 0.88 px (product cells ≤ 0.04 px). Amendment 2 (0.5 radii): **FAILS as required**, Uranus 1.42 px, Neptune 1.85 px | same |
| V3 zoom (1201 frames, 53.7 AU to 0.05 AU and back) | PASS: 0 lost of 2588 marker-frames, max step beyond motion 0.33 px, diameter spread 0.23 px, 0 pops, 0 z-fight pixels (19 frames checked) | same |
| V4 orbit lines | whole view PASS (through marker ≤ 0.59 px, path ≤ 0.69 px over 659 samples); inner view **FAIL**: Saturn, Uranus and Neptune markers outside the view (my definition did not cover that); depth: 0 bleed pixels | PASS: every line fully measured in the whole view; inner view measures Mercury to Jupiter (≤ 0.62 / 0.69 px), the rest reported "not in view" |
| V5 grid | PASS: 0 stray pixels in 12 renders (edge-on 0, 0.1, 0.5 deg; tilted 10, 35, 80 deg; 53.7 AU and 3 AU); toggle 5105 lit → 0 → 5105, on at mount | same |
| V6 controls | inputs, limits, wheel-in/out PASS; drag up reached only 23.5 deg (moves outside the window are not delivered); **run crashed at Reset** (the harness lacked the page CSS, so the bar sat under the canvas) | inputs PASS (drag, wheel, pan, touch drag, pinch); limits PASS (0.020 to 161.1 AU, −85 to 85 deg, target 45 AU); reset exact; names PASS (hover Earth, tap Mars); 0 console / page errors. **Ownership FAIL**: header wheel "changed the view" and scrollY 0 → 3 (see the verdict for the diagnosis); drag leaves no selection, touch drag does not scroll, 1 canvas and 1 context, reset gives the first frame |
| V7 clock | not reached | PASS: `?t=` exact, caption "2026-01-01 00:00 UTC"; no or invalid `t` gives now (0 ms); `src/globe/clock.ts` unchanged |
| V8 fps | pending Max | headless 59.9 median, 59.5 5th percentile (vsync-capped, software GL: relative only) |
| V9 tests and build | — | tests 948 (= BASE 948, no new ones), 0 fail, no test edited. Build and lint pass. Entry gzip +18 B against the BASE (76315 → 76333). The v2 chunk `SatpovV2Page` is 4.5 kB gzip; three and astronomy-engine are in chunks shared with the existing SatPOV, not in the entry. Grep: 0 hits for `fround`, `sabotage` or `solar.html`; "harness" occurs only in existing Home copy (also in the BASE and `main`). Page text equals `main` (`/` 30 lines, SatPOV 79 lines). `flags.mjs` 27 of 27; its control still fails (2 of 9) |
| V10 layout | — | PASS: canvas fills the view's content box at 1280 (1222x484) and 390 (356x501); the view equals the container width; 0 sideways scroll from the v2 page. `check:layout`, flag off, is identical to the BASE (116 lines, the same product-cards crash) |
| V11 caps | — | about 20 min of work (10:43 to 10:56 and 11:00 to 11:07, with a wait for Max between), 6 screenshots, 1 iteration, 0 servers left |

**Iteration 1 (harness only, no shipped code changed):**
- V4 reports a marker or line outside a view as "not in view" and requires every line to be fully measured in at least one view.
- The harness loads the page's CSS.
- The drag-limit test uses in-canvas drags.

## Time

- step 0 (read, Max's V2 amendment 1, rules): 10:43:03 to 10:50:39
- step 1 (port, page, controls, harness, control, checkpoint): 10:50:39 to 10:55:50, then stopped for Max
- amendment 2 and the control rerun: 11:00:23 to 11:00:37
- step 2 (V1 to V11, iteration 1, diagnosis, report): 11:00:37 to about 11:07

## V8: Max's commands (Safari, native resolution)

```
cd ~/Desktop/Projects/portfolio-site && node scripts/satpov-v2-gate/solar.mjs --serve
```

1. Open `http://127.0.0.1:4463/scripts/satpov-v2-gate/harness/solar.html?mode=fps` in Safari. Use `127.0.0.1`: the server listens there only.
2. Press **Run 10 s**. The whole-system view turns for 10 s at native resolution.
3. Read the line at the top: the median and 5th-percentile fps, then the canvas size and pixel ratio. Pass is a median of at least 50 and a 5th percentile of at least 30.
4. Stop the server with Ctrl-C in that terminal.

## Could not verify

- Software GL only: precision and line clipping on a real GPU.
- Real frame rates on a real GPU (V8 is Max's).
- A phone: 390 px and touch were tested only through headless CDP events.
- Safari: the pointer, wheel and pinch behaviour (Safari's trackpad pinch arrives as gesture or ctrl-wheel events, not tested).
- Vercel serving.

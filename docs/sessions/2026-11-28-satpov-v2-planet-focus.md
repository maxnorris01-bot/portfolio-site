# 2026-11-28 SatPOV v2 PR 3: planet focus

Rules: `docs/satpov-v2-pr3-rules.md` (0891e56). It includes Max's pre-build deviation: F3's float32 sabotage control does not gate. Checkpoint: `docs/checkpoint-satpov-v2-pr3.md`.

**Verdict: FAIL on F3 (one rule), and F10 is pending Max.** F1, F2, F4 to F9, F11 and F12 pass headless.

F3's hand-off jump rule itself holds: at most 0.07 px over 20 hand-offs, 0 pops, no step above 3 × the median. F3 fails on lost-probe frames (159 to 187 per flight) and step errors up to 2.26 px. The cause is in my own locked flight definition, not the build. The tracked probe at 1.5 radii leaves the screen below about 2.2 radii on the 12-degree off-centre path: a diagnostic found it beyond the bottom edge, then behind the camera. The step errors fit the probe being cut off at the canvas edge on its way out. The one iteration was already used, so F3 stands as FAIL and Max decides.

**About the float32 control.** The F2 close cells (0.5 radii, fixed in the rules) are where the control has teeth: sabotage 1.25 px at Uranus and 1.80 px at Neptune (fail), real build 0.19 and 0.19 px (pass). The sabotage's jumps at the 3,000-radii hand-offs are at most 0.06 px (Earth, Uranus, Neptune, Moon), as predicted before the build (about 0.001 px from rounding alone). This **contradicts the spike 2 report's claim of 1 to 4.7 px sabotage jumps at hand-offs**: a float32 rounding of about 1e-6 AU (about 0.007 radii) seen from 3,000 radii is about 2e-6 rad.

## What changed

New:
- `src/satpov2/frames.ts`: the solar frame, a frame per planet and the nested Moon frame, with hysteresis.
- `src/satpov2/bodies.ts`: one pass per body. Placeholder globe (Lambert-lit sphere with tint, a faint graticule and a brighter prime meridian), Saturn's rings, the planet's own orbit line (a dense track around the planet, clipped against the near plane in doubles), the Moon inside Earth's pass, and an `attach` API for body-anchored points (the markers use it).

Extended:
- `world.ts`: orientation from `RotationAxis`, the Moon, orbit tracks, `computeFocusWorld`.
- `camera.ts`: focus state, limits of 1.05 to 2,500 radii, `flightPose` (in, out, across).
- `view.ts`: opt-in `{ bodies: true }`. Without it the PR 2 view is unchanged.
- `mount.ts`:
  - focus list (9 bodies) and a "Back to solar system" button;
  - click or tap on a marker focuses the body;
  - orbit, wheel and pinch in focus;
  - 4-second flights;
  - an optional injected clock;
  - `focusAt` and `turn`.
- `SatpovV2Page.css`: the bar wraps inside the view.

Gate (not shipped):
- `scripts/satpov-v2-gate/focus.mjs`
- `harness/focus.html` and `focus-harness.js`, including the ported naive build.
- Screenshots: `docs/shots-satpov-v2-pr3/`, 6 files.

Shared files outside `src/satpov2/` and the gate: **none**. Changed existing lines are listed in the checkpoint. No new unit tests (the gate covers the new code; a third suite run is not allowed).

## Moon frame hand-off distances (at 2026-01-01 00:00 UTC)

- Earth–Moon distance: 361,013 km.
- Moon frame IN = 0.25 × that = **90,253 km (51.9 Moon radii)**.
- Moon frame OUT = 1.1 × IN = **99,279 km (57.1 Moon radii)**.
- These distances follow the Moon's distance at the clock time.
- For comparison, Earth's frame: IN at 3,000 radii (19.13 million km), OUT at 3,300 (21.05 million km).

## Rules table (headless Chromium, SwiftShader, 640x360 harness)

| Rule | First run | Final (iteration 1, harness only) |
|---|---|---|
| F1 flights | PASS: all 9 land at 1.100000 radii and return exactly; Earth > Mars lands; 0 errors | same |
| F2 stillness | **FAIL**: 36 of 38. Mercury and Earth whole-system cells 5.04 / 9.18 px (probes blended with the Sun marker) | PASS: 38 of 38, drift 0.00 px, worst error 0.57 px |
| F2 control (float32) | sabotage fails 1.28 / 1.81 px; real 0.24 / 0.20 px | sabotage fails 1.25 / 1.80 px; real 0.19 / 0.19 px |
| F3 smoothness | **FAIL**: lost 161 to 515 per flight, 18 pops (the harness's own probe attach and detach), 10 steps above 3 × median | **FAIL**: lost 159 to 187 per flight (probe off-screen below about 2.2 radii, my path definition), max step error 2.26 px; hand-off jumps ≤ 0.07 px over 20; 0 pops; 0 above 3 × median |
| F3 naive control | fails as required (169 lost, 2.05 px) | same |
| F3 sabotage jumps (not gated) | ≤ 0.06 px | same |
| F4 rings | PASS: front ring-coloured, back planet-coloured, 0 edge-on stray pixels | same |
| F5 orbit line | **FAIL**: "front missing" (MSAA split the 1 px line over two columns) | PASS: front visible, back hidden at Earth and Jupiter |
| F6 orientation | PASS: pole and spin 0 deg error (9 bodies) | same |
| F7 frames | PASS: worst 1.6e-16 radii | same |
| F8 Moon nesting | hand-offs Earth in (0.09 px), Moon in, Moon out (probe at the Moon's centre hidden by the globe: not measured there), Earth out (0.09 px); off-centre Moon flight inherits F3's failure | same; the Moon flight's own 4 hand-offs jump ≤ 0.02 px |
| F9 controls and UI | PASS: list of 9, keyboard-reachable, list > Mars, Back > solar, marker click > Jupiter; focus drag, touch, wheel, pinch; limits 1.0500 to 2500 radii; Reset and hover still work; ownership at a fixed scroll (header wheel leaves the view, canvas wheel changes it, scrollY 0 > 0); 0 errors | same |
| F10 fps | pending Max; headless 59.9 / 59.5 (relative only) | headless 59.9 / 59.9 in both modes (vsync-capped, relative only) |
| F11 build and old tab | — | PASS, with notes. Tests 948 = baseline, 0 fail, none edited. Build and lint pass. Entry gzip −1 B (off) / +3 B (on) against `main`. v2 chunk 8.5 kB gzip. Grep 0 hits for sabotage or harness code. Page text equals `main`. PR 1 flags 27 of 27, control fails 2 of 9. No noindex. **PR 2 gate 15 of 17:** V6 ownership is the same known measurement item as in PR 2's final run. V7 says `clock.ts` "CHANGED" only because PR 2's script diffs against the deleted branch name `feat/satpov-v2-skeleton`; `clock.ts` is unchanged against `main` |
| F12 layout | — | PASS: canvas fills the view at 1280 (1222x484) and 390 (356x501); 3 visible controls inside the view; 0 v2 sideways scroll; `check:layout` identical to `main` (116 lines, the same crash) |
| F13 caps | — | about 23 min (11:23 to 11:46), 6 screenshots, 1 iteration, 0 servers left |

**Iteration 1 (harness only, no shipped code changed):**
- The measuring renderer uses no antialiasing, as spike 2 did.
- Probes are drawn last (renderOrder 10), as spike 2's.
- The harness's own probe attach and detach no longer counts as a pop.

## Time

- step 0 (read, Max's F3 decision, rules): 11:23:06 to 11:30:24
- step 1 (build, harness, controls, checkpoint): 11:30:24 to 11:36:54
- step 2 (F1 to F13, iteration 1, diagnoses, report): 11:36:54 to about 11:47

## F10: Max's commands (Safari, native resolution)

```
cd ~/Desktop/Projects/portfolio-site && node scripts/satpov-v2-gate/focus.mjs --serve
```

1. Open `http://127.0.0.1:4463/scripts/satpov-v2-gate/harness/focus.html?mode=fps` in Safari. Use `127.0.0.1`: the server listens only there.
2. Press **Solar view 10 s** and read the line at the bottom: the median and 5th-percentile fps, the canvas size and the pixel ratio.
3. Then press **Jupiter close-up 10 s** and read it again. Pass is a median of at least 50 and a 5th percentile of at least 30 in both.
4. Stop the server with Ctrl-C.

## Could not verify

- Software GL only: precision, line clipping and lighting on a real GPU.
- Real frame rates (F10 is Max's).
- A phone: 390 px and touch were tested only through headless CDP.
- Safari's own pinch and gesture events.
- Real textures: all globes are placeholders.
- The shipped page renders with antialiasing; since iteration 1, the measurements use none.

## Follow-ups (Max, after the report; no product code changed, `src/satpov2/` as in f040f5f)

### 1. F3 diagnostic (amendment 1, `docs/satpov-v2-pr3-rules-amendment-1.md`, c4da185, committed before the run)

**The scored F3 run stays FAIL on record.** This is a diagnostic, not a rescore.

Set-up: the same 9 off-centre flights, with the tracked probe at the focused body's centre instead of 1.5 radii out. Globes and rings are hidden with the existing `setLayers({ bodies: false })`, otherwise the globe would cover its own centre within about 100 radii. Run with `node scripts/satpov-v2-gate/focus.mjs --f3-centre`.

| Body | Lost frames | Worst step error | Median step | Max step | > 3 × windowed median | Pops | Hand-off jumps |
|---|---|---|---|---|---|---|---|
| Mercury | 0 | 0.15 px | 0.00 px | 0.15 px | 0 | 0 | in 0.0000, out 0.0000 px |
| Venus | 0 | 0.15 px | 0.00 px | 0.15 px | 0 | 0 | in 0.0000, out 0.0000 px |
| Earth | 0 | 0.18 px | 0.00 px | 0.18 px | 0 | 0 | in 0.0025, out 0.0085 px |
| Mars | 0 | 0.09 px | 0.00 px | 0.09 px | 0 | 0 | in 0.0000, out 0.0000 px |
| Jupiter | 0 | 0.16 px | 0.00 px | 0.16 px | 0 | 0 | in 0.0000, out 0.0000 px |
| Saturn | 0 | 0.21 px | 0.00 px | 0.21 px | 0 | 0 | in 0.0000, out 0.0000 px |
| Uranus | 0 | 0.0000 px | 0.00 px | 0.00 px | 0 | 0 | in 0.0000, out 0.0000 px |
| Neptune | 0 | 0.0000 px | 0.00 px | 0.00 px | 0 | 0 | in 0.0000, out 0.0000 px |
| Moon | 0 | 0.14 px | 0.00 px | 0.14 px | 0 | 0 | Earth in, Moon in, Moon out, Earth out: all 0.0000 px |

All 20 hand-offs jump at most 0.0085 px, and every flight is within the F3 limits. **Caveat:** this path holds the body's centre at a fixed spot on screen (12 degrees off-centre), so the median step is 0.00 px. Any jump would stand out against that, but the "3 × median" rule is only tested against its 0.5 px floor.

### 2. Solar gate maintenance (4278b34)

In `scripts/satpov-v2-gate/solar.mjs`:
- V7 now compares `src/globe/clock.ts` with `main`. The deleted branch `feat/satpov-v2-skeleton` made the old command error out, which was reported as "CHANGED".
- The ownership check now compares the canvas only at a fixed scroll position (top), after scrolling has stopped (scrollY unchanged over 300 ms) and two frames.

Rerun once on the step 2 flag-on build (`src/satpov2/` unchanged): **17 of 17 pass**. V1 to V7 all pass, and so do V6 ownership (header wheel leaves the view; canvas wheel changes it with scrollY 0 → 0) and V10.

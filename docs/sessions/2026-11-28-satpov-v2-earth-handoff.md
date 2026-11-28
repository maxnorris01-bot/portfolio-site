# 2026-11-28 SatPOV v2 PR 4: the Earth hand-off

Rules: `docs/satpov-v2-pr4-rules.md` (1ab3d99). Checkpoint: `docs/checkpoint-satpov-v2-pr4.md`.

**Verdict: FAIL, and E11 is pending Max.** The hand-in works and matches: E3 in, E5, E8, E9, E10 (real data), E12 and E13 pass. These do not pass:

- **E3/E7 out by Back** (real): centre 91 px, diameter 71%, at the same 40 degree FOV.
- **E3/E7 out by zooming** (diameter 7.2%).
- **E4/E6 ramp** (my metric).
- **E2:** 3 WebGL contexts alive at once.
- **E1:** the old-tab A/B script was not measured.

The diagnoses are below.

## What changed

- **`src/globe/engine.ts`: +31 lines, 0 changed:** `setCameraPose` (also stops camera animation and zeroes TrackballControls momentum), `pause()`, `resume()`. Tests in the new `tests/globeengine-handoff.test.ts` (3).
- **`src/satpov2/` new:**
  - `earthaxes.ts`: v2 ↔ engine axes (ecliptic J2000 to equator of date), and the engine's `earthRotationY(gstime)`.
  - `earthhandoff.ts`: the engine mounted once per visit, lazily imported, hidden and paused until the hand-off. Camera matching through `setCameraPose`; the swap inside the engine's first frame; the dot ramp through `setColors`; Back clears the selection; the hand-back reads the engine camera by cast; pick names from `onPick`.
- **`src/satpov2/` changed:**
  - `bodies.ts`: v2's Earth is built as the engine's (same shader, textures, tint, spin).
  - `view.ts`: `setFov`.
  - `camera.ts`: `project` takes an FOV.
  - `mount.ts`:
    - hand-in at 25 radii, hand-out at 27 radii or Back;
    - Earth lands at 4 radii;
    - v2 eases to 40 degrees and drops lines and grid inside 100 radii;
    - Grid keeps its own state;
    - the satellite-name label;
    - option `earthHandoff` (default true).
  - `SatpovV2Page.css`.
- **Gate:**
  - `scripts/satpov-v2-gate/handoff.mjs`, `harness/handoff.html`, `harness/handoff-harness.js`.
  - PR 3 harness maintenance (two commits): F6 Earth uses the engine convention (E5); `earthHandoff: false` (E12).
- **Screenshots:** `docs/shots-satpov-v2-pr4/`, 6 files:
  - the last v2 frame and first engine frame, in and out by Back;
  - the preview with Earth at 1280 and 390.

**Shared files outside `src/satpov2/` and the gate:** `src/globe/engine.ts` (additions only) and the new test file. Nothing else.

**Declared switches and casts in shipped code:**
- the `earthHandoff` option (a hand-off switch, default on);
- PR 3's `setLayers` (unchanged);
- read-only casts in `earthhandoff.ts` of the engine's `camera` (return pose) and texture-ready fields.

## Rules table (headless Chromium, SwiftShader, 1280x720, fixture unless noted)

| Rule | Result | Measured (first run, then iteration 1) |
|---|---|---|
| E1 engine and old tab | **PARTIAL** | Engine diff: 31 added lines, 0 changed. Tests: 951 = 948 + 3 new, 0 fail, none edited. Page text (flag off) equal to `main`; `check:layout` equal to `main`. **The old-tab A/B pick script was not measured.** The old page re-creates its canvases, and three attempts could not hold one: a hidden first canvas, then the canvas list changing between reads. |
| E2 lifecycle | **FAIL** | 5 cycles: hand-off each time, one engine per visit, removed on leaving. Contexts: **max 3 alive at once** (limit 2); back to 0 after GC. Heap 10.0 → 10.0 MB (`performance.memory` is coarse without precise memory info). Cause: the previous visit's engine context waits for GC because `dispose()` does not force context loss (not changed, as the brief requires). |
| E3 in (25 radii) | PASS | Centre 0.51 px (= the jump), diameter 1.70%, Sun 0.0073 deg, Moon 0.0000 deg, analytic terminator 0.0067 deg, FOV 40/40, same clock. Hand-in at 23.81 radii (the first flight frame inside 25). |
| E3 control (no matching) | fails as required | Centre 3.42 px, diameter 322%, terminator 87.4 deg. |
| E3 out by Back | **FAIL** | First run: FOV 60/40, a real bug (the way back lost its body), fixed in iteration 1. After that: FOV 40/40 but **centre 91 px, diameter 71%** at 4.74 radii. Likely cause, not verified: the satellite picked just before Back (E7) moved the engine's camera target. v2 takes only the camera position and always looks at Earth's centre. Fix options for Max: re-aim the engine at Earth (one setCameraPose) before reading it, or let v2's focus take the engine's target. |
| E3 out by zoom (27 radii) | **FAIL** | Centre 0.76 px, **diameter 7.19%** (v2 64.98 px, engine 69.65 px) at 29.71 radii, FOV 40/40. Likely the engine's atmosphere glow widening the non-background disc. It shows at the 25-radii hand-in too (1.7%) and grows on a smaller disc. Not verified; this would be a definition issue (Max). |
| E4 no pops | **FAIL (my metric)** | The weighted count outside the disc is about 757 on the engine's first frame, before any dot is visible: the glow again. My metric compared that frame with 0. The ramp itself adds about 8.9 a frame over 8 frames (757 → 820), at most 1/7 of the dot part. Line pixels in the last v2 frame: 5, Earth-texture colours that match a line colour inside the disc (lines and grid are off by state). Both are definition issues for Max. |
| E5 Earth rotation | PASS | Prime meridian 0.00 deg, pole 0.00 deg at the hand-off. Same shader, textures, tint and `earthRotationY(gstime)`. PR 3 F6 Earth (engine convention): 0.00 deg. |
| E6 slow engine (3 s) | **FAIL (E4 metric only)** | Flight ended at 5.5 s, no hang, hand-in at 23.81 radii with the E3 limits (same numbers as E3 in), 0 errors. The ramp fails on the same metric as E4. |
| E7 return | **FAIL (E3 out)** | Paused: 0 engine draws in 1 s. Kept across the return: mode `globe`, clock 2026-01-01T00:00Z (frozen). The selection is cleared by Back (inspected null). E3 out fails as above. |
| E8 input ownership | PASS | Engine shown: a drag moves the engine only. v2 shown: a drag moves v2 only. A pose set right after a fast drag: 0.00 deg after 20 frames. |
| E9 Earth view | PASS (after iteration 1) | Dots visible; drag and wheel work (4.00 → 1.30 radii); pick "CALSPHERE 1 #0" gives the label "CALSPHERE 1 #0" from `onPick`; the list and Back sit above the engine; choosing Mars from the list over the engine hands back and lands at Mars; Back gives the solar view. The first run picked after zooming in to 1.3 radii (no satellite on screen), a harness order bug. |
| E10 data | PASS | Stubbed: `objects/current.json` only (fixture 300 records; also with a 3 s delay). **Real-data smoke on localhost:4173: 19,554 objects, hand-off works, 0 errors.** |
| E11 performance | pending Max | Headless (software GL, relative only): solar with the engine paused 59.9 / 59.9 fps (0 engine frames), Earth view 59.9 / 59.5, bare engine 59.9 / 59.9. |
| E12 build and regressions | PASS (lint after a fix) | Build passes. Lint: the first run failed on 2 `no-regex-spaces` errors in my new test, which I fixed; the second run passes (two lint runs). Entry gzip +51 / +53 B against `main`; the engine is in lazy chunks; 0 grep hits for harness or sabotage code. PR 1 flags 27 of 27, its control fails (2 of 9). PR 2 solar gate 17 of 17. PR 3 focus gate 16 of 18, the same two known F3 failures as its scored run, and the F3 diagnostic still 9 of 9. Page text equal to `main`. No noindex. |
| E13 layout | PASS | 1280: engine canvas 1222x484 and 4 controls inside the view. 390: 356x501, 4 controls inside. 0 sideways scroll from the v2 page. `check:layout` equal to `main` (116 lines, the same crash). |
| E14 caps | see notes | About 21 min, 6 screenshots, 1 iteration. Not within the caps: **one accidental extra harness gate run** (a probe imported `handoff.mjs`, which ran it; results identical to iteration 1), two lint runs, and the old-tab attempts. No server left running. |

**Iteration 1:**
- Product: the way back from Earth keeps its body, so its first frame uses the engine's 40 degrees.
- Harness: the pick happens before the wheel zoom.

## Time

- step 0 (read, rules): 13:01:46 to 13:05:08
- step 1 (engine methods and tests, v2 hand-off, harness, control, checkpoint): 13:05:08 to 13:09:27
- step 2 (E1 to E14, iteration 1, diagnoses, report): 13:09:27 to about 13:23

## Max's commands

E11 (Safari, native resolution):

```
cd ~/Desktop/Projects/portfolio-site && node scripts/satpov-v2-gate/handoff.mjs --serve
```

1. Open `http://127.0.0.1:4463/scripts/satpov-v2-gate/harness/handoff.html?mode=fps`. This server uses fixture data only when the gate's interception is on, so here the bucket refuses the 4463 origin and the catalog stays empty. For real data use the dev server below with the same path: `http://localhost:5173/scripts/satpov-v2-gate/harness/handoff.html?mode=fps`.
2. Press **Solar view (engine hidden, paused) 10 s**, then **Earth view 10 s**, then **Bare engine 10 s** (it unmounts v2, so reload to repeat).
3. Read the line at the bottom each time: the median, the 5th percentile and the engine frames during the run.
4. Pass:
   - solar view: at least 50 / 30 fps, with 0 engine frames;
   - Earth view: median at least 30 fps and at least 0.8 × the bare engine's median.
5. Stop the server with Ctrl-C.

By-hand real-data look:

```
cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=1 npm run dev
```

Open `http://localhost:5173/satpov-v2`, choose Earth, then drag, zoom, pick a satellite and press Back. Stop with Ctrl-C.

Note: the flag module turns on only for the exact string `true`, so `VITE_SHOW_SATPOV_V2=1` leaves the page hidden. Use `VITE_SHOW_SATPOV_V2=true npm run dev`.

## Could not verify

- Software GL only, not a real GPU.
- A phone; Safari (E11 is Max's).
- A kept selection across a hand-out: Back clears it by design; the zoom-out hand-back keeps it, not measured.
- The Sky and Satellite modes (not in this PR).
- The old-tab pick A/B (E1).
- Whether the engine glow is the cause of the E3 zoom-out and E4 failures.
- Real textures beyond the 2k day and night (the same files on both sides).

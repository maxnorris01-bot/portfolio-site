# 2026-11-28 SatPOV v2 PR 4b: Earth focus content and toolbar legibility

## Time

- step 0 (read, design note, rules): 13:57:10 to 13:59:02
- step 1 (toolbar fix, P8 gate, main flag-on build, control, checkpoint): 13:59:02 to 14:01:12; STOPPED at the checkpoint for Max's reuse decision
- Max decided after the checkpoint: **split**. PR 4b ships only the toolbar fix; the Earth UI moves to PR 4c (amendment 1, 2ed8e60).
- step 2, reduced (P1, P8, P9, P11): 14:03:49 to 14:10

**Verdict: FAIL on P8's focus-ring item only. P1, P9 and P11 pass.**

P8 text contrast passes everywhere; the focus ring fails by my ring metric, which samples pixels outside the view's edge (see below). Max decides by eye or by amending the ring definition.

## What changed

`src/satpov2/SatpovV2Page.css` only, **+32 lines, 0 changed**. That is the whole shared-file list.
- The toolbar's buttons get a dark translucent background, light text and a light hover.
- A 2 px yellow focus ring with a 10 px dark halo (iteration 1).
- Grid "off" shown by a dashed border instead of 0.6 opacity.

`.btn`, `.btn-secondary` and `src/index.css` are untouched.

Gate: `scripts/satpov-v2-gate/contrast.mjs` (P8 and the P9 bar layout).

## P8: the fix beside the control (worst cell per control and state; limits text 4.5, ring 3)

| Control | `main` (control) rest / hover / focus (ring) | Fix, first run | Fix, iteration 1 |
|---|---|---|---|
| Focus list | 15.91 / 15.91 / 15.91 (ring 3.20) | 15.91 / 15.91 / 15.91 (ring **1.33**) | 15.91 / 15.91 / 15.91 (ring **1.33**) |
| Reset view | **1.08** / 4.64 / **1.08** (ring **1.72**) | 4.75 / 6.87 / 4.75 (ring **2.64**) | 4.75 / 6.81 / 4.75 (ring **2.73**) |
| Grid | **1.11** / **4.44** / **1.11** (ring **2.54**) | 4.59 / 6.64 / 4.60 (ring **1.78**) | 4.60 / 6.64 / 4.59 (ring **1.06**) |
| Back to solar system | **1.12** / 4.64 / **1.12** (ring 3.20) | 4.80 / 6.89 / 4.75 (ring **1.33**) | 4.75 / 6.89 / 4.80 (ring **1.33**) |
| Cells passing | **26 of 66 (FAIL as required)** | 45 of 66 | 48 of 66 |

**Text contrast passes in every cell** after the fix (worst 4.59:1, Grid over Jupiter), against 1.08 to 1.12 on `main`. **The ring fails.**

My ring metric compares the ring colour with pixels 5 to 10 px outside the control. The toolbar sits 8 px inside the view, so that band crosses the view's edge into the light page background outside the canvas. The view also clips the dark halo there (`overflow: hidden`). Grid, at the right edge, scores worst (1.06).

The pixels next to the ring itself are the dark halo, by construction. I believe the failure is the band crossing the view's edge, not an invisible ring, but I have not proved it per cell. The one iteration was used.

## Other rules

| Rule | Result |
|---|---|
| P1 | PASS: tests 952 (936 pass, 16 skipped, 0 fail), none edited; the shared-file list is `SatpovV2Page.css` only; flag-off page text equal to `main` (`/` 30 lines, SatPOV 79 lines); `check:layout` identical to `main` (116 lines, the same crash) |
| P9 | PASS: flag on, solar, Jupiter and Earth views at 1280 and 390: every toolbar control inside the view, 0 overlaps, 0 sideways scroll from the v2 page. Flag off: `check:layout` equal to `main`. |
| P11 | PASS: build (typecheck) and lint pass; entry chunk −1 / +0 B gzip against `main`; no noindex. PR 1 flag check 27 of 27, its control fails (2 of 9). PR 2 gate 17 of 17. PR 4 gate (`--round2`): unchanged, only its two accepted artefacts fail (Back jump 1.47 px, E4 line pixels); E3 in, zoom-out and E6 pass, 0 errors. E2 and E13 pass in the preview part. |
| P13 | About 13 minutes, 9 screenshots (6 control, 3 fix at 1280), 1 iteration, no server left running. Caps broken: **PR 4's gate ran twice**, the first time in the wrong mode (its round-1 default, which fails against the round-2 asynchronous Back by design); also **one extra build** (flag on, after iteration 1). |
| P2 to P7, P10, P12 | Moved to PR 4c (amendment 1). |

## Max's by-hand look

```
cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev
```

Open `http://localhost:5173/satpov-v2`. Look at Back, Reset view, Grid and the focus list:
- in the solar view;
- in a planet close-up (choose Jupiter);
- over the Earth view (choose Earth and wait for the hand-off).

Hover each one, and Tab to each one to see the focus ring. Stop the server with Ctrl+C.

## Could not verify

- The ring diagnosis per cell.
- A real GPU, Safari, a phone.
- Real data (no smoke, by Max's decision).

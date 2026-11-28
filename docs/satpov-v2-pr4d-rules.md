# SatPOV v2 PR 4d rules (locked)

Locked before any code. These rules and numbers are not edited after this commit. Amendments go in their own file and commit, labelled as made after seeing results.

Branch `feat/satpov-v2-focus-distance` from `main` at 81a443a. Baseline on the untouched branch: `npm test` gives 952 tests, 0 fail (the current count; the brief expected 954 or the current one).

## Rules

- **Z1 Landing size.** A flight to a body (all except Earth) ends with its disc filling 50% of the view height, tolerance +/-2%; never wider than 80% of the view width. Checked for all 8 non-Earth bodies (Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune, Moon) at 1280 and 390 px.
- **Z2 Zoom-in limit.** Wheel and pinch cannot bring the disc beyond filling 100% of the view height (nor beyond the same width rule); drag-to-orbit and the zoom-out limit are unchanged (checked: orbit still works at the new minimum; zoom-out limit equals main's).
- **Z3 Flights stay smooth.** PR 3's flight rules hold with the new landing distance: jump across each hand-off at most 1 px, no pops outside declared hand-offs, 0 lost frames, per-frame step at most 3 times the median.
- **Z4 Old gates.** PR 3's F1 ("lands 1.1 radii from the centre") is amended in its own file `docs/satpov-v2-pr3-rules-amendment-2.md` (check what amendment numbers exist first), committed alone, labelled as made after seeing a result. PR 3's F2 stillness cells, including the 0.5-radii float32 control cells, must keep working (the harness sets those poses directly); any cell that can no longer be reached is reported, not dropped.
- **Z5 Control that must fail.** The Z1 landing check run on a build of `main` fails (the planet fills far more than 50%). If it passes, STOP.
- **Z6 Regressions.** PR 1's flag check (27 of 27 with its control), PR 2's gate (17 of 17), PR 3's gate and PR 4's hand-off gate (its two accepted artefact fails unchanged) still pass; the old tab and shared files untouched (expected: only `src/satpov2/` and the gate); existing tests unchanged (954 or the current count, 0 failures); build, typecheck, lint pass; main chunk +1 KB gzip at most; no `noindex`, `useNoIndex` or `X-Robots-Tag` in `src/` or `vercel.json`; flag-off page text and `check:layout` equal `main`'s.
- **Z7 Caps.** 30 minutes, 6 screenshots, ONE labelled iteration (keep the first run in the report), a mandatory checkpoint after the control, no server left running.

Pass: Z1 to Z6 headless plus Max's look in Safari.

## Operational definitions (mine)

**View, FOV and fill.**
- The "view" is v2's canvas (the `.sp2-view` content box). Outside Earth, v2's vertical field of view is 60 degrees (`VFOV_DEG`); only Earth's approach eases to 40, and Earth is excluded here.
- A sphere centred in the view at d radii fills a height fraction `f_h = 1 / (sqrt(d² − 1) · tan(fov/2))` and a width fraction `f_w = f_h · h / w`.
- At 60 degrees, 50% of the height is d = 3.606 radii (the brief's "about 5.8" is the 40 degree figure).
- **Target at landing:** the height fraction t = min(0.50, 0.80 · w / h). At aspects below 0.625 the 80% width rule is the stricter, and **then Z1 is judged on the width (80% ± 2% of the width)** instead of 50% of the height. At 1280 and 390 px wide, the v2 view is landscape and portrait respectively. At 1280 x 800 the view is about 1222 x 566 (height rule). At 390 x 800 it is about 356 x 459 (aspect 0.78), where 50% of the height is 64% of the width, so the height rule also applies.
- **Zoom-in limit:** the height fraction min(1.00, 0.80 · w / h). "The same width rule" is read as never wider than 80% of the view width. The minimum distance is computed from the canvas's current width and height on every clamp.
- Earth keeps its distances (landing 4 radii with the hand-off, 1.1 without; minimum 1.05) and the 25-radii hand-off.

**Disc size in pixels.**
- On a flag-on preview build at `/satpov-v2?t=2026-01-01T00:00:00Z`, body chosen from the focus list. The check waits until the 4 s flight has ended, at scroll top with motion ended.
- Screenshot of the canvas element. The body is centred, since the target is its centre.
- **Disc height** = the run of non-background pixels (more than 8 off the clear colour 0x05070d in some channel) along the canvas's centre column, contiguous through the centre pixel. **Disc width** = the same diameter (a sphere projects to a circle; the placeholder globes are round).
- This excludes Saturn's rings, which lie across the centre row, not up the centre column (the ring plane near edge-on in 2026). It also excludes orbit or grid lines not touching the disc.
- Non-Earth bodies have no catalog dots; the only body pass drawn is the planet's own.

**Sizes and bodies.**
- Viewports 1280 x 800 and 390 x 800.
- All 8 non-Earth bodies at both sizes (Z1).
- **Z2:** Jupiter, the Moon and Mercury at both sizes:
  - 400 wheel steps in on the canvas;
  - a two-finger CDP pinch out (spread) of 400 px;
  - then the fill;
  - then a 200 px mouse drag, which must change the canvas pixels (orbit works).
- **Zoom-out limit:** `FOCUS_LIMITS.maxDist` unchanged (2,500 radii, from the diff). After 400 wheel steps out at Jupiter, the disc run is at most 2 px, as on `main`.

**Z3.** PR 3's `focus.mjs` F3 (scored, on the off-centre path) and its amendment-1 diagnostic (`--f3-centre`), run once at the end. Their flight paths are harness poses (from the whole-system distance to 1.1 radii), not the landing. So Z3 checks that the frames, hand-offs and passes are unchanged. The shipped landing flights are checked by F1 (lands, returns, 0 errors).

**Z4.** F2's cells are set by the harness directly on the measurement view (not through `mount.ts`), so the new limits do not reach them. They are reported as run.

**Z5 control.** The same landing check (`scripts/satpov-v2-gate/landing.mjs`) on a flag-on build of `main` (a `git worktree` outside the repo, removed after). It must FAIL Z1 for at least one body.

# SatPOV v2 PR 3 rules: amendment 1, an F3 diagnostic (locked)

Made by Max on 2026-11-28, **after seeing results**: the scored F3 run failed on lost frames (159 to 187 per flight) and step errors (up to 2.26 px). The tracked probe at 1.5 radii leaves the screen below about 2.2 radii on the 12-degree off-centre path. **The scored F3 result stays FAIL on record.** This amendment defines a diagnostic only. It does not rescore F3. `docs/satpov-v2-pr3-rules.md` is unchanged, and this file is not edited after its commit.

## The diagnostic

- **Flights:** the same as F3. All 9 bodies, 600 frames in and 600 out (1201 frames), with F3's camera path: distance log-uniform with smoothstep from the whole-system distance to 1.1 radii, the camera looking at a point offset by `tan(12°) × distance`, so the body sits about 12 degrees off-centre.
- **Tracked probe:** a magenta probe at the **focused body's centre** (offset 0), drawn last (renderOrder 10), instead of the point 1.5 radii from the body. On this path the centre stays on screen at every distance. No other probe is attached.
- **Globes hidden:** the body passes' globes and rings are hidden for this run with the view's existing `setLayers({ bodies: false })`. Otherwise the globe would hide its own centre once it is bigger than the probe (closer than about 100 radii). Frames, hand-offs, passes, the orbit lines, the markers and the probe are drawn as usual. No product code changes.
- **Measured, as in F3:**
  - lost frames (probe not found, or not within 3 px of its true projection);
  - step error per frame = |measured displacement − true displacement|; worst step error;
  - median step = the median of the measured per-frame steps over the whole flight;
  - the windowed rule: no step above 3 × the windowed median (±4 frames, floor 0.5 px);
  - the step error on each of the 20 hand-off frames;
  - pops (draw-call changes on frames that are not hand-offs).
- **F3 limits, for reference:**
  - 0 lost frames;
  - hand-off jump at most 1 px;
  - no step above 3 × the windowed median;
  - 0 pops.

  I add step error at most 1 px as the bar for "step errors" in Max's request.
- **No further iteration:** if the diagnostic still shows lost frames or step errors above these limits, the report says so and nothing more is changed.

# SatPOV v2 PR 4 rules: amendment 1, the dot-ramp metric (round 2, locked)

Made by Max on 2026-11-28, **after seeing results**. In the first round, E4 and E6 failed on my metric. The brightness-weighted count of non-background pixels outside Earth's disc was about 757 on the engine's first frame, before any catalog dot was visible, and the metric compared that frame with 0. The extra pixels are other things the engine draws: Max called them glow, but Globe mode has no atmosphere glow in the engine code, so they are other marks. `docs/satpov-v2-pr4-rules.md` is unchanged. This file is not edited after its commit.

## E4 and E6 dot ramp, amended

- **Reference frame (alpha 0):** the engine's first frame after the hand-in, with the catalog dots at alpha 0 (as the hand-in sets them).
- **Ramp frames:** the engine's next 19 frames at the **same camera**. The harness does not move the camera during them. The ramp sets alpha k/8, for k = 1 to 8, through `setColors`.
- **Dot amount on frame k:** Σ over all pixels of max(0, luma_k − luma_ref) / 255. Only what the dots add counts; anything the engine draws at alpha 0 cancels out.
- **Final:** the dot amount on the last frame (frame 19).
- **Pass:** final > 0, and no frame-to-frame change (including reference to frame 1) above final / 6.
- **Unchanged:** the E4 orbit-line pixel check, E6's other conditions and every limit.

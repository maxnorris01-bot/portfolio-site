# SatPOV v2 PR 4d rules: amendment 1, the disc is measured by its silhouette (locked)

**Made after seeing results.** PR 4d's centre-line measurement (the run of non-background pixels up the canvas's centre column) read Saturn at 75% (its rings cross the column). In PR 5, on textured globes, it read Mercury at 47.3% and Saturn at 37.5% (dark texture pixels end the run early), although the camera code did not change. Required by PR 5b's J8. `docs/satpov-v2-pr4d-rules.md` is unchanged. This file is not edited after its commit.

**Z1 and Z2's disc size, amended:**
- **Rays:** 61 rays are cast from the canvas centre (where the focused body is), every 1 degree within 30 degrees of straight up, and the same downwards. Each is walked outward until the first background pixel (more than 8 off the clear colour 0x05070d is "lit"; a run of 3 background pixels ends the ray, so thin dark texture features do not).
- **Fit:** the end points are fitted with a circle (Kåsa, with up to 5 rejections of points more than 1.5 px off, as PR 4's disc fit).
- **Size:** diameter / view height and diameter / view width are the fill fractions.

Rays near the vertical miss Saturn's rings (near the horizontal in 2026) and pass across orbit lines (separated from the limb by background). Z1 and Z2's limits are unchanged.

**Control:** the old centre-line method, still available as `--centre-line`, runs on the same build and must still show its known artefacts (Saturn and Mercury not at 50%). **Pass (PR 5b J8):** the silhouette method passes Z1 for at least 14 of 16 cells.

# SatPOV v2 PR 5g, Neptune amendment 1 (pre-approved by Max): rotation from the images (locked)

**Made after seeing results.** Neptune amendment 1 of 2; Max pre-approved it after checkpoint 2 for this case. Not edited after its commit.

**Kernel check (`neptune_v2.py`, kernel rotation):**
- **Zonal fits on all 18 frames:** +1.0° to +3.25° from the kernel; very consistent within each triplet.
- **Pole under the kernel rotation:** −87.15 to −89.12; **only 1 of 18 is at −89 or further** (C1115358).
- **The +30° control:** fails on every frame (about −65), as required.
- **The kernel rotation does not verify.**

**The change:** run with `--image-rotation`, as locked in `docs/satpov-v2-pr5g-neptune-rules.md`.
- **Rotation:** per triplet, the orange frame's zonal-fit offset from the kernel (within ±11.3°).
- **Pole check:** on the blue frame (89 S or further south).
- **Control:** the +30° control must fail.
- **Triplets that fail are not used.**
- Everything else is as locked.

**Noted:** SPICE's sub-observer longitudes (pck00011 IAU_NEPTUNE) differ from the 2013 Rings node summary's by about 9° to 30° (for example 332.1 against 36.9 for C1114254). The texture uses SPICE's, as do the kernel checks; frame selection used the summary only to spread the longitudes.

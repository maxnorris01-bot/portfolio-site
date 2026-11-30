# SatPOV v2 PR 5g, Uranus amendment 1 (of 2): rotation from the images, and the build's definitions (locked)

**Made after seeing results** (checkpoint 2: the kernel rotation did not verify). This is Max's decision, option (b). One more Uranus amendment is allowed; after that, Uranus south stops and is recorded as decided. Not edited after its commit. Script: `scripts/satpov-v2-gate/textures/uranus_v2.py`.

## Rotation (per green and blue pair, as in 5d)

- **Kernel-relative offset:** the zonal fit from `uranus_kernel.py` on the pair's **green** frame (OPAL's Minnaert k = 0.80). This is the rotation that makes the corrected brightness most uniform along 1° latitude rings south of 45 S, searched within ±20° of that frame's kernel rotation.
- **Accepted only within ±11.3° of the kernel:** the rotation equivalent of the kernel's stated ~100 narrow-angle pixels at the frame edge, atan(100 / 500).
- **Both frames of a pair:** each uses its own kernel rotation plus that offset.

## Pole check (independent data: the other filter) and control

- **Check:** the pair's **blue** frame gets its own zonal fit. Its fitted pole, mapped with the pair's rotation, must land at **89 S or further south** (5d's 1° rule).
- **Control:** the pair's rotation + 30° must FAIL the same check.
- **A pair that fails is not used.** The wide-angle pair (C2681155, C2681219) has its green fit on the ±20° search edge, outside ±11.3°, so it is not used.

## Mosaic (the 721 × 361 Uranus texture, rows 172 to 360, south of 4.0 N)

- **Base:** PR 5d's shipped input (`uranus_fill.bmp`). Real Hubble rows 0 to 171 are unchanged.
- **Voyager pixels:**
  - Each used frame contributes where emission and incidence are both under 80°.
  - **Limb darkening:** corrected by Minnaert with OPAL's k (green 0.80, blue 0.85). OPAL's side was already Minnaert-corrected by OPAL (its README), and is unchanged.
  - **Frame levels:** each frame is scaled to the first used frame's mean over their common area.
  - **Seam blending:** weighted mean, weight (μ μ0)^2.
- **Brightness anchored at the join band:** one gain sets the mean Voyager luma over its northernmost 3° (6 rows) per column equal to OPAL's mean luma over rows 166 to 171 (7.0 to 4.5 N).
- **Colour:** Voyager has green and blue only. It is tinted with that OPAL band's mean colour per luma (5d's documented tonal match, not true colour).
- **The gap:** per column, rows from 172 to just above the northernmost Voyager row are linearly interpolated between OPAL row 171 and Voyager's first row. They are **labelled "filled in, not imaged"** and listed in `sources/uranus-v2-mask.json`. Rows that no Voyager frame reaches keep the flat fill and are labelled the same way.

## Checks

| Check | Definition |
|---|---|
| E5 | Mean RGB of OPAL rows 166 to 171 against the mean RGB of the 6 Voyager rows below each column's gap; max channel difference. Reference: the largest difference between neighbouring 6-row bands of OPAL rows 120 to 171 (30 to 4.5 N, the clean band). **Note:** the anchor makes the luma part of this equal by construction; the check is on colour. |
| E13 (non-circular) | Region: rows 166 to 360. **(a)** the largest vertical-neighbour colour difference (e13lib `cd`); **(b)** the largest difference from the row median, with outliers counted above T. **Both references come from the Voyager zone's own smoothness:** each used frame alone, mapped with the same gain and tint, over its covered pixels; reference = the largest over the used frames. Measured on the decoded shipped texture. |
| E3 / H4 | Coverage of rows 172 to 360 by Voyager pixels; the rest is the labelled gap, reported. |
| E7 | No luma under 10. |
| BMP | `bmpio` (rows padded to 4 bytes); `bmp_check` round trip. |

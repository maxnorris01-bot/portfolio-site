# SatPOV v2 PR 5g: Neptune's north from Voyager 2, build definitions (locked before any Neptune result)

**Max's decision after checkpoint 2:**
- **Licence:** VGISS_8201 to 8210 have the same standing as the Uranus volumes (no licence stated; credited with the README's citation: Showalter, M.R., M.K. Gordon, and D. Olson, VG2 NEPTUNE ISS PROCESSED IMAGES V1.0, VGISS_8201-8210, NASA Planetary Data System, 2013).
- **Pointing:** the Rings node CK `vg2_nep_version1_type1_iss_sedr.bc` is accepted for calculation only.
- **Amendments:** up to 2 for Neptune. If the kernel rotation does not verify, rotation from the images is pre-approved as amendment 1.

Written before any Neptune result. The Uranus lessons are applied from the start: angle limits under 75°, and an E13 reference clear of the edge.

## Frames
Six inbound narrow-angle orange, green and blue triplets from VGISS_8206 (16 to 18 Aug 1989; disc radius 248 to 309 px; sub-observer latitude about −28.6).

| Sub-observer longitude | Frames (orange, green, blue) |
|---|---|
| 36.9 | C1114254, C1114306, C1114248 |
| 80.2 | C1116037, C1116059, C1116026 |
| 125.2 | C1117814, C1117826, C1117808 |
| 199.0 | C1115358, C1115410, C1115352 |
| 278.6 | C1114931, C1114943, C1114925 |
| 321.5 | C1114707, C1114719, C1114701 |

**Colour:** orange → R, green → G, blue → B.

## Geometry
- **Kernels:** as Uranus. CK `vg2_nep_version1_type1_iss_sedr.bc`, SPK `vgr2_nep097.bsp` (relative to the Neptune barycentre), `IAU_NEPTUNE` from `pck00011.tpc`, radius 24,764 km.
- **Limb fit:** per frame, Kasa with 1.5 px rejections (uranus.py's), RMS reported.
- **Rotation:** the kernel's.
- **Pole check:** each frame's zonal-fit pole (as `uranus_kernel.py`, rings south of 45 S), mapped with the kernel rotation, must land at 89 S or further south on every frame; the +30° control must fail.
- **If the kernel does not verify (amendment 1, pre-approved):** per triplet, the orange frame's zonal-fit offset from the kernel, within ±11.3°. The blue frame's pole is checked with it, and the control applies. Triplets that fail are not used.

## Photometry and mosaic (Neptune texture 721 × 361, column 0 = 0 E, east to the right)
- **Base:** PR 5d's shipped input `neptune_est.bmp`: real OPAL south of 30 N, the labelled estimate north of it.
- **Voyager pixels:** where incidence and emission are both under 75°.
- **Minnaert k:** fitted per frame, value = B mu0^k mu^(k−1), least squares on the frame's pixels under 75°.
- **Gains:** per frame and channel, set so its mean over its overlap with real OPAL at 20.0 to 29.5 N equals OPAL's there (anchored at the join).
- **Seams:** weighted mean, weight (μ μ0)^2.
- **Blend:** Voyager replaces rows north of 30 N where it reaches. Rows 117 to 122 (31.5 to 29.0 N) blend linearly from Voyager to OPAL. OPAL's own dark-edge artefacts north of 30 N are replaced only where Voyager reaches.
- **North of Voyager:** the boundary is smoothed as in Uranus amendment 2 (the northernmost row within ±15 columns, then a ±15 running mean). North of it is the labelled estimate: one flat colour, the mean of Voyager's northernmost 3° band, blended over 3° (PR 5d E6's method). It stays "estimated, not imaged", and the mask is updated.

## Checks
- **E5:** mean RGB of rows 111 to 116 (Voyager) against rows 123 to 128 (OPAL); max channel difference. Reference: the largest neighbouring 6-row band difference over OPAL rows 129 to 240 (25.5 N to 30 S).
- **E13:** region rows 0 to 128. References from each used frame alone over its pixels under 60°, same gains. Measured on the shipped texture.
- **E7:** 0 luma under 10.
- **Coverage and estimate:** the northernmost Voyager latitude, and the estimated pixel count.
- **Orientation (I3):** as PR 5.

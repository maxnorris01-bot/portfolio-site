# SatPOV v2 PR 5g checkpoint 2: Venus, Jupiter and Uranus south, before Neptune

2026-11-29, 15:57 to 17:05.

**Nothing has shipped on this branch.** `src/` and `public/` are identical to main.

**Preview branch:** the built items are on the local branch `wip/satpov-v2-pr5g-preview` for Max's look only.

**Amendments used:**

| Item | Used |
|---|---|
| Venus | 0 of 2 |
| Jupiter | 1 of 2 |
| Uranus | 0 of 2 |
| Neptune | not started |

**Renders:** `~/Desktop/Projects/satpov-v2-pr5g-shots/`. All are plain, and all pass the overlay check (0 overlay-coloured pixels).

## 1. Venus: built, not shipped (coverage gap, as Max asked)

### Source
- **Data:** JAXA DARTS, Akatsuki UVI Level 3 maps v1.1, 283 nm (CC BY 4.0 on the dataset page).
- **Files:** 17 maps from orbit r0080, 21 to 26 Apr 2018.
- **Script:** `venus_clouds.py`, with evidence in `sources/venus-clouds.json`.

### Method
- **Cloud frame:** solid-body, **86°/day westward**. This rate was measured: equatorial bands of maps 6 h apart give 82 to 102°/day (NCC 0.38 to 0.56); the southern mid-latitude band gives about 80 to 96°/day at lower NCC. The northern mid-latitude band locked onto lighting fixed to the disc, so it gave no usable rate.
- **Photometry:** Minnaert k = 0.458, fitted.
- **Weighting:** (μ0 μ)^8, tapered at each map's footprint edge.
- **Output:** grey, 2048 × 1024, 122,347 B.

### Coverage
- **99.09% of the globe by area.**
- **Missing:** poleward of about 80 to 82° N and 80 to 84° S (incidence or emission 85° or more). Akatsuki's orbit is near-equatorial, so it never sees the poles at usable angles.

| Latitude band | Uncovered |
|---|---|
| 90 to 82° N | 100% |
| 82 to 80° N | 86.7% |
| 80 to 78° N | 27.4% |
| 78 to 80° S | 9.9% |
| 80 to 82° S | 44.8% |
| 82 to 84° S | 83.4% |
| 84 to 90° S | 100% |

**Not shipped**, per Max's decision: a partial map waits for his call. In the preview the uncovered caps are black and the credit says "No image data poleward of about 80°".

### H5

| Check | Result |
|---|---|
| Toggle | **PASS.** Click on the "Show cloud tops" / "Show surface (radar)" toggle: aria-pressed changes, 0 console or page errors. |
| Radar default | **PASS.** |
| Credit per view | **PASS.** Radar: Magellan line. Clouds: "Texture: Akatsuki UVI (JAXA/ISAS), cloud tops in ultraviolet (283 nm) shown in grey; composite of images from 21–26 Apr 2018, clouds drawn as of 23 Apr 2018. Not fixed to the surface: the clouds circle Venus in about 4 days. No image data poleward of about 80°." |
| Lazy loading | **PASS.** Before the click only `venus.jpg` is requested; after it, `venus-clouds.jpg`. |
| Orientation | **PASS.** Against a held-out map 2 h after the epoch (`venus_clouds_check.py`): best offset 0.0°, NCC 0.314. Control: the texture turned 30° gives a best offset of 30° and FAILS, as required. |

### H6 (on the preview branch)

| Check | Result |
|---|---|
| Main chunk | **+0 B** (244,772 B on both builds). |
| SatPOV chunk | +1,046 B (the toggle). |
| Tests | 936 pass, 0 fail. Typecheck, lint and build pass. |
| Files | `src/satpov2/mount.ts` (+31, −3) and `src/satpov2/textures.ts` (+11). |

**Seen in the renders:** blocky brightness steps near ±60 to 80°, the photometric residual of the individual maps.

## 2. Jupiter: built, not shipped (E13 and a north-pole band await Max's look)

### Build
- **Inputs:** PR 5b's `jupiter.py`, with PJ35 as a third north map.
- **Pixels without real data: 0.** PR 5b's estimate of 168 did not reproduce; its method is not on record. PJ35 is real over 100% of the area within 2° of the pole. No mask fill and no "filled" label are needed (`sources/jupiter-mask.json`: 0 pixels).
- **Perijove dates** (verified from NAIF's `juno_rec_orbit.bsp` in `juno_perijoves.py`; they match PR 5b's unverified dates):

| Perijove | Date | Used for |
|---|---|---|
| PJ17 | 21 Dec 2018 | south |
| PJ21 | 21 Jul 2019 | south |
| PJ24 | 26 Dec 2019 | north |
| PJ34 | 8 Jun 2021 | north |
| PJ35 | 21 Jul 2021 | north |

### What the north-pole render showed, and amendment 1
- **The band:** a dark band across the north pole, where the maps' twilight strips meet. It is real data, dimmed near each map's terminator.
- **Why the strips are not excluded:** that leaves 2.2% (2° strip) to 8.6% (4° strip) of the cap without data.
- **Amendment 1** (`docs/satpov-v2-pr5g-jupiter-amendment-1.md`): twilight pixels are weighted by distance from the night side and brightened by each map's measured profile (gain at most 2).
- **Result:** the band is weaker but still visible.
- **Before and after:** `jupiter-junocam-caps-before-twilight-fix-*` and `jupiter-junocam-caps-amendment-1-*`.

### G2 to G5 (PR 5f)

| Rule | Result |
|---|---|
| G2 | **PASS:** 0 fill (build: filled 0%); mask 0 pixels |
| G3 | **Not re-verified for the caps.** The texture mapping is unchanged (the I3 grid is texture-independent). PR 5b's synthetic cap grid gives **178 of 175,208 wrong**, all at 87 to 89° N and 89° S, identical with and without PJ35. These come from nearest-pixel sampling where 30° cells are under a pixel wide; not fixed. |
| G4 E5 (JunoCam colour join, never run before) | **PASS:** north 5.64, south 17.55, reference 18.18 (\|lat\| ≤ 30°, rows 600 to 1200; e13lib's default assumes 0.5° rows, so the band is given in Jupiter's 0.1° rows) |
| G4 E13 | **FAIL:** (a) north 133 and south 158, reference 25; (b) 0 outliers, but T = 173 from the belts. The cap rows are JunoCam's sharp real detail against Hubble's softer band; nearest-neighbour stair-stepping shows at close zoom. **Needs Max's look for a labelled exception.** |
| G5 | **South: PASS** by eye (real cap, polar cyclones, no band). **North: FAIL** by eye (twilight band, weaker after amendment 1). Overlay check 0. |

**Proposed credit (not shipped):** "Texture: Hubble OPAL (NASA, ESA, A. Simon (GSFC), M. H. Wong (UC Berkeley)), 11 Dec 2025; polar caps from JunoCam (NASA / JPL / SwRI / MSSS / Gerald Eichstädt / John Rogers), north 26 Dec 2019, 8 Jun and 21 Jul 2021, south 21 Dec 2018 and 21 Jul 2019. Cloud tops as of those dates, not the planet's present appearance."

**Options for Max (the 2nd amendment is his call):**
- **(a)** Ship as is, with E13 as a labelled exception and the north twilight band visible.
- **(b)** Amendment 2: exclude each map's inner twilight (e.g. under 10 px) and label the gap at the pole as filled. The gap size is to be measured; 2° gives 2.2% of the cap.
- **(c)** Keep PR 5's texture.

## 3. Uranus south: stopped before the mosaic (kernel rotation not verified)

`uranus_kernel.py`, with evidence in `sources/uranus-kernel.json`.

### Kernels
- **Rings node (calculation only):** CK `vg2_ura_version1_type1_iss_sedr.bc`.
- **NAIF:** `vg200051.tsc` (partition 3), `vg2_v02.tf`, `vg2_issna_v02.ti`, `vgr2.ura111.bsp` (Voyager relative to the Uranus barycentre only), `de440s.bsp`, `pck00011.tpc` and `naif0012.tls`.

### What agrees
- **Sub-observer point:** SPICE matches the Rings node summary within 0.05° on all six frames.
- **Camera and scale:** C2681155 and C2681219 are wide angle (59.5 µrad/px); the other four are narrow angle (7.9 µrad/px). The ratio of 7.5 matches the focal lengths.
- **Image axes:** u = +x, v = −y. This is the only convention whose Sun direction is within 8° of the bright side on all frames; the others are 23 to 178° off.

### Accuracy of the kernel rotation (H4: measure at build)

| Frame | Camera | Boresight vs limb fit | vs 5d bright side | Zonal fit vs kernel | Pole under kernel rotation | +30° control |
|---|---|---|---|---|---|---|
| C2681155 | WA | 8.6 px | −7.30° | +20° (search edge) | −82.97 FAIL | **does not fail** |
| C2681219 | WA | 12.3 px | −4.79° | +20° (search edge) | −82.95 FAIL | **does not fail** |
| C2654725 | NA | 117.9 px | −4.72° | +4.50° | −88.65 FAIL | fails |
| C2654707 | NA | 107.8 px | −1.37° | +5.75° | −88.27 FAIL | fails |
| C2651855 | NA | 36.8 px | −7.37° | +10.25° | −86.93 FAIL | fails |
| C2651837 | NA | 51.7 px | −3.43° | +14.25° | −85.74 FAIL | fails |

### Reading
- **Boresight:** errors match the kernel's stated ~100 NA pixels.
- **Both image-based estimates put the kernel rotation 1.4 to 14° off, in the same direction**, on the narrow-angle frames.
- **The pole check (pole at 89° S or further) fails on all six.**
- **The wide-angle frames' zonal fit is not usable:** its control does not fail.

**Not built:** H4 needs a verified rotation. No amendment used.

**Options for Max:**
- **(a)** Accept the kernel rotation unverified, labelled (pole uncertain by about 1 to 4°).
- **(b)** Amendment: the rotation from the narrow-angle zonal fit (an image-based rotation, which H4 does not allow without a change).
- **(c)** Stop Uranus south; keep the labelled fill.

## 4. Neptune north: plan and licence question (not started)

### Real data limit
- **Voyager 2:** 7,560 frames in `VGISS_8999_neptune_summary.tab`. The northernmost point any frame saw lit and visible (incidence and emission under 80°) is **56.5° N** (frame C1138142, 4.3 km/px; sub-solar −23°). This holds at every resolution limit from 1000 down to 20 km/px.
- **Grazing light:** reaches about 67° N; beyond that is polar night in 1989.
- **OPAL:** Neptune's limb artefacts reach 30.5° N in 2026a.
- **Webb (2022):** "just out of view".

### Plan
- **Build:** a Voyager 2 mosaic for 30 to about 56.5° N, with the same method as Uranus.
  - **Pointing:** Rings node CK `vg2_nep_version1_type1_iss_sedr.bc`, plus NAIF `vgr2` Neptune SPK.
  - **Rotation:** must pass a pole or feature check. Neptune has stronger features (GDS, bands), so the check may work better than on Uranus.
- **Replace:** the estimate and OPAL's dark-edge artefacts north of 30° N, only where Voyager reaches.
- **North of about 57° N:** stays a labelled estimate, back to Max as a decision.
- **Also search:** earlier OPAL cycles (2015 onward) and Webb for 57 to 67° N.

### Licence questions for Max
1. The Neptune volumes VGISS_8201 to 8210 (PDS Rings node) state no licence. 5d's approval covered Uranus (VGISS_7201 to 7207) only. **Confirm the same standing for Neptune** (credited with the README's citation).
2. Confirm the Rings node Neptune CK for calculation only, as for Uranus.

**Risk:** Uranus's kernel rotation did not verify. Neptune's may not either.

## Local page and renders (G10)

**Preview, both items:**
```
cd /private/tmp/claude-501/-Users-maxnorris-Desktop-Projects-portfolio-site/c963789d-632a-476e-859f-8f98ac1fa67e/scratchpad/p5g/wt-venus && VITE_SHOW_SATPOV_V2=true npm run dev
```
- Open http://localhost:5173/satpov-v2.
- Focus Venus: "Show cloud tops" toggles the view.
- Focus Jupiter: the JunoCam caps; drag to each pole.
- If the scratch worktree is gone: `git worktree add ../pr5g-preview wip/satpov-v2-pr5g-preview`, then run the same command there.

**Renders** (in `~/Desktop/Projects/satpov-v2-pr5g-shots/`):
- Venus: `venus-radar-{sunlit,pole,southpole}` and `venus-cloudtops-{sunlit,pole,southpole}`.
- Jupiter: `jupiter-junocam-caps-before-twilight-fix-*` and `jupiter-junocam-caps-amendment-1-{pole,southpole,threequarter,sunlit}`.
- Uranus: none (not built).

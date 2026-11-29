# SatPOV v2 PR 5c rules (locked)

Locked after Step A (sources, and Max's decision on the optical-depth licence) and before any code. These rules and numbers are not edited after this commit. Amendments go in their own file and commit, labelled as made after seeing results.

Branch `feat/satpov-v2-saturn-rings` from `main` at `f25928d`.

**Step A outcome:**
- **Colour:** PIA11142, "Credits: NASA/JPL/Space Science Institute".
- **Radii:** NASA NSSDCA Saturnian Rings Fact Sheet.
- **Optical depth:** PDS Rings node CORSS_8001, Rev 7 egress, X band, 3 May 2005, file `RSS_2005_123_X43_E_TAU_01KM.TAB`.
  - **Licence:** the PDS pages state no licence. The volume's recommended citation is "Marouf, E., CASSINI ORBITER SATURN RSS RING RADIO OCCULTATIONS 2.0, CO-SR-RSS-4/5-OCC-V2.0, NASA Planetary Data System, 2018."
  - **Max's decision (2026-11-28):** he approved its use as NASA mission measurements archived for public use, with the citation requested. The on-screen credit shows "optical depth: Marouf, NASA PDS".

## Rules

- **R1 Licence first.** Each ring source has a row in `docs/imagery-credits.md`: page URL, file URL, retrieval date, the page's own credit or licence statement quoted under 15 words, the credit line shown. A source with an unclear licence is not shipped (the rings stay as they are) and is flagged to Max. Agency, JPL, PDS or PDS Rings node pages only; no forum or hobbyist textures.
- **R2 True radii.** Ring edges and gaps sit at their true distances from Saturn's centre, within 1% of the ring width. Landmarks: the C ring's inner edge, the B ring's outer edge, the Cassini Division, the Encke gap, the A ring's outer edge; radii taken from agency pages and quoted in the credits file. The texture's radius scale is calibrated from two landmarks and checked against different ones. **Control that must fail:** the same texture scaled 3% in radius fails.
- **R3 Transparency.** Alpha comes from measured optical depth, not a guess. B ring nearly opaque; the Cassini Division and the C ring let the planet and background show through. Measured on the render: the Cassini Division is at least 3 times more transparent than the B ring.
- **R4 Look.** At the PR 4d landing distance the rings show distinct bands and gaps, no flat tan fill, no moire or shimmer at grazing angles (mipmaps and anisotropic filtering; checked at a low and a high tilt). The edge-on view stays visible as a thin line; the globe is not wrongly occluded.
- **R5 Lit and unlit side.** Both faces render. The unlit side follows a documented simple rule (dimmer, with the B ring darker than the A and C rings, as NASA describes), stated in the rules file before any code.
- **R6 Credit line.** The on-screen Saturn credit adds the ring sources and dates (for example "Rings: Cassini, 2005 to 2008"); it lies fully inside the viewport at 390, 1011 and 1280 px, contrast at least 4.5:1, and overlaps nothing.
- **R7 Size, load and performance.** Ring texture at most 0.5 MB, loaded lazily with Saturn; delayed and failed loads leave the current ring with 0 errors (browser-generated resource-failure lines excluded); main chunk +1 KB gzip at most. Give Max the harness URL and what to read: Saturn at landing with the new rings, median at least 50 fps and 5th percentile at least 30.
- **R8 Regressions.** PR 1 flag check 27/27, PR 2 17/17, PR 3 (textures off), PR 4, PR 4d (by silhouette), and the PR 5 and 5b imagery gates pass; `check:layout` run on both `main` and the branch with the results compared (PR 5b saw it crash on a null UI Editor card; say whether it crashes on `main` too); tests, build, typecheck and lint pass; old tab and shared files untouched (expected: `src/satpov2/`, `public/textures/planets/`, the gate and docs); no `noindex`, `useNoIndex` or `X-Robots-Tag` in `src/` or `vercel.json`.
- **R9 Caps.** As above; ONE labelled iteration (keep the first run in the report); a checkpoint after the control.

Pass: R1 to R6 and R8 headless, plus Max's Safari run and Max's look at Saturn from three angles (high tilt, low tilt, nearly edge-on).

## Operational definitions (mine)

### Agency radii (NSSDCA Saturnian Rings Fact Sheet, quoted in the credits file)

| Landmark | Radius (km) |
|---|---|
| C ring inner edge | 74,658 |
| B ring outer edge | 117,507 |
| Cassini Division | B outer edge 117,507 to A inner edge 122,340; its landmark is the A ring's inner edge, 122,340 |
| Encke gap | 133,410 (the sheet lists gaps under 1000 km "by inner edge radius") |
| A ring outer edge | 136,780 |
| Saturn's equatorial radius | 60,268 |

- **Ring width:** 136,780 − 74,658 = 62,122 km, so the **R2 tolerance is 621 km**.
- **Extra checks, reported but not gated:** Maxwell gap 87,491 and Keeler gap 136,487.

### PIA11142 pixels to radius, and a departure from R2's wording

PIA11142 (12126 × 1439) is an oblique mosaic. Ring features appear as arcs, and the radius scale changes across it.
- **Measured before this lock:** on the arc apex rows, a linear scale calibrated on the B outer edge (x = 8103) and the A outer edge (x = 11064) places the Encke gap within 200 km, but the C inner edge about 2,400 km off.
- **So two landmarks cannot reach 1% here.** The mapping is the projective (perspective) map of a straight radial line, r(x) = (p·x + q) / (s·x + 1), which has three parameters.
- **Calibration landmarks:** the C inner edge, the B outer edge and the A outer edge.
- **Checks, never used for calibration:** the Cassini Division (A inner edge) and the Encke gap, plus the extra checks Maxwell and Keeler.
- **This uses three calibration landmarks where R2 says two.** It is flagged to Max at the checkpoint, and the 3% control is unchanged.

**Detection** (in pixels, on the median over rows 740 to 860, the arcs' apex, where B outer is furthest right across row bands; luma smoothed over 7 px):

| Feature | Detected as |
|---|---|
| C inner | the largest rise in x 300 to 1300 |
| B outer | the largest drop in 7600 to 8500 |
| A inner | the largest rise in 8600 to 9200 (the outer edge of the Cassini Division) |
| Encke | the minimum in 10300 to 10900 |
| A outer | the largest drop in 10800 to 11500 |

The colour of each texture sample is the mean RGB of the mosaic over that sample's x range (through the inverse map), median over rows 740 to 860. Outside the mosaic's data the nearest data colour is used; the optical depth there is about 0, so it is invisible.

### Alpha from optical depth (R3)

**Source:** column 7 of the TAU file, NORMAL OPTICAL DEPTH τ.
- **Radius:** column 1 + column 2 + column 3 (the two "additive" corrections the label says are "to be added to RING RADIUS").
- **Clamp:** τ is limited to [0, column 9], the threshold above which the label says the measurement is noise-limited. Such samples count as opaque at the threshold.

**Baked into the texture:** each sample stores its normal-incidence alpha **α_n = 1 − ⟨exp(−τ)⟩**, the mean transmission over the sample's 16.6 km bin.

**Applied at render time:** **α = 1 − (1 − α_n)^(1/μ)**, with μ = max(0.02, |n̂·v̂|), the cosine of the viewing angle from the ring normal.
- **Why:** this is Beer–Lambert transmission exp(−τ/μ) along the slant path through a thin layer. It is the relation the PDS label itself uses (normal τ = oblique τ × sin |B|).
- **Edge-on:** the floor μ = 0.02 keeps an edge-on ring a visible line.

### Lit and unlit side (R5)

- **Which face:** the lit face is the one where the Sun and the camera are on the same side of the ring plane, sign(n̂·ŝ) = sign(n̂·v̂).
- **Lit face:** the PIA11142 colour, unshaded (as the current ring).
- **Unlit face:** **colour = 0.4 × lit colour × exp(−τ_n)**, with exp(−τ_n) = 1 − α_n read from the same texture.
  - **Why:** light reaches the unlit face by diffusing through the layer, so it dims with depth.
  - **Result:** the B ring (τ ≥ about 1.5) comes out darker than the A and C rings, as the PIA11142 page says: "when viewing the unlit side of the B ring, the A and C rings appear brighter".

### Texture layout

- **File:** `public/textures/planets/saturn-rings.png`, a 4096 × 1 RGBA PNG (sRGB colour, linear alpha) written with Python's zlib.
- **Span:** sample i covers radius r0 + (i + 0.5)·(r1 − r0)/4096, with r0 = 72,800 km and r1 = 141,000 km (16.65 km per sample).
- **Geometry:** the ring keeps its `RingGeometry`, with inner and outer radii set to r0 and r1 in Saturn radii.
- **UV:** the fragment shader computes u = (|p_xy| · R_S − r0)/(r1 − r0) from the fragment's position in the ring plane. The geometry's own UVs are not used.
- **Filtering:** mipmaps with trilinear filtering, and anisotropy at the renderer's maximum (capped at 8).
- **Before the texture arrives, or if it fails:** the current flat ring stays.

### R2 read-back

**(a) The shipped PNG:** luma of its colour and its alpha, per sample, converted to km.
- **Colour:** the same detectors as above, in km windows: C inner 71,658 to 77,658; B outer 114,507 to 120,507; A inner 119,340 to 125,340; A outer 133,780 to 139,780.
- **Encke:** the minimum between the detected A inner + 500 and A outer − 500 km.
- **Alpha:** the same detectors on the alpha profile.

**(b) The render:** a harness face-on view of the ring (camera on the pole axis, globe hidden), pixels along a radius, converted to km by the known projection, with the same detectors on luma.

**Pass:** all five landmarks within 621 km in (a) colour, (a) alpha and (b).

**Control:** the harness samples the texture at u computed from r / 1.03, which shifts features outward by about 2,200 to 4,100 km. It must FAIL (b).

### R3 measured on the render

- **Setup:** a face-on harness view rendered twice, over black and over white backgrounds.
- **Transmission:** T = (L_white − L_black)/255 per pixel.
- **Cassini Division:** median T over 118,500 to 121,500 km.
- **B ring:** median T over 100,000 to 110,000 km.
- **Pass:** T_CD ≥ 3 × T_B.

### R4 look, moire and shimmer, edge-on

**Views:** at the PR 4d landing distance (3.606 Saturn radii), at a ring opening of **4°** (low tilt) and **50°** (high tilt).

**Bands:** along a radial line on the ring, the composite luma has at least 20 local extrema of size at least 4 levels, and a standard deviation of at least 10. A flat fill gives 0 extrema and a standard deviation near 0.

**Shimmer:**
- **Measure:** 10 frames, the camera's azimuth stepped by 0.02° per frame. S = mean over ring pixels of the mean |frame-to-frame luma difference|.
- **Pass:** S ≤ 3 at both tilts.
- **Control:** the same views with nearest filtering and no mipmaps must give S at least 2 × the real S at the low tilt, showing the metric can see aliasing.

**Edge-on (opening 0.2°):**
- **Ring visible:** lit ring pixels (luma at least 8 above background) beyond the globe's limb on both sides.
- **Globe not wrongly occluded:** the globe's pixels 0.3 radii above its centre differ by at most 2 levels from the same view with the ring hidden.

### R6 credit line

- **Where:** on a flag-on preview build, Saturn focused, at viewports 390 × 844, 1011 × 800 and 1280 × 800.
- **Inside:** the `.sp2-credit` box lies inside the viewport (left ≥ 0, top ≥ 0, right ≤ width, bottom ≤ height).
- **Contrast:** the text colour against the sampled background behind the box is at least 4.5:1, PR 5's method.
- **Overlaps:** 0 with the toolbar buttons, the focus select, labels and the time caption.
- **Wording:** "Rings: Cassini ISS 2008, optical depth: Marouf, NASA PDS (Cassini RSS 2005)".

### R7 loads

- **Lazy:** no request for `saturn-rings.png` before Saturn is focused; one after.
- **Delayed:** served after 3 s, the flat ring stays until it arrives, the flight is not blocked, 0 errors.
- **Failed:** a 404 leaves the flat ring, the flight completes, 0 script or page errors. Browser "Failed to load resource" lines are excluded.
- **Main chunk:** gzip compared with `main`'s build.

### R8 `check:layout` against `main`

- **How:** `git worktree add <scratchpad>/main-wt main` (with `node_modules` symlinked), then `PLAYWRIGHT_DIR=$HOME/Desktop/Projects/ui-editor npm run check:layout` there and on the branch, once each.
- **Compared:** exit codes and the printed tables, with timings stripped. The report says whether `main` crashes too.
- **Cleanup:** the worktree is removed with `git worktree remove` (not forced).

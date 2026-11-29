# SatPOV v2 PR 5b rules (locked)

Locked after Step A (sources) and before any code. These rules and numbers are not edited after this commit. Amendments go in their own file and commit, labelled as made after seeing results.

Branch `feat/satpov-v2-imagery-complete` from `main` at 7a78fbb.

**Step A outcome (before this lock):** no download was refused.
- **The Moon proceeds:** USGS LROC WAC Global Morphology Mosaic 100 m, public domain, real data at every latitude.
- **Jupiter, Saturn, Uranus and Neptune stop under J3:** `docs/imagery-gaps.md`. Jupiter: real data ends at about 84°S in Cassini; JunoCam is on a host outside the list. Saturn: no agency map covers the poles or the ring band with a stated licence. Uranus's south and Neptune's far north: no map product exists.

They keep their PR 5 textures, fills and labels until Max decides. In this PR, every rule below applies to the Moon as the new or changed texture, and to all eight bodies where a rule names regressions or controls.

## Rules

- **J1 Licence first.** Every new or changed texture has a row in `docs/imagery-credits.md` (source page URL, direct file URL, retrieval date, the page's own licence or credit statement quoted under 15 words, credit line shown). A source whose page states no licence is not shipped and is flagged to Max. Only the listed kinds of host; for individual-author maps ship only if the page states a licence allowing this use.
- **J2 Credit line.** The on-screen credit line names every source and date used for the body; composites say "composite of [date] and [date]"; no remaining text says a region is "filled in". Giants keep "cloud tops as of [date], not the planet's present appearance"; the Moon says greyscale if it is.
- **J3 Zero filled area.** On every body 0% of the surface comes from a synthetic or neutral fill. Where real data does not exist under a clear licence, STOP for that body as described above. The Moon must ship (greyscale allowed).
- **J4 Orientation.** PR 5's I3 checks pass again for all bodies (grid cells all right; landmarks within 2 degrees: Olympus Mons, Caloris, Maxwell Montes, plus the Moon's Tycho); every newly joined region is checked by a landmark or a grid on its own cells; the 30 degree shifted-texture control fails for every body including the Moon.
- **J5 Seams.** Where datasets are joined, no visible seam or brightness step at the PR 4d landing distance; measure a brightness step across each join (limit stated in Step 0) and a screenshot per body.
- **J6 Size and load.** Each texture at most 4096x2048 and 1.5 MB; total repo textures at most 14 MB; lazy loading, 3 s delay and failed load behave as in PR 5 (browser-generated resource-failure console lines excluded from the error count, a locked clarification); main chunk +1 KB gzip at most.
- **J7 Performance (Max, Safari).** Give Max the harness URL and what to read: solar view and Jupiter at landing with the new texture, median at least 50 fps and 5th percentile at least 30.
- **J8 Regressions.** PR 1 flag check 27/27, PR 2 17/17, PR 3 (textures off), PR 4 and PR 5's imagery gate pass; PR 4d's landing gate is amended in its own labelled commit to measure the globe silhouette instead of the centre line, and passes at least 14 of 16 (document its control on the old method); tests, build, typecheck and lint pass; old tab and shared files untouched (expected: `src/satpov2/`, `public/textures/planets/`, the gate and docs); no `noindex`, `useNoIndex` or `X-Robots-Tag` in `src/` or `vercel.json`; flag-off page text and `check:layout` equal `main`'s.
- **J9 Caps.** As above; ONE labelled iteration (keep the first run in the report); a checkpoint after the control.

Pass: J1 to J6 and J8 headless plus Max's J7 and Max's look at every body, with J3 satisfied for every body (or the stopped bodies decided by Max).

## Operational definitions (mine)

**Moon source and conventions.** USGS LROC WAC Global Morphology Mosaic 100 m, June 2013 ("Access Constraints public domain … Use Constraints Please cite authors"; Originators: Arizona State University). It is an uncompressed 8-bit greyscale BigTIFF, 109164 × 54582, simple cylindrical, longitude positive east, −180 to 180 (left edge −180), latitude 90°N to 90°S.
- **Downscale:** `sips` cannot decode a TIFF this size (its 4096 output was 67% black), so the build reads the TIFF's rows directly by strip offset in Python. Each output pixel is the mean of its 26.65-pixel-wide block over 6 source rows spread through the block's height (area sampling). Output 4096 × 2048, then JPEG through the PR 5 build at the highest quality that fits 1.5 MB.
- **Mapping:** `mapTexture` with left edge −180, east to the right. The Moon's pole and prime meridian come from astronomy-engine's `RotationAxis(Moon)`, as for every body.

**Joins and seams (J5).** The Moon has no join (one dataset), so J5 does not apply to it. For any later join, PR 5's Venus join defines the limit. The brightness step is the mean luma of a 4-pixel strip on each side of the join line, averaged along the join, minus the step measured at the same latitude away from the join (the natural gradient). **Limit: 3 luma levels**, which PR 5's Venus 60°E join gives when measured this way.

**0% filled area (J3).** The build writes a per-texture source summary, `scripts/satpov-v2-gate/textures/sources/<body>.json`, counting per pixel which dataset it came from. For the Moon: every pixel from LROC WAC.
- **Fill test:** no row of the output is constant. A row's luma spread must exceed 0, and the share of exactly-zero source pixels (the mosaic's no-data value) is reported; pass = 0.
- **Not fills:** near-black polar pixels with a high local spread are real shadows.
- **Stopped bodies:** not judged here (their PR 5 fills are in `imagery-gaps.md`).

**Landmarks (J4).** PR 5's three landmarks plus **Tycho: 43.31°S, 348.68°E (−11.32°E)** (USGS Gazetteer of Planetary Nomenclature).
- **Template:** a 16° × 16° patch cut from the **original 100 m TIFF** at the true place by the same direct row reader (the agency convention, independent of the shipped texture), 64 × 64 at 0.25° per pixel.
- **Method:** PR 5's: unlit render through the shipped mapping at the PR 4d landing distance, resampled to latitude/longitude through astronomy-engine's orientation, normalised cross-correlation over ±6°.
- **Pass:** best offset at most 2° and not on the search edge.

**Grid and control (J4).** PR 5's synthetic grid on all eight bodies, the Moon included. The control is the same texture shifted 30° in the harness; it must fail the grid on all eight bodies and every landmark (Tycho included).

**Credit line (J2).** The Moon's line names LROC WAC, ASU and USGS, the acquisition years 2009 to 2011, and "greyscale". Credit lines of the stopped bodies are unchanged from PR 5 and still say "filled in", which is reported as part of their stop, not judged.

**PR 4d landing amendment (J8).**
- **Silhouette:** the globe's disc is measured as the outer boundary of the body's own non-background component, fitted with a circle as PR 4's disc fit (Kåsa with 1.5 px outlier rejection), its diameter divided by the view height and width.
- **Saturn:** its rings are excluded by fitting only boundary points within 30 degrees of the vertical through the centre (rings lie near the horizontal).
- **Control:** the old centre-line method run on the same build must still show its earlier artefacts (Mercury and Saturn short).
- **Pass:** the new method at least 14 of 16.

**Size and load (J6).** As PR 5. The browser's own "Failed to load resource" lines are excluded from the error count (the locked clarification); script and page errors still count.

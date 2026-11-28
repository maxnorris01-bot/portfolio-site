# SatPOV v2 PR 5 rules (locked)

Locked before any code. These rules and numbers are not edited after this commit. Amendments go in their own file and commit, labelled as made after seeing results.

Branch `feat/satpov-v2-imagery` from `main` at 2bf902e. **Adjusted by Max before this lock (2026-11-28): seven bodies.**
- The **Moon is explicitly excluded** from this PR. It stays the placeholder, flagged in `docs/imagery-credits.md` as "not shipped, source page states no licence and the download was refused". NASA SVS refused the file to this workspace (curl exit 56) and returned 403 to Max.
- Every rule below that names the Moon, and the Tycho landmark, applies to the other seven bodies only: Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune.

## Rules

- **I1 Licences first.** Every shipped texture has a row in `docs/imagery-credits.md`: source page URL, direct file URL, retrieval date, the page's own licence or credit statement (quoted, under 15 words), the credit line shown. A texture with an unclear or missing licence statement is NOT shipped (the body stays the placeholder) and is flagged to Max. Sources only from the agency, USGS, JPL, NASA, STScI or ESA pages.
- **I2 Credit on screen.** When a body is focused a small credit line shows its source and date (for example "Texture: Viking Orbiter mosaic, USGS, 1970s"). Gas and ice giants say "cloud tops as of [date], not the planet's present appearance"; Jupiter also says the polar caps are filled in; Venus says "radar map, not a photograph"; Uranus and Neptune say if any part is filled in. The line meets 4.5:1 contrast at 1280 and 390 px and does not cover the toolbar or other controls.
- **I3 Orientation.** A synthetic grid texture through the same mapping code puts known longitude and latitude cells at the right place on every body (astronomy-engine pole and prime meridian, each source's longitude convention stated). Landmark check for the rocky bodies (Olympus Mons on Mars, Caloris on Mercury, Maxwell Montes on Venus; Tycho on the Moon is excluded with the Moon): within 2 degrees of the true place. **Control that must fail:** the same texture shifted 30 degrees fails both checks. If it passes, STOP.
- **I4 Load behaviour.** Textures load lazily when a body is focused (never on page load, never for bodies not visited); a slow load (3 s delay) and a failed request leave the placeholder with 0 errors and no blocked flight; the main chunk grows at most 1 KB gzip.
- **I5 Size.** Each shipped texture is at most 4096x2048 and 1.5 MB (JPEG); total added at most 12 MB; static files only (no bucket, no CORS change).
- **I6 Look.** At the PR 4d landing distance: no visible pole pinching or seam, no shimmer on the globe edge, Saturn's rings and the lit shading still work, the graticule is hidden when a texture is on. One 640 px screenshot per body at 1280 px in the report.
- **I7 Performance (Max, Safari).** Give Max the harness URL and what to read: solar view and Jupiter at its landing distance with the real texture, median at least 50 fps and 5th percentile at least 30; one extra reading (no pass/fail): an 8k Jupiter texture (a harness-only file, not shipped).
- **I8 Regressions.** PR 1's flag check (27/27 with control), PR 2's gate (17/17), PR 3's gate (placeholder checks run with textures off, a labelled maintenance commit if needed; its two known failures unchanged), PR 4's hand-off gate (its two accepted artefact fails unchanged), PR 4d's landing gate still pass; the old tab and shared files untouched (expected: only `src/satpov2/`, `public/` textures or wherever static files live in this repo, the gate and docs); existing tests unchanged; build, typecheck, lint pass; no `noindex`, `useNoIndex` or `X-Robots-Tag` in `src/` or `vercel.json`; flag-off page text and `check:layout` equal `main`'s.
- **I9 Caps.** As above; ONE labelled iteration (keep the first run in the report); a mandatory checkpoint after the control.

Pass: I1 to I6 and I8 headless plus Max's I7 and Max's look at every body.

## Operational definitions (mine)

### Sources and their longitude conventions

Each convention is quoted or read from the agency's own page or readme. λE is east longitude, increasing counter-clockwise seen from astronomy-engine's (IAU) north pole.

| Body | Source | Map's left edge (λE) | λE across the image | Latitude |
|---|---|---|---|---|
| Mars | USGS Viking colour mosaic 925 m ("Longitude Direction Positive East", domain −180 to 180) | −180 | increases to the right | planetocentric |
| Mercury | USGS MESSENGER MDIS colour mosaic 665 m (positive east, −180 to 180) | −180 | increases to the right | planetocentric |
| Venus | NASA Photojournal PIA00255 (left edge 240°E, right 67.5°E) and PIA00256 (left 52.5°E, right 240°E), 90°N to 90°S, joined as west 240→60°E plus east 60→240°E | 240 | increases to the right | as given |
| Jupiter | OPAL 2025a ("left edge = 0 System III W. longitude, decreasing to the right") | 0 (λE = −W) | increases to the right | planetographic, used as sphere latitude |
| Saturn | OPAL 2026a ("left edge = 360 System III W. longitude, decreasing to the right") | 0 | increases to the right | planetographic, as sphere latitude |
| Neptune | OPAL 2026a ("left edge = 360 deg W. longitude, decreasing to the right") | 0 | increases to the right | planetographic, as sphere latitude |
| Uranus | OPAL 2026a ("right edge = 0 deg E. longitude, increasing to the left") | 360 | **increases to the left** | planetographic, as sphere latitude |

The planetographic latitude of the giants is drawn on a sphere. Jupiter's and Saturn's bands sit up to about 4 degrees off their planetocentric places (stated; no landmark is checked on the giants).

### Mapping

The globe mesh's local +X is astronomy-engine's prime meridian (`RotationAxis` spin), +Y its pole, as in PR 3. On three's `SphereGeometry`, u = 0.5 at local +X, and u increases toward local −Z = pole × X (east). So the geometry's u = 0.5 + λE/360.

A source with left edge λ0 and direction s (+1 east to the right, −1 to the left) needs `texture.repeat.x = s` and `texture.offset.x = −s · (0.5 + λ0/360)`, with `RepeatWrapping` in u. v runs linearly from 0 (south) to 1 (north). This one function (`mapTexture` in `src/satpov2/`) is used for the shipped textures, the grid and the control.

### Synthetic grid (I3)

- **The grid:** a 1440 × 720 canvas texture of 30-degree cells, 12 in longitude (i = 0..11, from λE −180) by 6 in latitude (j = 0..5, from the south). Cell colour R = 20 + 19i, G = 20 + 40j, B = 128.
- **Mapping:** it goes through `mapTexture` with the convention left edge −180, s = +1 (as Mars).
- **Unlit render:** for the read-back the harness renders the textured globe without lighting. It sets the same texture as the material's emissive map with white emissive and turns the pass's lights off (a measurement-only change in the harness), so pixel = texture colour.
- **Views:** 640 × 360 at the PR 4d landing distance, cameras at azimuths 0, 90, 180 and 270 degrees and elevations ±40 degrees.
- **Sampling:** every cell centre (λE = −165 + 30i, latitude −75 + 30j) facing the camera at less than 60 degrees from the view axis is projected with the harness's own double-precision math (astronomy-engine orientation, independent of the view). The pixel is decoded to (i, j), ±6 per channel.
- **Pass:** every sampled cell decodes to its own (i, j) on all seven bodies.

### Landmarks (I3)

True places (USGS Gazetteer of Planetary Nomenclature, planetocentric, east-positive):
- **Olympus Mons:** 18.65°N, 226.2°E (Mars);
- **Caloris Planitia:** 31.37°N, 162.74°E (Mercury);
- **Maxwell Montes:** 65.2°N, 3.3°E (Venus).

**Method:**
- **Template:** a 16° × 16° patch is cut from the agency's **original full-resolution file** at the true place, using the agency's stated convention, at 0.25° per pixel with `sips` (a harness file, not shipped).
- **Render:** the harness renders the body unlit (as for the grid) with the camera looking at the true place from the PR 4d landing distance. It resamples the render into the same latitude/longitude grid through the true orientation and projection.
- **Search:** normalised cross-correlation of luminance, over offsets of ±6 degrees in 0.25 degree steps.
- **Pass:** the best offset is within 2 degrees of zero.

### Control (I3)

The same shipped texture with its u offset moved by 30 degrees (offset.x + 30/360, in the harness) must FAIL both the grid check (cells decode to their neighbours) and the landmark check (best offset off by more than 2 degrees, or the peak on the ±6-degree edge).

### Loads (I4)

On a flag-on preview build:
- **Lazy:** no texture request on page load, nor for bodies not focused. Counted with Playwright request events on `/textures/planets/`.
- **Delayed:** the harness's request interception holds the texture 3 s. The flight completes on time (as without the delay), the placeholder shows until the texture arrives, 0 errors.
- **Failed:** interception answers 404. The placeholder stays, 0 console and page errors (a failed texture is handled, not thrown), the flight completes.

### Credit contrast (I2)

PR 4b's method, against the real pixels behind the credit element: the 10th-percentile ratio is at least 4.5. Checked in a planet close-up at 1280 and 390, after the flight has ended, at a fixed scroll position. "Does not cover": the credit's box intersects no toolbar control's box nor the satellite label.

### Size (I5)

File sizes from disk; dimensions from `sips -g`.

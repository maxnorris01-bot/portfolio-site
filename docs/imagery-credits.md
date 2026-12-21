# SatPOV v2 planet imagery: sources and credits

Retrieved 2026-11-28 with curl from the agency hosts below. The shipped files are in `public/textures/planets/` (built by `scripts/satpov-v2-gate/textures/build.mjs`, `sips` + headless Chromium canvas). Licence and credit statements are quoted from each source page, under 15 words each.

| Body | Source page | Direct file | Page's own statement (quoted) | Credit line shown | Shipped file |
|---|---|---|---|---|---|
| Mercury | https://astrogeology.usgs.gov/search/map/mercury_messenger_mdis_global_color_mosaic_665m | https://planetarymaps.usgs.gov/mosaic/Mercury_MESSENGER_ClrMosaic_global_665m_v3.tif | "Access Constraints public domain … Use Constraints Please cite authors" (Originators: Arizona State University) | Texture: MESSENGER MDIS global colour mosaic (Arizona State University, USGS), 2011–2015. | `mercury.jpg` 4096×2048, 1.42 MB |
| Venus | https://science.nasa.gov/photojournal/venus-simple-cylindrical-map-of-surface-western-half/ and …-eastern-half/ (PIA00255, PIA00256) | https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia00/pia00255/PIA00255.tif and …/pia00256/PIA00256.tif | "Credits: NASA/JPL" | Texture: Magellan radar mosaic (NASA/JPL), 1990–1992. A radar map, not a photograph; colours are simulated. | `venus.jpg` 4096×2048, 1.27 MB (halves cropped to 180° each and joined; left edge 240°E) |
| Mars | https://astrogeology.usgs.gov/search/map/mars_viking_global_color_mosaic_925m | https://planetarymaps.usgs.gov/mosaic/Mars_Viking_ClrMosaic_global_925m.tif | "Access Constraints public domain … Use Constraints None" | Texture: Viking Orbiter colour mosaic (USGS, NASA PDS), 1976–1980. | `mars.jpg` 4096×2048, 1.21 MB |
| Jupiter | https://archive.stsci.edu/hlsp/opal/opal-jupiter-cycle-32 | https://archive.stsci.edu/missions/hlsp/opal/cycle32/jupiter/hlsp_opal_hst_wfc3-uvis_jupiter-2025a_f395n-f502n-f631n_v1_globalmap.tif | "These HLSP data products are licensed for use under CC BY 4.0." | Texture: Hubble OPAL (NASA, ESA, A. Simon (GSFC), M. H. Wong (UC Berkeley)). Cloud tops as of 11 Dec 2025, not the planet's present appearance; polar caps filled in. | `jupiter.jpg` 3600×1800, 0.72 MB (no-data filled: north of 84.7°N, south of 81°S) |
| Saturn | https://archive.stsci.edu/hlsp/opal/opal-saturn-cycle-33 | https://archive.stsci.edu/missions/hlsp/opal/cycle33/saturn/hlsp_opal_hst_wfc3-uvis_saturn-2026a_f395n-f502n-f631n_v1_globalmap.tif | "licensed for use under CC BY 4.0" | Texture: Hubble OPAL (…). Cloud tops as of 14 Sep 2026, not the planet's present appearance; north polar cap and the ring band filled in. | `saturn.jpg` 1800×900, 0.13 MB (filled: north of 70.8°N, the ring-occultation band and, since iteration 1, its 128 dark rows; coloured streaks below the band remain) |
| Saturn ring band (PR 5b, amendment 1) | https://archive.stsci.edu/hlsp/opal/opal-saturn-cycle-31 | https://archive.stsci.edu/hlsps/opal/cycle31/saturn/hlsp_opal_hst_wfc3-uvis_saturn-2024a_f395n-f502n-f631n_v1_globalmap.tif (retrieved 2026-11-28); date from the cycle's README, rotation 1, 22 Aug 2024 | as the row above (OPAL, CC BY 4.0) | Texture: Hubble OPAL (…), composite of 14 Sep 2026 and 22 Aug 2024 (the band near the rings). Cloud tops as of those dates, not the planet’s present appearance; north polar cap filled in. | `saturn.jpg` 1800×900, 0.11 MB. Rows 2.0 to 15.2°N from 2024a (channel gains 1.020, 1.097, 1.118 to match 2026a), 1° fades. Still filled: north of about 71°N (8.3%), as decided. Source summary: `scripts/satpov-v2-gate/textures/sources/saturn.json`. |
| Uranus | https://archive.stsci.edu/hlsp/opal/opal-uranus-cycle-34 | https://archive.stsci.edu/missions/hlsp/opal/cycle34/uranus/hlsp_opal_hst_wfc3-uvis_uranus-2026a_f657n-f547m-f467m_v1_globalmap.tif | "licensed for use under CC BY 4.0" | Texture: Hubble OPAL (…). Cloud tops as of 19 Oct 2026, not the planet's present appearance; the unobserved southern hemisphere is filled in. | `uranus.jpg` 721×361, 0.02 MB (filled: south of about 9.7°N, 42% of the map) |
| Neptune | https://archive.stsci.edu/hlsp/opal/opal-neptune-cycle-33 | https://archive.stsci.edu/missions/hlsp/opal/cycle33/neptune/hlsp_opal_hst_wfc3-uvis_neptune-2026a_f467m-f547m-f657n_v1_globalmap.tif | "licensed for use under CC BY 4.0" | Texture: Hubble OPAL (…). Cloud tops as of 31 Aug 2026, not the planet's present appearance; north polar region filled in. | `neptune.jpg` 721×361, 0.03 MB (filled: north of 57.1°N) |
| Moon (PR 5b) | https://astrogeology.usgs.gov/search/map/moon_lro_lroc_wac_global_morphology_mosaic_100m | https://planetarymaps.usgs.gov/mosaic/Lunar_LRO_LROC-WAC_Mosaic_global_100m_June2013.tif (retrieved 2026-11-28, 5.96 GB) | "Access Constraints public domain … Use Constraints Please cite authors" (Originators: Arizona State University) | Texture: LROC WAC global mosaic (Arizona State University, USGS), 2009–2011; greyscale, brightness adjusted. | `moon.jpg` 4096×2048, greyscale, brightness stretched (amendment 3: levels 0 to 209, gamma 1.4) (one 643 nm band), 100% LROC WAC (no fill). The NASA SVS colour kit (PR 5's plan) stays unused: its downloads were refused. |

**OPAL acknowledgement** (from the MAST page, for any publication): "This work used data acquired from the NASA/ESA HST Space Telescope, associated with OPAL program (PI: Simon, GO13937), and archived by the Space Telescope Science Institute…". The OPAL data DOI is 10.17909/T9G593.

**Not used:** JPL's texture page https://maps.jpl.nasa.gov/tmaps/venus.html (no licence statement, only "Owner JPL/Caltech"), and JPL's Saturn, Uranus and Neptune texture pages (excluded by the brief).

Total added: 4.6 MB (7 files).

| Jupiter (PR 5b, not shipped) | https://missionjuno.swri.edu/junocam/think-tank/maps-archive (allowed for this purpose only, amendment 1) | https://junodownloads.s3.amazonaws.com/junocam_maps/ JunoCam-NPR-maps_PJ21-30.zip, PJ31-40.zip, S-polar-maps_JunoCam-RGB_PJ1-PJ26.zip (retrieved 2026-11-28) | "The maps are provided under a CC-BY license"; credit "NASA / JPL / SwRI / MSSS / Gerald Eichstädt / John Rogers" | — | **Not shipped:** the composite left 20,984 north-cap pixels without real data (J3). Jupiter keeps PR 5's texture. See `docs/imagery-gaps.md`. |

## Saturn's rings (PR 5c)

| Source | Page | File | Statement on the page | Credit line shown | Notes |
|---|---|---|---|---|---|
| Ring colour: Cassini ISS PIA11142 "A Full Sweep of Saturn's Rings", 26 Nov 2008 | https://science.nasa.gov/photojournal/a-full-sweep-of-saturns-rings/ (photojournal.jpl.nasa.gov/catalog/PIA11142) | https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia11/pia11142/PIA11142.tif (retrieved 2026-11-28, 52,348,165 bytes, 12126 × 1439) | "Credits: NASA/JPL/Space Science Institute" | Rings: Cassini ISS 2008, optical depth: Marouf, NASA PDS (Cassini RSS 2005). | Lit-side natural colour; median of rows 740 to 860. Its pixels map to radius by a projective map calibrated on the C inner, B outer and A outer edges (rules, mine). |
| Ring alpha: Cassini RSS normal optical depth, Rev 7 egress, X band, 3 May 2005 (PDS Rings node, CORSS_8001) | https://pds-rings.seti.org/cassini/rss/ ; volume https://pds-rings.seti.org/holdings/volumes/CORSS_8xxx/CORSS_8001/ | https://pds-rings.seti.org/holdings/volumes/CORSS_8xxx/CORSS_8001/data/Rev007/Rev007E/Rev007E_RSS_2005_123_X43_E/RSS_2005_123_X43_E_TAU_01KM.TAB and .LBL (retrieved 2026-11-28, 52,011,720 bytes) | **The PDS pages state no licence.** Recommended citation (aareadme.txt): "Marouf, E., CASSINI ORBITER SATURN RSS RING RADIO OCCULTATIONS 2.0, CO-SR-RSS-4/5-OCC-V2.0, NASA Planetary Data System, 2018." | (same line) | **Max's decision, 2026-11-28:** approved as NASA mission measurements archived for public use, with a citation requested and no licence statement on the pages. |
| Ring radii: NASA NSSDCA Saturnian Rings Fact Sheet (last updated 19 April 2022) | https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html | (page, retrieved 2026-11-28) | "Rings, ringlets and gaps of width less than 1000 km are listed by inner edge radius." | — | Radii (km): C inner edge 74,658; Maxwell gap 87,491; B inner edge 91,975; B outer edge 117,507; A inner edge 122,340; Encke gap 133,410; Keeler gap 136,487; A outer edge 136,780; F ring 139,826; Saturn equator 60,268. |

Texture: `public/textures/planets/saturn-rings.png`, a 4096 × 1 RGBA strip from 72,800 to 141,000 km, 11,201 bytes. Calibration and checks: `scripts/satpov-v2-gate/textures/sources/saturn-rings.json`.

## PR 5d: Uranus's south and Neptune's north (2026-11-29)

| Source | Page | Files | Statement on the page | Credit line shown | Notes |
|---|---|---|---|---|---|
| Voyager 2 Uranus frames, VG2 URANUS ISS PROCESSED IMAGES (VGISS_7201-7207), PDS Rings node | https://pds-rings.seti.org/holdings/volumes/VGISS_7xxx/ | e.g. https://pds-rings.seti.org/holdings/volumes/VGISS_7xxx/VGISS_7206/DATA/C26811XX/C2681155_GEOMED.IMG (and C2681219, C2654725, C2654707, C2651855, C2651837, C2690537, C2693922, C2681207, C2682635), retrieved 2026-11-28/29 | **The volume states no licence.** AAREADME citation: "Showalter, M.R., M.K. Gordon, and D. Olson, VG2 URANUS ISS PROCESSED IMAGES V1.0, VGISS_7201-7207, NASA Planetary Data System, 2013." | — (not shipped) | **Max's decision, 2026-11-29:** may ship, credited with that citation, on the same judgment as the Cassini ring profiles (this source only). **Not shipped:** the last attempt (amendment 4) failed E5, with the join colour 33.9 against the OPAL reference 6.94. |
| Rings node SPICE-derived metadata | https://pds-rings.seti.org/holdings/metadata/VGISS_7xxx/VGISS_7999/ | VGISS_7999_uranus_summary.tab, VGISS_7999_index.tab | README: "all geometric quantities are based on available SPICE kernels" | — | used for navigation only |

**Uranus, not shipped (recorded as Max asked):**
- **Placement:** from the Rings node SPICE-derived values plus a limb fit.
- **Rotation:** from the faint low-phase bright side, with a filter-dependent bias of 3 to 4° between green and blue (one mean rotation per pair). It is unverified independently, with an uncertainty of about 4° (pole about 1.2°). Uranus is nearly featureless in these filters.
- **Tone match (a documented adjustment, not true colour):**
  - one brightness factor per frame, matched to the OPAL side where they overlap, after the Minnaert correction OPAL documents (k = 0.80 green, 0.85 blue);
  - frames blended weighted toward the most face-on view;
  - colour tinted from the OPAL band just north of the join (no usable orange frame).
- **Status:** **Uranus's south remains PR 5's labelled fill, open for a follow-up with NAIF pointing kernels.**

| Neptune north estimate (E6, amendment 5) | — | built from the OPAL 2026a map above | — | "… North of 47.5° N: estimated, not imaged." | The estimate starts at **47.5 N**, the first latitude below which OPAL has no pixel under luma 10 (its dark limb artefacts reach 48.0 N). **North of 50.5 N:** one flat colour, the mean of OPAL's clean band 47.5 to 45.0 N, RGB (91.8, 213.7, 170.9). **47.5 to 50.5 N:** blended from each column's real 47.5 N value. No features. **Mask:** `sources/neptune-estimate-mask.json`, 61,285 px (**23.55%**, was 18.3%). `neptune.jpg` is 17,672 bytes. Superseded the 57 N version. |

### Amendments 6 and 7 (2026-11-29): what ships

| Body | What ships | Credit line shown | Notes |
|---|---|---|---|
| **Uranus south (step B)** | South of 8.5 S: **Voyager 2 relative shading** (VGISS_7201-7207, the source row above, Max's decision) on a colour **anchored** to the OPAL clean band 6.0 to 8.5 S, RGB (61.3, 121.6, 130.4) | "South of 8.5° S: Voyager 2 shading, 1986 (Showalter, Gordon and Olson 2013, NASA PDS), on a colour matched to the Hubble band, not true colour." | Minnaert-corrected (OPAL's k), each frame divided by its own mean over the anchor band, 3 × 3 smoothed, clipped 0.7 to 1.3 (0 clipped; 0 at 255). Coverage 99.95%; the remaining 0.05% takes the anchor colour. **Rotation:** from the faint low-phase bright side, filter bias 3 to 4° between green and blue, unverified independently, about 4° (pole about 1.2°); Uranus nearly featureless in these filters. **Tone:** a documented adjustment, not true colour. |
| **Neptune north** | North of 30 N: estimated, not imaged | "North of 30° N: estimated, not imaged." | Flat mean of the clean band 30.0 to 27.5 N, RGB (95.5, 198.9, 160.8), 3° blend; 33.24% of the map. Between 30 and 47.5 N, 2,231 of 2,508 flagged pixels were artefact-coloured (colours absent from the clean band), so the start stayed at 30 N. |

### Amendment 10 (2026-11-29): what PR 5d ships for Uranus

| Body | What ships | Credit line shown | Notes |
|---|---|---|---|
| **Uranus** | **Two zones:** real Hubble OPAL 2026a north of 4.0 N (unchanged); a **flat labelled fill** from 4.0 N to the south pole in the mean colour of OPAL's clean band 8.0 to 4.5 N, RGB (139.1, 224.4, 224.4), with a 3° blend (rows 172 to 177). **No Voyager pixel.** | "… South of 4° N: filled in, not imaged." | Fill 52.35% of the map. Mask `sources/uranus-fill-mask.json`. |
| **Voyager 2 Uranus volumes (VGISS_7201-7207)** | **Examined, not shipped** (follow-up 5d-2) | — (no Voyager pixel ships, so the Showalter, Gordon and Olson 2013 citation is not required on screen in this PR) | See "Why the Voyager mosaic did not pass" in `docs/imagery-gaps.md`. The builds (`uranus.py`, `uranus_rotation.py`, `uranus_b.py`, `uranus_zones.py`) and their evidence outputs stay committed. |

The earlier Uranus rows in this file (step B, Voyager shading) describe builds that are **superseded and not shipped**.

### PR 5f (2026-11-29): Saturn's north cap

| Source | Page | File | Statement on the page | Credit line shown | Notes |
|---|---|---|---|---|---|
| Hubble OPAL 2018a (Saturn, cycle 25), north of 70.6 N | https://archive.stsci.edu/hlsp/opal/opal-saturn-cycle-25 (licence on the collection page https://archive.stsci.edu/hlsp/opal) | https://archive.stsci.edu/hlsps/opal/cycle25/saturn/hlsp_opal_hst_wfc3-uvis_saturn-2018a_f395n-f502n-f631n_v1_globalmap.tif (retrieved 2026-11-28) | "These HLSP data products are licensed for use under CC BY 4.0" | "Texture: Hubble OPAL (NASA, ESA, A. Simon (GSFC), M. H. Wong (UC Berkeley)), composite of 14 Sep 2026, 22 Aug 2024 (the band near the rings) and 6 Jun 2018 (north of 70.6° N). Cloud tops as of those dates, not the planet's present appearance." | **Date:** "June 6, 2018 04:30 … UT", Rotation 1, from the cycle 25 README. **Processing:** scaled per channel to 2026a over 3° (gains 0.703, 0.780, 0.851), 3° blend. **Saturn is now 0% fill.** Mask: `sources/saturn-mask.json`. **E13 is a labelled exception** (PR 5f amendment 1). Not used: the Cassini PDS global map (no licence stated). |

### PR 5g (2026-11-29): no shipped texture or credit changed

Sources used for builds that did not ship, recorded for reference. Nothing here is shown on screen.

| Source | Licence or standing | Use |
|---|---|---|
| JAXA DARTS Akatsuki UVI L3 v1.1 (DOI 10.17597/isas.darts/vco-00016) | CC BY 4.0 (the page) | Venus cloud tops; dropped by Max |
| NAIF kernels (Juno `juno_rec_orbit.bsp`; Voyager `vg200051.tsc`, `vg2_v02.tf`, `vg2_issna_v02.ti`, `vgr2.ura111.bsp`, `vgr2_nep097.bsp`; `de440s.bsp`, `pck00011.tpc`, `naif0012.tls`) | "may be downloaded and used by anyone" (NAIF rules page) | calculation only |
| Rings node CKs `vg2_ura_version1_type1_iss_sedr.bc` and `vg2_nep_version1_type1_iss_sedr.bc` | no licence stated; Max accepted them for calculation only | calculation only |
| VGISS_8206 (Neptune), citation: Showalter, M.R., M.K. Gordon, and D. Olson, VG2 NEPTUNE ISS PROCESSED IMAGES V1.0, VGISS_8201-8210, NASA Planetary Data System, 2013 | as the Uranus volumes (Max) | Neptune build; not shipped |

### PR 5h (2026-11-29): Neptune's north extended from real bands (K3 fill)

| Region | Source | Credit line shown | Notes |
|---|---|---|---|
| Neptune north of 27° N | **Estimated, not imaged.** Extended from the Hubble OPAL 2026a map's real bands at 17 to 27° N (`smartfill.py`: mirrored band profile, reflected fine texture, no random numbers). It replaces PR 5d's flat estimate and OPAL's artefacted limb rows at 27 to 30° N. | "… North of 27° N: estimated, not imaged (extended from the Hubble bands at 17–27° N; replaces Hubble's artefacted rows at 27–30° N)." | Mask `sources/neptune-fill-mask.json` (90,846 px). A 12-cycle OPAL median (cycles 22 to 33, CC BY 4.0) for 30 to 47.5 N was tried and failed its checks (`sources/neptune-median.json`). |

**Built but not shipped** (on the local branch `wip/satpov-v2-pr5h-preview`, awaiting Max's decision):
- **Jupiter:** JunoCam caps; north from SwRI maps PJ54, 62, 65, 66 and 67 (7 Sep 2023 to 24 Nov 2024, dates from the NAIF orbit), south PJ17 and PJ21. CC-BY, credit "NASA / JPL / SwRI / MSSS / Gerald Eichstädt / John Rogers".
- **Uranus south of 4° N:** Hubble archive (MAST, "licensed under CC0"); WFPC2/PC F547M 1997 and 2001 and ACS/HRC F550M 2003 and 2006, 15 frames.

### PR 5h (2026-11-29, after checkpoint 2): Jupiter and Uranus shipped (Max's decision)

| Body and region | Source | Licence (quoted) | Credit line shown | Notes |
|---|---|---|---|---|
| **Jupiter polar caps** (above 66°; 62 to 66° blended into OPAL) | JunoCam polar maps, SwRI maps archive https://missionjuno.swri.edu/junocam/think-tank/maps-archive. **North:** `PJ41-PJ50_N-polar-maps.zip` and `PJ51-PJ72_N-polar-maps.zip` (PJ54, 62, 65, 66 and 67, each with its drawn grid verified). **South:** PJ17 and PJ21 (PR 5b files). | "The maps are provided under a CC-BY license" | "…polar caps from JunoCam (NASA / JPL / SwRI / MSSS / Gerald Eichstädt / John Rogers, CC BY): north PJ54 (7 Sep 2023), PJ62, 65, 66 and 67 (13 Jun to 24 Nov 2024), south PJ17 (21 Dec 2018) and PJ21 (21 Jul 2019). …" | **Dates:** from NAIF's reconstructed Juno orbit (`sources/juno-perijoves.json`), not from memory. **Filled pixels:** 0 (`sources/jupiter-v3-mask.json`). **Twilight:** edges cut at 2° from each map's night side. **Seam:** the south-cap seam is a labelled exception (`docs/satpov-v2-pr5h-exceptions.md`). |
| **Uranus south of 4° N** | Hubble archive (MAST, https://archive.stsci.edu). WFPC2/PC F547M: 29 Jul to 1 Aug 1997 (4 frames), 12 to 13 Jul 2001 (2). ACS/HRC F550M: 30 Aug 2003 (1), 25 Jul 2006 (2), 23 to 24 Aug 2006 (6). | "Most data hosted at MAST are in the public domain. Per NASA policy, they are licensed under CC0" | "…south of 4° N: Hubble archive images (NASA, ESA, STScI; MAST) of Jul 1997, Jul 2001, Aug 2003 and Jul–Aug 2006, low resolution, one green band tinted to match. …" | **Coverage:** 100% (`sources/uranus-hst-mask.json`: 0 uncovered). **Geometry:** the WCS plus a limb fit. **Colour:** tinted from OPAL's join band. **Seam:** the 4° N join seam is a labelled exception. **Replaces:** PR 5d's flat fill. |

### PR 5h (2026-12-03, after checkpoint 6): Uranus south now in colour from real Hubble filter frames

Supersedes the single-green-band Uranus row above. **Source:** Hubble archive (MAST, https://archive.stsci.edu), "licensed under CC0" ("Most data hosted at MAST are in the public domain. Per NASA policy, they are licensed under CC0 and therefore do not have restrictions on use."). **Frames (blue, green, red):**

| Epoch | Instrument | Blue | Green | Red |
|---|---|---|---|---|
| Jul 1997 | WFPC2/PC | F467M | F547M | F673N |
| Jul 2001 | WFPC2/PC | F467M | F547M | F658N |
| Aug 2003 | ACS/HRC | F435W | F550M | F658N |
| Jul to Aug 2006 | ACS/HRC | F435W | F550M | F658N |

**Credit line shown:** "…south of 4° N: Hubble archive images (NASA, ESA, STScI; MAST) in blue, green and red filters of Jul 1997 (F467M, F547M, F673N), Jul 2001 (F467M, F547M, F658N), Aug 2003 (F435W, F550M, F658N) and Jul–Aug 2006 (F435W, F550M, F658N), low resolution, colour scaled to match. Cloud tops as of those dates, not the planet's present appearance."

**Notes:** green is the checkpoint 3 build unchanged. Red and blue come from the frames of the same Hubble visit, scaled to OPAL's colour ratios over 12.0 to 4.5 N (`sources/uranus-color.json`). Coverage 100%, 0 filled. **Labelled exceptions** (Max, 2026-12-03): red gain 2.13, blue join 4.95 on the shipped file, seam 1.68 before JPEG and 2.99 after (`docs/satpov-v2-pr5h-exceptions.md`).

## Batch A: the Sun (A3)

Retrieved 2026-12-10 with curl. Shipped file: `public/textures/sun/sdo-hmi-continuum-2026-12-01.jpg` (see A3 in the Batch A checkpoint for size).

| Item | Record |
|---|---|
| Image page / file | https://sdo.gsfc.nasa.gov/assets/img/browse/2026/12/01/20261201_121038_2048_HMII.jpg (SDO browse data, 2048 px) |
| Instrument and wavelength | SDO / HMI (Helioseismic and Magnetic Imager), quick-look continuum intensitygram, 617.3 nm (the file's own caption: "SDO/HMI Quick-Look Continuum") |
| Capture | 2026-12-01 12:11:15 TAI (file caption); image id `20261201_121038_2048_HMII` |
| Licence page | https://sdo.gsfc.nasa.gov/gallery/copyright/ (checked 2026-12-10) |
| Licence statement, as written | "SDO images and movies are not copyrighted unless explicitly noted. The use of SDO images for non-commercial purposes and public education and information efforts is strongly encouraged and requires no expressed authorization. It is requested, however, that any such use properly attributes the source of the images or data as: 'Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams.'" |
| Credit line shown on screen | "Sun: photograph by NASA's Solar Dynamics Observatory (HMI), 1 Dec 2026 12:11 UTC. Not today's Sun. Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams." |
| Not tied to the viewer's date | The photograph is the same whatever the clock or `?t=` says; the credit says so. |

The picture is a real photograph, not drawn or generated. The site is a personal, non-commercial portfolio.

## Batch A: spacecraft info-card images (A5)

Retrieved 2026-12-10 through the NASA Image and Video Library API (images-api.nasa.gov, no blocking) and checked against the NASA Photojournal pages (photojournal.jpl.nasa.gov, no blocking). jpl.nasa.gov itself answers curl with 403, so no image or statement from it was used. NASA SVS was not used.

**Licence statement, as written** (NASA Media Usage Guidelines, https://www.nasa.gov/nasa-brand-center/images-and-media/, checked 2026-12-10): "NASA content used in a factual manner that does not imply endorsement may be used without needing explicit permission. NASA should be acknowledged as the source of the material." The same page says third-party material on NASA sites is marked as copyright protected; none of the images below is marked.

Files are `public/textures/craft/<slug>.jpg`, 480 x 270 JPEG, cropped to 16:9 from the original (centre crop).

| Craft | Image | Source page | Title | Credit as written | Photo or artist's concept |
|---|---|---|---|---|---|
| Voyager 1 | PIA17462 | https://photojournal.jpl.nasa.gov/catalog/PIA17462 | Voyager 1 Entering Interstellar Space Artist Concept | NASA/JPL-Caltech | Artist's concept |
| Voyager 2 | PIA22915 | https://photojournal.jpl.nasa.gov/catalog/PIA22915 | Voyager 2 Spacecraft Instruments (illustration) | NASA/JPL-Caltech | Artist's concept (illustration) |
| New Horizons | PIA21943 | https://photojournal.jpl.nasa.gov/catalog/PIA21943 | Artist Concept: Flying by a 2014 MU69 | NASA/Johns Hopkins University Applied Physics Laboratory/Southwest Research Institute | Artist's concept |
| Parker Solar Probe | KSC-20180419-PH_KLS01_0054 | https://images.nasa.gov/details/KSC-20180419-PH_KLS01_0054 | Parker Solar Probe Antenna Deployment | NASA/Kim Shiflett | Photo (the craft in its clean room, 2018-04-19) |
| Solar Orbiter | none | | | | no image: checked 2026-12-10. The esa.int "Terms and conditions" page (https://www.esa.int/terms-and-conditions, read in full) says: "ESA grants permission to users to visit the site, and to download and copy information, images, documents and materials from the website for users' personal non-commercial use. ESA does not grant the right to resell or redistribute any information, documents, images or material from its website" and "Users may not modify, publish, transmit … reproduce … distribute … display … any of the content … without obtaining prior written authorisation". It points to a separate "Terms and conditions of use of images and videos" whose page the esa.int site would not serve (every candidate URL, and the Solar Orbiter and image pages, answered 404 to automated requests), so no image's own licence line could be read (A5 had seen ESA's image pages name the "ESA Standard Licence", whose terms are on those unreachable pages). Hosting a copy on a website is redistribution, which the readable terms do not grant: it does not ship |
| Europa Clipper | PIA26068 | https://photojournal.jpl.nasa.gov/catalog/PIA26068 | Europa Clipper Artist's Concept | NASA/JPL-Caltech | Artist's concept |
| James Webb Space Telescope | by-the-dozen-nasas-james-webb-space-telescope-mirrors_23938941370_o | https://images.nasa.gov/details/by-the-dozen-nasas-james-webb-space-telescope-mirrors_23938941370_o | By the Dozen: NASA's James Webb Space Telescope Mirrors | NASA/Chris Gunn (the caption's "Credits") | Photo (mirror segments, 2016) |
| Juno | PIA20702 | https://photojournal.jpl.nasa.gov/catalog/PIA20702 | Juno Approaches Jupiter (Artist Concept) | NASA/JPL-Caltech | Artist's concept |
| Mars Reconnaissance Orbiter | PIA04758 | https://photojournal.jpl.nasa.gov/catalog/PIA04758 | Artist Concept of Mars Reconnaissance Orbiter | NASA/JPL | Artist's concept |
| BepiColombo | none | | | | no image: checked 2026-12-10. The same ESA terms as for Solar Orbiter (no right "to resell or redistribute" images; the separate image terms and the BepiColombo mission and image pages were not served to automated requests, 404; A5 had seen the "ESA Standard Licence" named on its image page). JAXA owns the Mio spacecraft's images: its Site Policy (https://global.jaxa.jp/policy.html, updated March 29, 2022) says "Unless otherwise stated, all materials, including texts, drawings, images ... are the property of JAXA", allows use without permission only "for the purpose of press (media) activity/scientific research/educational activity/ and/or private use", prohibits use "for business or commercial purposes without the prior permission of the copyright holder (JAXA)", allows no modification (cropping and recolouring are listed as modifications), and some materials are owned by other organisations. A portfolio site is not clearly any of those uses, and the 480 px copy is a crop: not clear, so it does not ship |

## A16 C2: spacecraft info-card images for the new craft

Retrieved 2026-12-19 through the NASA Image and Video Library API (images-api.nasa.gov) and checked against the NASA Brand Center page "NASA Images and Media Usage Guidelines" (https://www.nasa.gov/nasa-brand-center/images-and-media/, read in full on 2026-12-19; same statement as the A5 batch): "NASA content used in a factual manner that does not imply endorsement may be used without needing explicit permission. NASA should be acknowledged as the source of the material." and "NASA occasionally uses copyright-protected material of third parties with permission on its website. Those images will be marked identified as copyright protected with the name of the copyright holder." The library records and the photojournal pages (which now redirect to nasa.gov) carry no copyright mark for any image below. Files are `public/textures/craft/<slug>.jpg`, 480 x 270 JPEG, centre crop to 16:9, each at most 60 KB (downloaded and cropped under /tmp with sips).

| Craft | Image | Source page | Title | Credit as written | Photo or artist's concept |
|---|---|---|---|---|---|
| ESCAPADE | KSC-20240822-PH-KLS01_0016 | https://images.nasa.gov/details/KSC-20240822-PH-KLS01_0016 | ESCAPADE Unboxed at Astrotech | NASA/Kim Shiflett | Photo (the two spacecraft, 2024-08-22) |
| Lunar Reconnaissance Orbiter | PIA18163 | https://photojournal.jpl.nasa.gov/catalog/PIA18163 | Lunar Reconnaissance Orbiter Artist Concept | NASA/GSFC | Artist's concept |
| ACE | PIA18174 | https://photojournal.jpl.nasa.gov/catalog/PIA18174 | ACE Spacecraft Artist Concept | NASA | Artist's concept |
| Roman | KSC-20260821-PH-SER01_0002 | https://images.nasa.gov/details/KSC-20260821-PH-SER01_0002 | Roman Space Telescope Encapsulation | NASA/Sydney Rohde (Rocz) | Photo (in its fairing, 2026-08-21) |
| STEREO-A | PIA18171 | https://photojournal.jpl.nasa.gov/catalog/PIA18171 | NASA STEREO-A Spacecraft Observing a very Active Sun Artist Concept | NASA/GSFC | Artist's concept |
| Lucy | KSC-20210901-PH-GEB01_0002 | https://images.nasa.gov/details/KSC-20210901-PH-GEB01_0002 | Lucy Spacecraft Rotation | NASA/Glenn Benson | Photo (2021-09-01) |
| Psyche | PIA23875 | https://photojournal.jpl.nasa.gov/catalog/PIA23875 | Psyche Spacecraft (Artist's Concept) | NASA/JPL-Caltech/ASU | Artist's concept |

No picture, by decision: **Wind** (no image of the spacecraft found in the library); **SOLAR-1 (SWFO-L1)** (the NASA-credited library photo shows the shipping container, the spacecraft photos are credited "© BAE SYSTEMS"); **OSIRIS-APEX** (the only library photo of the spacecraft, "OSIRIS-REx lift into thermal vacuum testing", is credited "Marina Behabetz" with no NASA credit, taken at Lockheed Martin; its licence is not clear). No ESA, JAXA, ISRO, KARI or UAE craft has a picture (Mars Express, ExoMars TGO, Euclid, Juice, Hayabusa2, Aditya-L1, Danuri, Hope): their licences were not read as allowing it.

## Batch A round 2: the Sun as a sphere (R3)

Status: shipped on feat/satpov-v2-look with one labelled exception. Gate (a), the seam steps, misses its limit at one join only, 127.29 degrees (1.39 against 1.36, units of 1/1000 of the quiet-Sun level; mean over all 27 joins 0.44), because a real sunspot group changes between the two days that meet there. Max accepted that exception on 2026-12-10; the gate names that one join and fails any other join over the limit. The A3 photograph `sdo-hmi-continuum-2026-12-01.jpg` is no longer used by any code (it is not a fallback: the fallback is the procedural Sun); it can be removed.

| Field | Value |
| --- | --- |
| Source | NASA SDO browse images, one per day, 27 days: `https://sdo.gsfc.nasa.gov/assets/img/browse/<yyyy>/<mm>/<dd>/<yyyymmdd>_<hhmmss>_2048_HMII.jpg`, the file nearest 11:10 UTC each day, 2026-11-04 to 2026-11-30 (ids and times in `docs/sun-map-sources.json`) |
| Instrument and wavelength | SDO / HMI (Helioseismic and Magnetic Imager), quick-look continuum intensitygram, 617.3 nm ("SDO/HMI Quick-Look Continuum") |
| Retrieved | 2026-12-10 with curl (the SDO archive answered) |
| Licence page | https://sdo.gsfc.nasa.gov/gallery/copyright/ (checked 2026-12-10) |
| Licence statement, as written | "SDO images and movies are not copyrighted unless explicitly noted. The use of SDO images for non-commercial purposes and public education and information efforts is strongly encouraged and requires no expressed authorization. It is requested, however, that any such use properly attributes the source of the images or data as: 'Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams.'" |
| Credit line on screen | "Sun: a composite of 27 daily images from NASA's Solar Dynamics Observatory (HMI) over one solar rotation, 4 to 30 Nov 2026, not the Sun's appearance today. Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams." |
| Shipped file | `public/textures/sun/sdo-hmi-composite-2026-11.jpg`, 2048 x 1024, 519,195 B (equirectangular, Carrington longitude 0 to 360 left to right, north up, quiet Sun stored at 0.6) |

Method (`scripts/sunmap/build-sun-map.mjs`): per image, the disc centre and radius (a circle fitted to the half-maximum limb crossings on 720 rays), the radial limb-darkening profile (a quadratic in mu fitted to the bin medians, then divided out), the remap to heliographic latitude and longitude with the Sun's tilt B0 and the Carrington longitude L0 of that image's own time (Meeus, Astronomical Algorithms ch. 29), a central strip kept (|longitude - L0| up to 12 degrees, full weight to 4 degrees, tapering to 0 at 12, times a weight that falls with mu below 0.4), the strip normalised to the median quiet-Sun level, strips blended by their weights. The SDO browse images are solar-north-up; no roll is applied (the front-view gate checks the result against two source images).

Orientation at the viewer's date (`src/satpov2/sun.ts`): the pole is ecliptic longitude 75.76 - 90 degrees, latitude 90 - 7.25 degrees (ascending node 75.76, inclination 7.25); the Carrington longitude of the sub-Earth point is L0 = eta - theta with theta = (JD - 2398220) x 360 / 25.38, K = 73.6667 + 1.3958333 (JD - 2396758) / 36525, eta = atan2(-sin(Sun - K) cos I, -cos(Sun - K)), I = 7.25 degrees, Sun the Sun's true ecliptic longitude (accurate to about 0.1 degree against the almanac; 5 degrees asked). The surface does not animate; the viewer's clock decides.

Measured (gate `scripts/satpov-v2-gate/sunmap.mjs`): see the Batch A round 2 report.

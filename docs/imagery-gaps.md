# SatPOV v2 PR 5b: imagery gaps (J3), bodies stopped (2026-11-28)

**J3:** no surface may come from a synthetic or neutral fill. Where real data under a clear licence, on an allowed host, could not be found for a region, work on that body stopped. These bodies keep their PR 5 textures, with the PR 5 fills and labels, until Max decides. Pages and files were read with curl; licence text is quoted from each page.

## Jupiter: stopped (south polar cap, about 84 to 90 degrees S)

| Region | What exists | Licence or host | Notes |
|---|---|---|---|
| North cap above 80°N | **Real:** Cassini cylindrical map PIA07782 (Dec 2000), 3601×1801, planetocentric, "extend to 180 degrees of latitude and 360 degrees of longitude" (west longitude 180→0→180 left to right, read from the gridded figure). Also PIA07783 (north polar stereographic). | "Credits: NASA/JPL/Space Science Institute" (NASA Photojournal) | Measured texture near the pole in PIA07783: luminance spread 2.8 to 3.6 in every ring 78 to 90°N, so real, hazy data. Usable. |
| South cap 81 to 84°S | **Real:** PIA07782 and PIA07784 (Cassini, Dec 2000) | as above | spread 3.6 at 81 to 84°S |
| **South cap 84 to 90°S** | **No real data in Cassini:** PIA07784 is constant there (spread 0.00 at 87 to 90°S, 0.22 at 84 to 87°S), and PIA07782 shows a flat band below about 82°S | — | Cassini filled its own map. |
| (all of it) | **JunoCam** maps archive (https://missionjuno.swri.edu/junocam/think-tank/maps-archive), excellent polar coverage per perijove | The page: "The maps are provided under a CC-BY license", credit "NASA / JPL / SwRI / MSSS / Gerald Eichstädt / John Rogers"; "we ask that anyone wishing to use them for research or commercial purposes would contact us" | **Host is SwRI** (not on the brief's list) and the maps are by individuals, so I did not use them. |

**Options for Max:**
- **(a)** allow JunoCam (SwRI host, CC-BY; decide whether to contact the team, given their request);
- **(b)** ship Cassini's north cap and Cassini to 84°S now, and leave 84 to 90°S open (not allowed by J3 as written);
- **(c)** keep PR 5's Jupiter until another source is found.

## Saturn: stopped (north cap, south cap, ring band)

| Region | What exists | Licence or host | Notes |
|---|---|---|---|
| Whole globe | **Cassini ISS Global Maps of Jupiter and Saturn**, PDS bundle (Li, West, Jiang, Knowles 2023, DOI 10.17189/rkkb-6y30; https://atmos.nmsu.edu/PDS/data/PDS4/co_iss_global-maps/): Saturn RED, GRN, BL1 and MT2 maps, 11 Aug 2011, planetocentric, longitude positive west, central meridian 180° | **The bundle and label state no licence** (authors and year only) | Its browse image shows **no data** beyond about 80°N, beyond about 80°S, and in the equatorial ring-shadow band (about 5 to 15°S). It cannot close any of the gaps, and it lacks the south cap. |
| North cap, south cap | Saturn polar imagery on the Photojournal is infrared views of the poles (e.g. PIA11216, 200 km per pixel), not maps. No Saturn polar or global map found on Photojournal or NASA search (searched 2026-11-28). | — | Real data exists in raw Cassini images, but not as a map product on an allowed page with a licence statement. |
| Ring band | Other OPAL cycles (2018 to 2025, CC BY 4.0) see the band at different latitudes as the ring tilt changes | CC BY 4.0 (MAST) | A **multi-epoch OPAL composite** could replace the band with real data. **Not tried:** it needs a decision on mixing several years for one band, and the south cap would still be missing (no OPAL cycle sees Saturn's south pole). |

**Options for Max:**
- **(a)** accept a multi-date OPAL composite for the ring band, and decide the poles separately;
- **(b)** ask for a raw-image mosaic project (Cassini ISS images on PDS imaging, licence to be checked);
- **(c)** keep PR 5's Saturn.

## Uranus: stopped (southern hemisphere, south of about 10°N)

| Region | What exists | Licence or host | Notes |
|---|---|---|---|
| South hemisphere | **Voyager 2** (Jan 1986, southern summer) saw the south, but only as **images**, not a global map. The Photojournal Uranus gallery has full-disk images and one false-colour image with a grid. | NASA Photojournal credit statements | No map product to use; building one from raw Voyager frames is a separate project. |
| South hemisphere | **Webb** (2023 to 2025) and **Hubble OPAL** see the north, which faces Earth this decade | — | The south is in winter darkness now; no current data can exist. |

**Options for Max:**
- **(a)** a Voyager 2 mosaic project from raw PDS frames (one date, 1986, low resolution);
- **(b)** keep PR 5's Uranus with its labelled fill;
- **(c)** show Uranus's unobserved half as unobserved (an explicit "not imaged" style, not a fill).

## Neptune: stopped (north of about 57°N)

| Region | What exists | Licence or host | Notes |
|---|---|---|---|
| North polar region | **Voyager 2** (Aug 1989) saw mostly the south; the far north was in winter darkness. Images only, no global map product (Photojournal Neptune gallery: full-disk images; the only global map listed is Triton's). | NASA Photojournal | Real imagery of the far north may not exist at all. |
| North polar region | **Webb** and **Hubble OPAL** see the south and mid-north from Earth | CC BY 4.0 (OPAL) | Same gap in every OPAL cycle. |

**Options for Max:** as for Uranus, (b) or (c).

## What continues in this PR

- **Moon:** USGS LROC WAC Global Morphology Mosaic 100 m (public domain, cite authors: Arizona State University), greyscale.
- Mercury, Venus and Mars are unchanged from PR 5 (no fills).

## After Max's decisions (amendments 1 and 2, 2026-11-28)

**Saturn: ring band closed; caps still open.**
- **Band:** 2.0 to 15.2°N now comes from Hubble OPAL 2024a (22 Aug 2024), so the ring band is 0% fill.
- **North cap:** north of about 71°N it is still PR 5's labelled fill (8.3% of the map), as decided.
- **South cap:** 2026a has data to the south pole, so there is no south fill.
- **Status:** open and labelled.

**Jupiter: stopped again (J3), keeps PR 5's texture.**
- **What was tried:** a composite with JunoCam caps (north PJ24 + PJ34, south PJ21 + PJ17) joined at 64°.
- **South:** closed completely.
- **North:** 20,984 pixels had no real data after the data mask (73 to 89°N, 1.21% of the 66 to 90° caps, mostly 84 to 89°N). Evidence: `scripts/satpov-v2-gate/textures/sources/jupiter-not-shipped.json`.
- **Adding a third north map:**
  - **PJ35** (21 Jul 2021; its grid verifies: centre (600, 600), 10 px per degree) covers all but **168** of those pixels.
  - **PJ36 or PJ39** would close the rest, but their drawn grids do not fit circles, so their centres and scales cannot be verified.
  - The labelled iteration was not spent: with verifiable maps it could not reach 0.
- **Options for Max:**
  - **(a)** accept PJ36 with its centre found by registering it to PJ35;
  - **(b)** accept a 168-pixel (0.01%) gap near 88°N, labelled;
  - **(c)** relax the data mask (80% of 7 × 7 lit) near the pole;
  - **(d)** keep PR 5's Jupiter.

**Uranus and Neptune:** unchanged, open and labelled (amendment 1).

## PR 5d (2026-11-29): Uranus still open; Neptune's north now a labelled estimate

**Uranus's south:** still PR 5's labelled fill, **open for a follow-up with NAIF pointing kernels**.
- **What was tried:** a Voyager 2 mosaic (VGISS_7201-7207, approved by Max with the Showalter, Gordon and Olson 2013 citation). It reached 100% coverage, with limb fits under 1 px and pole shift at most 1.2°.
- **Why it did not ship:** its join to OPAL failed E5 in every attempt (last: 33.9 against the OPAL reference 6.94).
- **Rotation:** its image rotation could only come from the faint low-phase bright side, with a 3 to 4° filter bias. Crescent frames could not be carried over (sky roll 154° apart).

**Neptune's north:** north of 57° N is now an estimate, one flat colour from the real 52 to 57° N band with a 3° blend, labelled on screen "estimated, not imaged", with a mask file. OPAL's own dark limb artifacts at about 50 to 57° N remain (349 px patched by the PR 5 fill, 1 px below luma 10), which E7 reports.

### Amendment 5 (2026-11-29)

**Uranus's south:** still a labelled fill, open for a follow-up with NAIF pointing kernels. The rotation could be taken from the bright side within about 4°, but the brightness match to the Hubble map never passed: 77.6, 54.5 and 33.9 against the reference 6.94.

**Neptune's estimate:** now starts at **47.5 N**, where OPAL is clean.
- **Estimated area:** 23.55% (was 18.3% from 57 N).
- **Blank pixels:** none (minimum luma 27.6).
- **Join:** 0.30 against the reference 6.66 (0 by construction).
- **Still to look at:** two small blue patches at the cap's edge remain in the screenshot. They pass the luma rule and may be residual OPAL artefacts (not verified).

### Amendments 6 and 7 (2026-11-29)

**Uranus:** the south now ships as Voyager 2 relative shading anchored to the Hubble band (step B). Its rotation remains unverified (about 4°; a follow-up with NAIF pointing kernels would verify it). **Still visible in the final screenshot:** a band of coloured stripes in OPAL's own data between the equator and about 6 S. E13 does not catch it, because the same artefacts sit inside Uranus's |lat| ≤ 30 reference band and inflate its threshold. **Open for Max.**

**Neptune:** the estimate starts at 30 N (artefact-coloured outliers reach 30.5 N). It is labelled. No blotches are visible in the final screenshot.

### Amendment 8 (2026-11-29): Uranus still open

- **The real OPAL band from 4.0 N southward is striped** (difference from the row median up to 142, against 4 to 9 in the clean 30 to 5 N band).
- **The shipped Uranus (step B) fails E13** against that clean reference: 52 against 7 row to row, and 137 against 9 from the median.
- **Voyager cannot cover the gap:** its lit data end at about 2.1 S (Sun at 82.1 S in 1986).
- **Between 4 N and 2 S there is neither clean Hubble data nor Voyager data.** A decision is needed: a flat labelled fill there, or accept the stripes.

### Amendment 9 (2026-11-29): Uranus three zones not shipped

- **The build:** Hubble north of 4 N, a labelled fill to 8.5 S, and Voyager shading from 9.0 S.
- **Result:** it failed E13 (Voyager zone: 17 against 7, 26 against 8) and E5 at the fill-to-Voyager join (7.37 against 5.19).
- **Shipped Uranus:** still step B, whose OPAL stripe band from 4 N to 9 S remains visible. **Open for Max** (options in the session note).

## PR 5d final (amendment 10, 2026-11-29)

**Uranus south is still NOT real imagery.** From 4.0 N to the south pole it is a flat labelled fill ("South of 4° N: filled in, not imaged"). **The full-imagery swap gate remains open for Uranus.**

### Why the Voyager mosaic did not pass

**Obtained and examined:** VGISS_7201-7207 frames; no Voyager pixel ships.

- **Rotation:** it could only come from the faint low-phase bright side, with a 3 to 4° filter bias between green and blue, and it is unverified independently. The crescent frames' sky roll differed by about 154° and could not be carried over.
- **Brightness match:** it failed at the join to the Hubble map in every attempt (77.6, 54.5, 33.9 against the reference 6.94).
- **Anchored three-zone build:** it failed E13 (17 against 7, 26 against 8) and the fill-to-Voyager join (7.37 against 5.19). Voyager's shading varies more than the clean Hubble band, and probably has seams between the three frame pairs.
- **Coverage:** Voyager covers at least 95% of a row only from 9 S, because the Sun was at 82 S in 1986.

### What follow-up 5d-2 needs

- NAIF pointing kernels, for an independent rotation;
- a limb-darkening correction on both sides;
- seam blending between frame pairs;
- an E13 reference for the Voyager zone that is not circular.

**Neptune:** north of 30 N is a labelled estimate ("estimated, not imaged"); the rest is real Hubble.

## PR 5f (2026-11-29)

**Saturn: closed, 0% fill.** North of 70.6 N now comes from Hubble OPAL 2018a (6 Jun 2018), anchored to 2026a with a 3° blend. It ships as a **labelled E13 exception**: 1,531 outlier pixels at 72.4 to 69.4 N, at the join, with none inside the cap. Real feature or artefact: not verified. See `docs/satpov-v2-pr5f-rules-amendment-1.md`.

**Jupiter: still open** (PR 5's labelled polar caps). JunoCam PJ36 could not be registered to PJ35 (best NCC 0.209 against the 0.6 required; the two halves disagree), so its geometry is unverified.

## PR 5g (2026-11-29): imagery close-out, all four items recorded as decided

- **Venus cloud tops: dropped by Max.** Cloud tops have no data poleward of about 80°, because Akatsuki never sees the poles; the Akatsuki UVI composite covered 99.09% of the globe. Radar only. The gate scripts and evidence are kept as docs.
- **Jupiter: keeps PR 5's texture (decided).** The JunoCam caps (PJ35 added, 0 pixels without data) showed a twilight band across the north pole. Amendments 1 (twilight correction) and 2 (cut the dimmest twilight, 15,513 labelled pixels at 81.65 to 88.65 N) weakened it but left it visible. E13 also failed (a: 133 north, 158 south, against 25). PR 5b's cap-grid anomaly is sampling (proved: 178 → 9 → 2 → 0 wrong as the synthetic maps' resolution doubles; the 30° control fails everywhere).
- **Uranus south: keeps the labelled fill (decided).** Amendment 1 took the rotation from the images; one pair passed the pole check (−89.62; control −81.44). Amendment 2 fixed the brightened edge, but E13 (b) still failed at 19 against 18 (3 pixels), with 53.84% coverage and a 42,523-pixel gap.
- **Neptune north: keeps the PR 5d estimate north of 30 N (decided).**
  - **Rotation:** the kernel rotation did not verify (1 of 18 poles at 89 S). The image rotation passed on all 6 triplets.
  - **E13 (b) failed:** amendment 1, 32 against 19; amendment 2, 31 against 19. Amendment 2 also left the estimate in visible blocks.
  - **Note:** main's shipped Neptune gives 33 against 19 on the same check; most outliers are OPAL's own bright spots at 26 to 30.5 N.
  - **Real-data limit:** Voyager's lit and usable data reach 56.5 N at best (whole-disc frames under 70 to 75°: 40 to 45.5 N). Webb 2022: the pole is "just out of view". No Hubble polar map was found.

## PR 5h (2026-11-29): smart fills (Max's rule change: extrapolate from real imagery, labelled)

- **Neptune: shipped.** North of 27 N is extended from the real 17 to 27 N bands (K3 fill), labelled "estimated, not imaged". The 12-cycle OPAL median failed: OPAL's limb brightening at 30 to 47.5 N is systematic, because every cycle sees Neptune from −19 to −28.
- **Jupiter: built, not shipped.** Real JunoCam caps, 0 pixels without data; the north pole is lit (PJ54 to PJ67, 2023 to 2024). The north cap passes every check. The south cap (PJ17 and PJ21, approved in 5g) fails the new seam check by 0.14 (3.86 against 3.72) at a smooth real brightness ring at −79.35°. Jupiter amendments used: 1.
- **Uranus south: built, not shipped; amendments exhausted (2).** Hubble archive 1997 to 2006, 100% coverage, E5 3.03 against 5.49, vertical-edge check 7 against 8; the seam check fails 1.25 against 1.01 at the 4° N join row. Under the rule it keeps today's fill, recorded as decided unless Max grants an exception.

**After checkpoint 2 (Max's decision): Jupiter and Uranus shipped, with labelled seam exceptions.**
- **Jupiter:** both caps real (JunoCam), 0 filled pixels.
- **Uranus:** south of 4 N real (Hubble archive 1997 to 2006), 100% coverage.
- **Remaining estimate:** only Neptune north of 27 N (no imagery exists north of about 50 N anywhere).

**Uranus south, colour (2026-12-03):** the south of 4 N is now real Hubble in blue, green and red (1997 to 2006), 100% covered, 0 filled, replacing the single tinted green band. Remaining estimate in the whole product: Neptune north of 27 N only.

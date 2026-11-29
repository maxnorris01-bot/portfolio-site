# SatPOV v2 PR 5f checkpoint 1 (G1, 2026-11-29): sources, licences, pixels closed; no texture built

Branch `feat/satpov-v2-jupiter-saturn` at `dd30fb8`, clean tree. Baseline tests: 936 pass, 0 fail. **No texture was built and no product file was changed.** Measurements use data already downloaded in PR 5b (scratchpad); pages were re-read with curl today.

## Jupiter: the 168 north-cap pixels (66 to 90 N)

| Candidate | Host and file | Licence, quoted from the page | Date | Pixels it would close |
|---|---|---|---|---|
| **JunoCam PJ36** north polar map | https://missionjuno.swri.edu/junocam/think-tank/maps-archive → https://junodownloads.s3.amazonaws.com/junocam_maps/JunoCam-NPR-maps_PJ31-40.zip (`PJ36_polN-maps-auto-merged_30N.tif`, 1200 × 1200; retrieved 2026-11-28) | "The maps are provided under a CC-BY license"; credit "NASA / JPL / SwRI / MSSS / Gerald Eichstädt / John Rogers"; and "we ask that anyone wishing to use them for research or commercial purposes would contact us" | perijove 36. **The page states no date**; I do not give one. | **All 168** in PR 5b's coverage test, but **under an assumed geometry** (centre at the image centre, 10 px per degree). Its drawn grid does not fit circles (best centre about (582, 614) with irregular radii), so its true centre and scale are **unverified**. Registration to PJ35 over their overlap is the agreed default, after this checkpoint. |
| JunoCam PJ35 (already used to reach 168) | same zip | as above | perijove 35 (page states no date) | its grid verifies: centre (600, 600), 10 px per degree |
| JunoCam PJ24, PJ34 (base of the composite) | JunoCam-NPR-maps_PJ21-30.zip, PJ31-40.zip | as above | dates used in PR 5b's notes were **from my memory, not a page: unverified** and will not be shipped in the credit without a source | together with PJ35, all but 168 |
| JunoCam PJ39 | same zip | as above | — | its grid does not fit either; not proposed |

**Licence status:** the JunoCam maps are on the SwRI host, which is outside the agency list. Max allowed "that one SwRI page and its map files" in **PR 5b only** (PR 5b amendment 1). **For PR 5f, Max's decision is needed again**, including the page's request that commercial users contact the team. **Not used until Max decides.**

**Also note:** the Jupiter north composite (PR 5b's `jupiter.py`) used JunoCam colours matched by gains to OPAL. G4 (E5 and E13 on the as-shipped texture with a clean reference band) has **never been run on a Jupiter JunoCam build**. JunoCam's colours are arbitrary by the page's own note ("Intensities and color balance are arbitrary"). **This is a real risk for G4**, not a licence issue.

## Saturn: the labelled north-cap fill

**Current shipped fill** (the build's rule: luma under 10, or rows with median luma under 0.4 × the map median): **134,870 pixels, 8.33% of the 1800 × 900 map, rows 0 to 97 (90.0 to 70.6 N).**

| Candidate | Host and file | Licence, quoted from the page | Date | Pixels it would close |
|---|---|---|---|---|
| **Hubble OPAL 2018a** | https://archive.stsci.edu/hlsp/opal/opal-saturn-cycle-25 → https://archive.stsci.edu/hlsps/opal/cycle25/saturn/hlsp_opal_hst_wfc3-uvis_saturn-2018a_f395n-f502n-f631n_v1_globalmap.tif (retrieved 2026-11-28) | Collection page https://archive.stsci.edu/hlsp/opal: "These HLSP data products are licensed for use under CC BY 4.0". The cycle pages carry no licence line of their own; this statement covers all OPAL HLSP products. | cycle 25 README: "acquired … between June 6, 2018 04:30 and June 7, 2018 00:20 UT"; Map A = "Rotation 1 (June 6 04:30 to 13:12 UT)" | **134,870 of 134,870 (100%)**; 0 pixels under luma 10 north of 70 N |
| **Hubble OPAL 2019a** | …/opal-saturn-cycle-26 → …/cycle26/saturn/hlsp_opal_hst_wfc3-uvis_saturn-2019a_f395n-f502n-f631n_v1_globalmap.tif | as above | cycle 26 README: "June 19, 2019 23:46 and June 20, 2019 17:55 UT"; Map A = "Rotation 1 (June 19 23:46 to June 20 08:07 UT)" | **134,870 of 134,870 (100%)**; 0 under luma 10 |
| Hubble OPAL 2020a | …/cycle27/… | as above | (README not re-read) | 100% as well |
| Cassini PDS global map (DOI 10.17189/rkkb-6y30) | https://atmos.nmsu.edu/PDS/data/PDS4/co_iss_global-maps/ | **The bundle states no licence** (authors and year only) | 11 Aug 2011 | about 71 to 80 N only (no data beyond about 80 N, per its browse image in PR 5b). **Not needed:** OPAL closes 100% with a stated licence. Not proposed. |

**Saturn plan, if Max agrees:** use OPAL **2018a** for 70.6 to 90 N. It is the closest in tilt to a full north view, and its sub-Earth latitude was high, which needs checking for limb artefacts with the Neptune-style test. Anchor its brightness at the join band to 2026a (the year of the rest), as G4 requires, and blend 3°. G4's reference band must be clear of the rows it polices; the measurement comes after the go.

## What Max needs to decide

1. **JunoCam (SwRI host, CC-BY with the request to contact the team):** use it for PJ36 in this PR or not. If not, Jupiter's 168 pixels cannot be closed with real data (default 1 then says stop and report), and Jupiter keeps PR 5's labelled caps.
2. **Saturn:** OPAL 2018a, with a stated CC BY 4.0 licence, closing 100%. The Cassini PDS map is not needed.

## Time

Step A (checkpoint 1): 14:36:43 to about 14:41.

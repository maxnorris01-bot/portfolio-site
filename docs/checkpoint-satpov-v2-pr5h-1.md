# SatPOV v2 PR 5h checkpoint 1 (K1): fresh search, literature, proposed fills

2026-11-29, 17:15 to 17:35. **No texture built for shipping;** `src/` and `public/` are untouched. Waiting for Max.

**Previews:** made with the committed preview script `scripts/satpov-v2-gate/textures/smartfill.py` on today's shipped textures (decoded). They are in `~/Desktop/Projects/satpov-v2-pr5h-shots/`; all are plain and all pass the hue overlay check (0 overlay-coloured pixels).

## 1. Fresh search

| Spot | Source (host) | Licence, quoted from the page | Geometry | Would close | Status |
|---|---|---|---|---|---|
| **Jupiter north cap** | JunoCam north polar maps **PJ41 to PJ72** (SwRI maps archive, https://missionjuno.swri.edu/junocam/think-tank/maps-archive; files `PJ41-PJ50_N-polar-maps.zip`, `PJ51-PJ72_N-polar-maps.zip`). **New: the second batch was not tried before.** | "The maps are provided under a CC-BY license" (credit "NASA / JPL / SwRI / MSSS / Gerald Eichstädt / John Rogers"; the same archive Max allowed in PR 5b, 5f and 5g) | NPM02 README: "from PJ49 onwards, they are routinely presented down to 45°N at the edges, at 30 px/deg". 2700 × 2700 px puts the pole at (1350, 1350). Each map's drawn grid is still to be verified at build (as PJ35 in PR 5b). | The whole north cap, **including the pole, lit**: 13 of 19 standard maps are 94 to 100% lit within 1° of the pole (PJ51 to 55, 57, 62, 64 to 69); PJ58 to 61 and 72 are dark there | **Real candidate.** |
| Jupiter south cap | JunoCam south polar maps PJ17 and PJ21 (same archive; used in PR 5g) | as above | verified in PR 5b | the whole south cap (PR 5g: 0 unfilled; G5 south PASS; E5 17.55 against 18.18) | **Real, already built** |
| Jupiter both caps | Björn Jónsson, merged Cassini and Juno global map (The Planetary Society, https://planetary.org/space-images/merged-cassini-and-juno) | "This work is licensed under a Creative Commons Attribution 3.0 Unported License" | equirectangular 14400 × 7200 | both caps | **Not proposed:** its north pole is "an inverted, heavily processed and colorized JIRAM mosaic" (infrared, not visible imagery), and the features are from 2000 and 2016 to 17. |
| **Uranus south** | **Hubble archive (MAST): WFPC2 1994 to 2003 (about 360 observations), ACS 2003 to 2006 (130)**, https://archive.stsci.edu. **New: not considered in 5d or 5g.** | "Most data hosted at MAST are in the public domain. Per NASA policy, they are licensed under CC0 and therefore do not have restrictions on use." (Acknowledgement of the mission and STScI expected.) | Known from the image headers (orientation, plate scale), a limb fit, and the ephemeris. Sub-Earth latitude (SPICE): −52 (1994), −39 (1997), −27 (2000), −15 (2003), −3 (2006). | **All of the south of 4 N**, pole included. Resolution is low: the disc is about 80 px wide (WFPC2 PC) to about 150 px (ACS HRC). | **Real candidate** (a navigation pipeline from calibrated frames; colour from the filters; epochs 1994 to 2006) |
| Neptune 30 to about 47.5 N | Hubble OPAL Neptune cycles 22 to 33 (2015 to 2026), https://archive.stsci.edu/hlsp/opal | "These HLSP data products are licensed for use under CC BY 4.0" | known (global maps) | 30 to about 47.5 N where OPAL's limb artefacts allow. 2026a has data to 47.5 N but artefact-coloured pixels from 30 N (5d: 2,231 of 2,508 flagged). A median over the 12 cycles might suppress the transient limb artefacts. | **Real candidate, untested** |
| Neptune 30 to about 47.5 N | Hubble archive (MAST) WFC3 2020 and 2022 (721 observations) | CC0 (as above) | headers and ephemeris; sub-Earth −23 (2020) and −20 (2022) | the same band, from raw frames | second choice behind OPAL's maps |
| Neptune north of about 50 N | none found. Webb 2022: the north pole "just out of view", "a hint of brightness"; Webb and Hubble 2025 aurora images: mid-latitudes; Voyager 2: polar night (PR 5g) | — | — | — | **no real imagery anywhere** |

**Why earlier attempts failed** (PR 5g checkpoints):
- **Jupiter:** the north maps used (PJ24, 34, 35; 2019 to 2021) were taken while the north pole was dark or at grazing light. Jupiter's sub-solar latitude was −2.6 in 2019 and +0.3 in 2021, against +1.9 to +3.0 in 2022 to 2025 (SPICE). That gave the twilight band; E13 also failed on JunoCam's sharper detail against Hubble's softer band.
- **Uranus:** Voyager's rotation did not verify from the kernel; from the images, E13 failed on the brightened edge and the gap.
- **Neptune:** the Voyager band ended in arches and blocks; E13 failed (main's own OPAL fails the same check, 33 against 19).

## 2. What the literature says about the unseen regions

- **Jupiter's poles** (Juno): no zonal banding poleward of about 65°. Instead there are clusters of circumpolar cyclones (8 around the north pole, 5 around the south) in bluish, turbulent "filamentary" regions. Source: the JunoCam NPM03 README and Rogers et al. 2021, EPSC2021-57.
- **Uranus's south:**
  - Hubble WFPC2 (1994) showed a bright high-altitude haze "cap" over the south pole, also seen by Voyager: https://esahubble.org/images/opo9450c.
  - Between 1994 and 2002, a bright ring developed near 70° S, the pole became relatively dark, and the collar at 45° S brightened (Rages et al. 2004, Icarus 172, 548).
  - So the pole tone changed with season; a 2026 view of the (now dark) south is not observed.
- **Neptune's north:** mid-latitude bright cloud bands and a dark equator in near-infrared (Keck, Lick and Hubble 1994 to 2022, arXiv 2307.08157); subsidence over the poles suppresses clouds (OSTI 1643764); a hint of brightness at the north pole (Webb 2022). **No pole tone is well supported.**

## 3. Proposed fills (K3), per spot

**Common engine** (`smartfill.py`, preview only):
- **Band:** the boundary is the first fully real row. The band is the 10° of real rows next to it.
- **Profile:** a fill row at distance d mirrors band row pingpong(d − 1), with its mean colour eased to the band's mean (e-folding 10°).
- **Texture:** the band's own high-pass detail, clipped to 2.5 × MAD so artefacts are not copied, shifted in longitude by a golden-ratio step on each reflection. It cross-fades between reflections, is smoothed along longitude over 1/cos(latitude) pixels (no polar pinch), and fades out over the last 6° before the pole.
- **Edges:** feathered 3 px into real pixels.
- **Deterministic:** no random numbers. No pole tone unless observations support one.
- `--grow-deg` moves the boundary past an artefacted edge.

| Spot | Proposal | Preview, and what it shows |
|---|---|---|
| **Jupiter** | **Real first:** the south cap from JunoCam PJ17 and PJ21 (built in 5g; G5 south PASS). The north cap from the PJ41 to PJ72 maps with a lit pole, selected per map by its verified grid and by the lit fraction near the pole. The engine fills only what remains. E13 against Hubble's softer band does not apply to a fill; for the real JunoCam caps it stays the exception Max decides by look. | `jupiter-smartfill-preview-*`: the engine on PR 5's OPAL caps alone (fill from 83.65 N and −79.85, with `--grow-deg 1` past OPAL's colour-fringed edge). **It shows a bright ring at the join**, from OPAL's limb-brightened rows mirrored into the cap. Not good enough as an all-fill; one more reason to use JunoCam. |
| **Uranus south** | **Real first:** a Hubble 1994 to 2006 composite (CC0) for the south of 4 N, navigated from the headers with a limb fit. The engine fills only uncovered pixels. **Fallback:** the engine alone, from the 4.5 to 14.5 N band. | `uranus-smartfill-preview-*`: the engine alone, 136,269 pixels south of 4.5 N. **It looks natural:** smooth, faint zonal texture, no pole spot. Pole tone: none (the observed south pole changed between bright and dark over 1994 to 2002). |
| **Neptune north** | **Real first:** an OPAL multi-cycle median for 30 to about 47.5 N, if it removes the limb artefacts. **The engine** for the rest, about 47.5 to 90 N. | `neptune-smartfill-preview-*`: the engine alone from 27 N (`--grow-deg 3` past OPAL's bright limb glows at 27 to 30 N, which replaces artefacted real pixels: **bent, for Max**). **It still shows faint horizontal stripes and concentric rings at the pole.** The source band (17 to 27 N) carries OPAL artefacts of its own. Needs a cleaner source band (the multi-cycle median). |

**The block or seam check (K5), proposed:**
- **Column-step test:** in the fill rows, the share of adjacent-column colour steps over the 99th percentile of the same statistic in the real band.
- **Angular test:** around the pole in polar projection, the count of colour steps over a threshold along circles at fixed radius.
- **Pass:** at most the real band's own rate.
- **Control:** PR 5g's Neptune amendment 2 build (its vertical blocks) must FAIL.

## Questions for Max
1. **Jupiter:** use the PJ41 to PJ72 north maps (same SwRI archive and licence) for the north cap?
2. **Uranus:** use Hubble archive frames from 1994 to 2006 (CC0) for the south, a new real-data build with its own navigation, before any fill?
3. **Neptune:** try an OPAL multi-cycle median for 30 to 47.5 N, and accept the engine north of it?
4. **Neptune:** may the fill boundary move past OPAL's artefacted limb rows (replacing artefacted real pixels, labelled)?

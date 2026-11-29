# SatPOV v2 PR 5d checkpoint 1 (2026-11-29): sources found; two decisions for Max (the Voyager licence, and how the frames are navigated)

Step A: 11:06:02 to 11:08. Branch `feat/satpov-v2-uranus-neptune` at `9bab2b6`, clean. Baseline tests: 936 pass, 0 fail. No download was refused. Nothing is locked or built yet.

## Sources found

### Voyager 2 Uranus frames: PDS Rings node, VG2 URANUS ISS PROCESSED IMAGES (VGISS_7201 to 7207)

**Where:**
- **Volumes:** https://pds-rings.seti.org/holdings/volumes/VGISS_7xxx/
- **Example frame,** orange, 24 Jan 1986 00:58 UT: https://pds-rings.seti.org/holdings/volumes/VGISS_7xxx/VGISS_7206/DATA/C26826XX/C2682635_GEOMED.IMG with its `.LBL`. Downloaded fine: 2,002,000 bytes, 1000 × 1000, 16-bit.

**Products per frame:** RAW, CLEANED (reseau marks removed), CALIB (calibrated) and GEOMED (calibrated and geometrically corrected, 1000 × 1000).

**Licence:**
- **The volume pages state no licence.** `AAREADME.TXT` asks only for a citation: "If you reference this data set in a publication, please cite the work of the PDS Rings Node, as follows: Showalter, M.R., M.K. Gordon, and D. Olson, VG2 URANUS ISS PROCESSED IMAGES V1.0, VGISS_7201-7207, NASA Planetary Data System, 2013." It also suggests acknowledging the Voyager imaging team (B. A. Smith et al.).
- **This is the same situation as the ring profiles,** but Max's earlier decision covered those only. **Flagged: not shippable until Max decides.**

### Per-frame SPICE geometry: PDS Rings node metadata (no toolkit needed)

**Files:** https://pds-rings.seti.org/holdings/metadata/VGISS_7xxx/VGISS_7999/ — `VGISS_7999_uranus_summary.tab` / `.lbl` and `VGISS_7999_index.tab` / `.lbl`, downloaded.

**What they give, per frame:** min and max latitude and longitude of Uranus in the field of view, the sub-observer and sub-solar latitude and longitude, the centre distance and resolution, and phase, incidence and emission. The metadata README says "all geometric quantities are based on available SPICE kernels".

**What they do NOT give:** where the planet's centre sits in the image, or the image's rotation (camera twist). Those come from the camera-pointing C-kernels.

### SPICE kernels: NAIF

- **Kernel tree:** https://naif.jpl.nasa.gov/pub/naif/VOYAGER/kernels/ lists `ck/ fk/ ik/ lsk/ pck/ sclk/ spk/`.
- **Folder listings:** the `ck/`, `sclk/` and `fk/` listings returned the NAIF site page instead of a file list to curl, so **I could not see the C-kernel file names. I did not guess them.** This is not a refused download.
- **NAIF "Rules Regarding Use of SPICE":** no licence restriction on data use. It says "Acknowledgement in your publications, tools and findings of use of SPICE or NAIF/PDS resources … is encouraged". Redistribution of the unmodified Toolkit needs clearance, but no toolkit would be redistributed.
- **No SPICE toolkit is installed** (and nothing may be installed). Reading C-kernels would mean a hand-written DAF reader plus Voyager clock conversion in Python.

### Frames covering the south

**Counts:** 4,812 Uranus frames whose field reaches south of 60°S. Of those, **1,331 are at 64 to 200 km/px**, so the whole disc fits the 800-pixel raw frame:

| Filter | Frames |
|---|---|
| clear | 492 |
| green | 212 |
| blue | 157 |
| violet | 153 |
| orange | 125 |
| UV | 109 |
| CH4 | 83 |

The sub-observer latitude in that set goes down to 72.7°S.

**Best colour set, 24 Jan 1986, all within about 30 minutes, about 66 km/px, sub-observer about 66.7°S, covering about 90°S to 7°N:**

| Filter | Frame |
|---|---|
| orange | C2682635 |
| green | C2682623 and C2682653 |
| blue | C2682647 |
| violet | C2682617 |

At 66 km/px the disc (about 775 px) is clipped at two edges of the 1000-pixel GEOMED frame, but the limb is clear along the top and right. Lower-resolution sets (100 to 150 km/px) show the whole disc.

The look is very bland. The usable features are only the south-polar brightening and faint bands, as expected.

### Photojournal (fallback only)

NASA's processed Voyager Uranus images carry "Credit: NASA/JPL" lines. They are colour composites, not navigated frames.

### Webb and Hubble

- **Uranus south:** none found. Webb's 2023 images show the north polar cap; the south pole is on the dark side in winter.
- **Neptune far north:** no real imagery found. Webb's 2022 release says the north pole is "just out of view", with a hint of brightness at the edge. Hubble and Keck have imaged clouds, but not the far north.
- **Voyager 2 at Neptune** (Rings node `VGISS_8999_neptune_summary.tab`, downloaded): no frame's field reaches north of **61.3°N**. The sub-solar latitude was 23.2°S, so everything north of about 67°N was in polar night.
- **Conclusion:** no real imagery of Neptune's far north exists in these sources, so the estimate rule stands.
  - Voyager could add real data from 57 to about 61°N, but only if Max approves the VGISS_8xxx Neptune volumes under the same licence question.
  - That is not planned.

**Search results used:** [Webb's Neptune rings release](https://science.nasa.gov/missions/webb/new-webb-image-captures-clearest-view-of-neptunes-rings-in-decades/), [ESA's version](https://www.esa.int/Science_Exploration/Space_Science/Webb/New_Webb_image_captures_clearest_view_of_Neptune_s_rings_in_decades), [Webb Uranus release](https://science.nasa.gov/missions/webb/nasas-webb-scores-another-ringed-world-with-new-image-of-uranus/), [ESA Webb Uranus](https://www.esa.int/Science_Exploration/Space_Science/Webb/Webb_scores_another_ringed_world_with_new_image_of_Uranus).

## Can the frames be navigated?

**Yes, with one choice for Max.**

**Plan A (recommended, within the cap).** Each frame is navigated from:
- **The Rings node's SPICE-derived values:** the sub-observer latitude and longitude, the centre distance, and the sub-solar latitude and longitude.
- **The image itself:**
  - the limb is fitted for the disc's centre and radius;
  - the twist is found by matching the direction of the brightest limb to the Sun's direction projected from the SPICE sub-solar point.

Then each GEOMED pixel is mapped to latitude and longitude by an orthographic or perspective projection, and the frames are mosaicked by filter into colour.

The geometry is from SPICE, as computed by the Rings node, but the pixel centre and twist are measured from each image. **This bends E4's "from the SPICE geometry, not by hand"** (nothing is placed by hand, but not all of it comes from SPICE). The E4 pole check and its 30° control still apply.

**Plan B (strict SPICE).** Read NAIF's Voyager C-kernel and clock kernel in Python to get the camera pointing. I could not list the kernel files with curl. **Max would need to give the exact kernel URLs or download them.** A DAF and clock reader is likely over the 40-minute mosaic cap.

**Plan C (the brief's fallback).** Mosaic NASA's processed Photojournal Voyager images, credited "NASA/JPL". They are not navigated by SPICE.

## Time estimate

- **Uranus mosaic, plan A:** about 35 minutes (cap 40): limb fit, twist, projection, 4 colour frames, join to OPAL, coverage, pole check and control, one join measurement.
- **Neptune estimate:** about 10 minutes (cap 15).
- **Final run:** about 15 minutes.

## Max decides

1. **Licence:** may the VGISS Uranus volumes (citation requested, no licence statement) be shipped, as with the ring profiles?
2. **Navigation:** plan A, B or C.

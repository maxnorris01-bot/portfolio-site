# SatPOV v2 PR 5: imagery needed (Step A stopped, 2026-11-28)

**Why I stopped.** The Moon's files on NASA SVS could not be downloaded from this workspace. The page https://svs.gsfc.nasa.gov/4720 loads (HTTP 200), but both file downloads were cut off by the network (curl exit 56, "connection reset"), twice for the 4k TIFF and once for the 2k JPEG. As the brief says, I did not retry with other tools and stopped here. No rules, code or textures are committed.

**Please download by hand into `~/Desktop/Projects/satpov-v2-textures/`** (I only read from there) and save each file under the exact name in the last column.

The other seven files downloaded fine with curl from the agency hosts below. They are in my session scratchpad, which is not durable. Please download them too, so the folder is complete when I resume; otherwise tell me to re-download them myself.

| Body | Source page (licence or credit as read there) | File to download | Save as |
|---|---|---|---|
| **Moon (failed here)** | https://svs.gsfc.nasa.gov/4720 ("Please give credit for this item to: NASA's Scientific Visualization Studio") | https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_16bit_srgb_4k.tif (about 59 MB, centred on 0 degrees longitude). If that is too large: https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_2k.jpg | `moon_lroc_color_16bit_srgb_4k.tif` (or `moon_lroc_color_2k.jpg`) |
| Mars | https://astrogeology.usgs.gov/search/map/mars_viking_global_color_mosaic_925m ("Access Constraints public domain"; "Use Constraints None"; simple cylindrical, longitude −180 to 180, positive east) | https://planetarymaps.usgs.gov/mosaic/Mars_Viking_ClrMosaic_global_925m.tif (798 MB, 23059 × 11530) | `mars_viking_925m.tif` |
| Mercury | https://astrogeology.usgs.gov/search/map/mercury_messenger_mdis_global_color_mosaic_665m ("public domain"; "Please cite authors"; equirectangular, −180 to 180, positive east) | https://planetarymaps.usgs.gov/mosaic/Mercury_MESSENGER_ClrMosaic_global_665m_v3.tif (798 MB, 23054 × 11527) | `mercury_messenger_665m.tif` |
| Venus (west half) | https://science.nasa.gov/photojournal/venus-simple-cylindrical-map-of-surface-western-half/ (PIA00255, "Credits: NASA/JPL", Magellan radar) | https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia00/pia00255/PIA00255.tif (22 MB, 6519 × 6258) | `venus_PIA00255.tif` |
| Venus (east half) | https://science.nasa.gov/photojournal/venus-simple-cylindrical-map-of-surface-eastern-half/ (PIA00256, "Credits: NASA/JPL") | https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia00/pia00256/PIA00256.tif (24 MB, 6519 × 6258) | `venus_PIA00256.tif` |
| Jupiter | https://archive.stsci.edu/hlsp/opal/opal-jupiter-cycle-32 (MAST: "These HLSP data products are licensed for use under CC BY 4.0") | https://archive.stsci.edu/missions/hlsp/opal/cycle32/jupiter/hlsp_opal_hst_wfc3-uvis_jupiter-2025a_f395n-f502n-f631n_v1_globalmap.tif (19 MB, 3600 × 1800) | `jupiter_opal_2025a.tif` |
| Saturn | https://archive.stsci.edu/hlsp/opal/opal-saturn-cycle-33 (CC BY 4.0, as above) | https://archive.stsci.edu/missions/hlsp/opal/cycle33/saturn/hlsp_opal_hst_wfc3-uvis_saturn-2026a_f395n-f502n-f631n_v1_globalmap.tif (4.9 MB, 1800 × 900) | `saturn_opal_2026a.tif` |
| Uranus | https://archive.stsci.edu/hlsp/opal/opal-uranus-cycle-34 (CC BY 4.0, as above) | https://archive.stsci.edu/missions/hlsp/opal/cycle34/uranus/hlsp_opal_hst_wfc3-uvis_uranus-2026a_f657n-f547m-f467m_v1_globalmap.tif (0.8 MB, 721 × 361) | `uranus_opal_2026a.tif` |
| Neptune | https://archive.stsci.edu/hlsp/opal/opal-neptune-cycle-33 (CC BY 4.0, as above) | https://archive.stsci.edu/missions/hlsp/opal/cycle33/neptune/hlsp_opal_hst_wfc3-uvis_neptune-2026a_f467m-f547m-f657n_v1_globalmap.tif (0.8 MB, 721 × 361) | `neptune_opal_2026a.tif` |

## Notes for the next step (not decisions)

- **Venus:** each Photojournal half is 6519 × 6258, close to square, so the files may include borders or labels. I will inspect and crop before joining the halves. The JPL texture page https://maps.jpl.nasa.gov/tmaps/venus.html has no licence statement (only "Owner JPL/Caltech"), so under I1 I would not use it.
- **OPAL:** all four giants have three-filter colour composites (the files above). For the giants' credit, the OPAL pages ask publications to acknowledge "the NASA/ESA HST Space Telescope, associated with OPAL program (PI: Simon, GO13937)".
- **Uranus and Neptune** maps are low resolution (721 × 361, about 0.5 degrees per pixel). No larger colour composite is listed for these cycles.
- **Image tools:** none of ImageMagick, vips, Pillow or sharp is installed. macOS's built-in `sips` reads these TIFFs (it reported every size above) and can scale and convert to JPEG. I plan to use it; no package install needed.

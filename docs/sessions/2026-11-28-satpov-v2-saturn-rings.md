# 2026-11-28 SatPOV v2 PR 5c: Saturn's rings from real Cassini data

## Time

- **Start:** 21:57:28. Branch `feat/satpov-v2-saturn-rings` at `f25928d`, clean tree, confirmed.
- **Baseline tests (start):** 936 pass, 0 fail, 16 skipped.
- **Step A (sources):** 21:57:28 to 21:59. **Stopped for Max: the optical-depth source has no licence statement** (R1). No rules or code written yet.

## Step A findings

**Colour: PIA11142 "A Full Sweep of Saturn's Rings". Usable.**
- **Page:** https://science.nasa.gov/photojournal/a-full-sweep-of-saturns-rings/ (from photojournal.jpl.nasa.gov/catalog/PIA11142).
- **Credit:** "Credits: NASA/JPL/Space Science Institute".
- **File:** https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia11/pia11142/PIA11142.tif, downloaded, 52,348,165 bytes, 12126 × 1439.
- **Labelled figure:** https://assets.science.nasa.gov/dynamicimage/assets/science/psd/photojournal/pia/pia11/pia11142/figures/PIA11142_fig1.jpg, downloaded, 1280 × 162.
- **Content, per the page:** a natural-colour mosaic "taken from 10 degrees below the illuminated side of the rings", 26 Nov 2008. Radial scale "about 7 kilometers … per pixel". It spans "approximately 65,700 kilometers".
- **Unlit side, per the page:** "when viewing the unlit side of the B ring, the A and C rings appear brighter".

**Radii: NASA NSSDCA "Saturnian Rings Fact Sheet". Usable as quoted facts.**
- **Page:** https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html (last updated 19 April 2022).
- **Radii (km):**

  | Feature | Radius |
  |---|---|
  | C inner edge | 74,658 |
  | Maxwell gap | 87,491 |
  | C outer / B inner | 91,975 |
  | B outer edge | 117,507 |
  | A inner edge | 122,340 (so the Cassini Division is 117,507 to 122,340) |
  | Encke gap | 133,410 |
  | Keeler gap | 136,487 |
  | A outer edge | 136,780 |
  | F ring | 139,826 |
  | Saturn equator | 60,268 |

- **The page's note:** gaps narrower than 1000 km "are listed by inner edge radius".
- **The same page also lists optical depths:** C 0.05 to 0.35; B 0.4 to 2.5; Cassini Division 0 to 0.1; A 0.4 to 1.0; F 0.1.

**Alpha: measured optical depth. BLOCKED on licence (R1).**
- **PDS Rings node, Cassini RSS ring occultation profiles CORSS_8001** (https://pds-rings.seti.org/cassini/rss/, volume https://pds-rings.seti.org/holdings/volumes/CORSS_8xxx/CORSS_8001/).
  - **What it has:** measured optical-depth profiles. Its `aareadme.txt` has only "CITING THIS DATA SET: … Marouf, E., CASSINI ORBITER SATURN RSS RING RADIO OCCULTATIONS 2.0, CO-SR-RSS-4/5-OCC-V2.0, NASA Planetary Data System, 2018."
  - **Licence:** none found. Neither the node pages nor the volume state one.
  - **Footer links:** the PDS footer's "Privacy / Copyright" link (https://www.nasa.gov/about/highlights/HP_Privacy.html) redirects to https://www.nasa.gov/privacy/, which has no copyright statement. Its "Image Policy" link (https://www.jpl.nasa.gov/imagepolicy) **returned 403 to curl**; not retried with other tools.
  - **Precedent:** the same situation as the Cassini PDS map Max ruled out in PR 5b ("no licence").
  - **Not downloaded.**
- **PIA07873 and PIA07872** (https://science.nasa.gov/photojournal/radio-occultation-unraveling-saturns-rings/, …/small-particles-in-saturns-rings/).
  - **Credit:** "Credits: NASA/JPL", so the credit is clear.
  - **Content:** simulated images "constructed from the measured optical depth profiles", where "Color is used to represent information about ring particle sizes". PIA07873 also has "saturated broad white band" in the B ring.
  - **Problem:** the image values are not optical depth and the mapping is not published. Alpha from them would be a guess, which R3 forbids.
- Step A continued after Max's decision: 22:00:20 to 22:03 (CORSS_8001 Rev 7 TAU file downloaded; PIA11142 arcs and foreshortening measured)
- Step 0 (rules): to 22:03:37
- Step 1 (ring build, product code, gate, control, checkpoint): 22:03:37 to 22:07:04. The control FAILS R2 as required, so step 2 follows.

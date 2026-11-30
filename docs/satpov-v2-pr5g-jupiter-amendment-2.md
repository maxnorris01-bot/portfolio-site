# SatPOV v2 PR 5g, Jupiter amendment 2 (the last): exclude the dimmest twilight, label the gap (locked)

**Made after seeing results.** Max's decision after checkpoint 2. Jupiter amendment 2 of 2; no more Jupiter amendments. Not edited after its commit.

**What was seen:** amendment 1 weakened the north-pole twilight band but did not remove it. Its gain cap of 2 cannot restore pixels darker than half their map's plateau.

**The cut:** in each north map, a pixel nearer its night side than D px is not real.
- **The rule for D:** the start of the first 5 px bin whose median luma (75 to 90 N) reaches 50% of that map's plateau. These are exactly the pixels the gain cap could not restore.
- **Measured from amendment 1's profiles:**

| Map | D |
|---|---|
| PJ24 | 10 px |
| PJ34 | 15 px |
| PJ35 | 10 px |

- **Kept from amendment 1:** the correction and the weighting.

**The gap:**
- **Size:** about 18,872 pixels, **0.518% of the 66 to 90 N cap**, at 81.5 to 88.8 N (measured before this lock).
- **Fill:** by build.mjs's existing rule (column runs interpolated between the real pixels above and below; runs touching the top edge take the nearest real ring's mean).
- **Record:** listed in `sources/jupiter-mask.json`, and said in the credit as not imaged.

**Credit:** drop "polar caps filled in"; carry the five perijove dates verified from the NAIF orbit; say which pixels are not imaged.

**Ship rule (Max):** E13 ships as a labelled exception if Max's look approves. If the north band is still visible, or G5 still fails in the north, Jupiter keeps PR 5's texture and is recorded as decided.

**Also (Max):** prove or disprove that PR 5b's cap-grid anomaly (178 of 175,208 wrong near the poles) is sampling, with a control. Otherwise list it as unverified.

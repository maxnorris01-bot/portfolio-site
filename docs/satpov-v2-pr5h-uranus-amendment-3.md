# SatPOV v2 PR 5h, Uranus amendment 3 (the last): diagnosis, and colour and tone matched to OPAL (locked)

**Max's decision after checkpoint 3:** "uranus looks half faked still. the gap fill could be better". He saw a flat, tinted south next to the 2026 north, and a dark vertical band left of centre.

This is the last Uranus amendment. If the rebuild fails a gate or looks worse, the checkpoint 3 `uranus.jpg` stays. Not edited after its commit.

## U1 diagnosis

Shipping branch, the landing view on 2026-11-29: `~/Desktop/Projects/satpov-v2-pr5h-shots/u1/uranus-cp3-landing-1280.png`; crop `uranus-cp3-landing-band-crop.png`.

**Render brightness across the band** (luma every 6 px from x = 600 to 780) falls smoothly to the terminator, then sits on a flat ambient floor:

| Row | Profile |
|---|---|
| y = 330 | 142 → 74, then 74 to 72 |
| y = 450 | 160 → 75, then 74 to 73 |
| y = 260 | 129 → 74, then 71 to 73 |

**The dark band is shading:** where the lit side meets the renderer's ambient floor. It is not in the texture.

**Texture checks (shipped checkpoint 3 `uranus.jpg`):**
- **Row means are smooth across the 4 N join:** luma 205.2 at 4 N, 204.2 at 3 N, 203.8 at 2 N; then a smooth rise toward the south pole, 203.4 at −1 to 219.4 at −87.5. No step, and no limb darkening left in.
- **No longitude seam or frame edge:** the largest step between adjacent column means is 0.70 (rows 180 to 220), 0.39 (220 to 280) and 0.52 (280 to 340) luma.

**Max's main point stands: the south is one tint per brightness.** Its colour per luma is constant, while OPAL's north varies with brightness: red 137 at 4 N to 184 at 40 N, green and blue nearly flat.

## Change (U2)

1. **Composite north of 4 N as well:** the same frames, gains and weights.
2. **Fit (per channel, on band means):**
   - over the overlap 30.0 to 4.5 N (rows 120 to 171) where OPAL is real and Hubble covered, the 2.5° latitude bands give mean OPAL colour C_c and mean Hubble brightness V;
   - fit C_c = a_c + b_c × V by least squares;
   - **constant in longitude and in latitude:** a single fit, because the bands show no evidence that the relation itself changes with latitude. Band means are used because the 2006 and 2026 features do not line up pixel by pixel.
3. **Mapping:** every Hubble pixel south of 4 N becomes RGB_c = a_c + b_c × V, so colour follows brightness as in the real north. Real Hubble detail stays; nothing is invented.
4. **Unchanged:**
   - the 3° blend from OPAL at 4 N (rows 172 to 177);
   - frame weights: μ² with the limb fade (amendment 1), already smooth;
   - 100% coverage, 0 filled pixels.

## Checks (U3)

All as at checkpoint 3, with E5 and seam values reported **before and after JPEG encoding**. The two seam exceptions stand as granted; this rebuild must not exceed them.

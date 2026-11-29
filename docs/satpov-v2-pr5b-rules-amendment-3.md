# SatPOV v2 PR 5b rules: amendment 3, the Moon's brightness (locked)

**Made after seeing results** (Max's look at the shipped Moon, judged too dark). The locked rules and amendments 1 and 2 are unchanged. This file is not edited after its commit.

## Max's decisions (2026-11-28)

1. **The Moon gets a brightness stretch:** one monotonic curve for every pixel, levels then gamma, as NASA's SVS Moon kit adjusts the same LROC data for human vision.
   - **Targets:** median luminance at least 90 of 255, with at most 0.5% of pixels clipped at 255.
   - **Credit line:** "greyscale, brightness adjusted".
   - **J3:** this is processing of real data, not a fill, so J3 still holds (0% filled).
   - **Checks:** Tycho must stay at 0° with NCC above 0.30 on the real texture, and the 30° control must still fail.
2. **Not touched:** Saturn's band seam, Jupiter (PR 5's texture), and the Uranus, Neptune and Saturn-cap labelled fills.
3. **Scope of this third iteration (approved by Max):**
   - rebuild only the Moon texture;
   - run ONLY the imagery gate (real, plus its shifted-texture control);
   - one typecheck and one lint run;
   - one new Moon screenshot at 1280 px;
   - no other gates and no test suite.

## The curve (chosen from the pre-JPEG 4096 × 2048 area-sampled image, before any build)

Measured before the stretch:
- **Median luma:** 64.
- **Percentiles:** 99.5th 202, 99.6th 208, 99.9th 230.

**out = round(255 × min(1, in / 209)^(1 / 1.4))**
- **Black point 0, white point 209:** the 99.6th percentile + 1.
- **Gamma 1.4:** the exponent is 1/1.4.
- **Predicted:** median 109.5 and 0.39% clipped (inputs at 209 or more).
- **Measured after the JPEG encode:** median and clipped share reported on the shipped file. Pass: median at least 90 and at most 0.5% at 255.

**The Tycho template** stays as committed: cut from the original TIFF, unstretched. NCC is insensitive to brightness and contrast scaling, though not exactly to gamma.

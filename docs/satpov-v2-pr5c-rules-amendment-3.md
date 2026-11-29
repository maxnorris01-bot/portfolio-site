# SatPOV v2 PR 5c rules: amendment 3, the unlit-side rule, the Safari Saturn button and the shimmer control (locked)

**Made after seeing results** (step 2's report and Max's look at the real page, which he approved). This is iteration 2, approved by Max. The locked rules and amendments 1 and 2 are unchanged; this file is not edited after its commit. R2's results stay as reported (accepted by Max as measurement limits).

## 1. R5: a new unlit-side rule

**The old rule** (0.4 × lit colour × exp(−τ_n)) failed on the render: unlit A 30.9, B 15.5, **C 6.2**. It scales with the lit colour, which is dark for the C ring, and the C ring's small alpha darkens it again.

**New rule (mine, from transmitted light):**
- **Single scattering:** the unlit face is lit by sunlight scattered through the layer. In single scattering, that brightness grows with the optical depth while the layer is thin and falls off once it is opaque. The simple form used is **f(τ_s) = 2e · τ_s · exp(−2 τ_s)**, with τ_s = τ_n / μ the slant optical depth. It peaks at 1 at τ_s = 0.5.
- **Typical values:** about 0.45 for the C ring (τ ≈ 0.1); 0.7 to 1 for the A ring (τ ≈ 0.5 to 1); under 0.05 for the dense B ring (τ ≥ 3).
- **Colour:** the brightness no longer follows the lit colour's brightness. The colour keeps the lit hue at a fixed luminance, hue = lit colour / its luminance.
- **Formula:** the unlit composite luminance over black is **L = 0.25 · max(f, 0.02)**, in linear light. The 0.02 floor keeps every ring faintly visible. The shader outputs colour = 0.25 · max(f, 0.02) · hue / α, clamped to 1, with the same α as the lit face. Its composite colour × α is therefore that luminance wherever the clamp does not bind.
- **R5 check (unchanged):** on the unlit face, the render's medians must satisfy C ring (80,000 to 90,000 km) > B ring (100,000 to 110,000 km) < A ring (124,000 to 132,000 km), and unlit B < lit B.
- **Lit face:** its code is unchanged and checked by its numbers (lit B 193.3 and R3's transmissions as before).

## 2. A Saturn button in the Safari fps harness

`imagery.html?mode=fps` gets a **"Saturn (landing, rings) 10 s"** button, styled like the Solar view and Jupiter buttons.
- **What it does:** it focuses Saturn, waits for the landing and for the ring texture (the credit shows "Rings:"), then records 10 s while turning 0.2° per frame, as the Jupiter button does.
- **It reports:** the median and 5th-percentile fps.
- **Pass:** median at least 50 and 5th percentile at least 30, as before.

## 3. R4's shimmer measurement and its control

**Why the control was weak:** the ring texture depends only on radius, and the measurement moved the camera **in azimuth about Saturn's pole**. Under that motion the ring's projected image is unchanged, so its aliasing (with or without mipmaps) hardly changes from frame to frame. What changed was mostly the globe behind the ring, through its graticule and lighting. The nearest-filter control could not reach 2 ×: it read 4.57 against the real 3.21.

**Replacement:**
- **Motion:** the frames step the **ring opening by 0.02° per frame** (10 frames from the stated tilt) instead of the azimuth. This changes how radii project, so aliasing moves where it exists.
- **Mask:** ring pixels are counted only where the ring-hidden render is the clear background. Pixels over the globe are excluded.
- **Limit:** S ≤ 3 at both tilts, unchanged.
- **Control:** the same views with nearest filtering and no mipmaps must read at least 2 × the real low-tilt S. It now runs in the same gate run, so one run gives the ratio.
- **If the real low-tilt S still exceeds 3:** it is reported as a FAIL and left as it is, with what I would change.

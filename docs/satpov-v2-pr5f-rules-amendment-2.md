# SatPOV v2 PR 5f: amendment 2, the overlay check by hue (locked)

**Made after seeing results.** Amendment 2 of the 3 allowed. Amendment 1's overlay test (R ≥ 200, G ≤ 60, B ≥ 200) **failed to fail on its control**: it found 0 overlay pixels in the magenta diagnostic render. In a lit render the overlay is shaded to about (100 to 160, 0, 100 to 160), below the 200 thresholds. The check could not see an overlay in a render, so it is replaced. Amendment 1 is otherwise unchanged; this file is not edited after its commit.

**New overlay test (mine):** a pixel is overlay-coloured when **G < 0.6 × min(R, B), R ≥ 60, B ≥ 60, and |R − B| ≤ 0.3 × max(R, B)** (magenta hue at any brightness).

**Measured before this lock:**
- **The magenta pole render:** **450** such pixels (most common about (160, 0, 160), (140, 0, 140), (120, 0, 120)).
- **The plain north-pole render:** **0**.

**Pass:** 0 in the shipped `saturn.jpg` and in every PNG in `docs/shots-satpov-v2-pr5f/`. **Control:** the magenta render must FAIL.

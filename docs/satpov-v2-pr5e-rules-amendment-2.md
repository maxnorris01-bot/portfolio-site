# SatPOV v2 PR 5e rules: amendment 2, a grabbed view keeps its real distance (locked)

**Made after seeing the first run** (amendment 1's grab clamped the distance to the 2,500-radii focus limit: −97.9% at a 1.5 s grab, −99.9% at 0.3 s). These are Max's decisions (option 2), with the terms from the Project doc SatPOV_v2_PR5e_Rules.md. The locked rules and amendment 1 are unchanged; this file is not edited after its commit. **One labelled fix iteration; the first run stays in the report.**

1. **D2 addition.** A grab keeps the camera's real distance from the body, even beyond the focus limit. The focus becomes (body, real distance, azimuth, elevation) with no clamp on the grab.
2. **D3 restated.** The pose just after the grab equals the pose just before it: distance within 1%, direction within 0.5 degree, at grabs at 0.3 s, 1.5 s and in the last second of the flight. From then on the view turns 0.005 rad per pixel of travel since the grab, within 1% (touch measured from the first move after the grab, touch slop noted).
3. **D9 Zoom beyond the limit.** While a grabbed view sits beyond the focus distance limit, the wheel and pinch may only bring the distance down toward the limit smoothly (no snap). Zooming out is stopped at the current distance. Once inside the limit the normal clamp applies again. Check with a wheel step and a pinch from a grabbed distance beyond 2,500 radii: the distance changes by at most the step's proportion, never a jump to the limit.
4. **D10.** From a grabbed view beyond the limit, Back and Reset still go back to the solar view without errors (harness check).
5. **D11.** The grabbed view renders with 0 errors and the planet visible at the grabbed distance; the orbit turns around the planet. One screenshot is allowed within the 2-screenshot cap.
6. **D5 again.** The D5 checks are repeated after the change. The control (the unfixed copy of mount.ts fails the flight-drag test) and the "not grabbed" list (flights out, and to or from Earth) stay as in amendment 1. Every existing line touched is listed again.
7. **Caps.** The same 30-minute cap (time already used counts).

## Definitions for this amendment (mine)

**Orbit far out:** an orbit drag on a focus beyond 2,500 radii keeps its distance. The elevation is limited as before.

**Zoom far out:**
- **Wheel or pinch factor k < 1 (in):** the distance becomes dist × k while that stays above 2,500. Once dist × k is under the limit, the normal zoom clamp applies (dist × k is then between the zoom-in limit and 2,500, so there is no snap).
- **k ≥ 1 (out):** the distance stays where it is.

**D3 grab times:** 300, 1500 and 3500 ms of the 4000 ms flight.
- **Before:** the last read while still flying.
- **After:** the first read once grabbed.
- **Direction:** from the body, within 0.5°.
- **View direction:** the camera's direction of view, reported. The focus looks at the body's centre while the flight's target may not yet be there, so this can move.
- **Turn:** Δaz ÷ (0.005 × the pixels moved after the grab move) within 1%.

**D9:**
- **Setup:** grab at 1500 ms (beyond 2,500 radii).
- **Wheel:** a deltaY −100 step (k = e^−0.1 = 0.905) must give a ratio of 0.905 ± 1%. A +100 step (out) must leave dist unchanged.
- **Pinch:** a two-finger spread from 100 to 200 px must give a ratio of 0.5 ± 5% (the pinch ratio from step points). It must never reach 2,500 when starting above about 5,000.

**D10:** from the 1500 ms grab, the Back button lands in the solar view (focus null, not flying). Separately, Reset leaves the focus null. Both with 0 errors.

**D11:**
- **Setup:** from the 1500 ms grab, one frame drawn.
- **Planet visible:** the pixels within 4 px of Mars' projected centre include one at least 30 luma above the background (the marker).
- **Orbit turns around the planet:** after a 100 px drag, Mars' projected centre stays within 2 px of the view centre.
- **Screenshot:** one, of the grabbed view at 1280 × 720, scaled to 640.

# SatPOV v2 PR 5g, Jupiter amendment 1: twilight weighting and correction in the JunoCam north cap (locked)

**Made after seeing results.** Jupiter amendment 1 of the 2 allowed. Not edited after its commit.

**What was seen:**
- The PR 5f-style build (PR 5b's `jupiter.py` with PJ35 as a third north map) left **0 pixels without real data**. This is fewer than PR 5b's estimate of 168, whose method is not on record.
- The render looking down the north pole shows **a dark band across the pole**. It is where the maps' twilight strips meet: real pixels just inside each map's terminator, dimmed by low sunlight.
- The south cap shows no such band.

**Measured median luma (75 to 90 N) against distance from each map's night side**, in px (10 px = 1°):

| Map | 0–5 px | Levels off at |
|---|---|---|
| PJ24 | 34 | about 90 by 45 px |
| PJ34 | 31 | 88 to 97 at 60 to 80 px |
| PJ35 | 34 | about 100 by 30 px |

**Why the twilight is not simply excluded:** requiring 20 px (2°) from the night side leaves 2.2% of the 66 to 90 N cap without real data, and 40 px leaves 8.6%. That is far more than a labelled 168-pixel mask.

**The change, in `jupiter.py --twilight`, north maps only:**
- **Distance:** to the nearest unlit pixel (luma ≤ 25) in the map, by a two-pass city-block transform.
- **Correction:** each map's pixels within 50 px of its night side are multiplied by `plateau / profile(d)`, with the gain clamped to between 1 and 2.
  - `profile(d)` is that map's median luma at distance d over 75 to 90 N (5 px bins, linear between bin centres).
  - `plateau` is its median luma at 50 to 80 px.
  - This is a photometric correction of real pixels, like H4's limb-darkening correction. It is not a fill.
- **Weight:** a map's weight is multiplied by `smoothstep(min(1, d / 50))`, so a map out of twilight takes over where one exists.
- **Unchanged:** the data mask (80% of 7 × 7 lit), the gains to OPAL, the join and the south cap.

**Checks unchanged:** G2 to G5 as in PR 5f; E13 may still need Max's labelled exception after his look.

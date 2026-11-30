# SatPOV v2 PR 5g, Neptune amendment 2 (the last): drop the low-sun edge, wider blend into the estimate (locked)

**Made after seeing results.** Neptune amendment 2 of 2. If Neptune still fails, it keeps PR 5d's labelled estimate and is recorded as decided. Not edited after its commit.

## Amendment 1 run

| Measure | Result |
|---|---|
| Triplets | All 6 used: pole checks −89.12 to −90.0; +30° controls about −63 (fail, as required) |
| Voyager boundary | 33.5 to 45.5 N by longitude |
| Voyager pixels north of 30 N | 16,404 |
| Estimate | 70,116 px |
| E5 | 4.81 against 4.92, PASS |
| E13 on the shipped JPEG | (a) 15 against 15, PASS; **(b) 32 against T = 19, FAIL, 603 outliers** in rows 107 to 121 (36.5 to 29.5 N) |
| E7 | 0 |

**Seen in the map:**
- the Voyager band ends in scalloped arches (each frame reaches furthest north at its own central longitude);
- a bright line along the arches: the low-sun edge brightening seen on Uranus.

## Changes
1. **Voyager pixels:** incidence and emission both **under 70°** (was 75°). This is Uranus amendment 2's fix for the brightened edge.
2. **Blend into the estimate:** over **6° (12 rows)** below the boundary instead of 3°.

**Unchanged:** the rotation, the pole check, the gains, the 29 to 31.5 N blend to OPAL, E5 and E13.

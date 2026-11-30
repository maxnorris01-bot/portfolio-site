# SatPOV v2 PR 5g, Uranus amendment 2 (the last): drop the low-sun edge, smooth the gap, clean E13 reference (locked)

**Made after seeing results.** Uranus amendment 2 of 2. If Uranus south still fails, it stops and is recorded as decided (Max). Not edited after its commit.

## First run (amendment 1)

| Measure | Result |
|---|---|
| Pairs used | C2654725 / C2654707 only. Their pole check lands at −89.62 (PASS), and the +30° control at −81.44 (fails, as required). |
| Pairs not used | C2651855 / C2651837: pole at −88.8, FAIL. The wide-angle pair: green fit on the ±20° search edge, outside ±11.3°. |
| Coverage | 70.42% of the area south of 4 N |
| Gap | 26,697 px |
| E5 | 1.12 against 5.49, PASS |
| E13 on the shipped JPEG | **(a) 25 against 17, FAIL**; (b) 108 against T = 116 (0 outliers) |
| E7 | 0 |

**Seen in the map:**
- a bright cyan streak along Voyager's northern edge, where low-sun pixels are over-brightened by the Minnaert correction;
- vertical stripes in the gap, from each column interpolating to its own noisy first Voyager pixel.
- The single-frame E13 reference (T = 116) contains the same edge artefact it should police.

## Changes

1. **Usable Voyager pixels:** incidence and emission both **under 70°** (was 80°).
2. **Gap boundary:**
   - Per column, the first Voyager row is replaced by the largest (southernmost) first row within ±15 columns, then a ±15 column running mean, rounded down to a row. Voyager pixels north of this boundary are not used.
   - The interpolation's bottom value is the mean Voyager colour of the 6 rows below the boundary, averaged over ±10 columns.
   - Still labelled "filled in, not imaged" in the mask.
3. **E13 references:** from each used frame alone over its pixels with incidence and emission **under 60°**, so they are clear of the edge they police.

**Unchanged:** the rotation and pole check, the anchor, the tint, E5's definition, and the measurement on the shipped texture.

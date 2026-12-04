# SatPOV v2 PR 5h, Jupiter amendment 1 (of 2): taper each map's weight at the edge of its coverage (locked)

**Made after seeing results.** Not edited after its commit.

## First run (`jupiter_v3.py`)

**North maps whose grids verified:** PJ54, PJ62, PJ65, PJ66 and PJ67. Their axis lines are within 3 px of the centre and every tick within 3 px of 1350 ± 300k.

**Maps that failed the grid check (not used):**
- PJ53: tick off by 3.5 px.
- PJ68: one spurious tick 149 px off.
- PJ45, 49, 50, 52, 57 and 64: no axis found.

**South:** PJ21 and PJ17.

**0 pixels without real data.**

| Check | Result |
|---|---|
| E5 | north 2.96, south 17.55, against 18.18, PASS |
| Block check, north (rows 0 to 285) | vertical run 16 against 52, seam 3.36 against 3.72, PASS |
| Block check, south (rows 1514 to 1799) | vertical run 32 against 52, **seam 3.85 against 3.72, FAIL** (row 1693, −79.35°) |

**Seen:** faint curved edges in the north cap where one map's coverage hands over to another.

## Change

Each map's weight is multiplied by **s⁴**, where s is the share of real pixels in a 41 × 41 px neighbourhood of the sampled map pixel (about 1.4° at 30 px/deg). A map then fades out toward the edge of its own coverage instead of stopping, so hand-overs between maps blend.

**Unchanged:**
- the grid check;
- the twilight cut (60 px) and its weight ramp;
- the gains, the 62 to 66 fade, and bilinear sampling;
- E5 and the block check.

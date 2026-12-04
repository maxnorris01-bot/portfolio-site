# SatPOV v2 PR 5h, Uranus amendment 1 (of 2): fade each Hubble frame toward its limb (locked)

**Made after seeing results.** Not edited after its commit.

## First run (`uranus_hst.py`)

**Frames kept: 9 of 13:**
- 1997: four WFPC2/PC F547M frames;
- 2001: two;
- 2003: one ACS/HRC F550M;
- 2006: two ACS/HRC F550M.

**Frames dropped:**
- j9q301 and j9q308: limb fit failed.
- j9q306 and j9q310: scale check 1.17 and 1.12 against SPICE.

**Fits and geometry:**
- Limb RMS 0.32 to 0.76 px; scale check 0.997 to 1.006.
- The zonal pole check is flat (score spread 10 to 46% over ±20°, never discriminating): reported as uninformative. Orientation is the WCS's.

| Check | Result |
|---|---|
| Coverage south of 4 N | 100% |
| E5 | 1.16 against 5.49, PASS |
| Block check (rows 166 to 360 against the OPAL rows 120 to 165) | **vertical run 12 against 8, FAIL**; seam 0.73 against 1.01 |

**Seen:** curved arcs where each frame's coverage ends, and a brighter wedge.

## Change

A frame's weight becomes μ² × smoothstep((μ − cos 75°) / (cos 55° − cos 75°)), where μ is the emission cosine. A frame now fades from full weight at 55° emission to zero at 75°, instead of stopping at 75°.

**Unchanged:** the frames, the geometry, the photometry and gains, the tint, the blend from OPAL, and the checks.

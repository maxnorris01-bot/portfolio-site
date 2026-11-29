# SatPOV v2 PR 5f: amendment 1, Saturn's OPAL 2018a north cap ships as a labelled E13 exception (locked)

**Made after seeing results** (the PR 5f build and the evidence renders). Max's decision, 2026-11-29, after looking at the plain renders. Amendment 1 of the 3 allowed. The brief's rules are unchanged except for this exception; this file is not edited after its commit. **Jupiter is unchanged** (PR 5's texture; no Jupiter work).

## The exception

Saturn's north cap, **70.6 to 90 N**, comes from Hubble OPAL 2018a (6 Jun 2018, rotation 1; CC BY 4.0, OPAL collection page). It is scaled per channel to 2026a over the 3° band below the cap (rows 98 to 112; gains 0.703, 0.780, 0.851), with a 3° blend. It **ships although E13 fails.**
- **E13's definition is not changed.**
- **No outlier patch is retouched, inpainted or smoothed;** that would be a fill.

**E13 on the shipped texture** (`e13.py --ref-rows 320 355`, the clean band 26.0 to 19.0 N, T = 10):

| Measure | Result | Reference |
|---|---|---|
| (a) row to row | **13** | 6 |
| (b) from the row median | **41** | 10 |
| Outlier pixels | **1,531** | — |

**E5:** 3.21 against the reference 7.57, PASS.

**Where the outliers are** (rows at 5 px per degree; region = cap rows 0 to 97 plus 6 join rows):

| Latitude | Rows | Data | Outliers | Largest deviation |
|---|---|---|---|---|
| 90 to 72.4 N (inside the cap) | 0 to 87 | 2018a | **0** | — |
| 72.4 to 70.6 N (cap edge) | 88 to 97 | 2018a, scaled | **493** | 26 |
| 70.6 to 69.6 N | 98 to 102 | blend into 2026a | **872** | 41 |
| 69.4 N | 103 | 2026a | **166** | — |

**The outlier map** (recorded in words; the diagnostic overlay image is not part of the PR):
- **Shape:** a handful of compact, elongated patches along 69 to 72 N.
- **Columns:** about 33 to 150, around 500 to 560, 1400 to 1460, 1630 to 1680, and 1720 to 1780 of 1800 (each column is 0.2° of longitude).
- **No stripes and no seam line.**

**Why no clean join exists.** At the same threshold (T = 10):
- **2018a:** has outliers of its own at its southern edge (72.4 to 70.6 N; its row at 70 N reads 64) and down to 23 N.
- **2026a:** has outliers from the cap down to 34.6 N.

No join latitude north of about 23 N has clean data on both sides. Whether the patches are real features or Hubble edge artefacts is **not verified**. About two thirds (1,038) lie in the 2026a and blend rows at the edge of 2026a's own data.

## Overlay rule (new check, from Max: no pink or magenta)

**The colour:** the diagnostic overlay was pure magenta (255, 0, 255).

**The check:** `scripts/satpov-v2-gate/textures/no_overlay.py` decodes an image and counts overlay-coloured pixels (R ≥ 200, G ≤ 60, B ≥ 200, which allows for JPEG drift).
- **Pass:** 0 in the shipped `saturn.jpg` and in every PNG in `docs/shots-satpov-v2-pr5f/`.
- **Control:** one of the magenta renders must FAIL.

## Credit (G6)

The Saturn line drops "north polar cap filled in" and adds "6 Jun 2018 (north of 70.6° N)", keeping the 2026 and 2024 dates. Saturn is now 0% fill.

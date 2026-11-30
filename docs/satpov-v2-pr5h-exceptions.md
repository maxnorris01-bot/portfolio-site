# SatPOV v2 PR 5h: two labelled exceptions to the K5 seam check (Max's decision after checkpoint 2, locked)

Max granted these after seeing the checkpoint 2 renders, on condition there are no gaps (Jupiter 0 filled pixels, Uranus 100% coverage). The check's definition is unchanged. Not edited after its commit.

| Texture | Measured seam | Reference | Where | Why it is accepted |
|---|---|---|---|---|
| **Jupiter south cap** (JunoCam PJ17 and PJ21) | **3.86** | 3.72 (OPAL \|lat\| ≤ 30 band) | row 1693, −79.35° | A smooth, real brightness ring about 1° wide (row means rise about 7, then fall 3.9 in one row), inside the JunoCam data; not a hand-over between maps (the amendment 1 taper did not change it). Vertical run 32 against 52 passes. |
| **Uranus 4° N join** (OPAL to the Hubble archive) | **1.25** | 1.01 (OPAL rows 120 to 165) | rows 172 to 173, the first blend row | A 1.2-level green step where the 3° blend from OPAL into Hubble begins. E5 at the join passes (3.03 against 5.49); vertical run 7 against 8 passes. |

**All other K5 results must still pass**, and so must every other rule. Both textures ship with **0 filled pixels** (Jupiter) and **100% coverage south of 4 N** (Uranus).

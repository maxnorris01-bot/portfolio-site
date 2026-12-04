# SatPOV v2 PR 5h: two labelled exceptions to the K5 seam check (Max's decision after checkpoint 2, locked)

Max granted these after seeing the checkpoint 2 renders, on condition there are no gaps (Jupiter 0 filled pixels, Uranus 100% coverage). The check's definition is unchanged. Not edited after its commit.

| Texture | Measured seam | Reference | Where | Why it is accepted |
|---|---|---|---|---|
| **Jupiter south cap** (JunoCam PJ17 and PJ21) | **3.86** | 3.72 (OPAL \|lat\| ≤ 30 band) | row 1693, −79.35° | A smooth, real brightness ring about 1° wide (row means rise about 7, then fall 3.9 in one row), inside the JunoCam data; not a hand-over between maps (the amendment 1 taper did not change it). Vertical run 32 against 52 passes. |
| **Uranus 4° N join** (OPAL to the Hubble archive) | **1.25** | 1.01 (OPAL rows 120 to 165) | rows 172 to 173, the first blend row | A 1.2-level green step where the 3° blend from OPAL into Hubble begins. E5 at the join passes (3.03 against 5.49); vertical run 7 against 8 passes. |

**All other K5 results must still pass**, and so must every other rule. Both textures ship with **0 filled pixels** (Jupiter) and **100% coverage south of 4 N** (Uranus).

## Addendum: Uranus colour build (granted by Max after seeing results, 2026-12-03)

Three further labelled exceptions, for the colour texture built from Hubble blue, green and red filter frames (`docs/satpov-v2-pr5h-uranus-amendment-4.md`, addendum). They replace the earlier Uranus 4° N seam exception (1.25 against 1.01) for this texture.

| Exception | Granted at | Bound or reference |
|---|---|---|
| Red gain (red 2001) | **2.13** | 2.0 |
| Join colour, blue channel (max channel difference) | **4.90** | tolerance 4.0 |
| Seam at the 4° N join | **1.68 before JPEG, 2.99 after JPEG** | 1.01 and 2.4 |

No other rule is relaxed: coverage 100% and 0 filled, no pixel lacking a channel, mixing at most 2%, the green channel equal to today's, E5, the block check and its control, orientation, no blank pixels, hue overlay 0, credit box, lazy loading and the 404 case, tests, typecheck, lint, flags, and main chunk +0 B.

## Addendum 2: the blue join exception, 4.95 (granted by Max after seeing results, 2026-12-03)

| Exception | Pre-JPEG | Shipped (JPEG) | Granted at |
|---|---|---|---|
| Red gain (red 2001) | 2.129 | — | **2.13** (bound 2.0) |
| Join colour, blue channel, max channel difference | 4.90 | **4.95** | **4.95 on the shipped file** (tolerance 4.0) |
| Seam at the 4° N join | 1.68 | 2.99 | **1.68 before JPEG, 2.99 after** (references 1.01 and 2.4) |

This replaces the 4.90 recorded in the earlier addendum. No other rule is relaxed.

# SatPOV v2 PR 2 rules: amendment 2 to the V2 control (locked)

Made by Max on 2026-11-28, **after** seeing the checkpoint results (`docs/checkpoint-satpov-v2-pr2.md`). It amends V2 in `docs/satpov-v2-pr2-rules.md`, which stays unedited. This file is not edited after its commit.

**Why.** Amendment 1's close cells (camera 1.1 radii from Uranus and from Neptune) reached only **0.62 px** (Uranus) and **0.88 px** (Neptune) under the float32 sabotage, below the 1 px gate, so the control passed and could not see the problem. The 8 product cells barely react to float32 rounding (0.03 to 0.04 px). The close cells are where the control has teeth.

**Change.** The two harness-only close cells move to a camera **0.5 radii** from the planet's centre (Uranus 25559 km, Neptune 24764 km), in the same direction (azimuth 20, elevation 35), looking at the planet's centre. Everything else in V2 and its operational definitions is unchanged.

- The **float32 sabotage must FAIL** there: true-projection error above 1 px in at least one of the two close cells.
- The **real build must PASS** both: drift 0.00 px and true-projection error at most 1 px.
- **If the sabotage still passes at 0.5 radii: STOP and wait for Max.** The float32 control then moves to PR 3, and there is no third variant.

Prediction before the run (error scales as 1 / distance from the 1.1-radii results): about 1.36 px for Uranus and 1.94 px for Neptune.

# SatPOV v2 L3: checkpoint 2 (detector amendments)

No product code changed in this iteration (`src/` is as at checkpoint 1; v2 chunk +3,041 B over L1's, limit 3,072; main chunk +0 B).

Amended detectors (see `satpov-v2-l3-detector-amendment.md`), run on the branch and on a scratch copy of main (old look), same amended files:

| Check | Branch | Main |
|---|---|---|
| V4 orbit lines, whole and inner | pass: through marker 0.59 / 0.62 px, path 0.69 px | identical numbers |
| F2 stillness | 38 of 38, worst drift 0.00, worst error 0.33 px (was 3.92 px) | 38 of 38, worst error 0.61 px |
| F5 orbit line front and back | pass | pass |
| F2 control (true projection moved 3 px) | all 9 cells fail (2.78 to 3.14 px) | all 9 fail |
| F5 control (sample 3 px off the line) | fails as required | fails as required |
| V4 control, reference moved 3 px **up** | all 13 measurable lines fail | same |
| V4 control, reference moved 3 px **sideways** | 11 of 13 fail; **2 pass** (whole Mercury, inner Jupiter) | same 11 of 13 |

The two V4 sideways passes: whole-view Mercury's orbit is about 6 px across (only 35 samples clear of the Sun), and inner-view Jupiter has only 35 samples in view where its line runs sideways, so moving the reference sideways moves it along the line. Every line fails under at least one of the two shifts (13 of 13). Reported as a stop condition; awaiting Max's ruling. The remaining earlier gates were not re-run after the amendments (stopped at this control).

## Checkpoint 3: every earlier gate against the final branch, with main as the baseline

V4 control along the line normal (ruled by Max after seeing results): all 13 measurable lines fail; passing: none. Sideways: 11 of 13 fail (whole Mercury, inner Jupiter pass); up: 13 of 13 fail; combined: 13 of 13. Same on main.

| Gate | Branch | Main |
|---|---|---|
| Existing tests, typecheck, lint, build | 936 pass, 0 fail; pass; pass; pass | n/a |
| Flags check and its control | 27 of 27 each | n/a |
| Solar V1 to V7 (V2 10 of 10, V3, V4, V5) | 16 pass, 0 fail | 15 pass, 1 fail (V7: scratch copy has no git history) |
| Focus F-series (F2 38 of 38, F5, controls) | 18 pass, 2 fail (F3, F8) | 15 pass, 2 fail (F3, F8) |
| PR 4d landing | 15 of 16 (390 Saturn) | 15 of 16 (same row) |
| Rings | fails the same three rows (Cassini, C inner, R4 low tilt) | same three rows |
| Hand-off | 11 pass, 5 fail (E4, E7/E3, E7, E9, E6) | the same 11 and 5 |
| L1 nav | 50 of 50 | n/a |
| L3 gate | 20 of 20 | n/a |
| Imagery, imagery preview, PR 5d, rings preview, drag | pass (14, 12, 6 checks; errors 0) | same |
| Contrast | 50 of 66; failing cells are the focus ring cells (1.33) | 50 of 66, same cells |

No gate fails on the branch that passes on main. No product code changed after checkpoint 1's hover fix; v2 chunk +3,041 B over L1's (limit 3,072), main chunk +0 B.

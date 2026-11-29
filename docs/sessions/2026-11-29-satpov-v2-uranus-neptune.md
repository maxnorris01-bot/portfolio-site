# 2026-11-29 SatPOV v2 PR 5d: Uranus south from Voyager 2, Neptune north as a labelled estimate

## Time

- Start 11:06:02. Branch, head `9bab2b6` and a clean tree confirmed. Baseline tests: 936 pass, 0 fail.
- Step A (sources, Webb): 11:06:02 to 11:08:22. Checkpoint 1: STOPPED for Max (Voyager licence; navigation plan).
- Step 0 (rules, after Max's checkpoint 1 decisions): 12:51:25 to 12:51:57
- Step 1 (Uranus mosaic, first run and one diagnostic): 12:51:57 to 12:54:26. Checkpoint 2: STOPPED, the pole check does not verify (limb darkening dominates the symmetry measure).
- Iteration 1 (amendment 1, crescent rotation): 13:13:46 to 13:15:11. STOPPED: the crescent sky roll (355.4) differs from the mapping frames' (about 201.6) by about 154 deg, so it cannot be carried over; Uranus job reverted; option 3 offered.
- Amendment 2 build (rule run and the 4 degree diagnostic): 13:18:23 to 13:20:18. Checkpoint 3: STOPPED (every pair misses the 3 degree rule by 0.1 to 0.9 deg; join luma 77.1; nothing shipped).

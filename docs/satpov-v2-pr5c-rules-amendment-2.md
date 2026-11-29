# SatPOV v2 PR 5c rules: amendment 2, R2's C inner and Cassini Division detectors (locked)

**Made after seeing results.** In step 2's first real run (22:08), the C inner edge and the Cassini Division (A inner edge) failed R2 in all three read-backs, including the **alpha channel**. Alpha is placed by the PDS table's own radii, independently of any calibration, so the failure is in the detectors, not the placement.
- **What went wrong:** "the largest rise in the window" catches a stronger rise inside each region (a ringlet inside the Cassini Division near 120,000 km; structure inside the inner C ring) instead of the edge itself.
- **First-run numbers, kept in the report:** C inner +1,197 (colour), +2,380 (alpha) and +2,362 km (render); A inner −2,411, −2,311 and −1,780 km.

This is PR 5c's ONE labelled iteration. Other rules and detectors are unchanged.

**Detectors, replaced in all three read-backs and in the control:**
- **C inner edge:** the smallest radius in the window where the smoothed profile first exceeds 50% of its median over 76,000 to 90,000 km (the C ring's level).
- **Cassini Division (A inner edge):** the largest radius in the window where the smoothed profile crosses upward through the midpoint between its median over 118,500 to 120,500 km (the Division) and over 123,500 to 125,500 km (the inner A ring), i.e. the last upward crossing into the A ring.

The control (3% scale, ±6,000 km windows) runs again with these detectors and must still FAIL on all five landmarks.

**Not changed in this iteration** (reported as first-run results for Max):
- **R4 low-tilt shimmer:** 3.21 against a limit of 3. Its nearest-filter control reads only 1.42 × the real value, below the 2 × the rules require.
- **R5 unlit face:** C 6.2 is darker than B 15.5, so the rule as locked fails NASA's description.

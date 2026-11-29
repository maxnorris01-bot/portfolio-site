# SatPOV v2 PR 5c rules: amendment 4, a softer unlit-face floor (locked)

**Made after seeing results.** In iteration 2 the unlit face read A 91.9, B 15.5 and C 42.0: a near-black B ring as a dark gap between bright C and A rings. Max preferred the earlier look.
- **Iteration:** 3, approved by Max.
- **Scope:** one change only. The floor of the unlit rule (amendment 3) rises from 0.02 to **0.08**.
- **Unchanged:** the lit face, R2, R4 and the Safari harness. The locked rules and amendments 1 to 3 are not edited, and this file is not edited after its commit.

**New rule:** unlit composite luminance = 0.25 × max(f, **0.08**) in linear light, with f = 2e · τ_s · exp(−2 τ_s) as before.

**Why 0.08:**
- **Where the floor acts:** on the dense B ring f is below the floor and alpha is close to 1, so the composite there is 0.25 × floor.
- **Lower bound:** Max asks for B at least 40% of A in R5's measure (render luma). From iteration 2, A is 91.9, so B needs at least 36.8, which is about 0.018 in linear light. That gives floor ≥ 0.073.
- **Upper bound:** the C ring (42.0, about 0.023 linear) must stay brighter than B, so floor < 0.093.
- **Choice:** 0.08 sits between the two and predicts B at about 38.7.
- **Little effect elsewhere:** on the A ring f is mostly above 0.08. On the C ring the brightness is limited by its low alpha (the colour is clamped at 1), not by f.

**R5 check:** C > B < A, unlit B < lit B (as locked), and now also **unlit B ≥ 0.4 × unlit A**.

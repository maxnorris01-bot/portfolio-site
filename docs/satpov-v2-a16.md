# SatPOV v2, round A16 (2026-12-20)

Done: C1 (click selects), C1b (Earth flights), C2 (28 craft), C3 (18 moon markers). Unfinished: C4 (flyable moons).

## Amendments (labelled)
1. Moons A rule M5 (a click on the Moon flies) is replaced: a click selects, only Navigate here flies (C1 N2).
2. focus.mjs F9: the marker click is followed by the flight Navigate here starts (focusOn); the click alone must not fly.
3. craft.mjs C3: a click on a merged diamond opens the home planet's panel and no longer flies.
4. drag.mjs was NOT amended: it already crashes at 25f8a8c (its fixed 4,100 ms landing is shorter than the A13 plan), so it is stale, not broken by C1.

## C3 notes
- Moon orbit lines are the osculating ellipse through the table position (two-body, the parent's GM), not a tabulated path. Mean radii are the published values typed from memory: unconfirmed, not re-read from the JPL SSD page this round.
- Orbital period in the info box is the osculating one.

## C4 not done
The v2 chunk is at 61,996 B of 62,000: moons that can be flown to need globes, IAU orientation, triaxial shapes and a focus frame for any moon inside bodies.ts and mount.ts. That does not fit the budget without a decision (raise the limit, or move the body passes into a lazy chunk).

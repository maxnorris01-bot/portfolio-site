# SatPOV v2 PR 4b rules: amendment 1, the split (locked)

Made by Max on 2026-11-28, **made after seeing the checkpoint** (`docs/checkpoint-satpov-v2-pr4b.md`). The old Earth UI (panels, modes, search, clock) can be reused with additions only only by embedding the whole `SatelliteGlobe` tool. Max decided to **split**: PR 4b ships only the toolbar legibility fix; the Earth UI moves to a later PR 4c, and no mounting code is built in 4b. `docs/satpov-v2-pr4b-rules.md` is unchanged. This file is not edited after its commit.

- **Moved to PR 4c (not judged in 4b):** P2 Reuse, P3 Panels, P4 Modes, P5 Hand-back from a mode, P6 Search, P7 Clock, P10 Lifecycle, P12 Performance.
- **Stay in 4b, unchanged:** P1, P8, P9, P11 and P13.
- **P1's shared-file list for 4b:** just `src/satpov2/SatpovV2Page.css`.
- **Step 2 runs:**
  - **P8:** every cell, both viewports, the same cells as the control.
  - **P9:** flag on at 1280 and 390; flag off, `check:layout`.
  - **P1:** the test suite once (952 expected); flag-off page text equal to `main`.
  - **P11:**
    - build, typecheck and lint once each;
    - main chunk size;
    - PR 1's flag check, PR 2's gate and PR 4's hand-off gate once each.
- **Skipped (Max):** P10, P12 and the real-data smoke.

# SatPOV v2 PR 5c rules: amendment 1, the control's search windows and the three-point calibration (locked)

**Made after seeing results** (the checkpoint's control run, 22:06). Max's decisions of 2026-11-28. `docs/satpov-v2-pr5c-rules.md` is unchanged. This file is not edited after its commit.

1. **The 3% scale control's search windows are widened to ±6,000 km** around each agency radius:
   - C inner 68,658 to 80,658 km;
   - B outer 111,507 to 123,507 km;
   - A inner 116,340 to 128,340 km;
   - A outer 130,780 to 142,780 km;
   - Encke stays the minimum between the detected A inner + 500 and A outer − 500 km.

   **Why:** in the first control run the B and A outer edges' 3% shifts (3,500 to 4,100 km) lay outside the ±3,000 km windows, so those detectors latched onto other features. With the wider windows every detector measures the shift itself.

   **Scope:** only the control uses the wider windows. The real run keeps the locked ±3,000 km windows.

   **Pass:** the control must still FAIL on all five landmarks. Its measured shifts are reported beside the expected ones (3% of each agency radius):

   | Landmark | Expected shift (km) |
   |---|---|
   | C inner | +2,240 |
   | B outer | +3,525 |
   | A inner | +3,670 |
   | Encke | +4,002 |
   | A outer | +4,103 |

   The checkpoint's first control run is kept in the report.
2. **The three-point perspective calibration is recorded as a deviation from R2's "two landmarks".**
   - **Why:** PIA11142 is an oblique, foreshortened mosaic, so a straight radial line maps to pixels projectively, r = (p·x + q)/(s·x + 1), which has three parameters. A two-landmark linear scale put the C inner edge about 2,400 km off, measured before the rules were locked.
   - **Calibration landmarks:** the C inner, B outer and A outer edges.
   - **Independent checks:** the Cassini Division (A inner edge) and the Encke gap; never used to calibrate.

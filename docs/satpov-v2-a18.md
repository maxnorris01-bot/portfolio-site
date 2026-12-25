# SatPOV v2 A18: owed gates on main 9bf4283 (gates only, no product source changed)

Branch `feat/satpov-v2-gates-a18` from main 9bf4283 (PR #107). The moon tables under /tmp/batchB1a had been cleaned up; the four MOON v1 files were re-fetched from the published storage (manifest retrieved 2026-12-20, window 2026-12-10 to 2027-01-20) before the first gate. Control trees are detached worktrees under /tmp/a18/w-<sha>.

## R1 Moons gate and Labels gate
- **Moons gate (`moons.mjs --main c555150 --ctl-uniform <scratch> --ctl-hide <scratch>`): 38 of 41 checks.** The two scratch controls the gate asks for were built as /tmp worktrees of 9bf4283 with one line changed each (uniform opacity: the moon tail not drawn; button hidden on Earth); both controls fail as designed (uniform ratio 1.00 on all four moons; hide: the click times out). The earlier record was 37 of 40 (owner); the same three checks fail:
  1. `M2 Earth`: the Moon's line lies 2.19 px from the astronomy-engine path (through the marker 0.59 px; limit 1). Present at c555150 as well (33 of 35 there, without --main), so A17 did not cause it. Not investigated further (a product question for the owner, UNCONFIRMED cause).
  2. `CONTROL M3 (B3 amendment)`: "main with its grid on differs from this build": 0 values differ, because main (c555150) no longer has the grid; the control no longer applies.
  3. `M5 the Moon`: expects a click to fly to the Moon; since A16 (C1 N2) a click selects and only Navigate here flies. The check is obsolete.
- **Labels gate (`labels.mjs --old c6db3d1`): ALL PASSED, 6 of 6**; F1-2 at 1280: 115 markers in frame, 98 named, 17 blocked by the collision rule; at 390: 51, 38, 13; the control (no names on the background planets) fails with 96 unnamed markers of 115; the c6db3d1 tree on the same sweep has 18 unnamed of 115.

## R2 Earthlook gate
`earthlook.mjs` (builds served side by side from /tmp copies: this tree, the PR 6 behaviour as the failing control, main's src from c43e92e): **63 of 63 checks passed**, controls included (E2 PR 6 control: v2 4.32, fully in 7.01 (62.31%); E3 control: ramp 0.00 ms, pop 4.08 against 3 x 0.30; E4 control alpha 1.00; F1-1 control 4 unnamed markers; E8 old-tab control: 96.88% of pixels differ), console and page errors 0. Machine load 10 during the run.

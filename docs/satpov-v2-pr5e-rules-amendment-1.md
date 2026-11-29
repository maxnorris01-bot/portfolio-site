# SatPOV v2 PR 5e rules: amendment 1, grab the camera mid-flight (locked)

**Made after seeing results** (the checkpoint: drags during a flight are dropped, while a drag held across landing already carries on). These are Max's decisions (option 1; taps kept as they are), with the terms from the Project doc SatPOV_v2_PR5e_Rules.md. `docs/satpov-v2-pr5e-rules.md` is unchanged. This file is not edited after its commit.

1. **D2 (replaces D2).** A drag (pointer travel beyond the tap limit) that starts during a flight toward a body stops the flight where the camera is and turns into a normal orbit around that body. The focus becomes the camera's current pose (body, distance, azimuth, elevation) and the drag turns the view from there. A tap never interrupts a flight.
2. **D3 addition (no jump).** The camera pose just after the grab equals the pose just before it (within 0.5 degree and 1% distance); afterwards the view turns 0.005 rad per pixel of travel since the grab, within 1%. If the mid-flight distance is outside the focus limits and the clamp would move the camera, measure and report that jump; do not hide it.
3. **D5 tap clause (replaces it).** A tap on another marker during a flight starts a new flight, as today. Check it, do not block it.
4. **Flights not grabbed.** Flights back out to the solar view, and flights to or from Earth (the hand-off), keep today's behaviour: drags during them are still ignored. If grabbing them turns out to be as safe, say so in the report with evidence, and make no change to them without a labelled note.
5. **Wheel and pinch.** Wheel during a flight stays ignored; pinch during a flight is unchanged.
6. **The control stays.** The flight-drag test on the unfixed copy of mount.ts must FAIL, and pass after the fix for mouse and touch. Commit the harness changes before any run you report.
7. **Caps.** Same caps, no extra iteration.

## Definitions for this amendment (mine)

**"Pose just before / just after"** is read through the exposed `pose()` accessor (`currentPose`).
- **Before:** read with the pointer pressed, after 4 px of travel (under the 6 px tap limit, so not yet grabbed).
- **After:** read after the move that crosses the limit.
- **Compared:**
  - the camera position, as distance from the body centre (within 1%) and direction from the body (within 0.5°);
  - the view direction, target minus position (within 0.5°).

The focus view always looks at the body's centre, so if the flight's target is not yet the body's centre the view direction moves at the grab. **That is reported as measured, not hidden.**

**Turn after the grab:** focus az after a further 100 px, minus az right after the grab, must be 0.5 rad within 1%.

**Grab cases:**
- **Mars:** grabbed at 1500 ms into a flight from the solar view.
- **Distance clamp:** a grab at 300 ms, early in the flight, to see whether the mid-flight distance is outside the focus limits. If the clamp moves the camera, the jump is reported.

**Not grabbed (checked):**
- a flight back out to the solar view (Back during a focus, drag at mid-flight): the flight still lands in the solar view;
- a flight to Earth: still lands on its plan, harness with the Earth hand-off off;
- a flight from Earth (the hand-off), not exercised headless: the hand-off needs the globe engine. The code refuses to grab when the flight starts from an Earth focus.

**Control:** case (a), a drag during the flight, on `?code=main` must FAIL the new D2 (no grab: the flight lands on plan) and pass on the branch, mouse and touch.

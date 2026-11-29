# SatPOV v2 PR 5e checkpoint (2026-11-29): the guess holds only in part; STOPPED for Max

## What was run

The reproduction ran on the **unfixed code**: the branch's `src/satpov2/mount.ts` is still identical to `main`'s.
- **Command:** `node scripts/satpov-v2-gate/drag.mjs` (harness committed in `68a484a`), 0 errors.
- **Input:** real browser input (Playwright mouse, CDP touch).
- **Clock:** controlled; the flight starts at 0 ms, the drags happen at 1500 ms, landing is at 4100 ms followed by one frame.

| Case | Mouse | Touch |
|---|---|---|
| Reference: tap the Mars marker, land with no drag | flight starts; lands at az 0.32159, el 0.61985, dist 3.606 | same |
| **(a)** 100 px drag during the flight, released before landing | **view does not turn**; lands exactly on plan; the next drag after landing turns **0.5000 rad** | same |
| **(b)** drag pressed mid-flight (50 px), held across landing, then 100 px | turns **0.5000 rad** after landing, no jump | **0.4750 rad** |
| **(c)** first drag on a landed planet (`focusAt`) | 0.5000 rad | 0.5000 rad |
| **(d)** first drag in the solar view after load | az +0.5000 | az +0.5000 |

## Whether the guess holds

**First half: HOLDS.** In `onMove`, the `if (flight) { p.x = x; p.y = y; return }` line drops every drag made while the camera flies. In the real page:
1. Max clicks a planet, which starts a **4 s** flight (FLIGHT_MS = 4000).
2. He drags at once and releases before landing, so nothing turns.
3. His second drag, after landing, works.

That is case (a), and it matches his words: "click and hold" works, and so does "do it twice".

**Second half: DISPROVED.** "A drag still held when the flight lands does not turn the view" is not what happens. In case (b) a held mouse drag carries on after landing:
- it turns by the pointer's travel since landing only (0.5000 rad for 100 px);
- there is no jump;
- this happens because `p` keeps being updated during the flight.

**So D2 and D3, as written, already describe `main`'s behaviour.** A drag that ends before landing does nothing and leaves the flight undisturbed. A drag held across landing continues without a jump. Building the D2 fix would change nothing Max can see, and his complaint (case a) would remain. **The cause is clear, but the desired behaviour in the brief does not fix it.** Per the checkpoint rule, I stop here.

## Two more findings

1. **Touch case (b): 0.4750 rad instead of 0.5000** (5 px of 100).
   - **What I think happened:** Chrome delivers touch pointer moves with the next animation frame. The last move made before landing (+5 px) was probably handled just after the landing frame. The "at landing" reading included it, and the remaining travel read 95 px.
   - **Status:** not verified. It is either a harness timing artifact or a one-event lag that real touch input also has. It is under 1 event and is not a jump.
2. **A tap during a flight DOES start another flight on `main`.**
   - **Evidence:** tapping Jupiter's solar-view marker 1.5 s into the Mars flight started a Jupiter flight. It was still flying at the planned Mars landing time, with no Mars focus.
   - **Why:** `onUp` treats a short press as a tap and calls `focusOn`, which only refuses when already focused on that body and not flying. Note also that `pick` uses the solar-view pose, even during a flight.
   - **Conflict:** D5 expects a tap during a flight to "not start another flight" and to keep its behaviour, but the current behaviour is the opposite. D5 cannot be satisfied without changing it, which the brief forbids ("change any behaviour other than the first-drag case").

## Other D5 baselines (unfixed code)

| Check | Result |
|---|---|
| Shift drag | pans: target moves 8.61, az unchanged |
| Right-button drag | pans: target moves 8.61, az unchanged |
| Pinch in a focus | spreading 100 to 200 px gives dist × 0.5547 (expected 0.5 within 5% before the clamp; probably the zoom clamp, not checked) |
| Wheel during a flight | ignored |
| Tap on a marker | starts a flight |

## Options for Max (I recommend 1)

1. **Grab the camera during a flight.** A drag that starts during a flight ends the flight where the camera is, and becomes a normal orbit around the target planet from that point. The focus is set to the current distance and angles, clamped as usual. The first drag always works, with no jump, because the view turns only by pointer travel from the moment of the grab.
   - **Lines:** `onMove` in `src/satpov2/mount.ts`, the `if (flight)` line becoming about 6 lines to end the flight at `currentPose()` and set `focus` from it.
   - **Rules:** this disturbs the flight, so D2 needs an amendment.
2. **Shorten the flight**, for example 4 s to 1.5 s, so the window in which drags are ignored is smaller. One constant in `camera.ts`, `FLIGHT_MS`. This changes flights (the brief forbids it without Max).
3. **Keep the flight and apply the drag at landing:** the travel made during the flight is added when it lands. This is a jump, which D3 forbids.
4. **Change nothing in code**, and note the flight lock in the UI.

**For D5's tap during a flight:** amend D5 to "keeps its current behaviour (it starts a flight to the tapped body)", or approve blocking taps during a flight.

## Lines planned to change

None until Max chooses. For option 1: `src/satpov2/mount.ts` `onMove`, the single `if (flight) { … }` line replaced by about 6 lines. Nothing else.

## Time

Step 1 (harness, reproduction, checkpoint): 10:12:21 to about 10:15.

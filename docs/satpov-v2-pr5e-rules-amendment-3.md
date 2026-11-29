# SatPOV v2 PR 5e rules: amendment 3, adopt a drag whose pointerdown never reached the canvas (locked)

**Made after Max's Safari log** (2026-11-29, a real browser; trackpad, planet chosen from the focus dropdown).
- **What the log shows:** after the native select popup, the first drag arrives as pointermove events with buttons = 1 and a pointerup on the canvas, but **no pointerdown reaches the canvas**. Safari gave that press to the popup.
- **Why nothing turns:** `mount.ts` only drags with a `pointers` entry made by `onDown`, so those moves fall into the hover branch (`if (!p)`).
- **Why the second drag works:** its pointerdown reaches the canvas.

This is one more labelled fix iteration. The locked rules and amendments 1 and 2 are unchanged; this file is not edited after its commit.

## Rules (Max's terms)

1. **D12 (new).** A pointermove on the canvas with pointerType mouse, the primary button held (e.buttons & 1) and NO tracked pointer for that pointerId is treated as the start of a drag at that position: register the pointer and the `down` state exactly as onDown does (single pointer only), call setPointerCapture inside try/catch (it throws for a synthetic or inactive pointer), and from the NEXT move the view turns 0.005 rad per pixel of travel (the first such move only sets the origin, no jump). The existing pointerup then ends it and the tap/click logic behaves exactly as for a normal drag. A move with buttons=0 stays hover only (label logic unchanged). Touch and pen: only the mouse case is adopted unless shown needed and safe.
2. **Earlier amendments.** Amendments 1 and 2 stay (the mid-flight grab, the real-distance rule, D9 to D11). The adopted drag must also grab a flight in progress the same way a normal drag does. A normal pointerdown still works exactly as before.
3. **Harness** (committed before any reported run):
   - a mouse pointermove with buttons=1 and no pointerdown, then more moves, then pointerup: the first move sets the origin, the rest turn 0.005 rad per pixel within 1%, in the solar view, in a landed focus and in a flight (grab);
   - hover moves with buttons=0: no turn;
   - the normal pointerdown/move/up case: unchanged;
   - the control on main's copy of mount.ts must FAIL the adopted-drag case.

   Headless Chromium cannot reproduce Safari's native select popup, so Max's look in Safari is the real test.
4. **D5 repeats** (pan, pinch, wheel, tap on a marker, tap during a flight). Every existing line touched is listed again. Gates run once at the end.
5. **Caps.** 20 more minutes on top of the time used; extra runs are reported.

## Definitions (mine)

**Adoption condition:** pointerType "mouse", (e.buttons & 1) set, no entry for that pointerId, and **no other tracked pointer** (single pointer only).
- **On adoption:** the pointer is registered at the move's position, with `down = { x, y, moved: 0, pan: e.shiftKey }`. The primary button is held, so there is no right-button pan; shift still pans, as with onDown.
- **The adopting move itself turns nothing.**

**Touch and pen are NOT adopted.**
- **Not needed:** the log shows the trackpad, which Safari reports as pointerType "mouse". No touch or pen case was observed.
- **Not safe:** touch moves without a pointerdown can come from a gesture the page did not start (for example after the browser's own touch handling), and adopting them could start an unwanted drag.

**Harness input:** hand-made `PointerEvent`s dispatched on the canvas (pointerId 7, pointerType mouse), because the adopted path is exactly the one where no real pointerdown exists.
- **Moves:** 1 origin move, then 10 moves of +10 px, then pointerup.
- **Expected in the solar view and a landed focus:** Δaz = 0.5 rad ± 1%.
- **In a flight (Mars, 1500 ms):** origin, then 11 moves. The first +10 px move crosses the tap limit and grabs (amendment 1: the grab move turns nothing), and the next 10 moves turn 0.5 rad ± 1%.
- **Hover:** 10 moves with buttons = 0 change nothing.
- **Normal case:** cases (c) and (d) with real Playwright mouse input (pointerdown included) stay at 0.500.

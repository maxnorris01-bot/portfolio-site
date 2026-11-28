# SatPOV v2 PR 4b design note: reusing the old tab's Earth UI

Written before any code (2026-11-28). Read-only sources: `src/pages/SatelliteTool.tsx`, `src/components/SatelliteGlobe.tsx` (2,393 lines), `src/globe/panelstate.ts`, `src/globe/clock.ts`.

## How the old UI is coupled

- **`SatelliteGlobe` is one component that owns everything around the engine.**
  - It creates its own `GlobeEngine` in an effect (`engineRef.current = engine`, line 455), disposes it on unmount, and loads the catalog itself (`loadObjects`).
  - It holds the clock as React state (`liveClock(Date.now())`, line 295) and feeds it to the engine with `setClock`.
  - It renders its own layout:
    - `.globe` root, `.globe-layout`, `.globe-modebar`;
    - a map stage of fixed height (`clamp(380px, 64vh, 660px)`);
    - the translucent side panel (legend, filters, selection and Satellite cards, chosen by `panelState`);
    - the search;
    - the clock row with the history slider;
    - the credits, and "For context" (`CollisionHistory`) inline unless slots are given.
  - The panels, search and clock are **inline JSX inside this component**, wired to its private state and its own engine instance. None of them is a separate component or hook that could be mounted on its own.
- **The page owns only the mode.** `SatelliteTool.tsx` keeps `viewMode` (Globe, Sky, Satellite) and `canPov`, builds the three-button switch (`modeSwitch` prop) and answers `onViewRequest`. The conjunctions menu is also a prop (`conjunctionsControl`).
- **`panelstate.ts` is pure** (one state at a time, from the selection and mode). It could be imported by anyone, but it only decides which card shows; the cards themselves are the inline JSX.
- **The engine shifts its projection centre** to leave room for the side panel (`applyViewShift`, `setViewOffset`). The old tool's stage is a different rectangle from v2's canvas.

## The options

1. **Mount the whole `SatelliteGlobe` from v2** (reuse, no fork). This is the only additions-only route. The v2 page renders the unchanged component inside the Earth box (with `modeSwitch` built by v2, no `conjunctionsControl`, slots pointing at v2 elements). It needs **one additive optional prop** in `SatelliteGlobe.tsx`, e.g. `onEngine?: (engine: GlobeEngine | null) => void`, called next to `engineRef.current = engine`. Inserted lines only; the old tab never passes it, so its behaviour is unchanged. v2's hand-off then drives that engine (pause, resume, `setCameraPose`) instead of its own.

   Consequences:
   - **The Earth view becomes the old tool's whole layout inside v2's box**, not panels over v2's engine canvas: its own stage height, mode bar, compact button, full-screen button, panel, clock row and credits.
   - **The hand-off geometry changes.** The engine canvas is the tool's stage (another rectangle and aspect), and the panel view shift moves the projection centre. PR 4's camera matching (same rectangle, centred projection) would need the shift off at the hand-off and the swap aligned to the stage.
   - **Two clocks meet.** The tool starts its own live clock. v2 shows real "now" too, but the gate fixes `?t=`, which the tool does not read.
   - **The dot ramp fights the tool's colours.** The tool sets the catalog colours from its own filters; v2's ramp also uses `setColors`. It would need a read-only colour getter in the engine (allowed).
   - **v2's bare engine and its catalog load in `earthhandoff.ts` are replaced** by the tool's, and PR 4's gate expectations change with that.
2. **Extract shared pieces** (panel, search, clock row) **from `SatelliteGlobe` into components or hooks both pages use.** This is not additions-only: the JSX and state would move out of the existing component, changing existing lines. Not allowed without Max.
3. **Rebuild the panels, search and clock in v2** using only the pure modules (`panelstate.ts`, `clock.ts`, `groups.ts`, and so on). That is a fork of the UI. Ruled out by P2.

## Decision needed (checkpoint)

Option 1 meets "additions only" and "reuse, don't copy", but changes what Earth focus looks like and reopens PR 4's hand-off measurements. Option 2 is the clean design and needs Max's permission to change `SatelliteGlobe.tsx`. **I stop at the checkpoint for Max to choose** (the brief: "If reuse cannot be done with additions only, STOP at the checkpoint"; here it can, but only as a whole-tool embed, which I judge to be Max's call).

Independent of that choice, this round builds the toolbar legibility fix (P8, CSS inside `src/satpov2/` only) and the P8 contrast check with its control on `main`.

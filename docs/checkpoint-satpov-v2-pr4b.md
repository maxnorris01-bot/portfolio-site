# SatPOV v2 PR 4b checkpoint (2026-11-28): STOP for Max's reuse decision; the P8 control FAILS as required

## P8 control: the contrast check on a flag-on build of `main`

`node scripts/satpov-v2-gate/contrast.mjs --dist <main, flag on> --tag control-main`:
- headless Chromium, SwiftShader, device scale factor 1;
- PR 4's fixture for `objects/current.json` (300 records), every other bucket request answered 404;
- 3 views × 2 sizes × each visible toolbar control × 3 states = 66 cells.

**FAILS, as required: 26 of 66 cells pass; 0 console or page errors.**

| Control | Rest (worst) | Hover (worst) | Focus (worst text / ring) |
|---|---|---|---|
| Focus list | 15.91 | 15.91 | 15.91 / ring 3.20 (passes, as Max said: it sets its own background) |
| Reset view | **1.08** (Earth, 390) | 4.64 | **1.08** / ring **1.72** |
| Grid | **1.11** (solar, 1280) | **4.44** (Jupiter, 390) | **1.11** / ring **2.54** |
| Back to solar system | **1.12** (Earth, 1280) | 4.64 | **1.12** / ring 3.20 |

Limits: text at least 4.5:1, ring at least 3:1. On `main` the buttons are the site's transparent `.btn-secondary` with navy text over the dark canvas, about 1.1:1. Screenshots: `docs/shots-satpov-v2-pr4b/control-main-*.png` (6).

The fix is built and committed (05b5fa4): `src/satpov2/SatpovV2Page.css` only, 25 added lines. The bar's buttons get a dark translucent background, light text, a light hover and a 2 px yellow focus ring; the Grid "off" state is a dashed border instead of 0.6 opacity. **Not yet measured:** the real P8 run belongs to step 2.

## Existing lines touched

- `src/satpov2/SatpovV2Page.css`: **+25, 0 changed** (P8 fix).
- No other existing file. `src/index.css` (`.btn`, `.btn-secondary`), `SatelliteGlobe.tsx`, `SatelliteTool.tsx` and `src/globe/` are untouched.

## How the old UI would be mounted: why I stop here

See `docs/satpov-v2-pr4b-design.md`. Summary:
- **The old panels, search, clock and history slider are not separate modules.** They are inline JSX inside `SatelliteGlobe.tsx` (2,393 lines), bound to its private state and to **its own** `GlobeEngine`, which it creates, feeds (its own catalog load, its own live clock) and disposes. Only `panelstate.ts` (pure), `clock.ts` and the other `src/globe` helpers are importable on their own. The page owns only the Globe/Sky/Satellite switch.
- **The only additions-only reuse is to embed the whole `SatelliteGlobe` tool** in v2's Earth focus, with one additive optional prop (`onEngine`, a few inserted lines, unused by the old tab) so v2's hand-off can drive that engine. That changes things beyond this brief's picture:
  - Earth focus becomes the old tool's own layout (its stage height, mode bar, compact and full-screen buttons, panel, clock row and credits) inside v2's box, not panels over v2's engine canvas;
  - PR 4's hand-off geometry changes (the tool's stage rectangle, and the panel view shift that moves the projection centre);
  - the tool's own live clock meets v2's `?t=`;
  - the dot ramp would fight the tool's colour filters.
- **Getting just the pieces needs existing lines of `SatelliteGlobe.tsx` changed** (extracting components or hooks). **Rebuilding them in v2 would be a fork** (P2 forbids it).

**Max decides:**
- **(1)** embed the whole tool through the additive `onEngine` prop and accept the layout and hand-off changes (PR 4's measurements reopen);
- **(2)** allow a refactor of `SatelliteGlobe.tsx` into shared pieces (not additions-only, a P1 exception);
- **(3)** something else.

I have not written any mounting code.

## Time

- step 0: 13:57:10 to 13:59:02
- step 1 (fix, P8 gate, main build, control, checkpoint): 13:59:02 to about 14:01

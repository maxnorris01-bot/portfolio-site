# SatPOV v2 PR 4b rules (locked)

Locked after the design note (`docs/satpov-v2-pr4b-design.md`, 3f951d3) and before any code. These rules and numbers are not edited after this commit. Amendments go in their own file and commit, labelled as made after seeing results.

Branch `feat/satpov-v2-earth-content` from `main` at fd7d4a9. Baseline on the untouched branch: `npm test` gives 952 tests, 936 pass, 16 skipped, 0 fail.

## Rules

- **P1 Old tab untouched (standing rule).** Existing tests pass unchanged; shared files are additions only, listed; the old tab's globe, picking and panels behave as on `main` (same script on both); `check:layout` and flag-off page text equal `main`'s.
- **P2 Reuse, don't copy.** Panels, modes, search and clock come from the existing modules, mounted by v2 over the engine. No forked copies. List the modules imported and any new engine methods (additive only; read-only getters allowed). If reuse would need a behaviour change in a shared file, STOP at the checkpoint.
- **P3 Panels.** Panel states work as in the old tab (one state at a time) and never cover the toolbar or the engine's pick label.
- **P4 Modes.** From a selected satellite, "view from here" enters Satellite mode and returns to Globe; Sky mode works; every mode switch: 0 errors, no frozen engine.
- **P5 Hand-back from a mode.** Back or zoom-out from Satellite or Sky mode first returns the engine to Globe mode, then hands back with PR 4's limits (centre 2 px, diameter 2%, jump at most 1 px, judged by same-camera comparison).
- **P6 Search.** Typing a satellite name finds it, selects it and flies the engine to it; its pick label and info panel show.
- **P7 Clock.** The old clock and history slider work inside Earth focus. After a hand-back the solar view uses the engine's current time; Earth, Sun and Moon agree across the hand-off (Sun and Moon within 1 degree). Solar and planet views outside Earth keep real "now".
- **P8 Toolbar legibility.** Every toolbar control and every new control: text-to-background contrast at least 4.5:1 at rest, on hover and on focus, visible focus ring, measured against the real pixels behind it in the solar view, a planet close-up and over the Earth engine canvas, at 1280 and 390 px. **Control that must fail:** the same check on a build of `main` fails on the current buttons (if it passes, STOP). CSS changes only inside `src/satpov2/`; `.btn-secondary` and other shared styles untouched.
- **P9 Layout.** Flag on: fits at 1280 and 390 px, panels not overlapping the toolbar or each other (the nav wrap at 390 px is the known temporary state). Flag off: unchanged.
- **P10 Lifecycle.** Five enter/leave cycles including a mode switch: at most 2 WebGL contexts, 0 errors, no leaked listeners or timers (counted from outside).
- **P11 Regressions.** Build, typecheck, lint pass; main chunk +2 KB gzip at most; PR 1's flag check (27 of 27 with control), PR 2's gate (17 of 17) and PR 4's hand-off gate (its two accepted artefact fails unchanged) still pass; no `noindex`, `useNoIndex` or `X-Robots-Tag` in `src/` or `vercel.json`; no sabotage or test-only code shipped.
- **P12 Performance (Max, Safari, native).** Earth view with panels open and in Satellite mode: median at least 30 fps and within 20% of the bare old tab on the same page. Give Max the exact harness URL and what to read.
- **P13 Caps.** As above: 60 minutes, 10 screenshots, ONE labelled iteration (keep the first run in the report), a mandatory checkpoint after the control, no server left running.

Pass: P1 to P11 headless plus Max's P12 in Safari and Max's look at the real page (P3, P4, P6, P8 by eye).

## Operational definitions (mine)

**P8 contrast, against the real pixels behind each control.**
- **Where:** a flag-on preview build at `/satpov-v2?t=2026-01-01T00:00:00Z`, headless Chromium, SwiftShader, device scale factor 1, bucket answered from PR 4's fixture.
- **Controls:** every visible element in `.sp2-bar` (the focus list, Back while shown, Reset view, Grid) and every new control this PR adds over the view.
- **Text colour:** the control's computed `color`, composited over the effective background if it has alpha.
- **Effective background:** a screenshot of the control's padding box taken with only its text made transparent (an injected `color: transparent !important` on that element and its children). It holds the control's own background composited over the real canvas pixels behind it.
- **Per-pixel contrast:** the WCAG ratio, relative luminance from sRGB, between the text colour and each pixel of the effective background inside the content box.
- **Score:** the 10th percentile of those ratios (the dimmest 10% of the background decides).
- **Pass:** score at least 4.5 in every cell.
- **States:**
  - **rest:** pointer outside the view;
  - **hover:** the pointer at the control's centre;
  - **focus:** the control reached with the Tab key, so `:focus-visible` applies.
- **Focus ring (focus state):** the computed `outline-style` is not `none` with `outline-width` at least 2 px, or `box-shadow` is not `none`. Its colour must have at least 3:1 contrast against the 10th-percentile background pixel around the control (sampled in a 4 px band outside the box).
- **Views:**
  - **solar:** the whole-system view after load;
  - **planet close-up:** Jupiter chosen from the focus list, after the flight ends;
  - **Earth engine:** Earth chosen, after the engine canvas is visible.

  Each is captured at a fixed scroll position (top) after motion has ended (no flight, scrollY steady for 300 ms).
- **Sizes:** 1280x720 and 390x844.
- **Cells:** 3 views × 2 sizes × each control × 3 states.
- **Control:** the same check on a flag-on build of `main` (a `git worktree` outside the repo, removed after) must FAIL in at least one cell.

**P5 Back jump.** As PR 4 round 2:
- the engine's last frame before the swap against v2's first frame, both with the catalog dots hidden at the same camera;
- the centre and diameter from the disc fit, plus the analytic projection of Earth's centre through each camera;
- pass = PR 4's limits.

**P4 modes.** Driven through the shipped UI: the mode switch buttons and the "view from here" action on a selected satellite, picked through PR 4's harness projection. Per switch: 0 console and page errors; the engine renders at least 10 frames within 1 s (draw calls counted on its context); the expected panel state shows.

**P10 counting.**
- **Contexts:** PR 4's init-script counter, with unregister tokens.
- **Listeners:** an init script wraps `EventTarget.prototype.addEventListener` and `removeEventListener` on `window`, `document` and canvases and counts the live ones.
- **Timers:** it wraps `setInterval` / `clearInterval` and `requestAnimationFrame`, counting live intervals and rAF callbacks registered in the last frame.
- **Pass:** after 5 cycles and a forced GC, contexts, window and document listeners, and live intervals all equal their values before the first cycle.

**P12 readouts.** A harness page like PR 4's E11 page, with buttons for "Earth view (panels open)", "Satellite mode" and "Bare old tab" (`/satellite-conjunction-screening` engine at the same camera), 10 s each, showing the median and 5th percentile.

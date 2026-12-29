# (re)Locate: colour by score value, and a taller right panel

> Written when the page had three cities, and when a build without the flag still included their data files. It now has eight
> cities and such a build leaves the files out.

Branch `feat/relocate-page`, committed locally, not pushed. No file under `public/data` changed. The mocks were not copied in.
Feature description: `docs/relocate-v1.md`.

## What changed

- **Score colours** follow the score's value between the lowest and highest compared, not its rank, on six unevenly spaced
  stops. Chips, score circle and legends are painted as the fill looks on the map (0.82 over the basemap land, which the map
  style now sets from the same constant). The ranked list has the mock's bar, row type and chips, with the real ends.
- **Not ranked** is near white with grey hatching and an outline.
- **Panel:** from 900px wide it fills the height and the graphics grow, ported from the mock's flex CSS.

## Where the brief could not be met as written

- **Contrast with only navy or white:** impossible for every score. Between about 92% and 98% of the scale (under 3%, the
  exact band differs by set) neither reaches 4.5:1; the worst is 4.15:1. Black is used there, so every score meets 4.5:1.
  To have navy or white everywhere instead, drop the fallback in `inkOn` (`palette.ts`) and its test.

## Differences from the mock

- Real data, so histograms and the residents bar differ.
- The panel has a Close button, and its foot padding is 8px, not 14px: the wider foot made 26 Los Angeles profiles that fit
  today start scrolling.
- The mock's `cqh` sizes enlarge graphics by panel height even with no spare room. `fit.ts` holds them at their smallest
  where the closed profile has no room.
- Rows never shrink below their content (the mock lets them), so long profiles scroll instead of overlapping.
- The map's fill opacity stays 0.82 over `#f2f3f0`; the mock's script assumes about 0.84 over a slightly different land.
- The list keeps the page's own width, heading size, "Best spot" buttons and warning lines. The top bar's legend also has
  the lowest and highest scores.

## Checks

- Tests 1024 pass, 16 skipped, 0 fail; lint, typecheck and build clean. No eval suite applies.
- Every block group's closed profile at 1280x760, 1366x700 and 1715x980: exactly the same ones fit without scrolling as
  before, and no row's content spills. At 1366x700 many still scroll, as they did (Portland 143 of 525 fit, Seattle 432 of
  537, Los Angeles area 56 of 3,169).
- Headless Chromium: three cities, both colour sets, both sizes; sections opened and closed; a slider and a searched view
  rescale the legend; 600px and 390px have no sideways scrolling; no console errors.
- Flag off: no trace in the build. `check:layout` output is identical to the earlier `origin/main` (72375ac) baseline in all
  three modes; the default and `--style` runs crash on both.

## Not tested

A real phone or GPU, Safari, Firefox (the panel relies on container query units), a screen reader, and a colour-blind person
or simulator.

## Images

`../relocate-design-pass-screenshots/pass3/`: `side-by-side-standard.png`, `side-by-side-friendly.png`, then each city, set
and size.

## Next command

    VITE_SHOW_RELOCATE=true npm run dev   # then open /relocate

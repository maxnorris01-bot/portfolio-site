# (re)Locate: the new filters and all eight cities

## What changed
- Eight cities: Portland, Seattle, Los Angeles area, Washington DC, Houston, Columbus, Tulsa and Boise, chosen from a search box.
  Only the chosen city's file is loaded.
- "Choose filters (N on)" under "What matters to you", closed to begin with. Each city file sets its defaults. Only what the visitor
  changes is remembered, so a choice carries to the next city and everything untouched follows that city.
- Six new measures: commute, everyday places, walkability, transit, tree cover, natural hazards. Scoring follows the pipeline's
  `scoring.py`: a measure a city lacks or has about the same everywhere is left out; a missing figure is scored as average.
- "About the city" (in the profile and under the ranked list), ZIP code wording for four cities, credits for every new layer.
- A build without `VITE_SHOW_RELOCATE=true` now removes the city data files; before this it still published them.

Nothing was put to you to choose mid-session.

## Choices made without asking
- On windows 850px high or less, the rows for the new measures show their words and number without a histogram.
- A measure that is about the same everywhere gets a row with no graph, even if it is off by default, so its value can be read.
- DC is shown as "Washington DC" (the pipeline file says "Washington").

## Checks
- Lint, typecheck and build pass. Tests at that point: 1028 pass, 16 skipped, 0 fail.
- `check-layout.mjs --relocate`: the document does not scroll in any city, at 1715x980, 1366x700 or 1280x760.
- Screenshots: `~/Desktop/Projects/relocate-design-pass-screenshots/pass6`. A 404 seen in that run was the map host lacking a font
  for the Osage script near Tulsa; background labels now give the Latin name only.
- Published data: 2,802,320 bytes over eight files, about 772 KB gzipped. Los Angeles is the largest: 1,119,835 bytes.
- Los Angeles load, local server, headless software rendering: list in 0.45–0.7 s, map coloured in 1.3–1.7 s. No network delay
  is included.
- No eval tiers apply to this repository.

## Not met
With six filters or fewer the panel should not scroll. It still does in:
- Washington DC: nearly every profile at 1366x700 and 1280x760 (up to about 300px), some at 1715x980. A flat hazards row is added to
  the six, and long neighborhood names and school rows are tall.
- Los Angeles area: many profiles at 1366x700 and 1280x760 (up to about 260px). School names are listed while ranks are pending.
  Long school lists already scrolled before this pass.
- Portland: one profile by 6px at 1366x700 with the default filters cut to six.
This was measured on the best block group of each listed neighborhood, not on every block group.

## Next
`git log --oneline fb54a01..HEAD`, then `VITE_SHOW_RELOCATE=true npm run dev` and open `/relocate`.

# (re)Locate: the desktop page fits the window

> Written when the page had three cities, and when a build without the flag still included their data files. It now has eight
> cities and such a build leaves the files out.

## What changed
- At 900px and up, the site header, the map stage and the closed "Data and credits" bar fill the window, with no vertical scrolling.
  The bar's height is one CSS variable (`--rl-foot`, 2.75rem) used by both the bar and the stage.
- "Data and credits" is closed by default at every width. On a wide window, opening it puts the credits below the map and scrolls the
  bar to the top; closing returns to the top. No smooth scrolling under reduced motion. Below 900px nothing scrolls by itself.
- The "Data and credits" link in the map legend is gone. The map's attribution line stays.
- The site's "Build" line is hidden on this page at 900px and up.
- US spelling in the page's own text. Text from the city files is unchanged, so their "licence" and "labelled" remain in the credits.
- Removed a sentence in "How the score works" that still said map colors follow rank. They have followed the score's value since the
  previous change.
- New layout check, `scripts/check-relocate-layout.mjs`, run first by `npm run check:layout` (alone with `-- --relocate`).

Nothing was put to you to choose mid-session.

## The cost: the panel is 44px shorter
Block groups whose profile fits without scrolling, before (d1285e0) and after:

| Window | Portland (525) | Seattle (537) | Los Angeles area (3,169) |
| --- | --- | --- | --- |
| 1715x980 | 525 to 525 | 537 to 537 | 3146 to 3040 |
| 1366x700 | 143 to 6 | 432 to 1 | 56 to 16 |
| 1280x760 | 523 to 329 | 537 to 489 | 1399 to 283 |

At 1366x700 nearly every profile now scrolls inside the panel. Winning that back means a tighter profile layout, which was not asked
for.

## Differences from the mock
- The bar is 44px tall; the mock's is about 43px.
- The credits are the real ones: more cards, of uneven height, with the map's three notes as a bulleted list.
- An opened credits section is at least a window tall, so that the bar can always be scrolled to the top.

## Checks
- Tests: 1024 pass, 16 skipped, 0 fail. Lint, typecheck and build clean. No eval tier applies (no model calls).
- (re)Locate layout check: 0px of document scroll in 52 states at each of 1715x980, 1366x700 and 1280x760 (three cities, every
  "Color by" option, with and without an area open); the bar is full width at the foot, and Enter and Space work it.
- Other layout checks: same output as before (the default run still ends in the crash it has on `origin/main`; `--home` passes).
  `--style` was not rerun.
- A window 677px high or less scrolls (checked at widths 1715, 1366 and 900).
- With the flag off: no trace of the page in the build. `public/` unchanged.

## Not tested
A real phone or tablet, Safari, Firefox, a screen reader, browser zoom or enlarged default text, and a real GPU.

## Next
`git diff d1285e0` in `portfolio-site-relocate`. Screenshots: `../relocate-design-pass-screenshots/pass4/`.

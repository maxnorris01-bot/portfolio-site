# (re)Locate: the profile panel on short desktop windows

> Written when the page had three cities, and when a build without the flag still included their data files. It now has eight
> cities and such a build leaves the files out.

## What changed
- With an area open, the right panel runs from under the site header to the foot of the window. The closed "Data and credits" bar
  stops at its left edge. With no area open the bar is full width.
- Opening the credits makes the bar full width again and the panel ends with the map stage, so nothing lies over the credits.
- In windows 850px high or less (900px wide and up), the panel's padding, row padding and header spacing are tighter, and the two
  histograms are at least 22px high, which puts the tallest bar at 19.8px or more. No text is smaller and nothing is hidden.
- The layout check (`scripts/check-relocate-layout.mjs`) now also checks the panel reaches the foot, the bar's width in both states,
  and that the panel does not lie over opened credits.

Nothing was put to you to choose mid-session.

## Profiles that fit without scrolling
A profile counts only if the drawn bar area of its histograms is at least 19px. In brackets: the count that fits regardless.

| Window | Build | Portland (525) | Seattle (537) | Los Angeles area (3,169) |
| --- | --- | --- | --- | --- |
| 1715x980 | d1285e0 | 525 | 537 | 3084 (3146) |
| 1715x980 | 3c66c10 | 525 | 537 | 2971 (3040) |
| 1715x980 | now | 525 | 537 | 3084 (3146) |
| 1366x700 | d1285e0 | 13 (143) | 203 (432) | 24 (56) |
| 1366x700 | 3c66c10 | 6 | 1 | 15 (16) |
| 1366x700 | now | 525 | 537 | 1816 |
| 1280x760 | d1285e0 | 519 (523) | 537 | 1388 (1399) |
| 1280x760 | 3c66c10 | 146 (329) | 449 (489) | 57 (283) |
| 1280x760 | now | 525 | 537 | 2681 |

## Things to know
- "19px" was read as the area the bars are drawn in. The histogram's box was already 19px; its tallest bar was 17px.
- At 1715x980 the panel is identical to d1285e0 (every element's position, size and font size, all 4,231 profiles). It is 44px
  taller than at 3c66c10, which is the first change asked for. 62 Los Angeles profiles there fit but have a 17px bar area; raising it
  would have changed how the panel looks at that size.
- The panel is exactly as tall as at d1285e0 at all three sizes (906, 626 and 686px). In windows under 634px high, where the page
  already scrolls, it is up to 44px taller.
- 1,353 Los Angeles profiles at 1366x700 and 488 at 1280x760 still scroll inside the panel.

## Checks
- Tests: 1024 pass, 16 skipped, 0 fail. Lint, typecheck and build clean. No eval tier applies (no model calls).
- No-scroll layout check: all targets met at 1715x980, 1366x700 and 1280x760.
- With the flag off: no trace of the page in the build.

## Not tested
A real phone or tablet, Safari, Firefox, a screen reader, browser zoom or enlarged default text, and a real GPU. The site's other
layout checks were not rerun (only (re)Locate's styles and check changed). Opened profile sections were not measured for fit.

## Next
`git diff 3c66c10` in `portfolio-site-relocate`. Screenshots: `../relocate-design-pass-screenshots/pass5/`.

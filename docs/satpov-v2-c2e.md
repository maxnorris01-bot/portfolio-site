# SatPOV v2 C2e: header and chip panel corrections

Scope: `src/satpov2` only (avoid.ts, craft.css). No shared files touched. Checks: headless Chromium, real mouse clicks and Tab presses, craft fixture on. Scripts and screenshots are under `/tmp/c2e/` (not committed). Looks are for Max to judge.

## Item 1: the Find buttons in the header row

**Cause.** C2d let `avoid.ts` add the class `sp2-hdrwrap` whenever the chip strip's scroll width plus the three buttons did not fit (ten chips ~843 px + buttons ~453 px against a ~1,222 px scene). That class moved the buttons to a second row (`.sp2-bar` top 52 px) and pushed the left strip one button lower.

**Fix.** The wrap decision is gone from `avoid.ts` (the code got shorter) and from the CSS.
- Wider than 900 px: one row. Chips are tighter (padding 7 px instead of 10, gap 4 px), the three buttons are tighter (padding 9 px, 13 px font, 4 px gaps). The chip row scrolls inside the room the buttons leave (`--sp2-grp`, unchanged), with a 24 px fade on its right edge. The browser scrolls a focused chip into view. There is no left fade (not built).
- 900 px and narrower: the page CSS (B9) already puts the buttons on a row under the chips; the three buttons are tighter (padding 5 px at 600 px and narrower) so all three share that row at 390 px.
- Tab order is unchanged: chips, Find a star, Find spacecraft, Back, then the left strip.

**Which fix was needed.** 1280: tightening only (strip scroll width 861 = client width 861 with Back shown; 1009/1009 in the system view). 1024: tightening plus scroll (scroll width 788 against 616 client width in the Earth view, 764 in the system view). 390: two rows (chips scroll in row 1; the three buttons in row 2; the left strip under row 2).

**Check** (`/tmp/c2e/h.mjs`, rects in page pixels, header = `.sp2-nav`):

| Width | View | Header | Find a star | Find spacecraft | Back | Left strip button 1 | Strip top − header bottom | One row, no overlap |
|---|---|---|---|---|---|---|---|---|
| 1280 | system | 146–194 | 1038–1122 @152 | 1126–1239 @152 | hidden | none | n/a | yes |
| 1280 | Earth, Back shown | 146–194 | 890–973 | 977–1091 | 1095–1239 | 41,196–228 | 2 px | yes |
| 1280 | View from here, both cards | same as Earth | same | same | same | same | 2 px | yes |
| 1024 | system | 138–186 | 788–871 @144 | 875–988 | hidden | none | n/a | yes |
| 1024 | Earth, Back shown | 138–186 | 639–723 | 727–840 | 844–988 | 36,188–220 | 2 px | yes |
| 1024 | View from here, both cards | same | same | same | same | same | 2 px | yes |
| 390 | system | 244–292 | 176–252 @301 | 256–361 | hidden | none | n/a | buttons share row 2 |
| 390 | Earth, Back shown | 244–292 | 36–111 @301 | 115–221 | 225–361 | 29,345–377 | 53 px (below the buttons row, 8 px under it) | no overlap |
| 390 | View from here, both cards | same | same | same | same | same | same | no overlap |

The C2c baseline (git worktree at `1652300`, same script): left strip top − header bottom = 2 px at 1280 and 1024, which the new layout matches. Tab order checked at all three widths: System chip, Find a star, Find spacecraft, Back, Show moons.

Screenshots: `/tmp/c2e/h-new-<width>-{system,earth,vfh-cards}.png` (baseline `h-c2c-...`).

## Item 2: chip panels while the satellite card is open

**Cause.** C2d only moved the card away from whatever panel opened, so the card moved by a different amount for each of System, Sun, Mercury and Venus, and the panels sat at different places.

**Fix.** One CSS rule in `craft.css`: when the satellite card is open and the expanded chip is System, Sun, Mercury or Venus, the panel's left is `8px !important` (the System panel's left edge; it overrides the inline `left` that `topnav.ts` sets). `avoid.ts` is untouched and moves the card the least that clears the panel (right edge + 16 px). Without the satellite card the rule does not apply and panels open under their chips (C2c). All panels, System included, are 300 px wide in the code, so the System panel is not wider than the Sun, Mercury and Venus panels; each panel keeps its own width.

**Check** (`/tmp/c2e/c.mjs`, real clicks, satellite selected, View from here, a star card open). Panel left minus System panel left; card left minus panel right; "down" = the card did not move sideways because a move right would land on the star card:

| Width | Chip | Panel (l–r) | Panel left − System | Satellite card | Card left − panel right | Star card | Overlaps |
|---|---|---|---|---|---|---|---|
| 1280 | System | 37–337 | 0 | 353–657 | 16 | 935–1239 | none |
| 1280 | Sun | 37–337 | 0 | 353–657 | 16 | same | none |
| 1280 | Mercury | 37–337 | 0 | 353–657 | 16 | same | none |
| 1280 | Venus | 37–337 | 0 | 353–657 | 16 | same | none |
| 1280 | Earth | 337–637 | 300 (under chip +1) | 41–345, down to y 437 | n/a | same | none |
| 1280 | Mars, Jupiter, Saturn | 405 / 470 / 549 | under chip (+1) | 41–345, not moved | n/a | same | none |
| 1280 | Uranus | 622–922 | under chip | not moved | n/a | same (935) | none |
| 1280 | Neptune | 702–1002 | under chip | not moved | n/a | down to y 415 (C2d rule) | none |
| 1024 | System, Sun, Mercury, Venus | 32–332 | 0 | 348–652 | 16 | 684–988 | none |
| 1024 | Earth, Mars, Jupiter | 300 / 301 / 294 | under chip | down (y 429 / 449 / 432) | n/a | same | none |
| 1024 | Saturn | 372–672 | under chip | not moved | n/a | same | none |
| 1024 | Uranus, Neptune | 448 / 525 | under chip | not moved | n/a | down to y 407 | none |

After Deselect the satellite card is gone, and Sun, Mercury and Venus panels open under their chips (left − chip left = +1 px at 1280 and 1024; 118 / 176 / 263 at 1280).

Notes: at 1280 and 1024 the Earth panel (and at 1024 Mars and Jupiter) overlaps the card's natural place by a few pixels, so the card moves; moving it right would land on the open star card, so it goes down (the C2d rule), and with no star card it would move right. A 2 px page shift appears in the Uranus and Neptune rows (the chip's scrollIntoView moves the page); it is not a layout change. Item 2 was not checked at 390 (the "down" rule stays).

Screenshots: `/tmp/c2e/c-<width>-{open,closed}-<chip>.png`.

## Budgets and gates
See the report. Gate scripts: no selector or position they use changed (class names are the same), so none were edited. Not run (final gate round): Earthlook, Hand-off, Nav, Navintent, click-jitter, flags, contrast, readability, Moons, moonfly, moonlock, craft, corner, shells, tails, skytools, earthsat, craftorbit.

## Unconfirmed
- 600–900 px wide (two header rows, C2d's size rules moved to a media query) was not screenshotted.
- No fade on the chip row's left edge.
- The fade mask is always on at widths above 900 px; when the chips fit it only dims the empty padding.

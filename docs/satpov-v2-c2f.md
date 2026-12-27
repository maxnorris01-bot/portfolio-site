# SatPOV v2 C2f: chip panel rule, labels follow the camera, deeper zoom

Checks: headless Chromium, real clicks/drags/wheel, craft fixture on. Scripts and screenshots in `/tmp/c2f/` (not committed). Looks are for Max to judge.

## Item 1: one panel rule by geometry
**Cause.** C2e's rule was a CSS override keyed by the chip names System, Sun, Mercury and Venus. When C2d/C2e tightened the chips, Earth's natural spot (panel 307..607 in scene px, chip at 336) began to overlap the card (41..345), so Earth's panel pushed the card while sitting under its chip, unlike the four that load at the left edge.
**Fix.** New `src/satpov2/slot.ts` (craft chunk, no sky growth): for the open panel and the open satellite card it takes the panel's natural box (the `left` topnav.ts writes, its real width) and the card's unshifted box; if they overlap or are closer than 16 px it adds class `sp2-slot` (CSS `left: 8px !important` = the System panel's left edge, the same for every chip), and avoid.ts moves the card by the least amount (card left = panel right + 16). Re-evaluated on every hidden/style change (open, card open/close, topnav re-placing on resize) and on window resize. The card's shift is the existing 150 ms transition (none under reduced motion). The CSS name-keyed rule is removed.
**Check** (`/tmp/c2f/c.mjs`, real clicks; scene px; natural = panel's own left before the slot; slot left is 8 → 37 on the page):

| Width | Chip | Natural left | Slot? | Final panel left (page) | Card left (page) | Card − panel right | Overlaps |
|---|---|---|---|---|---|---|---|
| 1280 and 1290 | System | 8 | yes | 37 | 353 | 16 | none |
| 1280 and 1290 | Sun | 89 | yes | 37 | 353 | 16 | none |
| 1280 and 1290 | Mercury | 147 | yes | 37 | 353 | 16 | none |
| 1280 and 1290 | Venus | 234 | yes | 37 | 353 | 16 | none |
| 1280 and 1290 | Earth | 307 | yes | 37 | 353 | 16 | none |
| 1280 and 1290 | Mars | 376 | no | 405 | 41 (unmoved) | n/a | none |
| 1280 and 1290 | Jupiter | 441 | no | 470 | 41 | n/a | none |
| 1280 and 1290 | Saturn | 520 | no | 549 | 41 | n/a | none |
| 1280 and 1290 | Uranus | 595 | no | 622 | 39 (page shifts 2 px, see C2e) | n/a | none |
| 1280 and 1290 | Neptune | 675 | no | 702 | 39 | n/a | none |
| 1024 | System, Sun, Mercury, Venus, Earth, Mars, Jupiter | 8 / 89 / 147 / 234 / 276 / 278 / 271 | yes | 32 | 348 | 16 | none |
| 1024 | Saturn, Uranus, Neptune | 348 / 425 / 503 | no | 372 / 448 / 525 | 36 / 36 / 34 (unmoved) | n/a | none |

The 1290 run uses a 1290 px window; its numbers match 1280 (the scene is the same width within a pixel because the page is centred with a maximum width). The star card, left strip and header showed no overlap in any row (the script's `hits` was empty in all). After Deselect, Sun, Mercury, Venus and Earth open under their own chips (left − chip left = +1 px; no slot class). Screenshots: `/tmp/c2f/c-<width>-{open,closed}-<chip>.png`.

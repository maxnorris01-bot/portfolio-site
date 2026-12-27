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

## Item 2: planet names follow the look camera
**Cause.** In View from here the planet and Sun names are DOM labels that `mount.ts` places with `names.update` from `earth.pose()`. That gave the engine camera's position and up only: the look target was hard-coded to Earth's centre, the field of view was v2's own `view.fov`, and `camera.ts` `project()` built its right vector from world up `[0,1,0]` and ignored the pose's `up`. The engine camera in View from here is turned by the drag (yaw/pitch about the look's own up), so labels were projected as if the camera still looked at Earth with world-y up. Planets in the Earth direction were drawn at wrong, never-moving places; those looking Out are hidden as "behind the camera". There are no v2 planet marker/glow sprites under the engine canvas in this view (v2 draws nothing when the engine is shown); with the engine canvas hidden only the star backdrop remained, so the "glows" are the backdrop's.
**Fix.** `earthhandoff.ts` `pose()` also returns the engine's look point (`tg`) and field of view (`fov`); `mount.ts` builds the labels' pose from them; `camera.ts` `project()` uses `pose.up` when present (v2's own poses carry none, so they are unchanged). Page chunk net: 62,485 B (limit 62,500): the `at()` helper and `labels.update` optional fields shorten the code that the new fields lengthen.
**Check** (`/tmp/c2f/o2.mjs`, Earth view, satellite CALSPHERE 1 #12 at 975 km, View from here, real drag of 150 px left on the view, real wheel at the centre; planets found by dragging until labels showed). Pixel shifts (x, y) of label vs the nearest catalog star to it (distance 5–13 px):

| Look | Label | Label shift | Nearest star | Star shift | Star distance to label |
|---|---|---|---|---|---|
| Out | Saturn | (147, −15) | HIP index 4691 | (144, −13) | 7 px |
| Out | Neptune | (147, −10) | 6045 | (144, −9) | 8 px |
| Ahead | Saturn | (138, 2) | 4691 | (138, 4) | 7 px |
| Ahead | Neptune | (138, 1) | 8099 | (138, 3) | 5 px |
| Down | Saturn | (211, 7) | 10277 | (218, 5) | 7 px |
| Down | Neptune | (183, 2) | 12844 | (185, −2) | 13 px |

All within 3 px except Down/Saturn (7 px in x), where the nearest star is 7 px away in a look where the shift changes by about 0.5 px per px of position; I did not separate that from a real error, so it is UNCONFIRMED. Wheel zoom about the view centre (label radius from the centre, before → after, vs the nearest star): 2 notches: Neptune 1.44 (Out), 1.41 (Ahead), 1.40 (Down) vs stars 1.41; 5 notches: labels left the view in the Out/Ahead/Down cases (field 28°), stars scaled 2.28–2.29. Before the fix no label appeared at all with the same drags (Out: none in 14 drags); the old labels moved (44, 138) in the one case they showed, against stars moving (140, 0). Screenshots: `/tmp/c2f/o2-<look>-{0,1,w2,w5}.png`, `o-before-*.png`, `o-after-*.png`. Zoom buttons and Find a star pans go through the same engine camera as the drag and were not separately screenshotted. Craft labels in View from here were not checked (v2's craft layer is drawn with v2's pose before the engine branch; UNCONFIRMED).

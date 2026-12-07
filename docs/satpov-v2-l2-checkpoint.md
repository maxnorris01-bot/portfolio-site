# SatPOV v2 L2: star and Milky Way backdrop (shipped look)

Branch `feat/satpov-v2-l2-backdrop`. Gates are headless (SwiftShader); Safari numbers are Max's. The bucket answers only the production origin and localhost, so the gates serve the glow atlas from `/tmp/glow-o7.jpg` (a read of `stars/v1/glow-o7.jpg`; nothing is written).

## What shipped
- `src/satpov2/backdrop.ts` (new, lazy chunk): the 118,217 Hipparcos stars from the site's own static `public/data/stars/hipparcos.bin` (same origin) and the Gaia glow atlas `stars/v1/glow-o7.jpg` (bucket, read only), drawn in a pass of their own that takes only the view's orientation (at infinity), in v2's ecliptic frame. Whole-system star caps 150,000 desktop (all 118,217), 50,000 phone. At most two attempts per file; on failure the page stays on the plain dark sky. The credit line (Hipparcos and Gaia DR3, CC BY-NC 3.0 IGO) shows only while the sky is drawn and hides with the canvas during the Earth hand-off. The sky pauses while GlobeEngine shows and frees its GPU memory when the page is left.
- Shared files, all in `src/satpov2/`: `view.ts` (the optional `sky` layer), `mount.ts` (one lazy-import line), `settings.ts` (the backdrop levels), `SatpovV2Page.css` (the credit). `src/globe/` has 0 changed lines.
- Max's tuned values are the default: `settings.ts` backdrop glow 0.07, cap 0.03, size 1.35, bright 1, dim 0.35 (while a planet is focused); the lazy module's fallback defaults master 4.5, gamma 1.35, saturation 0.5, phone dim 1 (0 B in the v2 chunk).

## Numbers
- S3 at Max's values, sky ON, DPR 2, 1280x640 (mean sky around each element; the earlier brightest-pixel numbers in brackets): outer rings min 4.78 (2.93), tail heads min 6.44 (3.57), marker cores min 6.79 (3.79), labels min 5.62 (3.19); sky luminance mean 0.0186, max 0.981 (a single star pixel). Per planet (new / old): rings Mars 5.56/3.24, Jupiter 6.15/3.76, Saturn 6.93/4.18, Uranus 6.68/4.03, Neptune 4.78/2.93; tail heads Jupiter 11.03/6.27, Saturn 11.49/4.20, Uranus 11.55/6.47, Neptune 6.44/3.57; marker cores Mercury 12.12, Venus 11.09, Earth 9.10, Mars 9.68/5.50, Jupiter 11.46/6.50, Saturn 11.62/6.61, Uranus 11.62/6.47, Neptune 6.79/3.79; labels Jupiter 7.98/6.32, Saturn 6.94/3.85, Uranus 6.28/3.92, Neptune 5.62/3.19. The inner four rings have too few samples clear of the Sun at this view (bright.mjs measures them in the inner view).
- Master sweep at the other values fixed: 2 passes, 6 passes (marker cores 6.05, labels 5.00), 12 fails (tail heads 4.04, marker cores 4.20, labels 3.47), 24 fails.
- Equality: the normal page's mean pixel level equals the `?tune=1` page's at the same values (32.61 against 32.61).
- First paint of the backdrop: 1,020,450 B (945,768 Hipparcos + 74,682 glow; cap 2 MB).
- Chunks: main 244,772 B, +0 B. Backdrop lazy chunk 4,776 B (cap 12,000), plus the existing shared `glow` chunk it imports (1,955 B and 208 B): 6,939 B. v2 chunk 51,810 to 52,102 B, +292 B (cap +300 B, margin 8 B).
- Diff of the baked change (against 2bcab14): `scripts/satpov-v2-gate/stars.mjs` 52 lines, `src/satpov2/backdrop.ts` 4, `src/satpov2/settings.ts` 2 (40 insertions, 18 deletions).

## Labelled gate amendments
- S1 glow: the old rule (brightest region within 3 degrees of the galactic centre) was wrong, because dust hides the centre in visible light; the atlas's brightest texel lies in the Sagittarius bulge, 7.32 degrees away. New rule: brightest texel within 10 degrees and plane glow at least 5 times the high-latitude mean (27.0 in linear light). Control: an atlas rolled a quarter turn fails.
- S6: stars come from the site's own static `hipparcos.bin`, the glow from the bucket.
- S3 measure (Max's decision, values baked): each ring, tail head, marker core and label is judged against the MEAN sky luminance over its box expanded by 6 css px (the sky-only render holds none of the element's own pixels), not the brightest sky pixel within 6 px. No rule is below its bar under the new measure, so no guard bar was needed; the marker-core bar is 4.5:1 (it was 7:1, my own choice, stricter than WCAG's 3:1 for graphics). Controls: a synthetic bright patch (luminance 0.9) behind a label fails the label rule (0.46:1); a master of 12 fails.
- Old gates run with the sky on through a preload (`sky-on.mjs`); pixel-versus-clear-colour detectors are isolated (part-isolating shots hide the sky, moons pages use `?sky=0`, the hand-off harness draws the v2 frame without the sky when it reads disc and line pixels, landing runs without the sky route and ignores the browser's resource-failure lines with a control that a real console error still counts).
- Gates added: S5 in handoff.mjs (0 sky draws over 20 frames while the engine shows, credit hidden, both back after Back), S9 dispose in stars.mjs (control: a build without the sky's dispose fails).

## Chain at the baked values, sky on, against main's baselines
Tests 936, tsc, lint, build pass; flags 27 of 27 and its control 27 of 27; stars 16 of 16 (S1 frame and glow, S2, S4, S6, S9, S3, equality, each with its control); moons 40 of 40; tails 31 of 31; bright 19 of 19; solar 17 of 17; nav 54 of 54; focus F3 and F8 fail (baseline); landing 15 of 16, Saturn 390 fails (baseline); rings the three known rows; L3 16 of 20 (O2, O5 x3, equal to main's numbers); contrast 58 of 78 twice, the same three rows; hand-off 12 of 17 (the five known fails, S5 passing). The production build has no tuning-panel strings (`Tuning (dev)`, `sp2-tune`, `tunepanel`) and no panel chunk. No noindex in `src/` or `vercel.json`.

## Known notes
- The page leaves 16 textures over three visits in main's own teardown, with or without the sky (the S9 check compares against the same page without the sky). Not fixed here.
- The sky stays off on Vercel preview deployments: the bucket's CORS allows only production and localhost (the Hipparcos stars still draw, same-origin, but the sky needs both files).
- Numbers are from the headless software renderer; Safari is Max's.
- The Gaia DR4 comparison is parked.

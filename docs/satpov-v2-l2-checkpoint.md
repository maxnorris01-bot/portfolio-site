# SatPOV v2 L2: star and Milky Way backdrop, round 2

Branch `feat/satpov-v2-l2-backdrop`. Gates headless (SwiftShader). The bucket answers only the production origin, so the gates serve the glow atlas from `/tmp/glow-o7.jpg` (a read of `stars/v1/glow-o7.jpg`; nothing is written).

## What is committed
- `src/satpov2/backdrop.ts` (new, lazy): Hipparcos stars and the Gaia glow atlas, drawn in a pass of its own that takes only the view's orientation (so it is at infinity), in v2's ecliptic frame (astronomy-engine's ICRS to ecliptic rotation, then v2's axes). Stars: the 118,217 Hipparcos stars from the site's own static `public/data/stars/hipparcos.bin` (same origin, the file the Earth view already uses); glow: `stars/v1/glow-o7.jpg` from the bucket (read only). Whole-system star caps: 150,000 desktop (all 118,217), 50,000 phone. Two attempts per file at most; on any failure the sky stays off and the page is the plain dark sky. The credit line (Gaia and Hipparcos, CC BY-NC 3.0 IGO) shows only while the sky is drawn and hides with the canvas during the Earth hand-off (CSS).
- Shared files, all in `src/satpov2/`: `view.ts` (one optional layer `sky`, drawn after the clear; `Layers.sky`), `mount.ts` (one lazy-import line), `settings.ts` (the `backdrop` levels: glow 0.07, cap 0.014, size 1, bright 1, dim 0.35 while a planet is focused), `SatpovV2Page.css` (the credit). `src/globe/` has 0 changed lines.
- The sky frees its GPU memory when the page is left (a MutationObserver in the lazy chunk, so no cost in the v2 chunk).
- Tuning-only levels (master brightness, glow gamma, glow saturation, phone dim) are read with fallbacks inside backdrop.ts; the dev panel adds them to the settings object. They go into settings.ts when Max's values are baked.

## Gates (stars.mjs, 14 of 14, each with a failing control)
- S1 frame: galactic pole and centre 0.00 deg from the ecliptic-frame truth (computed from the J2000 obliquity); the catalogue stars use the same rotation (1e-6 units). Control: unrotated backdrop (centre 113 deg off).
- S1 glow, AMENDED: the old rule (brightest region within 3 degrees of the centre) was wrong, since dust hides the centre in visible light and the atlas peak is in the Sagittarius bulge. New rule: the atlas's brightest texel within 10 degrees of the centre (7.32 deg) and glow within 5 degrees of the galactic plane at least 5 times the mean beyond 30 degrees (27.0 times, in linear light). Control: an atlas rolled a quarter turn (brightest texel 79.8 deg off, plane ratio 0.60).
- S2 at infinity: the same orientation from four distances and targets leaves a star where its direction projects (within 1 px) and unmoved between them (0.15 px). Control: the sky attached to the scene moves it.
- S4 fallback: data blocked, page usable, 0 errors, each file asked for at most twice.
- S6, AMENDED text: stars from the site's own `hipparcos.bin`, glow from the bucket. First paint 1,020,450 B (945,768 + 74,682; cap 2 MB). Star counts 118,217 desktop, 50,000 phone.
- S9 dispose: three visits to /satpov-v2 add no live WebGL buffers or textures beyond what the same page leaves with the star data blocked (16 textures over the visits either way: the page's own, not the sky's), no animation frame after leaving, 0 live contexts at the end. Control: a build without the sky's dispose leaves 8 buffers and 1 texture more per visit and fails.
- S3: with the sky ON at DPR 2, against the local sky behind each: outer rings 4.58:1 (3), tail heads 8.24 (4.5), marker cores 8.75 (7), labels 7.13 (4.5). Brightness limit: scaling the whole sky by a master multiplier, the highest level tried that still passes is 2 (cores 7.07:1); 2.5 fails (cores 6.32). The binding rule is the marker core's 7:1. Control: master 12 fails.
- S5 (handoff.mjs): the sky is not drawn while the globe engine shows (0 draws over 20 frames), its credit is hidden then, and both return after Back.

## Old gates with the sky on, branch against main
Run with `node --import scripts/satpov-v2-gate/sky-on.mjs ...` (serves the glow so the sky loads). Pixel-versus-clear-colour detectors that cannot work with a sky behind them are isolated, labelled:
- harness part-isolating shots (tails, bright, markers-only, own line) hide the sky while they shoot; handoff harness draws the v2 frame without the sky when it reads disc and line pixels; moons.mjs pages use `?sky=0` (M1, M2, M3 compare pixels with the clear colour and with main); landing.mjs runs on the real page without the sky route and ignores the browser's resource-failure lines (the sky asks twice and gets 404; a control shows a real console error is still counted). With the sky on, landing measured 0 of 16 (the disc detector reads against the clear colour), which is the control that the isolation is needed.
- Results: tests 936, tsc, lint, build pass; flags 27 of 27 and its control 27 of 27; moons 40 of 40; tails 31 of 31 (sky on); bright 19 of 19 (sky on); solar 17 of 17; nav 54 of 54 (sky on); focus F3 and F8 fail (baseline); landing 15 of 16, Saturn 390 fails (baseline); rings the three known rows; L3 16 of 20 (O2, O5 x3, equal to main's numbers); contrast 58 of 78 twice, the same three rows (sky on); hand-off 12 of 17 (the five known fails, plus the new S5 passing).
- Solar's views are made by createSolarView directly (no sky is attached outside mount), so its sky-on case is covered by the mount-based gates above.

## Chunks
Main chunk 244,772 B, +0 B. Backdrop lazy chunk 4,774 B (cap 12,000), plus the existing shared `glow` chunk it imports (1,955 B and 208 B): 6,937 B in all. v2 chunk 51,810 to 52,100 B, +290 B (cap +300 B, margin 10 B). No noindex in `src/` or `vercel.json`.

## Dev tuning panel (not committed)
`src/satpov2/tunepanel.ts` (from the kept file, with a Sky group: overall brightness 0.2 to 6, glow brightness, glow gamma, glow saturation, glow cap, star brightness, star size, focused dim 0 to 1 (1 = none), phone dim) and the two lines in `src/satpov2/SatpovV2Page.tsx` (shown with `?tune=1`). 29 sliders; JSON copy-out includes the new values; persists; Reset returns to the committed values. A production build has none of the panel's strings and its v2 chunk is byte-identical to the committed build.

## Bent or unverified
- The glow attaches only if both data files load; if the bucket answers a non-production origin with no CORS header (a preview deployment), the sky is off and the browser logs one CORS line per attempt.
- Headless software renderer, not Safari. The sky levels are starting values for Max.

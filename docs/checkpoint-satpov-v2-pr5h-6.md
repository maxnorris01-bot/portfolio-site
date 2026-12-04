# SatPOV v2 PR 5h checkpoint 6: Uranus colour build met every rule but one by 0.05; checkpoint 3's uranus.jpg stays

Branch `feat/satpov-v2-smart-fills`. Max's decision of 2026-12-03: ship the colour build with three labelled exceptions, **"at these numbers and no worse"** (recorded first, in `docs/satpov-v2-pr5h-uranus-amendment-4.md` and `docs/satpov-v2-pr5h-exceptions.md`).

**No product file differs from checkpoint 3** (`git diff 13a6710 -- src public` is 0 lines). Bytes added by this checkpoint: 0 (`uranus.jpg` 13,199 B, +3,807 B over main).

## The one miss

**Blue channel at the 4 N join: 4.95 on the shipped JPEG, against the granted 4.90** (red 1.54 and green 2.95 are inside). Max's 4.90 is the pre-JPEG number from checkpoint 5b; JPEG encoding adds 0.05. His condition is that a shipped file worse than any granted number keeps checkpoint 3's `uranus.jpg`, so it stays.

**The colour build is preserved:** branch `wip/satpov-v2-pr5h-uranus-colour` (commit `36465b8`: colour `uranus.jpg`, 13,785 B, plus the longer credit line and its wording checks). A one-line extension of the blue-join exception to 4.95 lets it be adopted as is.

## Colour build, every rule on the shipped (JPEG) file

**Build:** same inputs and gains as 5b, nothing re-tuned. The BMP and JPEG are byte-identical to the 5b build, and two fresh builds are byte-identical.

| Rule | Result | |
|---|---|---|
| Coverage; mask; pixels lacking a channel | 100%, 0 filled; `uranus-hst-mask.json` 0; red 0, blue 0 | PASS |
| Mixing (colour from under half of the green weight; limit 2%) | red 0.00%, blue 0.44% | PASS |
| Green channel vs today's | identical before JPEG; after JPEG mean 0.746, max 4 | PASS |
| Blank pixels (luma under 10) | 0 | PASS |
| Hue overlay check | 0 (the real colour is not flagged) | PASS |
| I3 and J4 orientation | PASS; control FAILS on every body | PASS |
| E5 join | 4.95 against 5.19 (before JPEG 4.90 against 5.49) | PASS |
| Block check | vertical run 8 against 9 (before JPEG 7 against 8); control (5g Neptune amendment 2) FAILS, 21 against 14 | PASS |
| **Seam** | 1.68 against 1.01 before JPEG; 2.99 against 2.4 after: **exactly the granted numbers** | PASS (granted) |
| Gains | R 1.616, **2.129** (2001), 1.925, 1.898; B 0.730, 0.713, 0.834, 0.840 (1997, 2001, 2003, 2006). Red 2001 is the granted exception (bound 2.13). | PASS (granted) |
| Colour (a) no saturated cyan | south mean chroma 60.98, north p95 90.0 | PASS |
| **Colour (b) join colour** | differences R 1.54, G 2.95, **B 4.95**; granted B 4.90 | **FAIL by 0.05** |
| Colour (c) hue range | 53.5° against the single tint's 2.1° (the first measurement, pre-JPEG, was 236.5° against 169.5°; low-chroma pixels make hue unstable, so both are reported) | PASS |
| Lazy loading and 404 | 14 of 14 | PASS |
| Credit box (the longer line), 390 / 1011 / 1280 | contrast 15.56 / 17.33 / 17.33, overlaps 0, wording true | PASS |
| Tests, typecheck, lint | 936 pass, 0 fail; both pass | PASS |
| PR 1 flags | 27 of 27 | PASS |
| Main chunk | 244,772 B, +0 | PASS |

**Variation over the calibration band** (12.0 to 4.5 N): OPAL red/green 1.11%, blue/green 0.04%; Hubble 0.55 to 1.17% and 0.29 to 0.66%. Mean OPAL red/green 0.626; Hubble 0.29 to 0.39 (the reason for the large red gain).

**Credit line (on the preserved branch):** "…south of 4° N: Hubble archive images (NASA, ESA, STScI; MAST) in blue, green and red filters of Jul 1997 (F467M, F547M, F673N), Jul 2001 (F467M, F547M, F658N), Aug 2003 (F435W, F550M, F658N) and Jul–Aug 2006 (F435W, F550M, F658N), low resolution, colour scaled to match. Cloud tops as of those dates, not the planet's present appearance."

## Shipped branch, unchanged control: Jupiter and Neptune
Rendered again from the shipping branch (`jupiter-*`, `neptune-*`), unchanged since checkpoint 3.

## Renders and page
- **Renders:** `~/Desktop/Projects/satpov-v2-pr5h-shots/checkpoint-6/`. Uranus, left: shipped (checkpoint 3); right: the colour build:
  - the view Max saw;
  - the south pole lit (1997);
  - 3/4 views across the 4 N join (1997 and 2026);
  - the north pole.

  Also Jupiter and Neptune poles (shipped), and the full-frame shipped Uranus. All pass the hue overlay check.
- **Local page** (shipping branch): `cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev`, then http://localhost:5173/satpov-v2.
- **To see the colour build on a page:** `git worktree add ../pr5h-uranus-colour wip/satpov-v2-pr5h-uranus-colour` and run the same command there.

## Decision for Max
Extend the blue-join exception from 4.90 to **4.95** (the JPEG-encoded value)? If yes, the colour build on `wip/satpov-v2-pr5h-uranus-colour` is ready to adopt with no re-tuning.

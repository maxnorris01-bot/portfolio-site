# SatPOV v2 PR 5h checkpoint 5b: Uranus amendment 4 (colour from Hubble filter frames) FAILED; checkpoint 3's uranus.jpg stays

Branch `feat/satpov-v2-smart-fills`. Rules: `docs/satpov-v2-pr5h-uranus-amendment-4.md`, checkpoint 5a, and Max's go.

**No product file changed since checkpoint 3** (`git diff 13a6710 -- src public` is 0 lines). Bytes added: 0.

## Result: the bounded build failed its automatic gate

**27 extra frames** (blue and red, MAST CC0) were registered like their green frames; 3 visit groups have no blue frame (u43h01 in 1997, j9q351 and j9q354 in 2006).

| Gain (per epoch and filter) | Value | OPAL ratio | Hubble ratio | In 0.5 to 2? |
|---|---|---|---|---|
| R 1997 (F673N) | 1.616 | 0.6261 | 0.3875 | yes |
| **R 2001 (F658N)** | **2.129** | 0.6261 | 0.2941 | **NO** |
| R 2003 (F658N) | 1.925 | 0.6261 | 0.3253 | yes |
| R 2006 (F658N) | 1.898 | 0.6261 | 0.3298 | yes |
| B 1997 (F467M) | 0.730 | 1.0005 | 1.3697 | yes |
| B 2001 (F467M) | 0.713 | 1.0005 | 1.4031 | yes |
| B 2003 (F435W) | 0.834 | 1.0005 | 1.1992 | yes |
| B 2006 (F435W) | 0.840 | 1.0005 | 1.1917 | yes |

**Variation over the calibration band** (12.0 to 4.5 N, four 2-row-group sub-bands; standard deviation as a percentage of the mean):
- OPAL: red/green 1.11%, blue/green 0.04%.
- Hubble: red/green 0.55% (1997), 1.17% (2001), 0.96% (2003), 0.83% (2006); blue/green 0.29%, 0.47%, 0.66%, 0.40%.

**Red 2001's gain of 2.129 is outside the bound: automatic FAIL** (`sources/uranus-color.json`: result "FAIL"). Every red gain is 1.6 to 2.1: Hubble's red is about half of OPAL's red relative to green.

**The rules were not relaxed.**

## Diagnostic build (never shippable; `--diagnostic-ignore-bounds`)

Built only to show Max what bounded gains would have produced (`sources/uranus-color-diagnostic.json`).

| Rule | Diagnostic result |
|---|---|
| Coverage; pixels lacking a channel | 100%; 0 red, 0 blue |
| Mixing: colour from under half of the green weight | red 0.00%, blue 0.44% (limit 2%): PASS. Pixels with any partial mixing: red 8.3%, blue 89.2% (blue is absent in 3 of 15 visits, and the pairing weights are below the green's weights almost everywhere). |
| Green anchor unchanged | **yes:** identical to today's before JPEG (max difference 0); after JPEG against the shipped texture, mean 0.75, max 4 |
| E5 (before JPEG) | 4.90 against 5.49, PASS |
| Block check, vertical run | 7 against 8 (before JPEG), 8 against 9 (after): PASS |
| **Seam** | **FAIL:** 1.68 against 1.01 before JPEG (the exception covers only 1.25); **2.99 against 2.4 after JPEG, worse than checkpoint 3's 1.17** |
| Colour (a) no saturated cyan | PASS: south mean chroma 61.1, north's 95th percentile at the join 90.0 |
| **Colour (b) join colour within 4.0 (max channel)** | **FAIL:** differences R 1.47, G 3.03, B 4.90 |
| Colour (c) wider hue range | PASS: 236.5° against 169.5° (p5 to p95) for the single tint |
| Blank pixels; overlay | 0; 0 |

**It fails three things:** the bounded gain, the join tolerance (b), and the seam. It looks more natural (cream polar tone like the north cap; side-by-side renders below).

## Shipped texture (unchanged; checkpoint 3), re-run

| Rule | Result |
|---|---|
| Coverage; mask; blank pixels; overlay | 100%, 0 filled; 0; 0 |
| E5 | 3.03 against 5.49 before JPEG, 3.09 against 5.19 after |
| Block and seam | vertical 5 against 9, seam 1.17 against 2.4 after JPEG (1.25 against 1.01 before: the granted exception) |
| I3 orientation; J4 control | PASS; control FAILS on every body |
| Lazy loading and 404 | PASS (imagery-preview 14 of 14) |
| Credit box 390, 1011, 1280 | PASS (Uranus: 15.84, 17.33, 17.33; overlaps 0; pr5d-preview 12 of 12) |
| Tests, typecheck, lint | 936 pass, 0 fail; both pass |
| PR 1 flags | 27 of 27 |
| Main chunk | 244,772 B, +0 |

The new colour gates (a), (b) and (c) applied to the shipped texture would give: (c) hue range 169.5°; the join colour matches the north by construction (E5).

## Renders and page
- **Renders** (left: shipped; right: DIAGNOSTIC, not shippable): `~/Desktop/Projects/satpov-v2-pr5h-shots/checkpoint-5b/`. The view Max saw; the south pole lit (1997); 3/4 views across the 4 N join (1997 and 2026); the north pole.
- **Local page** (shipping branch, checkpoint 3's `uranus.jpg`): `cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev`, then http://localhost:5173/satpov-v2.

## Options for Max (no amendments remain)
1. **Keep checkpoint 3's `uranus.jpg`** (shipped now).
2. **Grant a labelled exception** for a colour build: red gain bound 2.13 (6% over), join tolerance (b) 4.9 (against 4.0; below E5's reference 5.49), and a seam of 2.99 against 2.4 after JPEG. The diagnostic would need a new credit line ("colour from real Hubble filter frames…").

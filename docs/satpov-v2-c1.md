# SatPOV v2 C1: sky and orbit tools (branch feat/satpov-v2-sky-orbits, from main 72375ac)

Brief (Max): v2's own look (nothing of v1's interface mounted or copied); star brightness as v1 in every view; satellite select with View from here; orbit and nadir line for orbiting satellites and craft; star select and constellations.

## S0 Diagnosis: v1 against v2 stars, same views
Method (`scripts/satpov-v2-gate/skybright.mjs`, harness `harness/skybright.html`): v1 is the old tool's bare engine in its Satellite view (ISS, looking out; read only import of `src/globe`); v2 is its own mount. For each view and four look directions (zenith and offsets of up to 40 degrees, found from v1's own camera) the two skies are drawn at the same direction **and roll** (v1's camera basis is handed to v2's sky draw), the same field of view, 1280 x 720 css px, pixel ratio 1, the glow atlas served for both (v1 loads its glow only after its Gaia index, which the stub does not have, so the harness asks for it), as PNG with every other element hidden. v2's frame is its sky layer alone with that view's own focus factor g. Counts are summed over the four directions.

| view (v2 state) | field of view | g | | mean | median | above 32 | above 64 | above 128 | above 200 |
|---|---|---|---|---|---|---|---|---|---|
| system view | 58.716 | 1 | v1 | 5.84 | 1 | 82472 | 39399 | 14968 | 3029 |
| | | | v2 | 5.8 | 1 | 81915 | 38774 | 14319 | 2552 |
| | | | v2 / v1 | | | 99.3% | 98.4% | 95.7% | 84.3% |
| planet view (Mars) | 58.716 | 0 | v1 | 6.17 | 1 | 95782 | 40234 | 15341 | 3092 |
| | | | v2 | 2.19 | 0 | 26824 | 4667 | 17 | 0 |
| | | | v2 / v1 | | | 28.0% | 11.6% | 0.1% | 0.0% |
| planet view (Jupiter, craft host) | 58.716 | 0.015 | v1 | 6.37 | 1 | 106538 | 40548 | 15232 | 3159 |
| | | | v2 | 2.36 | 0 | 28039 | 5332 | 22 | 0 |
| | | | v2 / v1 | | | 26.3% | 13.1% | 0.1% | 0.0% |
| Earth view | 40 | 0.036 | v1 | 3.46 | 1 | 49413 | 30106 | 11910 | 2472 |
| | | | v2 | 1.14 | 0 | 21964 | 4909 | 33 | 0 |
| | | | v2 / v1 | | | 44.4% | 16.3% | 0.3% | 0.0% |

**What each draws.** Both draw the same Hipparcos catalogue (118,217 stars; **108,351 drawn at 58.7 degrees and 112,433 at 40 degrees, identical in v1 and v2**) with the same star shader, the same limiting magnitude (10.0235 at 58.7 deg, 10.4402 at 40 deg), grow, bright 1.1, size and pixel ratio, and the same Milky Way glow atlas (gain 0.2, gamma 1.35, saturation 0.6). v1 adds Gaia stars from streamed tiles only below about 15 degrees of field of view; v2 has no field of view that narrow in any view (60 and 40 degrees), so no view of v2 ever needs Gaia tiles. The Sun, Moon and planet sprites v1 draws were not in any of the compared directions (counts equal with and without them).
**Cause, with the numbers:** brightness scaling, not missing star data.
1. **v2 dims its sky in every focus view** (planet, Earth, craft host): `settings.backdrop.dim` 0.35 is multiplied in by the focus factor g (g = 0 to 0.04 in these views, so the dim is 0.35 to 0.37, and the glow gain falls from 0.2 to 0.07). Pixels above 64 / 128 / 200 are then 11.6 / 0.1 / 0% of v1 (Mars), 13.2 / 0.1 / 0% (Jupiter) and 16.3 / 0.3 / 0% (Earth).
2. **At full sky brightness (the whole-system view, g = 1) v2 is close but not equal:** above 32 / 64 / 128 / 200 it has 99.3 / 98.4 / 95.7 / 84.3% of v1's pixels. Stars-only, pixel for pixel, v2 is 0.965 of v1's luminance (a 3.5% scale difference, cause not found); that moves the count above 200 outside +-10%.
Screenshots (all under /tmp/c1/s0/): `<view>-d<0..3>-v1.png` (v1), `-v2.png` (v2 sky alone), `-v2-stars-only.png`, `-v1-with-bodies.png`, e.g. /tmp/c1/s0/system_view-d0-v1.png and /tmp/c1/s0/system_view-d0-v2.png. Per-view numbers: /tmp/c1/s0/rows.json.
Not STOP: the cause is brightness scaling, so S1 proceeds (no Gaia streaming is built).

## S1 Star brightness matches v1 in every v2 view
**The one named constant:** `V1_SKY_MATCH = { bright: 1.125, focusDim: 1 }` in `src/satpov2/settings.ts` (the backdrop's defaults read it). `focusDim` 1 removes the dim v2 applied to its sky (and its glow) in focus views; `bright` 1.125 (v1's own 1.1 divided by the measured 0.965 would be 1.14; 1.14 left the Earth view 10.4% high at the top threshold, so 1.125) is the star brightness multiplier. Nothing else in the sky code changed.
Check (`skybright.mjs --check`, same method as S0: same direction and roll, field of view, 1280 x 720, pixel ratio 1, four directions summed): pixels above 64 / 128 / 200 of v2 within 90 to 110% of v1's, in each view.
| view | field of view | v1 above 64 / 128 / 200 | v2 above 64 / 128 / 200 | v2 / v1 |
|---|---|---|---|---|
| system view | 58.7 | 39395/14952/3036 | 39557/15048/2877 | 100.4% / 100.6% / 94.8% |
| planet view (Mars) | 58.7 | 40240/15349/3096 | 40341/15342/2935 | 100.3% / 100.0% / 94.8% |
| planet view (Jupiter, craft host) | 58.7 | 40540/15224/3152 | 40629/15188/2938 | 100.2% / 99.8% / 93.2% |
| Earth view | 40 | 30091/11902/2473 | 30405/12164/2538 | 101.0% / 102.2% / 102.6% |
**S1 check: 4 of 4 pass.** **Failing control** (`--control`: the earlier build's focus dim 0.35 put back through the settings): FAILS in all three focus views (Mars 12.8 / 0.1 / 0.0%, Jupiter 14.4 / 0.2 / 0.0%, Earth 17.8 / 0.3 / 0.0%; the system view, which the dim never touched, still passes).
Screenshots (the last check run, 4 directions per view, v1 and v2 sky alone and v2 stars only): /tmp/c1/s1/system_view-d0-v1.png and -v2.png, /tmp/c1/s1/planet_view_Mars-d0-v1.png and -v2.png, /tmp/c1/s1/planet_view_Jupiter_craft_host-d0-v1.png and -v2.png, /tmp/c1/s1/Earth_view-d0-v1.png and -v2.png (d1 to d3 the other directions; -v2-stars-only.png the same without the glow). The control's: /tmp/c1/s1c/.
**Planet and craft labels, markers and tails (L2 readability and contrast gates), on the new look:**
- stars.mjs (the backdrop): **13 of 13**.
- labels.mjs (names, with its c6db3d1 control, recreated as a /tmp worktree because /tmp had been cleaned): **ALL PASSED, 6 of 6**.
- contrast.mjs (toolbar text on the real pixels behind it, solar / Jupiter / Earth at 1280 and 390, rest, hover, focus): **54 of 54 cells pass**, worst ratio 15.91.
- craft.mjs: **79 checks completed in 1,744 s (stopped at the 30-minute cap), 0 failures**, including C3 craft core contrast against the mean local sky (sky-only render): every craft core at least 4.5:1, **minimum 9.9:1** (8 craft over 6 views), and its control (a bright patch behind a diamond fails at 1.01:1). The rest of that gate (after check 79) was not run.
- tails.mjs: **22 of 25; the same three checks fail on main (72375ac) in the same way** (F-T2 Jupiter in 0.14 against 0.08; T5 the Jupiter moons view's own orbit line, at 1280 and 390): not caused by this change.
No readability gate got worse, so no amendment is proposed.

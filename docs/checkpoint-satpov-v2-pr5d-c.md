# SatPOV v2 PR 5d checkpoint 3 (2026-11-29): every pair misses the 3° rotation rule by 0.1 to 0.9°; the join is off by 77 luma; nothing shipped

**Amendment 2 build:** 13:18:23 to about 13:21.
- **Script:** `scripts/satpov-v2-gate/textures/uranus.py`, committed before each run (`e485070`, then `--max-spread` in its own commit).
- **Runs:** one run under the rule (3°) and one **labelled diagnostic** at 4°.
- **Outputs, kept as evidence:** `sources/uranus-amendment2-rule3deg.json` and `sources/uranus-diagnostic-spread4.json`.
- **Uranus job:** reverted to PR 5's input; **nothing shipped, nothing in `src/` changed.**

## Frame sets (green, blue), rotation from the bright side

| Set | Sub-spacecraft lon | Limb RMS (px, limit 1) | Disc inside | Twist green / blue | **Spread (limit 3°)** | Pole shift |
|---|---|---|---|---|---|---|
| C2681155 / C2681219 | 248.3 E | 0.84 / 0.76 | yes | 272.54 / 269.43 | **3.12° FAIL** | 1.10° |
| C2654725 / C2654707 | 141.5 E | 0.75 / 0.73 | yes | 330.82 / 327.43 | **3.39° FAIL** | 1.02° |
| C2651855 / C2651837 | 25.3 E | 0.79 / 0.80 | yes | 333.51 / 329.59 | **3.92° FAIL** | 1.18° |

- **Under the 3° rule no frame qualifies**, so coverage is 0% and the edge fill would remain everywhere (PR 5's Uranus).
- **In every set, blue reads 3.1 to 3.9° lower than green.** This is a systematic, filter-dependent offset of the bright-side method, probably different limb darkening in blue, rather than random noise.
- **Deviation:** the amendment asked for one extra set; I added two (three sets about 120° apart), because two views 68° apart cannot see the far side near the equator at emission under 80°.

## Labelled diagnostic at a 4° spread (not the rule; not shipped)

| Item | Result |
|---|---|
| E3 coverage | **100%** (110,066 of 110,066 filled south pixels; no edge fill needed) |
| E5 join, the one measurement | OPAL side RGB (31.9, 67.5, 74.9) vs Voyager side (72.6, 153.5, 170.5): **Δ RGB 40.7 / 86.1 / 95.6, Δ luma 77.1**, over 721 columns |
| Texture size | **0.05 MB** (721 × 361 JPEG), well inside E10 |
| E7 scan (after the build's fill) | **736 pixels with luma under 10: FAIL** |
| E8 orientation | not run (the texture is not wired in) |
| South-pole screenshot | not taken (nothing shipped) |

## Why the join is off, and the E7 dark pixels

- **OPAL's last real rows before the old fill** are real but **heavily limb-darkened**: it saw Uranus's south only near its limb. They pass the "luma ≥ 10" test but are dim.
- **Voyager's brightness** is scaled to OPAL's mean over the whole overlap, where OPAL is mostly bright. So at the join a dim OPAL edge meets a bright Voyager region.
- **Result:** a dark, jagged band along the join, and 736 near-black pixels there.
- **This is not a geometry error. It is how the two datasets meet.**

## How the tone was matched (documented adjustment, not true colour)

- **Brightness:** each Voyager frame is scaled by one gain so its mean equals OPAL's mean luma over their overlap (OPAL real, emission under 80°). The frames are averaged, weighted by the cosine of the emission angle.
- **Colour:** that brightness times OPAL's mean colour of the 3° band just north of the join, per unit luma: (0.528, 1.116, 1.240). No orange frame was usable, so **the Voyager region's colour is a tint, not a measurement**, as amendment 2 says.

## For Max

1. **The 3° rotation rule:** all three pairs miss it by 0.12 to 0.92°, with a consistent blue-lower bias. Options: accept the spread (pole shift ≤ 1.2°); or use green only, with blue's brightness rotated by the set's mean twist. Either is a rule change for Max.
2. **The join** (needs a decision before E5's limit means anything):
   - **(a)** trim OPAL's limb-darkened edge, the last few degrees before the old fill, and let Voyager take over there;
   - **(b)** fit Voyager's gain only on the band next to the join;
   - **(c)** a short cross-fade.

   I would do (a) plus (c), and then measure the join again.
3. **E7** follows from the join: the dark pixels sit in that band.

## Lines touched

`scripts/satpov-v2-gate/textures/build.mjs`: the Uranus job line was changed and then reverted, so **0 lines differ from `main`**. Nothing in `src/` has changed.

**New:**
- `uranus.py` and `uranus_rotation.py`;
- the evidence JSONs;
- the rules, amendments 1 and 2, the checkpoints and the session note.

## Time

- **Step 1 so far:** about 5 + 3 + 3 = 11 of 40 minutes.
- **Neptune estimate:** about 10 to 12 minutes.
- **A join fix plus a rerun:** about 10 minutes.

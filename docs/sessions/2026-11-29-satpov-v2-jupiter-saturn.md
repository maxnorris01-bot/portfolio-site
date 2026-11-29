# 2026-11-29 SatPOV v2 PR 5f: Jupiter and Saturn, the last imagery gaps

## Time

- Start 14:36:43. Branch `feat/satpov-v2-jupiter-saturn` at `dd30fb8`, clean. Baseline tests: 936 pass, 0 fail.
- Checkpoint 1 (G1, sources and licences; no texture built): 14:36:43 to 14:38:09. STOPPED for Max (JunoCam licence for this PR; Saturn source choice).
- Build (Max's checkpoint 1 decisions: Saturn OPAL 2018a; Jupiter PJ36 under JunoCam's CC-BY, credit only): 14:41:21 to 14:44:29. **Neither body ships.**

## Saturn: built, fails G4, not shipped

**Build** (`saturn_north.py`, committed in `82442f4` before the run):
- **Cap:** rows 0 to 97 (90.0 to 70.6 N) from OPAL 2018a, scaled per channel so its mean over the 3° band below the cap (rows 98 to 112, real 2026a) equals 2026a's. Gains 0.703, 0.780, 0.851.
- **Blend:** 3°.
- **Mask:** `sources/saturn-mask.json`.

| Rule | Result |
|---|---|
| **G2** | build fill **0%** (dark rows 0, inner 0), so 0 filled pixels |
| G6 wording | not applied (not shipped) |
| **G4 E5** | **PASS:** 3.21 against the reference 7.57 |
| **G4 E13** | **FAIL:** (a) **13** against 6; (b) **41** against T **10**; 1,531 outlier pixels from row 90 (72 N) south |
| Cap saturation | p99 (129, 129, 105); 0 at 255 |

**Reference band:** rows 320 to 355 (26.0 to 19.0 N) of the as-shipped texture, measured clean (row maxima 5 to 10). T = 10.

**Why no join can pass:**
- **2018a:** has outliers of its own at its southern edge (72.4 to 70.6 N; its row at 70 N reads 64) and down to 23 N.
- **2026a:** has outliers from the cap down to 34.6 N.

No join latitude north of about 23 N has clean data on both sides. Changing E13 would weaken a rule, which the brief forbids. **Saturn keeps PR 5b's texture** (restored from `main`); the build line is reverted; the evidence is kept.

## Jupiter: PJ36 registration not verified, not shipped

**Script:** `jupiter_register.py`, committed in its own commit before the run. NCC of luma over lit points 62 to 88 N, with PJ35 at its verified geometry; centre and scale searched.

| Fit | NCC | Centre | Scale |
|---|---|---|---|
| **Best** | **0.209** | (563.5, 606.5) | 10.05 px per degree |
| Half 0 to 180 | −0.176 | (606, 579) | 9.85 |
| Half 180 to 360 | 0.068 | (572, 560) | 9.80 |

**Rule:** NCC ≥ 0.6, and the halves within 2 px and 0.5%. **NOT VERIFIED.**

**Reason:** the two perijoves' north polar maps do not correlate well enough to fix PJ36's geometry (clouds evolve between perijoves; PJ36's own grid does not fit circles either).

**Result:** as Max's rule says, Jupiter stops and keeps PR 5's texture. No Jupiter texture was built.

## Rules

| Rule | Result |
|---|---|
| G1 | done (checkpoint 1) |
| **G2** | Saturn build 0 filled, but not shipped; Jupiter not built. **Nothing closes in this PR.** |
| G3 | not run (no texture changes); I3 and J4 unchanged from main |
| **G4** | **Saturn E13 FAIL** (E5 pass); Jupiter not reached |
| G5, G6, G10 | no shipped change: the poles and credits are unchanged from main. No new screenshots: they would show main's textures. |
| **G7** | no product file differs from main (`src/` and `public/` identical), so main chunk +0 and added texture bytes 0 |
| G8 | not measured (nothing changed) |
| **G9** | product files untouched. Tests at baseline 936 pass, 0 fail; no end-of-PR rerun, as no product file changed. |

**Amendments used:** 0 of 3.

## Amendments 1 and 2 (Saturn ships as a labelled E13 exception), 14:56:55 to 15:01:28

| Rule | Result |
|---|---|
| **G2** | **PASS:** build fill 0% (dark rows 0, inner 0); mask `sources/saturn-mask.json` |
| **G3** | **PASS:** I3 grid 0 of 160 wrong for every body (Saturn included); landmarks pass; the 30° control FAILS on every body as required |
| **G4** | **E5 PASS:** 3.21 against 7.57. **E13 labelled exception** (amendment 1): (a) 13 against 6, (b) 41 against 10, 1,531 outliers: 0 inside the cap (90 to 72.4 N), 493 at 72.4 to 70.6 N, 872 at 70.6 to 69.6 N, 166 at 69.4 N |
| **G5** | **PASS (by eye):** `docs/shots-satpov-v2-pr5f/saturn-north-pole-1280.png` (lit for 6 Jun 2018) and `saturn-south-southpole-1280.png` (lit for 1 Jan 2004). No pinch, seam line or blank patch; the north shows the hexagon faintly. **Overlay check** (amendment 2, magenta hue): 0 in `saturn.jpg` and both PNGs; the control (the magenta render) FAILS with 450 |
| **G6** | **PASS:** the Saturn credit drops "north polar cap filled in" and adds "6 Jun 2018 (north of 70.6° N)"; the credits row is added; the gaps doc says Saturn is 0% fill. Credit box at 1280, 1011 and 390: inside, contrast 17.33 / 16.46 / 15.94, 0 overlaps |
| **G7** | **PASS:** main chunk against a fresh main build is 244,772 B both (gzip 76,369 main against 76,367 branch, a hash-name difference): **+0 B**. Lazy, delayed and failed loads pass (13/13). saturn.jpg is **105,484 B against main's 109,050: −3,566 B** (no bytes added) |
| G8 | Max (Safari) |
| **G9** | **PASS:** product changes are only `src/satpov2/textures.ts` (1 line, Saturn's credit) and `public/textures/planets/saturn.jpg`. Tests 936 pass, 0 fail; typecheck and lint pass. PR 1 flags 27/27 |

**Amendments used: 2 of 3.**
- **Amendment 1:** Saturn's E13 exception (Max).
- **Amendment 2:** amendment 1's overlay threshold missed lit magenta, so the check is by hue. I caught this because the control failed to fail.

**Not re-run:** PR 2 to 4d, the PR 5c rings and the PR 5e drag gates (no code beyond the Saturn credit and texture changed).

**Bent:** the 2018a cap's join patches are not verified as real features or artefacts. The pole renders use lighting dates (2018 north, 2004 south) so each pole is sunlit; the page uses the real date, when the north is dark in 2026.

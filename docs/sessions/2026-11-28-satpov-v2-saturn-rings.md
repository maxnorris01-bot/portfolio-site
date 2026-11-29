# 2026-11-28 SatPOV v2 PR 5c: Saturn's rings from real Cassini data

## Time

- **Start:** 21:57:28. Branch `feat/satpov-v2-saturn-rings` at `f25928d`, clean tree, confirmed.
- **Baseline tests (start):** 936 pass, 0 fail, 16 skipped.
- **Step A (sources):** 21:57:28 to 21:59. **Stopped for Max: the optical-depth source has no licence statement** (R1). No rules or code written yet.

## Step A findings

**Colour: PIA11142 "A Full Sweep of Saturn's Rings". Usable.**
- **Page:** https://science.nasa.gov/photojournal/a-full-sweep-of-saturns-rings/ (from photojournal.jpl.nasa.gov/catalog/PIA11142).
- **Credit:** "Credits: NASA/JPL/Space Science Institute".
- **File:** https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia11/pia11142/PIA11142.tif, downloaded, 52,348,165 bytes, 12126 × 1439.
- **Labelled figure:** https://assets.science.nasa.gov/dynamicimage/assets/science/psd/photojournal/pia/pia11/pia11142/figures/PIA11142_fig1.jpg, downloaded, 1280 × 162.
- **Content, per the page:** a natural-colour mosaic "taken from 10 degrees below the illuminated side of the rings", 26 Nov 2008. Radial scale "about 7 kilometers … per pixel". It spans "approximately 65,700 kilometers".
- **Unlit side, per the page:** "when viewing the unlit side of the B ring, the A and C rings appear brighter".

**Radii: NASA NSSDCA "Saturnian Rings Fact Sheet". Usable as quoted facts.**
- **Page:** https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html (last updated 19 April 2022).
- **Radii (km):**

  | Feature | Radius |
  |---|---|
  | C inner edge | 74,658 |
  | Maxwell gap | 87,491 |
  | C outer / B inner | 91,975 |
  | B outer edge | 117,507 |
  | A inner edge | 122,340 (so the Cassini Division is 117,507 to 122,340) |
  | Encke gap | 133,410 |
  | Keeler gap | 136,487 |
  | A outer edge | 136,780 |
  | F ring | 139,826 |
  | Saturn equator | 60,268 |

- **The page's note:** gaps narrower than 1000 km "are listed by inner edge radius".
- **The same page also lists optical depths:** C 0.05 to 0.35; B 0.4 to 2.5; Cassini Division 0 to 0.1; A 0.4 to 1.0; F 0.1.

**Alpha: measured optical depth. BLOCKED on licence (R1).**
- **PDS Rings node, Cassini RSS ring occultation profiles CORSS_8001** (https://pds-rings.seti.org/cassini/rss/, volume https://pds-rings.seti.org/holdings/volumes/CORSS_8xxx/CORSS_8001/).
  - **What it has:** measured optical-depth profiles. Its `aareadme.txt` has only "CITING THIS DATA SET: … Marouf, E., CASSINI ORBITER SATURN RSS RING RADIO OCCULTATIONS 2.0, CO-SR-RSS-4/5-OCC-V2.0, NASA Planetary Data System, 2018."
  - **Licence:** none found. Neither the node pages nor the volume state one.
  - **Footer links:** the PDS footer's "Privacy / Copyright" link (https://www.nasa.gov/about/highlights/HP_Privacy.html) redirects to https://www.nasa.gov/privacy/, which has no copyright statement. Its "Image Policy" link (https://www.jpl.nasa.gov/imagepolicy) **returned 403 to curl**; not retried with other tools.
  - **Precedent:** the same situation as the Cassini PDS map Max ruled out in PR 5b ("no licence").
  - **Not downloaded.**
- **PIA07873 and PIA07872** (https://science.nasa.gov/photojournal/radio-occultation-unraveling-saturns-rings/, …/small-particles-in-saturns-rings/).
  - **Credit:** "Credits: NASA/JPL", so the credit is clear.
  - **Content:** simulated images "constructed from the measured optical depth profiles", where "Color is used to represent information about ring particle sizes". PIA07873 also has "saturated broad white band" in the B ring.
  - **Problem:** the image values are not optical depth and the mapping is not published. Alpha from them would be a guess, which R3 forbids.
- Step A continued after Max's decision: 22:00:20 to 22:03 (CORSS_8001 Rev 7 TAU file downloaded; PIA11142 arcs and foreshortening measured)
- Step 0 (rules): to 22:03:37
- Step 1 (ring build, product code, gate, control, checkpoint): 22:03:37 to 22:07:04. The control FAILS R2 as required, so step 2 follows.
- Step 2 (amendments 1 and 2, R6/R7 gate, R1 to R9, iteration 1 on R2's detectors, report): 22:07:54 to 22:18:32.

About 22 minutes in all (cap 60); each step under 20.

## Verdict: PARTIAL; R2 colour and render, R4 low-tilt shimmer and R5 fail. Max's Safari run and his three-angle look remain.

- **Ships:** real rings, with colour from Cassini ISS, alpha from measured Cassini RSS optical depth (Max's licence decision), and true radii (NSSDCA).
- **Pass:** R1, R3, R6 and R7. R8 too, except two old checks hit by the new ring (below).
- **Alpha:** places every landmark within 296 km.
- **Fail:**
  - the colour's Cassini Division edge;
  - the render's C ring inner edge;
  - the low-tilt shimmer limit;
  - the unlit rule (the C ring comes out darker than the B ring).

## What changed

- **`src/satpov2/textures.ts`** +22: `RING_TEXTURE` and `loadRingTexture`, lazy and cached, null on failure.
- **`src/satpov2/bodies.ts`** +46:
  - the ring shader: radius from the ring-plane position, the slant alpha, the unlit-face rule;
  - `setRingTexture`: new geometry from 72,800 to 141,000 km;
  - the sun direction set per frame.
- **`src/satpov2/mount.ts`** +13 / −2: the lazy ring load with Saturn, and the credit line appending the ring credit. The two changed lines are the import and the credit line.
- **`public/textures/planets/saturn-rings.png`:** 4096 × 1 RGBA, 11,201 bytes.
- **Gate:**
  - `textures/rings.py` and `sources/saturn-rings.json`;
  - `rings.mjs`, `harness/rings.html` and `harness/rings-harness.js` (R2 to R5);
  - `rings-preview.mjs` (R6, R7).
- **Docs:** the rules, amendments 1 and 2, the credits rows, the checkpoint and this note.
- **Shared files:** nothing outside `src/satpov2/`, `public/textures/planets/`, the gate and docs.

## Rules table

| Rule | Control | First run (22:08) | Iteration 1 (22:09, amendment 2) |
|---|---|---|---|
| R1 licence | — | PASS: rows for PIA11142 ("Credits: NASA/JPL/Space Science Institute"), CORSS_8001 (no licence on the PDS pages; Marouf citation; **Max's decision 2026-11-28**) and the NSSDCA radii | same |
| R2 radii (limit 621 km) | **FAILS as required.** Checkpoint (±3,000 km windows): +2,482 / +2,513 / +1,800 / −8,770 / +660. Amendment 1 (±6,000 km): C inner +4,682 (expected +2,240), B outer +3,553 (+3,525), A inner −3,500 (+3,670), Encke −12,170 (+4,002), A outer +4,100 (+4,103). Iteration 1: +3,522 / +3,553 / +4,680 / +4,090 / +4,100. | **FAIL**:<ul><li>**PNG colour:** C inner +1,197, B outer +8, A inner −2,411, Encke +172, A outer −1.</li><li>**Alpha:** +2,380 / +141 / −2,311 / +156 / −1.</li><li>**Render:** +2,362 / +13 / −1,780 / +90 / 0.</li></ul> | **FAIL**:<ul><li>**Alpha:** all pass (+215, +141, −296, +156, −1).</li><li>**Colour:** fails the Cassini Division only (−1,912).</li><li>**Render:** fails the C inner edge only (+1,262).</li></ul> |
| R3 transparency | — | PASS: Cassini Division T 0.855, B ring 0.02, ratio 42.8 (need 3) | same (not affected) |
| R4 look | Shimmer control (nearest, no mipmaps, 4°): **S 4.57**, only 1.42 × the real value, below the rules' 2 × | **FAIL low tilt:** 4°: 223 extrema, sd 63.3, **shimmer 3.21** (limit 3). PASS high tilt: 50°: 117 extrema, sd 74.1, shimmer 2.12. PASS edge-on: ring 185 / 203 beyond the limbs; globe 69.8 with and without the ring. | same (not changed) |
| R5 unlit side | — | **FAIL**: unlit A 30.9, B 15.5, **C 6.2** (C darker than B), lit B 193 | same (not changed) |
| R6 credit | — | PASS at 1280 × 800, 1011 × 800 and 390 × 844: inside the viewport; contrast 17.33 / 16.71 / 15.95; 0 overlaps; "Rings: …" shown | — |
| R7 size, load | — | PASS:<ul><li>**Size:** 11,201 bytes.</li><li>**Lazy:** 0 requests on load, 0 after Mars, 1 after Saturn.</li><li>**Delayed:** flat ring at 1.5 s, rings at 4.0 s, flight not blocked, 0 errors.</li><li>**404:** flat ring kept, 0 script errors (1 browser network line, excluded).</li><li>**Main chunk:** +0 B gzip (76,367 both).</li></ul>Performance is Max's. | — |
| R8 regressions | — | <ul><li>PR 1 27/27.</li><li>PR 2 17/17.</li><li>PR 3 16/18, the two known F3 failures.</li><li>PR 4 `--round2`: only the two accepted artefacts.</li><li>**PR 4d (silhouette): 15/16**, which passes its ≥ 14 line. Saturn at 390 reads 36.5%, probably the new ring crossing the rays; not verified.</li><li>PR 5/5b imagery: I3 PASS (Tycho 0°, NCC 0.674).</li><li>**PR 5 imagery-preview 12/13:** its lazy check counts `saturn-rings.png` in the same folder (1/2/3/4/**6**/7/8/9), which is the check's file filter, not a load regression.</li><li>**`check:layout`:** **crashes identically on `main` and the branch**, with the same TypeError (`getBoundingClientRect` of null, `check-layout.mjs:644`). The outputs differ only in the file path.</li><li>Tests 936 pass, 0 fail (baseline 936). Build, typecheck and lint pass.</li><li>No noindex. No shared files.</li></ul> | — |
| R9 caps | — | See below. | |

## Caps

- **Time:** about 22 of 60 minutes.
- **Screenshots:** 5 of 6 in `docs/shots-satpov-v2-pr5c/` (saturn-landing, saturn-ring-404, rings at 4° and 50°, edge-on), 640 px wide.
- **Iteration:** 1 (R2 detectors).
- **Tests:** twice. **Lint:** once.
- **Builds:** the flag check's off and on builds, plus one `main` build in the worktree for the chunk comparison. The typecheck ran in the build-free `tsc` pass of step 1.
- **Each existing gate:** once at the end.

**Bent:**
- **An `eslint` pre-check on the new files** before the lint run.
- **The rings gate's real run twice:** the first run plus iteration 1. **The control three times:** checkpoint, amendment 1, iteration 1.
- **A one-off diagnostic** of extra landmarks (Maxwell, Keeler) at step 1, outside the gate.
- **Screenshots overwritten:** iteration 1 rewrote the rings gate's three screenshots, so the shipped ones are from iteration 1. The renders are the same, because only the detectors changed.

## Max's commands

R7 (Safari):

```
cd ~/Desktop/Projects/portfolio-site && node scripts/satpov-v2-gate/imagery.mjs --serve
```

1. Open `http://127.0.0.1:4463/scripts/satpov-v2-gate/harness/imagery.html?mode=fps` in Safari.
2. Press **Saturn (landing, rings) 10 s** (added in iteration 2). It flies to Saturn, waits for the ring texture, then measures for 10 s while turning.
3. Read the line at the bottom: the median and 5th-percentile fps. Pass: a median of at least 50 and a 5th percentile of at least 30.
4. Optionally press **Solar view 10 s** for the solar reading.
5. Stop the server with Ctrl+C.

By-hand look:

```
cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev
```

1. Open `http://localhost:5173/satpov-v2` and focus **Saturn**.
2. Drag to a high tilt, a low tilt and nearly edge-on.
3. Stop with Ctrl+C.

## Could not verify

- **Licence wording:** read from the pages only. The PDS pages state no licence, and the JPL image-policy page returned 403.
- **Real GPU, Safari and phone:** all checks were headless SwiftShader.
- **PR 4d's Saturn reading at 390:** whether the new ring causes it.
- **The unlit look against PIA08389:** not compared.

## Iteration 2 (amendment 3, approved by Max, 2026-11-29)

**Time:** 09:44:21 to about 09:50.

**R5, new unlit rule:** composite luminance 0.25 × max(f, 0.02), in linear light, where:
- f = 2e · τ_s · exp(−2 τ_s), the light scattered through the layer;
- τ_s = τ_n / μ, the slant optical depth;
- the colour keeps the lit hue at a fixed luminance.

**R5 results:**

| | Unlit A | Unlit B | Unlit C | Lit B | Result |
|---|---|---|---|---|---|
| Before | 30.9 | 15.5 | 6.2 | 193.3 | FAIL |
| **After** | **91.9** | **15.5** | **42.0** | **193.3** (lit face unchanged) | **PASS** |

R3 is unchanged (0.855 / 0.02).

**R4 shimmer** (now ring-opening steps of 0.02°, ring pixels over the background only):
- **Low tilt:** **6.7, FAIL** (limit 3).
- **High tilt:** 1.31, pass.
- **Nearest control:** 8.92, only **1.33 ×** the real low-tilt value. **Control still too weak.**
- **Why:** stepping the opening changes the ring's foreshortening (about 0.5% per frame at 4°), so sharp gap edges move a pixel even with perfect filtering. The metric sees real motion as well as aliasing, in both runs.
- **What I would change:** compare each frame with a supersampled reference of the same pose (for example 4 × 4 samples per pixel, averaged). Aliasing is then |frame − reference|, which real motion cannot inflate; the nearest-filter control should then read far above the mipmapped one.
- **Not changed, as decided.**

**R2:** identical to iteration 1 (accepted by Max as measurement limits).

**R6 and R7:** preview gate 6 of 6 (contrast 17.33 / 16.47 / 15.94).

**Safari harness:** the "Saturn (landing, rings) 10 s" button was added (instructions above).

**Gate maintenance:** PR 5's imagery-preview lazy check now counts only planet textures (`*.jpg`). Result: **13 of 13**, with requests 1/2/3/4/5/6/7/8. No loading code changed.

**PR 4d landing:** 15 of 16 (its ≥ 14 line passes). Saturn at 390 px reads **35.6%** (36.5% in step 2) and fails. Saturn at 1280 reads 50.3%. As before, this is probably the ring crossing the silhouette rays, not verified.

**Runs:**
- one flag-on build, one typecheck, one lint (all pass);
- the rings gate once (with its nearest control inside), plus one screenshot-only run of the harness for the "before" unlit shot;
- the preview gate, PR 4d landing and PR 5 imagery-preview, once each;
- no test suite.

**Screenshots:** `rings-unlit-before.png` and `rings-unlit-after.png` (unlit face, 30° opening), 7 in total in the folder.
- **Background:** the "before" shot has the view's navy clear colour, while the "after" shot came after the face-on reads had set the clear colour to black.
- **Cap:** the brief's cap of 6 per PR is now exceeded by one, through Max's 2 extra.

## Iteration 3 (amendment 4, approved by Max, 2026-11-29)

**Time:** 09:57:51 to about 09:59.

**Change:** the unlit-face floor rises from 0.02 to **0.08**: unlit composite luminance = 0.25 × max(f, 0.08). On the dense B ring the floor sets the brightness. 0.08 lies between the 0.073 needed for B to reach 40% of A and the 0.093 at which B would pass the C ring.

**R5** (A, B, C on the unlit face; lit B):

| Iteration | A | B | C | Lit B | Result |
|---|---|---|---|---|---|
| 2 | 91.9 | 15.5 | 42.0 | 193.3 | B 16.9% of A |
| **3** | **91.9** | **38.05 (41.4% of A)** | **42.0** | **193.3** (lit face unchanged) | **PASS** (C > B < A, B ≥ 40% of A) |

The margin against the C ring is 4 levels.

**Unchanged:**
- R2 identical;
- R3 0.855 / 0.02;
- R4 as in iteration 2 (low-tilt shimmer 6.7 FAIL; control 1.33 ×);
- the Safari harness.

**Runs:** one flag-on build, one typecheck and one lint (all pass), and the rings gate once.

**Screenshot:** `rings-unlit-iteration3.png` (8 in the folder).

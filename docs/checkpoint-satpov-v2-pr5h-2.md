# SatPOV v2 PR 5h checkpoint 2: Jupiter, Uranus, Neptune

2026-11-29, 17:26 to 18:05. Branch `feat/satpov-v2-smart-fills`.

**Shipped on the branch:** Neptune only. Product changes: `src/satpov2/textures.ts` (1 line, Neptune's credit) and `public/textures/planets/neptune.jpg` (14,942 to 20,044 B, **+5,102 B**).

**Preview only:** Jupiter and Uranus, on the local branch `wip/satpov-v2-pr5h-preview`.

## K5 block and seam check (`blockcheck.py`)

**Definitions:**
- **Step:** the colour step between 4-pixel means across each column boundary. T is the 99th percentile of the step in a real reference band.
- **Vertical:** the longest run of rows with a step above T.
- **Seam:** the largest jump between neighbouring row means.
- **Pass:** both at most the reference band's.

**First version (1-pixel steps):** its control did not fail (9 against 11), so it was changed before any reported run.

| Texture | Vertical run | Seam | Result |
|---|---|---|---|
| **Control: PR 5g Neptune amendment 2** | **21 against 14** | 1.10 against 2.15 | **FAIL, as required** |
| main's Neptune | 9 against 14 | 1.17 against 2.15 | PASS |

## Jupiter (`jupiter_v3.py`): 1 amendment used; not shipped

**Grid check (axis within 3 px of the centre, every tick within 3 px of 1350 ± 300k):**
- **Verified:** PJ54, 62, 65, 66 and 67.
- **Not used:**
  - PJ53: tick 3.5 px off.
  - PJ68: a spurious tick.
  - PJ45, 49, 50, 52, 57 and 64: no axis found.
- **South:** PJ21 and PJ17.

**Build:**
- **0 pixels without real data:** the fill was not needed.
- **Twilight edges:** cut at 2° from each map's night side.
- **Sampling:** bilinear.
- **Amendment 1:** each map's weight tapers at its coverage edge.

| Check | Result |
|---|---|
| E5 | north 2.97, south 17.5, against 18.18, PASS |
| Block, north | vertical 16 against 52, seam 3.36 against 3.72, **PASS** |
| Block, south | vertical 32 against 52, **seam 3.86 against 3.72, FAIL**. A smooth real brightness ring at −79.2 (row means rise about 7 over 1° then fall 3.9 in one row), inside PJ21 and PJ17 data. The amendment 1 taper did not change it, so it is not a hand-over between maps. |
| Cap-grid anomaly (from 5g) | proved sampling in 5g (178 → 9 → 2 → 0) |
| E13 (informational, not a gate here) | see `p5h/jup_e13.txt` if it finished |
| Overlay check | 0 |

**Not shipped**, because a K5 check fails. The south cap is the one Max approved in 5g. **Max may grant a labelled exception.** One Jupiter amendment remains.

## Uranus (`uranus_hst.py`): 2 amendments used; keeps today's fill

**Frames:** 15 kept from the Hubble archive (MAST, CC0).
- **Epochs:** 1997 WFPC2 ×4, 2001 ×2, 2003 ACS ×1, 2006 ACS ×8.
- **Limb RMS:** 0.32 to 0.76 px.
- **Scale check against SPICE:** 0.997 to 1.006.
- **Dropped:** 4 frames failed the limb fit or the scale check.
- **Orientation:** from Hubble's WCS. The zonal pole check is flat on these featureless frames: reported as uninformative.

| Run | Coverage | E5 | Vertical | Seam | Result |
|---|---|---|---|---|---|
| First | 100% | 1.16 against 5.49 | **12 against 8** | 0.73 against 1.01 | FAIL |
| Amendment 1 (limb fade) | 100% | 0.93 | **20 against 8** | 0.93 | FAIL (a wedge where only limb data exist) |
| Amendment 2 (6 more 2006 frames) | 100% | 3.03 | 7 against 8 | **1.25 against 1.01** | FAIL, at the 4° N join row |

**Under the rule, Uranus keeps today's fill, recorded as decided.** It is visually smooth (renders); Max may grant an exception.

## Neptune: shipped (no amendment used)

**Median route (failed):** the 12-cycle OPAL median for 30 to 47.5 N plus the fill north of it.
- seam 16.29 against 2.15;
- E5 at 47.5 N 4.98 against 4.92;
- visible streaks: OPAL's limb brightening is systematic.

**Fill route, Max's decision 4 (shipped):** the fill from 27 N.

| Rule | Result |
|---|---|
| E5 at 27 N, shipped JPEG | 0.70 against 4.92, PASS |
| K5 block, shipped JPEG | vertical 13 against 14, seam 1.38 against 2.15, PASS |
| E7 | 0 luma under 10 |
| K4 | credit "North of 27° N: estimated, not imaged (…; replaces Hubble's artefacted rows at 27–30° N)"; mask `sources/neptune-fill-mask.json` (90,846 px); imagery-credits updated |
| I3 orientation | PASS; control FAILS on every body, as required |
| Lazy loading, 404, credit box at 1280 (imagery-preview) | 13 of 13 |
| Credit box at 390, 1011 and 1280, and the "estimated, not imaged" label (pr5d-preview) | 12 of 12 |
| PR 1 flags | 27 of 27 |
| Main chunk | 244,772 B against a fresh main build: **+0 B** |
| Tests | 936 pass, 0 fail; typecheck and lint pass |
| Overlay check | 0 overlay pixels on every render and on the shipped texture |

**Seen:** a faint lighter band edge at 27 N in the 3/4 view, and faint rings near the pole. **For Max's look.**

## Renders and pages
- **Renders:** `~/Desktop/Projects/satpov-v2-pr5h-shots/checkpoint-2/`. Both poles of each planet, and 3/4 views across each join (Jupiter ±64, Uranus 4 N, Neptune 27 N). Uranus's south views are lit for 1 Jul 1997.
- **Shipping branch (Neptune):** `cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev`, then http://localhost:5173/satpov-v2.
- **Preview (Jupiter and Uranus):** `git worktree add ../pr5h-preview wip/satpov-v2-pr5h-preview && cd ../pr5h-preview && npm install && VITE_SHOW_SATPOV_V2=true npm run dev`, or use the scratch worktree `p5h/wt` while it exists.

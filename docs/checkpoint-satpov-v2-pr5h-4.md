# SatPOV v2 PR 5h checkpoint 4: Uranus amendment 3 (the last) rejected; checkpoint 3's uranus.jpg stays

2026-11-29. Branch `feat/satpov-v2-smart-fills`. Jupiter and Neptune untouched.

**No product file changed since checkpoint 3** (`git diff 13a6710 -- src public` is empty). Bytes added since checkpoint 3: 0.

## U1 diagnosis (details in `docs/satpov-v2-pr5h-uranus-amendment-3.md`)

**The dark vertical band in the landing view is shading.** Brightness falls smoothly to the terminator, then sits on the renderer's flat ambient floor of about 71 to 74.

It is **not**:
- **a longitude seam or frame edge:** the largest step between adjacent column means in the south is 0.39 to 0.70 luma;
- **a step at the 4 N join:** row means run 205.2, 204.2, 203.8;
- **limb darkening left in:** the row means rise smoothly toward the south pole, 203 to 219.

**What is real:** the south was one tint per brightness, without OPAL's colour variation.

Crops and renders: `~/Desktop/Projects/satpov-v2-pr5h-shots/u1/`.

## U2 rebuild (amendment 3): rejected

**Method:** per-channel gain and offset fitted on 2.5° band means over the 30.0 to 4.5 N overlap (11 bands).

**The fit came out negative** (gains R −5.84, G −1.02, B −0.36; residual RMS R 3.98). OPAL 2026 brightens northward toward its sunlit cap, while Hubble 2006 dims there. The two epochs disagree, so there is no colour relation to transfer. Mapped through it, the bright south pole turns saturated cyan and the south goes mottled (side by side in `checkpoint-4/`).

| Check | Amendment 3 build | Checkpoint 3 (shipped) |
|---|---|---|
| E5 join, before JPEG | 1.06 against 5.49 | 3.03 against 5.49 |
| E5 join, after JPEG | — | 3.09 against 5.19 |
| Block, vertical run, before JPEG | **22 against 8, FAIL** | 7 against 8 |
| Block, vertical run, after JPEG | **24 against 9, FAIL** | 5 against 9 |
| Seam, before JPEG | **2.48 against 1.01, FAIL** (beyond the 1.25 exception) | 1.25 against 1.01 (granted exception) |
| Seam, after JPEG | **4.04 against 2.4, FAIL** | 1.17 against 2.4, PASS |
| Coverage, filled | 100%, 0 | 100%, 0 |
| Overlay check | 0 | 0 |

**It fails the block check and looks worse, so checkpoint 3's `uranus.jpg` stays (Max's rule).** Uranus amendments are exhausted.

## U3 gates on the shipping branch (shipped textures, re-run)

| Rule | Result |
|---|---|
| Uranus coverage and mask | 100%, 0 filled (`uranus-hst-mask.json` 0 uncovered) |
| Blank pixels | 0 |
| Hue overlay check | 0 (texture and all checkpoint 4 renders) |
| E5 | as in the table above |
| Block and seam check | as in the table above; control (5g Neptune amendment 2) still FAILS, 21 against 14 |
| I3 orientation; J4 control | PASS; control FAILS on every body, as required |
| Lazy loading and the 404 case | PASS (imagery-preview 14 of 14) |
| Uranus credit box | 390: contrast 15.84; 1011 and 1280: 17.33; overlaps 0; wording true (pr5d-preview 12 of 12) |
| Tests | 936 pass, 0 fail; typecheck and lint pass |
| PR 1 flags | 27 of 27 |
| Main chunk | 244,772 B, +0 |
| Credit line | unchanged; still truthful (epochs 1997, 2001, 2003, 2006; low resolution; one green band tinted to match) |

## U4 renders and page

**Renders:** `~/Desktop/Projects/satpov-v2-pr5h-shots/checkpoint-4/`
- **Side by side** (left: shipped checkpoint 3; right: rejected amendment 3): the view Max saw (2026), the south pole lit (1997), 3/4 views across the 4 N join (1997 and 2026), and the north pole (2026).
- **Shipped only, full frame:** `uranus-shipped-*`.

**Local page:** `cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev`, then http://localhost:5173/satpov-v2.

## Unverified, and what is left
- **Uranus's south colour:** still one green band tinted to match. A truthful colour match needs Hubble colour filters from the same epochs (e.g. F439W and F658N exist for 1997 to 2006). That would be a new source decision for Max, not covered by these amendments.
- **Terminator shading:** the shading in the landing view is the renderer's lighting (shared with every body); not changed, since that is outside this PR's product limit.

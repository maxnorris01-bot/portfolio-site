# SatPOV v2 PR 5c checkpoint (2026-11-28): the 3% radius-scale control FAILS R2 on all five landmarks, as required

## Control: the ring texture sampled at r / 1.03 (harness only), face-on render read-back

`node scripts/satpov-v2-gate/rings.mjs --control`, 0 errors.

| Landmark | Agency (km) | Found (km) | Error | Limit 621 km |
|---|---|---|---|---|
| C inner edge | 74,658 | 77,140 | +2,482 | FAIL |
| B outer edge | 117,507 | 120,020 | +2,513 | FAIL |
| Cassini Division (A inner edge) | 122,340 | 124,140 | +1,800 | FAIL |
| Encke gap | 133,410 | 124,640 | −8,770 | FAIL |
| A outer edge | 136,780 | 137,440 | +660 | FAIL |

**Note on the control:** a 3% scale moves the B and A outer edges by 3,500 to 4,100 km, beyond the ±3,000 km detector windows locked in the rules. Their detectors therefore found other features inside the windows, and the Encke search moved with them. They fail, but they do not measure the shift itself; the C inner edge (+2,482, against +2,240 expected) does.

**Shimmer control** (nearest filter, no mipmaps, 4° tilt): S = 4.57 over 34,659 ring pixels. Step 2 compares the real S with this (the rules need the control at least 2 × the real value).

## Sources used and their statements

- **Colour:** PIA11142 (Cassini ISS, 26 Nov 2008). "Credits: NASA/JPL/Space Science Institute".
- **Alpha:** PDS Rings node CORSS_8001, Rev 7 egress, X band, 3 May 2005 (`RSS_2005_123_X43_E_TAU_01KM.TAB`).
  - **Licence:** the PDS pages state no licence. Citation: "Marouf, E., CASSINI ORBITER SATURN RSS RING RADIO OCCULTATIONS 2.0, CO-SR-RSS-4/5-OCC-V2.0, NASA Planetary Data System, 2018."
  - **Used by Max's decision, 2026-11-28.**
- **Radii:** NASA NSSDCA Saturnian Rings Fact Sheet.

All three have rows in `docs/imagery-credits.md`.

## Landmark radii, agency vs the texture's colour calibration

From `rings.py`, on PIA11142's apex rows.

| Landmark | Agency (km) | Mapped (km) | Error | Role |
|---|---|---|---|---|
| C inner edge | 74,658 | 74,658 | 0 | calibration |
| B outer edge | 117,507 | 117,507 | 0 | calibration |
| A outer edge | 136,780 | 136,780 | 0 | calibration |
| Cassini Division (A inner edge) | 122,340 | 122,238 | −102 | check |
| Encke gap | 133,410 | 133,555 | +145 | check |

**Extra checks** (the rules report these, they are not gated; a quick diagnostic outside the gate, not a gate run):
- **Maxwell gap:** 87,491 agency vs 87,539 mapped (+48).
- **Keeler gap:** 136,487 vs 136,853 (+366).

**Two things for Max:**
1. **Three calibration landmarks, where R2 says two.** The mosaic is foreshortened, so it is mapped projectively. This was measured and locked before any code: a linear two-landmark scale put the C inner edge about 2,400 km off.
2. **The C inner edge sits at the mosaic's own data edge.** It was detected at x = 1161; the data starts at 1133. The inner-side calibration is supported by the Maxwell gap landing at +48 km.

**Alpha needs no calibration:** it is placed by the PDS table's own radii (with the label's two radius corrections).

## Existing lines touched

| File | Lines | What changed |
|---|---|---|
| `src/satpov2/textures.ts` | +22 / −0 | `RING_TEXTURE`, `loadRingTexture` |
| `src/satpov2/bodies.ts` | +46 / −0 | the ring shader, `setRingTexture`, the per-frame sun direction |
| `src/satpov2/mount.ts` | +13 / −2 | the import line; the credit line appends the ring credit; lazy ring load with Saturn |
| `docs/imagery-credits.md` | +10 | the three rows |

**New:**
- `public/textures/planets/saturn-rings.png`;
- `scripts/satpov-v2-gate/textures/rings.py` and `sources/saturn-rings.json`;
- `scripts/satpov-v2-gate/rings.mjs`, `harness/rings.html` and `harness/rings-harness.js`;
- the rules file and the session note.

Nothing outside `src/satpov2/`, `public/textures/planets/`, the gate and docs.

**Texture size:** `saturn-rings.png`, 4096 × 1 RGBA, **11,201 bytes** (limit 0.5 MB).

## Not yet written

The R6 and R7 preview gate (credit box, lazy, delayed and failed loads) is written and committed in step 2, before its run.

## Time

- **Step 1:** 22:03:37 to 22:07.

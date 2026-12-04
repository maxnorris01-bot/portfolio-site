# SatPOV v2 PR 5h checkpoint 5a (U5): Hubble blue and red frames for Uranus, no build

2026-11-29. Amendment 4 (`docs/satpov-v2-pr5h-uranus-amendment-4.md`).

**Search:** `uranus_filters_search.py`, with the full listing in `sources/uranus-filters-search.json`.

**Nothing built;** `src/` and `public/` are unchanged. **Waiting for Max's go.**

## Licence

**MAST** (https://archive.stsci.edu/publishing/data-use): "Most data hosted at MAST are in the public domain. Per NASA policy, they are licensed under CC0 and therefore do not have restrictions on use." Acknowledgement of the mission and STScI is expected. **Every frame below is HST data from MAST; none has an unclear licence.**

## Per epoch

Latitudes shown are from the sub-Earth latitude, with emission under 75°.

| Epoch | Sub-Earth | Latitudes shown | Green (in use) | Blue | Red | Three-band? |
|---|---|---|---|---|---|---|
| **Jul 1997** (WFPC2/PC) | −40.4 | 90 S to 34.6 N | F547M: u3y30103m, u3y30203m, u3y30303m (2.6 s); u43h0102m (10 s) | **F467M** (10 s): u3y30102m, u3y30202m, u3y30302m, the same visits, 3 min apart. **None** for u43h0102m. | **F673N** (100 s): u3y30104m, u3y30204m, u3y30304m. u43h0104m (160 s). No F658N in these visits. | **Yes:** 3 of 4 visits (u43h0102m: green and red only) |
| **Jul 2001** (WFPC2/PC) | −23.2 | 90 S to 51.8 N | F547M (10 s): u6ee0106m, u6ee0708r | **F467M** (60 s): u6ee0107r, u6ee0709r (3 min after) | **F658N** (160 s): u6ee0103r, u6ee0703r (25 to 27 min before; each frame is mapped at its own time) | **Yes:** both visits |
| **Aug 2003** (ACS/HRC) | −15.0 | 90 S to 60.0 N | F550M (30 s): j8oj02y2q | **F435W** (25 s): j8oj02y1q | **F658N** (80 s): j8oj02y3q | **Yes** |
| **Jul to Aug 2006** (ACS/HRC) | −3.9 | 78.9 S to 71.1 N | F550M (46 s): j9q303guq, j9q305hdq, j9q351m0q, j9q352n2q, j9q353nlq, j9q354q0q, j9q355r3q, j9q356rmq | **F435W** (45 s): j9q303gtq, j9q305hcq, j9q352n1q, j9q353nkq, j9q355r2q, j9q356rlq. **None** for j9q351 and j9q354. | **F658N** (354 s): j9q303gvq, j9q305heq, j9q351m1q, j9q352n3q, j9q353nmq, j9q354q1q, j9q355r4q, j9q356rnq. Some other F658N frames have 0 s exposure; not used. | **Yes:** 6 of 8 visits (two: green and red only) |

**Also in the archive, not proposed:**
- **Same epochs:** F439W (2001: u6ee0305r, u6ee0605r; 2003: u8oj0104m), F631N, F673N in 2001 to 2003, and near-infrared and methane filters (F850LP, F953N, FQCH4*, F619N, F727N, F890N). Not proposed because methane bands distort colour, and F467M and F435W are the better blues.
- **UV:** F255W to F380W.
- **NICMOS:** infrared.

**South coverage:** 1997 and 2001 show the south pole well, 2003 at its limit, 2006 down to 79 S. Together they repeat the green set's 100%. That three-band colour reaches 100% is **to be verified at build**: the 2 + 1 visits without blue are covered by others with blue only where they overlap.

## Proposed mapping

OPAL's own Uranus colour uses F467M, F547M and F657N.

| Channel | Filter |
|---|---|
| **R** | **F658N** (2001, 2003, 2006); **F673N** in 1997 (no F658N in those visits) |
| **G** | **F547M or F550M** (unchanged: the frames already in use) |
| **B** | **F467M** (1997, 2001; OPAL's blue); **F435W** (2003, 2006; ACS/HRC has no F467M) |

## Proposed gain calibration

1. **Each filter frame:**
   - registered exactly as its green frame (its own WCS, its own limb fit, its own mid-exposure time and SPICE geometry);
   - converted to calibrated flux with its header's PHOTFLAM and exposure time;
   - Minnaert-corrected with its own fitted k.
2. **Green:** keeps the existing absolute anchor (2006 green scaled to OPAL's luma over 14.0 to 4.5 N, other epochs chained).
3. **Blue and red, per filter and epoch, a colour gain:** g = (OPAL_c / OPAL_G) / (H_f / H_green), means over the calibration band.
   - **Calibration band: 12.0 to 4.5 N** (rows 156 to 171). Both are roughly uniform there: OPAL luma 206.7 to 205.3 (±0.4%), R 142.3 to 137.4; Hubble green 203.6 to 201.8 (±0.5%). Every epoch shows it (1997 to 34.6 N, 2006 to 71.1 N).
   - So g is the factor that makes the filter-to-green ratio equal OPAL's channel-to-green ratio in that band. It is **expected near 1** if the Hubble flux ratio and OPAL's display ratio agree.
4. **Bounds:** every g must be **positive and between 0.5 and 2**, or the build FAILS (amendment 3's −5.84 would fail).
5. **Combine:** colour is built per epoch, then epochs are combined with the existing weights (μ² with the limb fade).
6. **No invented detail; nothing filled.** Pixels any channel cannot cover from real frames are reported; a gap is a FAIL, not a fill.

## Question for Max
**Go on this mapping and calibration?** (R = F658N, or F673N in 1997; G = F547M or F550M; B = F467M or F435W; colour gains against OPAL over 12.0 to 4.5 N, bounded 0.5 to 2.)

# SatPOV v2 PR 5h, Uranus amendment 4 (the last): colour from Hubble blue and red filter frames (locked)

**Made after seeing results** (amendment 3 failed: its fitted gains were negative, red −5.84). Max's decision after checkpoint 4. This is a **new source decision:** Hubble archive frames in blue and red filters from the epochs already used. It is the last Uranus amendment. Not edited after its commit.

**The rules are U5 to U9** in the Project doc `claude/SatPOV_v2_PR5h_Uranus_Amendment4.md`. That doc is not on this machine; this file records them as given in Max's summary of 2026-11-29.

## U5: checkpoint 5a, no builds

**Search MAST (licence quoted)** for Uranus frames in blue and red filters (WFPC2, ACS/HRC, any instrument), at the epochs of the 15 green frames: Jul 1997, Jul 2001, Aug 2003, Jul to Aug 2006.

**Report per epoch:**
- instrument, filter, exposure and frame IDs;
- which southern latitudes each frame shows;
- whether at least two filters exist.

**Then:**
- say which epochs can give three-band colour;
- use nothing whose licence is unclear;
- propose the filter-to-RGB mapping and how each filter's gain is calibrated;
- **stop for Max's go.**

## U6 to U9: after the go

**Build:**
- Each extra-filter frame is registered with the same WCS and limb fit method as its green frame.
- Colour is built per epoch, then epochs are combined with the existing smooth weights.
- Each filter's gain is calibrated against OPAL's north colour **only in the band both epochs show as roughly uniform near the join**.
- **Every gain must be positive and between 0.5 and 2; otherwise it is an automatic FAIL.**
- No invented detail; coverage stays 100% real, 0 filled.

**Gates (all must pass):**
- E5 join at most its reference.
- Block check: vertical run at most its reference, and the control still fails.
- Seam: the granted exception stays only at the pre-encoding 1.25 against 1.01, and the shipped file is no worse than checkpoint 3's 1.17 against 2.4.
- I3 and J4 orientation, with the control failing.
- Blank pixels 0; hue overlay 0; mask 0 filled.
- Credit box at 390, 1011 and 1280 px; lazy loading and 404; tests, typecheck, lint, flags; main chunk +0 B.

**New colour gates:**
- **(a) No saturated cyan:** the south's mean chroma is not above the north's 95th percentile at the join.
- **(b) The join matches:** the south's mean colour at the 4 N join is within a stated tolerance of the north's (number reported).
- **(c) More hue variation:** the south's hue range is wider than the single-band tint it replaces (both reported).

**Credit:** updated truthfully if the sources change (epochs, filter names, low resolution, colour from real filter frames).

**Product changes:** only `public/textures/planets/uranus.jpg` and the Uranus credit line.

**Checkpoint 5b:**
- renders from the shipping branch, shipped against rebuilt side by side;
- PASS or FAIL per rule;
- **if it fails or looks worse, checkpoint 3's `uranus.jpg` stays.**

## Addendum: three labelled exceptions granted by Max after seeing results (2026-12-03)

Max looked at the checkpoint 5b renders and decided to ship the colour build. **Granted by Max after seeing results**, for exactly these three misses, at these numbers and no worse; no other rule is relaxed:

1. **Red gain: 2.13 against the 2.0 bound** (red 2001 is 2.129, a 6% overshoot). Every red gain is 1.6 to 2.1. **Reason:** Hubble's narrowband red (F658N, F673N) is about half of OPAL's red relative to green: the Hubble red/green ratio is 0.29 to 0.39 against OPAL's 0.626. The gain is the factor that makes them agree; it is large because the two products differ in how red is rendered, not because a frame is wrong (the calibration band is uniform: OPAL 1.11%, Hubble 0.55 to 1.17%).
2. **Join colour, blue channel: 4.90 against the tolerance 4.0** (red 1.47 and green 3.03 are inside; E5's reference is 5.49).
3. **Seam at the 4 N join: 1.68 against 1.01 before JPEG, and 2.99 against 2.4 after JPEG.**

**Condition:** if the shipped file is worse than any of these numbers, or fails any other rule, checkpoint 3's `uranus.jpg` stays.

## Addendum 2: the blue-join exception extended to 4.95 (granted by Max after seeing results, 2026-12-03)

Checkpoint 6 found the blue channel at the 4 N join at **4.95 on the shipped JPEG**, against the 4.90 granted. **4.90 was the pre-JPEG number** (checkpoint 5b, measured on the BMP); JPEG encoding adds 0.05. Max extended the exception to the shipped value.

**The three granted exceptions are now:**
1. **Red gain** 2.13 against the 2.0 bound (red 2001 is 2.129).
2. **Blue channel at the 4 N join** 4.95 against the tolerance 4.0, on the shipped file (4.90 before JPEG).
3. **Seam at the 4 N join** 1.68 against 1.01 before JPEG, and 2.99 against 2.4 after JPEG.

No other rule is relaxed, and no number may be worse than these. The colour build on `wip/satpov-v2-pr5h-uranus-colour` is adopted as it is: no re-tuning, no re-encoding.

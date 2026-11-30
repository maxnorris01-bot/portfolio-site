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

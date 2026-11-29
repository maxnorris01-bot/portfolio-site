# SatPOV v2 PR 5g checkpoint 1 (rule H1): sources, licences, kernels, feasibility

2026-11-29, 15:50 to 16:10. **No texture or code built.** Waiting for Max, per item.

## Kernels: how they would be read

- **Library:** spiceypy (CSPICE N0067), numpy 2.0.2 and h5py 3.14.0. All install with pip into a scratch venv here, tested. Nothing is installed in the repo.
- **NAIF usage statement** (https://naif.jpl.nasa.gov/naif/rules.html): "SPICE kernels placed on the NAIF server may be downloaded and used by anyone". On redistribution, they may be passed on "as long as they have not been modified". Kernels are used only for computing and are not shipped.
- **Generic kernels, both missions:** `naif0012.tls` (LSK) and `pck00011.tpc` (PCK).

## 1. Jupiter: register PJ36 to PJ35 with Juno's kernels

**Kernels (NAIF, https://naif.jpl.nasa.gov/pub/naif/JUNO/kernels/):**
- CK `juno_sc_rec_210720_210721_v01.bc` (PJ35, 21 Jul 2021) and `juno_sc_rec_210901_210903_v01.bc` (PJ36, 2 Sep 2021);
- SPK `spk_rec_210630_210813_210825.bsp`, `spk_rec_210813_210925_211005.bsp` and `jup380s.bsp`;
- FK `juno_v12.tf`, IK `juno_junocam_v03.ti` and SCLK `JNO_SCLKSCET.00213.tsc`.

**Imagery licence (unchanged):** the SwRI maps archive says "The maps are provided under a CC-BY license" (Max allowed this for PR 5f).

**What it would close:** the last 168 pixels near 88 N.

**Feasibility: NO-GO (recommended).**
- The PJ35 and PJ36 inputs are polar maps that Eichstädt and Rogers already projected. Their projection is not recorded with them, so kernels cannot register one map to the other.
- Using the kernels means reprojecting the **raw JunoCam framelets** ourselves: push-frame strips on a spinning spacecraft, with per-framelet timing, the IK's distortion model, and colour from three filter strips.
- Raw framelets are a different product. The PDS JNOJNC volumes (imaging node) state no licence, and the missionjuno raw-image terms would need Max's decision.
- That is a full pipeline for 168 pixels. G4 has also never been run on JunoCam colours, which the page says are arbitrary.

## 2. Uranus south: Voyager 2 mosaic with kernel pointing (5d-2)

**Imagery:** VGISS_7201 to 7207 (Showalter, Gordon and Olson 2013), approved by Max in 5d.

**Kernels:**
- **CK (pointing):** `vg2_ura_version1_type1_iss_sedr.bc`, from the **PDS Rings node**, https://pds-rings.seti.org/voyager/ck/ (272,384 B).
  - It is a discontinuous kernel built from the ISS SEDR, recording pointing only at image times.
  - **Accuracy, from the kernel's own description:** "accurate to typically ~ 100 narrow-angle pixels, which is equivalent to ~ 0.05 degrees".
  - The Rings node page **states no licence.** It is used only to compute rotation, not shipped.
  - NAIF's own Voyager readme warns that its Voyager data should be used "with extreme caution", and NAIF has no Uranus CK.
- **NAIF (https://naif.jpl.nasa.gov/pub/naif/VOYAGER/kernels/):** SPK `vgr2.ura111.bsp`, SCLK `vg200051.tsc`, FK `vg2_v02.tf` and IK `vg2_issna_v02.ti`.

**Plan:**
- **Rotation from the CK.** The camera's twist about the line of sight comes from the CK.
- **Centring from a limb fit.** The ~100 px pointing error affects centring, which the limb fit replaces; the twist should be much better than that. Measured at build, not assumed.
- **Independent check:** against 5d's crescent-derived twist, plus the 5d pole check and its 30° control.
- **Images:** limb-darkening correction (Minnaert, fitted per frame on both sides of the join), feathered seams between frame pairs, and E13 against the Voyager zone's own smoothness.

**What it would close:** the flat labelled fill south of 4 N, down to the south pole. **A band from 4 N to about 9 S may stay a labelled fill**, because Voyager's lit data reach only about 2.1 S at best.

**Feasibility: GO, with two decisions for Max:**
- the Rings-node CK (no licence stated; computation only);
- accepting a labelled equatorial gap if one remains.

## 3. Venus: cloud tops, with a surface / cloud-tops toggle

**Source:** JAXA DARTS, *Venus Climate Orbiter Akatsuki UVI Longitude-Latitude Map Data* (Level 3, v1.1; Murakami et al.; DOI 10.17597/isas.darts/vco-00016).
- **Page:** https://darts.isas.jaxa.jp/doi/vco/vco-00016.html
- **Files:** https://data.darts.isas.jaxa.jp/pub/pds3/extras/vco_uvi_l3_v1.1/ (volumes vcouvi_7008 to 7012).
- **Page licence, under "Rights, credits, licenses":** "ISAS Data Policy", "Government of Japan Standard Terms of Use (Version 2.0)", and "Creative Commons Attribution 4.0 International License (CC BY 4.0)".

**One file inspected** (`uvi_20101209_001339_283_l3b_v21.nc`, 12 MB, NetCDF4/HDF5):
- a 2880 × 1440 grid at 0.125°, longitudes in degrees east, latitude −90 to 90;
- radiance at **283 nm (single-band ultraviolet)**, with incidence and emission angles;
- valid over **48.9%** of the grid (one dayside hemisphere).

**Plan:**
- **Texture:** a composite of several dayside maps over about one Venus cloud rotation (~4 days), each pixel from the lowest emission angle, normalised by incidence angle.
- **Appearance:** grey, or one stated tint, labelled as ultraviolet.
- **Toggle:** radar stays the default. Cloud tops load lazily on first toggle, and the credit switches with the view.

**Caveats to label:**
- the clouds superrotate about 60× faster than the surface, so the map is a time composite, not tied to the surface;
- UV, not visible colour;
- joins between images taken at different times (E5 and E13 apply).

**Feasibility: GO.** h5py reads the files (tested). The licence is clear CC BY 4.0 on an agency host. The toggle is small UI code in the SatPOV chunk.

## 4. Neptune north: a decision, not a build

**Now:** north of 30 N is an estimate, labelled "estimated, not imaged". The estimate starts at 30 N because Hubble OPAL's limb artefacts reach 30.5 N.
- **Voyager 2 (Aug 1989):** north of about 63 N was in polar night.
- **Webb (2022):** the north pole is "just out of view".
- No imagery of the far north is known to exist.

**Options:**
- **A (recommended):** keep the labelled estimate; reword the swap gate as **"met where imagery exists"** and record the far north as decided.
- **B:** replace the estimate with a visibly labelled "no imagery" region instead of an extrapolated colour. This breaks PR 5d's E7 (nothing blank), so it needs an amendment.
- **C (later PR):** a Voyager 2 Neptune mosaic for about 30 to 60 N. It would use the same pipeline as item 2, the Rings-node `vg2_nep_version1_type1_iss_sedr.bc`, and the Neptune VGISS_8xxx volumes, which need a fresh licence decision (5d's approval covered Uranus only). North of about 63 N stays an estimate.

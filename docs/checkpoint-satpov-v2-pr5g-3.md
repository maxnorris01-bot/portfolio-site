# SatPOV v2 PR 5g checkpoint 3: all four items decided, nothing shipped

2026-11-29, 16:48 to 17:10. Branch `feat/satpov-v2-imagery-closeout`.

**No product file changed:** `src/` and `public/` are identical to main (0 diff lines). Tests 936 pass, 0 fail; typecheck and lint pass. Main chunk +0 B. Bytes added: 0.

**Venus:** dropped by Max. The shipping branch has no toggle code and no Venus texture. The local preview branch `wip/satpov-v2-pr5g-preview` still exists; it is not for shipping.

## Jupiter: keeps PR 5's texture (decided under Max's rule)

| Rule | Result |
|---|---|
| Amendment 2 | Cut each map's twilight nearer the night side than its 50%-of-plateau bin: PJ24 10 px, PJ34 15 px, PJ35 10 px. **15,513 pixels without data at 81.65 to 88.65 N** (0.2% of the map), filled and masked. |
| G2 | 0.2% labelled fill (as amended) |
| G4 E5 | PASS: north 5.64, south 17.55, reference 18.18 (amendment 1 texture; the join is unchanged) |
| G4 E13 | FAIL: (a) 133 north and 158 south, against 25 (exception for Max's look) |
| G5 north | **FAIL: the twilight band is still visible** (`jupiter-junocam-caps-amendment-2-pole-1280.png`). Under Max's rule Jupiter keeps PR 5's texture. |
| Cap-grid anomaly | **Proved sampling.** Wrong pixels fall 178 → 9 → 2 → 0 as the synthetic maps' resolution doubles (scale 1, 2, 4, 8), all at 87 to 89°. Control: longitudes turned 30° gives 175,115 of 175,208 wrong (fails, as required). |

## Uranus south: keeps the labelled fill (decided: both amendments used)

| Rule | Amendment 1 | Amendment 2 |
|---|---|---|
| Rotation from the images | C2654725/07: green +4.5°, blue pole −89.62 PASS, control −81.44 fails. C2651855/37: pole −88.8 FAIL. Wide-angle pair: outside ±11.3°. | same |
| Coverage south of 4 N | 70.42% (gap 26,697 px) | 53.84% (gap 42,523 px; Voyager to −12.5) |
| E5 | 1.12 against 5.49 PASS | 0.0 against 5.49 PASS (luma equal by the anchor) |
| E13 (shipped JPEG) | (a) **25 against 17 FAIL**; (b) 108 against T = 116 | (a) 7 against 13 PASS; (b) **19 against T = 18 FAIL** (3 px: −17.0° at 6.0 and 5.5 E; −26.5° at 228.5 E) |
| E7 | 0 | 0 |
| Seen | bright edge streak; vertical gap stripes | faint vertical stripes in the gap |

## Neptune north: keeps the PR 5d estimate (decided: both amendments used)

| Rule | Result |
|---|---|
| Kernel rotation | NOT verified: zonal fits +1.0 to +3.25° on 18 frames; pole under the kernel −87.15 to −89.12 (1 of 18 passes); controls about −65 |
| Amendment 1, image rotation | All 6 triplets: pole −89.12 to −90.0 PASS; controls about −63 fail, as required |
| Amendment 1 build | Voyager to 45.5 N (boundary 33.5 to 45.5); E5 4.81 against 4.92 PASS; E13 (a) 15 against 15 PASS; **(b) 32 against 19 FAIL (603 px, rows 107 to 121)**; scalloped arches and a bright edge |
| Amendment 2 build | Under 70°, 6° blend. Voyager to 40.0 N; E5 4.85 against 4.92 PASS; E13 (a) 9 against 15 PASS; **(b) 31 against 19 FAIL (508 px, rows 119 to 128)**; **the estimate shows visible blocks** (`neptune-voyager-amendment-2-pole-1280.png`) |
| Same E13 on main's Neptune | (b) 33 against 19, 699 px in rows 118 to 128. Most outliers are OPAL's own bright spots at 26 to 30.5 N, so this reference is stricter than OPAL itself. |
| Far north | No real imagery north of Voyager's 56.5 N. Webb 2022: "just out of view" with a hint of brightness. The 2025 Webb and Hubble aurora images show mid-latitudes. No Hubble polar map. |

## Renders and local page
- **Renders:** `~/Desktop/Projects/satpov-v2-pr5g-shots/`. Every image is plain and passes the hue overlay check with 0 overlay-coloured pixels:
  - Jupiter amendments 1 and 2;
  - Uranus Voyager amendment 2;
  - Neptune Voyager amendment 2 and main's Neptune;
  - the Venus shots from checkpoint 2.
- **Local page:** on the shipping branch (identical textures to main): `cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev`, then http://localhost:5173/satpov-v2.

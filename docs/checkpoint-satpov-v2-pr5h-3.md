# SatPOV v2 PR 5h checkpoint 3: Jupiter, Uranus and Neptune shipped

2026-11-29, 18:10 to 18:30. Branch `feat/satpov-v2-smart-fills`.

**Product changes:** only `src/satpov2/textures.ts` (credit lines for Jupiter, Uranus and Neptune) and three textures.

**Exceptions:** two labelled seam exceptions granted by Max (`docs/satpov-v2-pr5h-exceptions.md`).

## Bytes

| Texture | main | branch | Added |
|---|---|---|---|
| jupiter.jpg | 722,428 | 919,388 | **+196,960** |
| uranus.jpg | 9,392 | 13,199 | **+3,807** |
| neptune.jpg | 14,942 | 20,044 | **+5,102** |
| Main JS chunk | 244,772 | 244,772 | **+0** |

## Rules, on the shipped textures

| Rule | Result |
|---|---|
| Coverage (Max's condition) | **PASS.** Jupiter: 0 filled (build: filled 0%; `jupiter-v3-mask.json` 0). Uranus: 100% (`uranus-hst-mask.json` 0 uncovered; build filled 0%). Neptune: 90,846 labelled estimate pixels (`neptune-fill-mask.json`). |
| Blank pixels (luma under 10) | **PASS:** 0, 0 and 0 |
| I3 orientation; J4 control | **PASS;** the control (textures turned 30°) FAILS on every body, as required |
| E5 joins | **PASS:** Jupiter north 2.97, south 17.5 (against 18.18); Uranus 3.09 (against 5.19, on the shipped JPEG); Neptune 0.70 (against 4.92) |
| K5 block and seam | Jupiter north: vertical 16 against 52, seam 3.36 against 3.72, PASS. **Jupiter south: vertical 32 against 52 PASS; seam 3.86 against 3.72, labelled exception (granted).** Uranus: vertical 5 against 9, seam 1.17 against 2.4, **PASS on the shipped JPEG** (the exception was granted on the pre-JPEG build's 1.25 against 1.01; recorded). Neptune: vertical 13 against 14, seam 1.38 against 2.15, PASS. Control (5g Neptune amendment 2): 21 against 14, FAILS, as required. |
| Hue overlay check | **PASS:** 0 in the three textures and in all six checkpoint renders |
| Lazy loading and the 404 case (imagery-preview) | **PASS,** 14 of 14 (new: Jupiter credit box at 1011) |
| Credit box at 390, 1011 and 1280; no overlaps | **PASS.** Jupiter 390: contrast 15.26; 1011: 17.33; 1280: 17.33. Uranus and Neptune at all three (pr5d-preview 12 of 12): contrast 14.52 to 17.33, overlaps 0, wording true. |
| Labels | Neptune "estimated, not imaged" rule PASS (its control fails, as required); Uranus label rule PASS (wording now the Hubble archive) |
| Main chunk | **+0 B** (244,772 against a fresh main build) |
| Tests, typecheck, lint | **PASS:** 936 pass, 0 fail |
| PR 1 flags | **PASS:** 27 of 27 |

## Renders and page
- **Renders** (shipping branch, no substitution): `~/Desktop/Projects/satpov-v2-pr5h-shots/checkpoint-3/`
  - Jupiter, both poles;
  - Uranus north (2026) and south (lit, 1 Jul 1997);
  - Neptune, both poles.
- **Local page:** `cd ~/Desktop/Projects/portfolio-site && VITE_SHOW_SATPOV_V2=true npm run dev`, then http://localhost:5173/satpov-v2.

## Bent or unverified
- **Uranus orientation:** from Hubble's WCS. The image-based pole check was uninformative (the south is featureless).
- **Uranus colour:** one green band, tinted from OPAL's join band. The epochs span 1997 to 2006, while the north is OPAL 2026.
- **Jupiter E13 (informational):** north (a) 71 against 25. Not a gate in PR 5h (JunoCam's real detail against Hubble's softer band).
- **Neptune:** north of 27 N is an extrapolated estimate. It replaces OPAL's artefacted rows at 27 to 30 N (Max's decision 4).
- **Not re-run:** PR 2 to 4d, PR 5c rings and PR 5e drag gates (no code outside credit strings changed).

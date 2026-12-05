# SatPOV v2 Moons A: checkpoint 1

Branch `feat/satpov-v2-moons-a`. Gates run headless (Playwright, SwiftShader); the scratch main is an archive of main's tip.

## Amendment 1 (Max's decision after the renders: landing too zoomed out)
- M4 replaced: landing is unchanged for every planet (PR 4d: 50% of the height, 3.606 radii at 1280x800; Earth 4 R with the engine, 1.1 R without). The auto-frame is removed. The PR 4d landing gate, F1 and the Jupiter landing row are back to their original text (landing.mjs is identical to main; F1 differs from main only by none). Landing re-run: 15 of 16, only the known Saturn 390 row fails.
- M8, "Show moons" button (`.sp2-moons`, in the bar beside Back and Reset, `btn btn-secondary`, 44 px tall at every width): shown in the focus view of Earth and Jupiter only (also during the flight to them); hidden for other planets and for the Moon. A click flies along the current direction in 1.5 s to the framing distance (outermost moon orbit fits with a 10% margin, planet centred: Earth 136.8 R and Jupiter 57.1 R at 1280x800, 269.7 and 112.6 R at 390x844), with the elevation raised to at least 25 degrees. The button then reads "Hide moons"; a click returns to the landing distance and restores the elevation. A drag or a wheel interrupts the Show moons move (a drag also interrupted flights before; the wheel did not, so this is new for these moves only); the move back in to Earth's hand-in is not interruptible, like the landing flight. Back, Reset, the chip bar, the drop-down and Navigate here clear the toggle. From the engine view on Earth the click leaves the engine as Back does, then flies out; Hide moons flies back in and the engine takes over (gated in the hand-off harness).
- Gate (moons.mjs, 40 of 40): M4 landing unchanged (4 cases); M8 Show moons distance within 1% of the framing distance, fit margin at least 10%, planet within 1 px of the centre, at least 25 degrees, 1.5 s (4 cases); Hide moons within 1% of the landing distance and elevation restored (4 cases); button at least 44 px tall (4 cases); keyboard (Enter), wheel interruption, accessible name flips (button role, name is the text); Back clears the toggle; absent for Saturn, Mars and the Moon. Control: a build with the button hidden on Earth fails the visibility check (the click times out). M1 to M3 and M5 pass, with their controls failing as required. M1, M2 and M5 now get their framing through the Show moons button.
- Probe fixes kept (hand-off and contrast): harmless when the camera already starts inside the hand-in. They act only when the engine is not shown 8 s after landing, and the harness zoom only runs beyond 30 R. Hand-off result is the baseline's (below).
- Contrast gate: the new button adds 12 cells (78 in all). The original 66 cells are unchanged at 50 passes; the new button passes 10 of its 12 and fails its focus-ring row (ring 1.33:1, the same row failure the Back and Reset buttons have). New failing row: "Show moons | focus".

## Amendment 1 results, branch against main
| Gate | Branch | Main |
|---|---|---|
| npm test, tsc, lint, build | 936 pass, pass | same |
| flags, flags control | 27 of 27, 27 of 27 | n/a |
| Moons gate | 40 of 40 | n/a |
| solar | 16 of 16 | 15 of 16 (V7, known) |
| focus | F3, F8 fail | F3, F8 fail |
| landing | 15 of 16, Saturn 390 fails | same |
| rings | Cassini, C inner, R4 low tilt | same |
| hand-off | 11 of 16, the five known fails | the same five |
| nav, imagery, imagery-preview, pr5d, rings-preview, drag | pass | |
| contrast | 60 of 78 (the original 66 cells: 50) | 50 of 66 |
| L3 | 16 of 20, same four as before (equal to main's numbers) | |

Chunks: main 244,772 B, +0 B. v2 chunk 41,312 to 44,307 B: +2,995 B, margin 77 B under the 3,072 B cap. Astronomy-engine chunk 65,902 to 71,355 B (+5,453 B raw), unchanged by this amendment (Max's separate call).
Renders (6): `/tmp/satpov-v2-moons-a-shots/amend1/{earth-1280,jupiter-1280,jupiter-390}-{landing,show-moons}.png`, canvas only, buttons and labels hidden; landing taken after choosing the planet in the drop-down (the same focusOn call as Navigate here).

Earlier checkpoint text below is superseded where it describes the auto-frame, the Earth 137 R landing and the Jupiter landing row tolerance.

## Hand-off diagnosis (extension step 1)
Cause: (a), the probes assumed the old landing. Earth now lands at about 137 R, outside the 25 R hand-in, so the probes that fly to Earth and wait for the engine never saw it.
- Default mode, 7 of 12 on main, on the branch with Earth forced back to the old landing, and on the branch with the probe fix: the same five failures (E4, E7/E3 out by Back, E7 kept, E9 list, E6 slow).
- Preview mode: main 10 of 15; the branch before the probe fix 7 of 15 (the five plus E2 five cycles and E13 twice, which waited for the engine at landing); after the fix 10 of 15, the same five.
- Probe fix (labelled in the code): after the flight, the probe zooms in as the wheel does until the engine takes over. Control: the E3 "no camera matching" control still fails as required. The GlobeEngine and the hand-off code are untouched.
- Contrast gate: the same probe fix (it timed out waiting for the engine); 50 of 66, the same failing set as main.

## The Moon marker (step 2)
The existing native Moon marker is kept and shows on Earth focus (and in flight within about 50 R of Earth); it is hidden at the whole-system view and for other focuses (M3). The Moon has no second marker. M1 is met by that marker: core within 0.18 px of astronomy-engine, size 5.81 px constant within 0.01 px, contrast 9.71. It was measurable at 3 of 5 zooms (the others were crowded or out of frame). No deviation from M1. The Moon's orbit line and label are new.

## Gates, branch against main
| Gate | Branch | Main | Same? |
|---|---|---|---|
| npm test | 936 pass | 936 | yes |
| tsc, lint, build | pass | pass | yes |
| flags and control | 27 of 27, 27 of 27 | n/a | |
| Moons A gate (M1 to M5) | 25 of 25 | n/a | |
| solar | 16 of 16 | 15 of 16 (V7, scratch main has no git history) | known |
| focus | 18 of 20, F3 and F8 fail | F3 and F8 fail | yes |
| landing | 15 of 16, Saturn 390 fails | 15 of 16, Saturn 390 fails | yes |
| rings | Cassini, C inner, R4 low tilt | same three | yes |
| hand-off (preview) | 10 of 15, five fail | 10 of 15, five fail | yes |
| nav | 50 of 50 | | |
| imagery, imagery-preview, pr5d, rings-preview, drag | pass | | |
| contrast | 50 of 66 | 50 of 66 | yes |
| L3 | 16 of 20 | | see below |

L3: the four failures (O2, O5 for Uranus, Jupiter, Saturn) compare against pre-L3 main; the branch numbers equal the scratch main's (for example grid 17.46 against 17.46), so they are not caused by this branch.

Controls: M1 positions offset 3 px fail; M2 uniform opacity and line shifted 3 px fail; F2 and F3 controls fail as required.

## M4 and the PR 4d landing re-run
- Earth lands at 136.8 R (1280x800) and 269.7 R (390x844); Jupiter at 57.1 R and 112.6 R. The outermost orbit fills 69% (1280) and 88 to 89% (390) of the half-view; the planet is 0.00 px from the centre.
- New expectation: Earth and Jupiter land where the outermost moon orbit fits with a 10% margin (distance = a * distanceForFill(min(1, w/h)/1.1)); other planets keep the 50% rule. The F1 gate expects those distances.
- Landing gate Jupiter row: expects the disc height of that distance (3.0% at 1280, 2.5% at 390). The disc is 17 to 22 px, so the pixel measure includes up to 6 px of marker glow; the row allows up to 6 px above the expectation (bent; M4 in moons.mjs measures the fit exactly).

## Chunks
Main chunk 244,772 B, +0 B. v2 chunk 41,312 to 43,482 B: +2,170 B, margin 902 B under the 3,072 B cap. Bent: the shared astronomy-engine chunk grows 65,902 to 71,355 B (+5,453 B raw, +2,379 B gzip) because JupiterMoons is now imported; the engine and planets chunks load it too. Counting it, v2-attributable growth is 7,623 B raw, over the cap.

## Other M6 items
No new network requests or data files; no noindex in `src/` or `vercel.json`; 0 console and page errors in every gate; flag-off DOM text unchanged (flags 27 of 27).

## Files changed
Shared, all in `src/satpov2/`: `world.ts`, `bodies.ts`, `view.ts`, `camera.ts`, `mount.ts`, `labels.ts`. Gate: new `moons.mjs`; edits to `landing.mjs`, `focus.mjs`, `handoff.mjs`, `contrast.mjs`, `harness/handoff-harness.js`, `harness/l3-harness.js`.

## Renders (M7)
`/tmp/satpov-v2-moons-a-shots/`: `{main,branch}-{earth,jupiter,moon-flight}.png`, 6 screenshots, canvas only with labels hidden (the three view buttons remain in the frame). Branch Jupiter is a small disc with edge-on moon orbits (the default focus elevation); that is the look to judge.

## Bent or unverified
- Astronomy chunk growth above (over the 3 KB cap if counted).
- Jupiter landing row tolerance (above).
- Headless fps not measured; Max runs Safari fps.
- Moon measured at 3 of 5 zooms for M1.
- Time: the extension was used for the hand-off, contrast and chain work.

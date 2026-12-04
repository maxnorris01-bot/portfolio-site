# SatPOV v2 L1: top navigation row with planet panel

Branch `feat/satpov-v2-top-nav`, built from `f08fd21`. Brief: `~/Desktop/Projects/satpov-v2-l1-brief.md` (N1 to N9 live in the Project doc `claude/SatPOV_v2_L1_Rules.md`, which is not on this machine; the brief's summary was followed).

## What changed
- `src/satpov2/topnav.ts` (new, 177 lines): the chip bar and the panel. `src/satpov2/facts.ts` (new, 21): panel numbers from astronomy-engine (heliocentric positions as the markers; `PlanetOrbitalPeriod`; years = days / 365.25).
- **Shared files, only added to:** `mount.ts` (+15 / −2: a `topNav` option, the drop-down skipped when it is on, and the nav's wiring to the existing `focusOn` and reset), `SatpovV2Page.tsx` (+3 / −1: `topNav` on unless `?nav=select`), `SatpovV2Page.css` (+144).
- **The drop-down** is removed from the v2 page (default). `?nav=select` and the harness keep it, so the earlier gates that drive the page through it still work (they add `?nav=select` to their page URLs, one token each; `handoff.mjs` has a `pickBody` helper for the two spots that reach the page without a query).

## Labelled iteration (one)
First run: 47 of 50. Two were test errors (Enter on the Sun, which has no Navigate button, correctly focuses the panel; card width measured from the border box). One was real: at 390 px the panel overlapped the Jupiter credit box by 20 px. Fix: **Navigate here moved into the panel's header row beside the title** (the panel is about 46 px shorter at every width). Second run: 50 of 50.

## Decisions and things bent
- **The Sun's panel** shows distance from the Earth only, no button, and the line "Flying to the Sun is not available yet." (the drop-down has no Sun entry, so there is nothing for "Navigate here" to do).
- **The Moon** is not in the row (the brief lists ten chips), so the page no longer offers the Moon in a list; it stays reachable by clicking its marker.
- **Panel position at 1011 and 1280:** under its chip, unless that would cross the Back, Reset and Grid row, in which case it sits below the row (it never covers a button).
- **"Navigate here matches the drop-down on main"** was tested against the drop-down in the same build (`?nav=select`); that path is unchanged code (`focusOn`), so it equals main's.

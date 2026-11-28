# 2026-11-28 SatPOV v2 PR 1: hidden skeleton

Rules: `docs/satpov-v2-pr1-rules.md` (locked in 48a8fad; K3 amended by Max before any code: no noindex in PR 1, because `tests/uieditorrelease.test.ts` N2/N4 forbid it). Checkpoint: `docs/checkpoint-satpov-v2-pr1.md`.

**Verdict: FAIL on K7 (390 px, flag on).** K1 to K6 and K8 pass. With the flag off, the live site is unchanged.

## What changed

- `src/satpov2/flag.ts`: `VITE_SHOW_SATPOV_V2` (exactly `true` is ON), and the name and route.
- `src/satpov2/SatpovV2Page.tsx` and `.css`: the lazy page. `PageHeader` "SatPOV v2" and a view that fills the container. One `THREE.WebGLRenderer` on mount, clear colour only, resize through `ResizeObserver`; `dispose()` and `forceContextLoss()` on unmount.
- `src/App.tsx`: the lazy import and the route, both only when the flag is ON. `src/components/navtabs.ts`: `withSatpovV2`. `src/components/NavBar.tsx`: the tool list wrapped in `withSatpovV2(..., SATPOV_V2_ON)`.
- `tests/satpov2flag.test.ts` (6 tests), `scripts/satpov-v2-gate/flags.mjs` (K1 K2 K3 and the control), `scripts/satpov-v2-gate/measure.mjs` (K4c K6 K7), screenshots in `docs/shots-satpov-v2-pr1/` (4).

Shared files touched: `src/App.tsx` (+14), `src/components/navtabs.ts` (+4), `src/components/NavBar.tsx` (+4, and 2 changed lines: the tool list's opening `withUiEditor([` became `withSatpovV2(withUiEditor([`, and its closing `])` became `]), SATPOV_V2_ON)`). Not touched: Home, the current SatPOV page and engine, `vercel.json`, any existing test, gate or `check:layout` expectation.

## Rules table

| Rule | Result | Measured |
|---|---|---|
| K1 flag off | PASS | nav: Home, Résumé, Contact, SatPOV, ShopAI, UI Editor. No v2 text on `/`, `/satellite-conjunction-screening` or `/satpov-v2`. `/satpov-v2` shows "Page not found", with no canvas. The v2 chunk is never requested (the chunk file is in the flag-off build but unused). |
| K2 flag on | PASS (after iteration 1) | nav ends "SatPOV v2". Over 5 enter and leave rounds: 5 contexts created and 5 released (measured by wrapping `getContext` plus `webglcontextlost`, which `forceContextLoss` fires), at most 1 live, 0 after each leave. Canvas 1375x664 in a 1377 px content box, buffer 1376x666. 0 console errors, 0 page errors. |
| K3 (amended) | PASS | No robots.txt or sitemap in `public/` or either build. `vercel.json` untouched. No noindex anywhere. |
| K4a tests | PASS | Baseline 942 tests (926 pass, 16 skipped, 0 fail). End: 948 (942 existing + 6 new), 932 pass, 16 skipped, 0 fail. No existing test file edited. |
| K4b diff | PASS | Additions only, except the 2 nav list lines above. |
| K4c DOM text | PASS | Flag-off PR build vs `main` build (worktree outside the repo, since removed): `/` 30 lines equal, `/satellite-conjunction-screening` 79 lines equal (footer build line excluded, digits as #, network idle reached on both). |
| K5 control | PASS | Control (K1 part on the flag-ON build): exit 1, all 7 K1 checks FAIL. Real run (first): 22 of 27; after iteration 1: 27 of 27. |
| K6 build and size | PASS | `npm run build` and `npm run lint` pass. Entry chunk gzip: main 76186 B, PR off 76318 B (+132), PR on 76322 B (+136). `SatpovV2Page-*.js` is its own chunk (1.02 kB) and not in the entry. |
| K7 layout | **FAIL** | 1280: header 74 px ON = 74 px OFF, 4 tool buttons on one row, no overflow (pass). 390: header 181 px ON vs 157 px OFF. "UI Editor" and "SatPOV v2" wrap to two lines inside their buttons. On `/` the v2 button pokes 3 px past the header's right edge, so the page scrolls sideways (`docs/shots-satpov-v2-pr1/on-390-home.png`). `check:layout` flag off: same output as `main` up to the same known product-cards crash (`getBoundingClientRect` of null in `runCards`). |
| K8 caps | PASS | About 6.5 minutes, 4 screenshots, 1 iteration, no server left on 4463. |

**Iteration 1 (K2):** the first run's 5 "canvas fills the view" FAILs came from the check, which compared the canvas with the container's border box (1440 px) instead of its content box (1377 px). Only the check changed; the page did not.

**`check:layout` rerun:** the first PR-side run timed out waiting for Home (`.home-slot-live`, 30 s). It ran at the same time as the `main` run and the flag builds. Rerun alone, it matched `main`. Both results are kept here.

K7 is not fixed: the one iteration was used, and a fix touches the existing nav (CSS at narrow widths, or a shorter label). Max decides.

## Time

- step 0 (rules, including Max's K3 decision): 10:24:18 to 10:26:40
- step 1 (implement, control, checkpoint): 10:26:40 to 10:28:40
- step 2 (K1 to K8, iteration 1, report): 10:28:40 to 10:31

## Could not verify

- Real Vercel headers and routing (only `vite preview` was used; noindex is out of PR 1 anyway).
- A real GPU: all WebGL here is SwiftShader. Context counts are exact; no frame rates were measured.
- A real phone: 390 px is a headless viewport only.

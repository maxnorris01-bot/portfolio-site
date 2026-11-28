# SatPOV v2 PR 1 checkpoint (2026-11-28)

## K5 control (must FAIL): result FAILED as required

`node scripts/satpov-v2-gate/flags.mjs --only off --dist <flag-ON build>`: exit 1, 2 of 9 checks passed. All 7 K1 checks FAIL against the flag-ON build (nav has "SatPOV v2"; v2 text on Home, `/satellite-conjunction-screening` and `/satpov-v2`; `/satpov-v2` is the v2 page (title "SatPOV v2"), not NotFound; a canvas on it; the `SatpovV2Page` chunk and its CSS requested). The 2 that pass are the K3 file checks (no robots.txt or sitemap in `public/`, no `/satpov-v2` in `vercel.json`), which do not depend on the build. The check can see the problem, so step 2 goes ahead.

Real run beside it (both builds, first run): 22 of 27. All K1 and K3 checks PASS, and K2's context counts pass (5 created, 5 released, at most 1 live, 0 console and 0 page errors). Five FAILs are "canvas fills the view": the check compared the canvas (1375 px) with the page container's border box (1440 px) instead of its content box (padding excluded). The bug is in the check, not the page. Fixing it is the one labelled iteration.

## K4(b) existing lines touched (`git diff main`)

Shared files touched: `src/App.tsx` (+14, 0 removed), `src/components/navtabs.ts` (+4, 0 removed), `src/components/NavBar.tsx` (+4 added, 2 changed). No existing test file and no other existing file is touched. `vercel.json` is not touched (K3 amended).

Changed existing lines (the one existing list that needs an entry: the nav's tool list), both in `src/components/NavBar.tsx`:

- line 17: `const tools: Tab[] = withUiEditor([` → `const tools: Tab[] = withSatpovV2(withUiEditor([`
- line 20: `])` → `]), SATPOV_V2_ON)`

The list's entries (SatPOV, ShopAI) and `withUiEditor` are unchanged; with the flag off `withSatpovV2` returns the list as it was.

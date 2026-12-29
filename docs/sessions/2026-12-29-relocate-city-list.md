# (re)Locate: the city list comes from the data address

Branch `feat/relocate-city-list`, from `origin/main` at `496856f`. Not pushed.

## What changed

- The page reads `cities.json` at `VITE_RELOCATE_DATA_URL` and builds its city picker from it. Uploading more cities adds them
  with no change to the site. The first city on the list is the one shown first.
- The eight city files are no longer in `public/data/relocate`.
- Tests use made-up cities (`tests/relocatecity.ts`), run through the real packer. The checks on the real published files (no
  school test figures, no ground image, no elevation) moved to the pipeline's `make page-data`, which refuses to pack them.
- `scripts/relocate-data.mjs` no longer copies files. It only says what a published file holds.
- `npm run relocate:local` serves the page with every city in `../relocate/upload`.
- No visual changes.

## Behavior that differs

- Before the city list arrives the page shows its title and "Loading…". If the list cannot be loaded it says so and asks for a
  reload.
- A deployment with the flag on and no `VITE_RELOCATE_DATA_URL` now shows that error.

## Seen with 18 cities, not changed

- The picker's list does not scroll. At 1366x700 the 18th city is below the window; a mouse cannot reach it, though typing its
  name works. It fits at 1280x760 and 390x844. A maximum height with scrolling would fix it.
- The list is in the order cities were added, not alphabetical.

## Checks

- All 18 cities load in headless Chromium at 1366x700 and 390x844, with no console errors or failed requests. Not tried in other
  browsers or on a real phone.

## Releasing, in this order

1. In `../relocate`: `make page-data LIVE=https://relocate-data-peach.vercel.app`, then `npx vercel deploy --prod` from
   `upload/`. The live page keeps working: its eight files are unchanged and it does not read the list.
2. In Vercel, confirm `VITE_RELOCATE_DATA_URL` is set for both Preview and Production.
3. Push this branch, check its preview, merge.

Next command: `npm run relocate:local`

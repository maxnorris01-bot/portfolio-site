# (re)Locate

The page is at `/relocate`, built only when `VITE_SHOW_RELOCATE=true`. It covers eight cities: Portland, Seattle, the Los Angeles
area, Washington DC, Houston, Columbus, Tulsa and Boise.

## Read this before merging

**The flag keeps the page and its data out of a build, not out of the repository.** Without the flag, the build has no page and no
`/data/relocate/` files. The eight files are still committed under `public/data/relocate/`, so pushing puts them in the public
repository, and a deployment with the flag on serves them to anyone. They hold no ELA or math figures, but they do hold street and
park names from OpenStreetMap (ODbL), city ranks and state positions, and counts of police-reported offenses for areas of a few
hundred residents.

- **Washington (Seattle):** the results are CC BY-ND 4.0, which does not allow sharing adapted material. A rank may be an
  adaptation. Not settled.
- **Oregon (Portland):** the department restricts reproduction and no permission has been obtained. Not settled either.

To take a city's ranks out:

```bash
npm run data:relocate -- --strip seattle:school_results
```

and add `"school_results"` under that city in `scripts/relocate-strip.json` (adding the city if it is not listed), so a later copy
does not bring them back.

## Run it

```bash
VITE_SHOW_RELOCATE=true npm run dev      # then open /relocate
npm run data:relocate                    # re-copy the city files from ../relocate/out
```

`../relocate` must be on a commit with schema version 7 (branch `feat/filters`, or `main` once merged).
On a Vercel preview, set `VITE_SHOW_RELOCATE=true` for that environment.

## Where the city files are read from

`VITE_RELOCATE_DATA_URL` is the address of a data-only Vercel project, for example `https://name.vercel.app`, set in Vercel per
environment and read when the site is built. Unset or empty, the page reads `public/data/relocate`, as before. When it is set
the page reads only from that address: if a file cannot be loaded there, the page shows its error and does not fall back to the
copy in the repository, so a wrong address is seen at once. The upload folder is made by `make page-data` in the pipeline
repository, whose `docs/data-hosting.md` has the steps. The files in the repository stay until the new address works live.

## Cities and data

One file per city, loaded only when that city is chosen from the search box. Together 2.8 MB, about 772 KB compressed; the Los
Angeles area is the largest at 1.1 MB (271 KB compressed). Loading it, served locally in headless Chromium with software WebGL:
the list in 0.2 to 0.8 s and a coloured map in 0.5 to 1.7 s. No real network or phone was measured.

- **Washington DC:** crime and school ranks. The ranks are calculated from DC's School Report Card score.
- **Houston, Columbus, Tulsa, Boise:** no block group crime or school assignments. Their areas are ZIP codes, and the page says so.
- **Every city:** "About the city" gives city-wide or county-wide crime rates, climate, air quality and homes. None is scored.

## Los Angeles area

The City of Los Angeles with Santa Monica, Pasadena, Beverly Hills, West Hollywood, Culver City, Glendale and Burbank. Everything
specific to it is switched by the city file having `members`, which only a multi-city file has, so Portland and Seattle behave as
before.

| City | Crime | School boundaries |
|---|---|---|
| Los Angeles | 2025, LAPD NIBRS offenses | LAUSD assignment, 2019-20 |
| West Hollywood | 2025, County Sheriff, Part I only | LAUSD assignment, 2019-20 |
| Santa Monica | **2023**, Santa Monica Police; no records 16 August to 3 September | district list |
| Beverly Hills | 2025 city total only (no locations); its areas have none | district list |
| Pasadena | none published as data | Pasadena assignment, 2020 |
| Culver City, Glendale, Burbank | none published as data | district list |

- **On screen:** which cities lack crime figures, Santa Monica's year and gap, that departments are not comparable, each boundary
  year, district lists marked as not an address assignment, and the LAUSD Resident School Identifier link.
- **School ranks are not in yet.** California's research file could not be downloaded. Schools are listed with "Rank not yet
  available", the schools slider is disabled, schools are left out of the score and of "Color by", and no area is flagged for it.
  Adding the file in `../relocate/data/manual/`, rebuilding and running `npm run data:relocate` switches ranks on with no page
  change. That path was tested with made-up results only.
- **With ranks on, a district list scores as the average of its schools.** This is a choice to confirm: it is not any address's school.
- **Crime is compared across departments in the score**, although the page says the figures are not directly comparable. An area
  with no figure is scored as average, and says so.
- **Before publishing:** school names come from the California Department of Education's directory, which asks for written
  permission to reproduce its material; none has been obtained. No licence is stated for most of the police and boundary sources
  (see `../relocate/out/README.md`).

## What is built

- **Flag:** off means no route, nav entry, chunk, data request, or contact with the map and terrain hosts.
- **Map:** MapLibre with OpenFreeMap's positron style, straight down and north up. Shaded relief from the Mapzen terrarium tiles.
  Census block groups are filled at 0.82 over the streets (a gradient for your score, grey where unranked), with neighborhood
  outlines and names on top. Names show from the whole-city view; where they would collide only some show.
- **Ranking:** block groups with 300 or more residents are scored against each other across the city. The list shows each
  neighborhood once, by **Best spot** (default, its highest block group) or **Whole neighborhood** (resident-weighted average).
  Each row is rank, name, the best spot's name, and the score to one decimal on its class colour, with the city where the name
  does not give it and a warning where one applies. "n of its m block groups in the top 20" is in the row's tooltip.
- **Filters:** twelve measures, listed in `MEASURES` in `scoring.ts`. "Choose filters" turns them on and off; only those on get a
  slider, a petal, a panel row and a place in the score. Each city file sets the defaults, and what the visitor changes carries to
  the next city. A measure the city lacks, or has about the same everywhere, is greyed out and not scored.
- **Left column:** two boxes. "What matters to you" folds away (folded at first on a phone). In the
  Los Angeles area a one-line notice under it opens to the crime and school gaps. The ranking scrolls in its own box.
- **Profile:** of one block group, under its neighborhood's name. Clicking the map chooses one. See "The profile" below.
- **Names:** a block group is always "Neighborhood · near ..." (list, hover label, profile heading), from the file's `name`. Its
  Census number is in the data and never on screen. Seattle's file names its neighborhoods in capitals; `names.ts` puts them in
  title case when the file is read (SLU, SW and SoDo kept, and three run-together names split).
- **Search this view:** offered once the map is moved. It fixes the part of the map then clear of the panels: block groups at
  least partly inside are coloured and compared among themselves, the rest are outlines, and the list holds only neighborhoods
  with one in it. A "Searching this view" tag replaces the button; pressing it removes the search and leaves the map where it is,
  so another can be made (changing city also clears it). Scores and rank numbers stay city-wide.
- **Score colours:** set by the score's value, linearly from the lowest to the highest compared (every ranked block group, or
  those of a searched view), so it follows the city, the sliders and "Search this area". If all are equal, the top colour. Stops sit
  at 0, .25, .5, .7, .85 and 1, mixed in OKLab. The map fills are that colour at 0.82 over the basemap's land, which the style
  sets; the chips, score circle and legends are painted as that looks on the map (`onMap` in `palette.ts`). The legends, over the
  map and above the ranked list, give the actual lowest and highest scores.
  - Standard: `#d8705f #eda275 #f3d58c #c9d08c #7faa7c #235a4e`
  - "Color-blind friendly" (a switch by the legend, off by default, kept in `localStorage`; without storage it lasts as long as
    the page): `#d8705f #eda275 #f3d58c #a7b0b4 #7893ad #243d6b`. Not tested with a simulator or a color-blind person.
  - Text on a colour is navy or white, whichever contrasts more. Neither reaches 4.5:1 on a narrow band of mid tones near the
    top (under 3% of the scale, worst 4.15:1), where it is black.
  - "Not ranked" is near white with grey hatching and an outline. The single-measure views keep the orange ramp.
- **Map layers:** relief, streets, fills, water, outlines, names. The fills cover the streets and the hill shading, so a block
  group's colour is its score; water still covers the fills, so shorelines stay clean. From zoom 12 thin white streets
  (bridges included) and a thin line between block groups are drawn over the fills, so same-coloured neighbours do not merge; the
  whole-city view has neither. In the crime view, block groups under 300 residents or likely driven by visitors are grey and
  hatched, the legend says why, and their rates do not set the colour classes.
- **Fits the window:** at 900px and up, the site header, the map stage and the closed "Data and credits" bar fill the window
  exactly (`--rl-foot` is the bar's height), and the site's build line is left off this page. Opening the bar puts the credits below
  the map in the page's own flow and moves down to it; closing moves back to the top. The stage is never under 560px, so windows
  under 678px high scroll. The credits start closed at every width.
  With an area open the profile runs on to the foot of the window and the closed bar stops at its edge. In windows 850px high or
  less the profile's padding and gaps close up, and its histograms are at least 22px high.
- **Narrow windows:** under 900px the page stacks, with a smaller site header (this page only), credits under the map and
  priorities folded. From 560 to 899px the map is about 62% of the screen high (at least 420px, or 280px with a profile sheet).
  From 900 to 1199px the side panels are narrower so that about 300px of map stays clear between them.
- **Pointing at the list:** hovering a row (mouse or pen) or reaching it with the keyboard outlines the neighborhood and its best
  area in orange, without moving the map. Phones have no hover; a tap chooses the row.
- **Schools:** scored from each assigned school's state position, weighted by resident share (scaled to 100%), averaged across
  levels. The profile's Schools section gives share, city rank and state position. No ELA or math numbers appear anywhere.
- **If the outside services fail:** neighborhoods still draw on a plain background, with a short notice. Without the background map
  there are no names on the map (the fonts come from it); hover and the list still give them.
- **Data:** `scripts/relocate-data.mjs` copies the city files, keeping only what the page uses: no ELA or math, ground image,
  elevation or neighborhood figures. `src/relocate/packed.mjs` packs them (outlines as whole-number steps, about 10 m; each school
  once) and the page unpacks them.

## The profile

From 900px the profile fills the panel's height: rows share the spare space and their graphics grow with it. Where the closed
profile has no room for the larger sizes they stay at their smallest (`fit.ts`), so a taller window never adds scrolling.

A 400px column flush with the right edge (a sheet on a phone), ported from the approved mock: `docs/design/` in the pipeline
repository. One column, in this order:

- **Header:** the wheel, the neighborhood's name, the streets, the rank ("5th best block group in the city"), and at the right
  the header "Percentile ranking*". The name block and that header end level. Close is at the top right.
- **Wheel:** one petal per filter shown in the measure's colour, longer for a better percentile ranking, the score in the middle. A
  priority left out, or without a figure, is a dashed outline. No key: each petal is labelled for screen readers.
- **Rows**, each opening on tap: Crime (rate and how it compares; histogram), Schools (bars by level, or every assigned
  school's name while ranks are pending), Parks and groceries (two shares of residents), Places to eat (here and typical), Home
  price (value and rent; histogram), and one row each for commute, everyday places, walkability, transit, tree cover and natural
  hazards. Only filters that are on have a row, plus any that is about the same everywhere. Rows other than parks and groceries
  show a percentile number. In windows 850px high or less the six further rows have no histogram.
- **Residents:** a grey bar and one sentence; opens to every group. Never scored.
- **Footnote:** "*As compared to all valid areas within this search".

A row carries at most one extra line for what changes its reading: "Jan–Nov 2026 only", "2023 data", "likely visitor-driven",
"departments differ", "district list, not by address", "shared zone", "scored as average", "left out of your score". Everything
else is in the open row: the median, crime not mapped, days with no records, data and boundary years, "Survey estimates",
rank marks for every school, rings of 500 m and 1 km, violent and property offenses, and "About these figures".

Words: crime is "typical" within 25% of the median rate, "far above" when likely visitor-driven. Schools are "typical" within 10
points of the median "top N%", and "well above" or "well below" under half or over double it. A park or grocery is "within
reach" when at least half of residents have one. These thresholds are a choice to confirm.

**Fit at 1280x760 with the first six measures** (667px of room), every block group, headless Chromium: Seattle 537 of 537 (tallest 645px); Portland 523
of 525 (tallest 673px, dual high-school zones); Los Angeles area 1,399 of 3,169 (median 671px, tallest 1,075px: long lists of
school names). The rest scroll; nothing is shrunk or rearranged.

**With eight cities and twelve measures:** with more than six filters on, the panel scrolls inside itself. With six or fewer it
should not, but still does for many profiles in Washington DC and the Los Angeles area (up to about 300px).

**Shared zones:** where a level's assigned schools cover more than 105% of residents, the district's boundary data lists more
than one school for the same addresses. In Los Angeles this comes from LAUSD's key-code table (228 of 563 elementary codes name
more than one school; Woodland Hills' Calvert and Serrania share code 10060 and each also has codes of its own). Portland has
dual high-school zones. No public page was found that confirms the LAUSD pairing.

## Read this about the crime figures

Police publish locations only to the hundred block, often on the street that divides two block groups. The pipeline splits an
offense within 15 m of a shared edge equally between the areas on each side: 41% of Portland's and 37% of Seattle's counted
offenses. This moved about half of block group rates by more than a tenth (a quarter or more for one in five), so counts this
small depend heavily on where a blurred point lands. (These shares were measured for Portland and Seattle.) Seattle withholds the location of 32% of violent offenses (most homicides and
rapes among them), Portland of 10%. The profile says this. A low-crime ranking at this level is rough.

## Choices made that the brief did not settle

- **Layer order:** the fills are over the streets, as asked, and the relief went under them so a shadow cannot change a colour.
  Water stays over the fills because block groups reach into it.
- **Positron changes:** its suburb and neighbourhood names are removed (they competed with ours), and so are road number shields.
- **Terrain cleaning:** every height below sea level is set to 0 in the browser before the map reads a tile. The Seattle tiles have
  bad pixels down to about -24,000 m. This also removes seabed, and would flatten land below sea level.
- **Score:** percentile rank among ranked block groups; a weighted measure an area lacks counts as 0.5, the city average, and the area is
  marked. An unranked school is left out of its level and the remaining shares are scaled up; an area with no ranked school at
  any level is scored as average.
- **Schools map view:** shows the averaged "top N%", with the darker colour for the better (lower) number.
- **City median for crime:** median of every block group rate.
- **Neighborhoods with no list place:** those that are no block group's majority (Portland 18, mostly overlap areas; Seattle 3)
  or have none with 300 residents. They are listed as not ranked with the reason. Bridlemile/Southwest Hills, Hillside/Northwest
  District, Linnton, Sylvan-Highlands/Southwest Hills and SODO have over 500 residents and are among them.
- **In a region, the highlighted area** is the best inside it, labelled "Best in this region". The row's score is still the
  neighborhood's city-wide one, which may come from an area outside.
- **Which areas a region takes:** any that cross its edge, so colour reaches a little past the dashed line.
- **"Not ranked" list in a region:** only neighborhoods whose outline reaches into it.
- **Map click:** chooses a block group and moves the map only if it would be hidden; it does not zoom.
- **Diversity:** 1 minus the sum of squared group shares, over the eight Census groups; never scored.

## Checks

- `npm run test` covers the published files of all eight cities, the filters, and both builds of the flag. `npm run lint` and
  `npm run build` are clean.
- `npm run check:layout -- --relocate`: the document does not scroll at 1715x980, 1366x700 or 1280x760, in any city.
- `check:layout`'s other modes are as on `origin/main`: the default and `--style` runs crash in `runCards`; `--home` passes.

## What is missing

- Not tried on a real phone or GPU, or in Safari or Firefox. Touch gestures were simulated.
- The page now depends on two free outside services with no guarantee: OpenFreeMap and the AWS terrain tiles. Visitors' browsers
  contact both.
- Positron draws forest parcels as pale squares in places, most visibly west of Seattle.
- Relief is subtle at whole-city zoom in Seattle, where the hills are low.
- Background map labels give the Latin name only: the map host has no font for some other scripts.
- MapLibre makes this page a large download: about 420 KB compressed for the page code and the map worker. Other pages are unaffected.
- `noindex` is added by the page's script, so only crawlers that run scripts see it.
- Choices and the map position are not kept in the address, so a view cannot be shared.
- Block group outlines stop at the city limits, so neighborhoods reaching past them (Ardenwald-Johnson Creek) are partly blank.
- A Home planet, and comparing two neighborhoods side by side.

## Changes to existing files worth a look

- `package.json`: adds `maplibre-gl`. `three` stays; SatPOV uses it.
- `tests/uieditorrelease.test.ts` allows `noindex` under `src/relocate/`.
- `src/components/NavBar.css`: with four tool buttons (only behind a flag) they shrink and may wrap.

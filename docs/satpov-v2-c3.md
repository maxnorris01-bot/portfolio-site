# SatPOV v2 C3: Show moons on the Earth, time controls, fly to a star

Three parts, each with its own section. Screenshots and scripts are under `/tmp/c3/`. Real-input checks in headless Chromium, the gate fixture with synthetic craft (`/tmp/craft2`: the saved manifest plus four stand-in craft with synthetic Kepler tables: two at Mars, two at the Moon; the same set as in docs/satpov-v2-c2h.md). No network in the sandbox. You judge the look.

## Part 1: Show moons on the Earth

### P1.1 Bisect (Earth chip, Navigate here, Show moons; synthetic data, 2026-12-26 20:00 UTC)
Every commit tested gave the same numbers (scratch worktrees under `/tmp/c3/w-<sha>`, each with its own dev server): the Earth marker is present at the screen centre (612, 283), 23.4 px quad, colour (0.07, 0.37, 1.0), 10 pixels over 60 in a 24x24 box (mean 26.8); the Moon marker is at (678, 201), 23.4 px quad, grey, with a craft glyph drawn on top of it (171 pixels over 60 in its box).
Commits tested: 34b86eb, 12f678b, 1a9df59, 9383363, 904b9e4, 9a9ce37, 4f0d930, b2f31c9 (C2g), 08ee04e, bd90db8, af50040, 61761e3 (C2h) and main 72375ac (Earth box mean 15.3: a different, older build). **There is no first bad commit: it was always like this** in this scenario. The user's "no Earth dot at all" screenshot could not be reproduced (UNCONFIRMED); see the cause for what can produce it.
Screenshots: `/tmp/c3/head-20-showmoons.png` (before), `/tmp/c3/<sha>-20-showmoons.png` for each commit.

### Cause
In Show moons the camera goes out to where the Moon's orbit fits (137.5 Earth radii). Two rules decide what shows:
1. The Earth: `bodies.ts` draws the Earth globe (now 3.6 px radius) and the planet marker from `attach()` (constant 23.4 px quad, glow at half alpha, a 2 px core). The Earth's marker colour (0.07, 0.37, 1.0) has a luminance of 0.35, the lowest of the planet markers (Mars 0.39, Jupiter 0.47, Venus 0.57), and its globe is 7 px across, where Jupiter's host globe in its Show moons view is far larger: the Earth is a dim dark-blue dot with its name (the user's second report).
2. The craft: lunar orbiters count on the Earth chip (`chipOf`, A16 Q3), so in the Earth focus they are drawn from `craft.draw`, at the Moon's pixel (1,837 km from the Moon is 0.2 px at this scale). Their glyph (an 18 px icon, or a "+2" cluster) is drawn in the craft canvas ABOVE the v2 canvas that holds the markers, so it covers the Moon's dot; in the same way any craft whose projection falls on the Earth's pixel (a craft behind the Earth that the tiny Earth sphere does not hide) covers the Earth's dot: that is the only way I found for the Earth dot to be absent. The glyph's name is skipped when it would cross a DOM name (`sp2-pname`), and the Moon's name was placed without regard to the craft glyphs (names were computed after the glyphs but used a list of rectangles that held no craft).
The Earth chip's other craft (JWST and the L1/L2 craft) sit at 235 Earth radii and are off screen at this distance.

### P1.2 and P1.3 changes
- `bodies.ts`/`view.ts`: `placeAttachments(cam, visible, vk, kpx)`: for the host of the moons that are shown (`moonsFor`), when its globe radius in pixels is under 8, the marker is 1.6 times larger and its colour is mixed half way to white (the original colour is restored every frame; the rule is the existing "marker by body", not a second marker). The test is the globe radius, so it applies only to the Earth in Show moons (Jupiter's and the other hosts are above 8 px).
- `craft.ts`: in a focus view a glyph within 15 px of a body's dot (the Sun, the planets, the Moon) is drawn 19 px from it (straight up when they coincide) with a 1 px line back to the dot; its hit-test position is the drawn one; `rects()` returns the glyph and craft-name rectangles and `mount.ts` adds them to the rectangles the body names keep clear of (`keepClear`), so "Moon" and "Earth" do not print over a glyph or a craft name.
Numbers (24x24 and 40x40 boxes around the host dot, Show moons, 2026-12-26 20:00 UTC; the Moon marker is now fully visible at all three times):

| | Earth marker quad | Earth colour | box 40x40: mean luminance / pixels over 60 |
|---|---|---|---|
| before | 23.4 px | (0.07, 0.37, 1.0) | 22.8 / 159 |
| after | 37.4 px | (0.54, 0.69, 1.0) | 31.6 / 255 |
| Jupiter in its Show moons (unchanged) | 18 px marker, a 20+ px globe | tan | 41.0 / 423 |
The Earth is still smaller and dimmer than Jupiter's host disc (its globe is 3.6 px at this distance): I did not make it equal. Moon: marker at (678, 201), (706, 206) and (697, 204) at 20:00, 02:00 and 08:00 (2026-12-26), glyph "+2" 19 px away with its line, name "Moon" beside the dot. Screenshots `/tmp/c3/after-{02,08,20}-showmoons.png`, `/tmp/c3/head-20-showmoons.png`.

### Checks A to F
A. Before: `/tmp/c3/head-20-earthview.png` and `head-20-showmoons.png`: Show moons (and Hide moons) reproduce the dim Earth dot and the glyph over the Moon dot.
B. After at three times of day: above.
C. Show moons / Hide moons for Mars, Jupiter, Saturn, Uranus, Neptune, before (61761e3) and after: pixel difference 0 of 689,208 for every view (levels above 8), 10 views. Mars, Saturn, Uranus and Neptune have no moon tables in the sandbox (the bucket answers 404), so only Jupiter's Show moons really draws moons here (names Io, Europa, Ganymede, Callisto): UNVERIFIED for the four table moon hosts.
D. Hide moons from the Earth: back to the Earth view (engine shown, distance 4); against the screenshot before Show moons 31,125 pixels (4.5%) differ, the live Earth imagery and clock (the same kind of difference as two runs of one build, 2.3% in C2g).
E. View from here: the Moon disc and name click opens the card (323,010 km, 88%, 0.62 degrees); the name moves with a 150 px drag by (173, -7), as before; Escape leaves. Navigate here on a craft of a body: MRO from Mars (chip Mars, distance unchanged, 1.4 px off centre), a lunar craft from Earth (focus Moon), Voyager 1 (free camera). Navigation clears: Earth chip and Back to solar system clear the selection.
F. `npm test` 942 pass, 0 fail; `tsc -b` and eslint clean.

### Chunk sizes after Part 1 (bytes, `wc -c` on the build output, as the gate scripts do; the Moons gate itself is a heavy gate and was not run)
main 244,772 (+0); page 63,914 (limit 64,000; was 63,628: +286, 86 left); sky 35,689 (+0); craft 30,103 (limit 32,000; was 29,582); engine 17,126.

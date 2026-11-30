"""SatPOV v2 PR 5b (amendments 1 and 2): Jupiter's polar caps from JunoCam, joined to Hubble OPAL 2025a.

    python3 -I scripts/satpov-v2-gate/textures/jupiter.py <opal.bmp> <pj24.bmp> <pj34.bmp> <pj21.bmp> <pj17.bmp> <out dir> <sources dir> [--grid] [--pj35 <bmp>]

PR 5g (Max's decision after checkpoint 1): --pj35 adds PJ35's north map (PJ35_polN-maps-auto-merged_30N, 1200 x 1200, centre (600, 600),
10 px per degree, its drawn grid verified in PR 5b) as a third north map, and writes <sources dir>/jupiter-mask.json: every pixel left
without real data (to be filled by build.mjs and labelled), with the cap, blend and per-pole zones for E5 and E13.
--twilight (PR 5g Jupiter amendment 1, docs/satpov-v2-pr5g-jupiter-amendment-1.md): in the north maps, pixels within 50 px of the map's
night side are brightened by plateau / profile(d) (clamped 1 to 2; the map's own median luma against distance d over 75 to 90 N), and
weigh smoothstep(d / 50) times as much, so a map out of twilight takes over where one exists.

The OPAL map (3600 x 1800, left edge 360 W decreasing to the right, planetographic rows) keeps 62 S to 62 N. Above 66 the caps are
JunoCam (polar azimuthal equidistant, planetocentric); 62 to 66 cross-fade (smoothstep), both real. North maps: L3 = 0 to the right,
west longitude increasing clockwise on the image; south maps: L3 = 0 to the left, increasing counter-clockwise (true views from above
each pole). A JunoCam pixel is real when 80% of its 7 x 7 neighbourhood has luma > 25 (drops the grid lines and labels in the black
areas); real pixels weigh luma^2. Each map's channels are scaled to OPAL's mean over 60 to 64 deg where both are real.
--grid: synthetic grids drawn in each map's own projection replace the maps (and OPAL), gains 1 and equal weights; every output pixel at
67 deg or more is checked against its own cell (amendment 1's grid on the caps' own cells). Writes jupiter_comp.bmp (or the grid result).
"""
import json, math, struct, sys
from array import array

argv = sys.argv[1:]
PJ35 = argv[argv.index('--pj35') + 1] if '--pj35' in argv else None
if PJ35: i = argv.index('--pj35'); argv = argv[:i] + argv[i + 2:]
args = [a for a in argv if not a.startswith('--')]
GRID = '--grid' in sys.argv
TWILIGHT = '--twilight' in sys.argv  # PR 5g Jupiter amendment 1 (north maps only)
TWCUT = '--twilight-cut' in sys.argv  # PR 5g Jupiter amendment 2: also drop pixels nearer the night side than the map's 50%-of-plateau bin
# PR 5g cap-grid anomaly test: --grid-scale k draws the synthetic maps at k times their resolution (sampling errors should shrink);
# --grid-l3-offset d turns the synthetic maps' longitudes by d degrees (the control: the grid must then fail everywhere)
GSCALE = float(sys.argv[sys.argv.index('--grid-scale') + 1]) if '--grid-scale' in sys.argv else 1.0
GOFF = float(sys.argv[sys.argv.index('--grid-l3-offset') + 1]) if '--grid-l3-offset' in sys.argv else 0.0
for _flag in ('--grid-scale', '--grid-l3-offset'):
    if _flag in argv: _i = argv.index(_flag); argv = argv[:_i] + argv[_i + 2:]
args = [a for a in argv if not a.startswith('--')]
opal_fn, n24, n34, s21, s17, out, srcdir = args
F = 0.06487
D = math.pi / 180


class Img:
    def __init__(self, fn):
        b = open(fn, 'rb').read()
        off = struct.unpack_from('<I', b, 10)[0]
        self.W, H = struct.unpack_from('<ii', b, 18)
        self.bp = struct.unpack_from('<H', b, 28)[0] // 8
        self.up = H > 0
        self.H = abs(H)
        self.rb = ((self.W * self.bp) + 3) // 4 * 4
        self.b, self.off = b, off

    def px(self, x, y):
        o = self.off + ((self.H - 1 - y) if self.up else y) * self.rb + x * self.bp
        return self.b[o + 2], self.b[o + 1], self.b[o]

    def rowbytes(self, y):  # BGR bytes of row y (top-down), 24-bit only
        o = self.off + ((self.H - 1 - y) if self.up else y) * self.rb
        return self.b[o:o + self.W * 3]


def luma(p):
    return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]


class PolarMap:
    def __init__(self, fn, north, cx, cy, ppd, name):
        self.north, self.cx, self.cy, self.ppd, self.name = north, cx, cy, ppd, name
        if GRID:
            self.cx, self.cy, self.ppd = cx * GSCALE, cy * GSCALE, ppd * GSCALE
            self.W = self.H = int(2 * self.cx)  # PR 5g: the scaled synthetic map
            return
        self.im = Img(fn)
        W, H = self.im.W, self.im.H
        self.W, self.H = W, H
        lit = [array('B', [1 if luma(self.im.px(x, y)) > 25 else 0 for x in range(W)]) for y in range(H)]
        # 7 x 7 box sums by separable running sums
        hs = []
        for y in range(H):
            r, s, acc = lit[y], array('H', [0] * W), sum(lit[y][0:4])
            for x in range(W):
                s[x] = acc
                if x + 4 < W: acc += r[x + 4]
                if x - 3 >= 0: acc -= r[x - 3]
            hs.append(s)
        self.real = []
        acc = array('H', [0] * W)
        for y in range(4):
            for x in range(W): acc[x] += hs[y][x]
        for y in range(H):
            self.real.append(array('B', [1 if acc[x] >= 40 and lit[y][x] else 0 for x in range(W)]))  # 40 of 49 = 80%
            if y + 4 < H:
                for x in range(W): acc[x] += hs[y + 4][x]
            if y - 3 >= 0:
                for x in range(W): acc[x] -= hs[y - 3][x]
        self.tw = None
        if TWILIGHT and north:
            self.twilight(lit)

    def twilight(self, lit):
        W, H, BIG = self.W, self.H, 10000
        d = [array('H', [0] * W) for _ in range(H)]
        for y in range(H):  # city-block distance to the nearest unlit pixel, two passes (outside the image counts as far)
            row, up, l, prev = lit[y], d[y - 1] if y else None, d[y], BIG
            for x in range(W):
                if row[x]:
                    v = min(BIG, (up[x] + 1) if up else BIG, prev + 1); l[x] = v; prev = v
                else:
                    l[x] = 0; prev = 0
        for y in range(H - 1, -1, -1):
            dn, l, nxt = d[y + 1] if y + 1 < H else None, d[y], BIG
            for x in range(W - 1, -1, -1):
                v = l[x]
                if v:
                    v = min(v, (dn[x] + 1) if dn else BIG, nxt + 1); l[x] = v
                nxt = v
        bins, plat = [[] for _ in range(10)], []
        for y in range(0, H, 2):
            for x in range(0, W, 2):
                if not lit[y][x] or math.hypot(x + 0.5 - self.cx, y + 0.5 - self.cy) / self.ppd >= 15: continue
                v = d[y][x]
                if v < 50: bins[v // 5].append(luma(self.im.px(x, y)))
                elif v < 80: plat.append(luma(self.im.px(x, y)))
        med = lambda a: sorted(a)[len(a) // 2]
        self.plateau = med(plat)
        self.profile = [med(b) if len(b) >= 20 else None for b in bins]
        # amendment 2: the cut, the start of the first 5 px bin whose median reaches 50% of the plateau
        self.cut = next((i * 5 for i, v in enumerate(self.profile) if v is not None and v >= 0.5 * self.plateau), 50)
        self.dist = d

    def tw_gain_weight(self, xi, yi):
        dd = self.dist[yi][xi]
        if dd >= 50: return 1.0, 1.0
        t = (dd + 0.5) / 5 - 0.5  # linear between the 5 px bin centres
        i0 = max(0, min(9, int(math.floor(t)))); i1 = min(9, i0 + 1); f = min(1.0, max(0.0, t - i0))
        p0, p1 = self.profile[i0], self.profile[i1]
        prof = (p0 if p1 is None else p1 if p0 is None else p0 + f * (p1 - p0)) or self.plateau
        g = min(2.0, max(1.0, self.plateau / max(1.0, prof)))
        s = min(1.0, dd / 50)
        return g, s * s * (3 - 2 * s)

    def where(self, phic, l3):
        r = (90 - abs(phic)) * self.ppd
        t = l3 * D
        if self.north:
            return self.cx + r * math.cos(t), self.cy + r * math.sin(t)
        return self.cx - r * math.cos(t), self.cy + r * math.sin(t)

    def inverse(self, x, y):  # image pixel -> (planetocentric latitude, L3), for the synthetic grid
        dx, dy = x + 0.5 - self.cx, y + 0.5 - self.cy
        r = math.hypot(dx, dy) / self.ppd
        if self.north:
            l3 = math.atan2(dy, dx) / D
            return 90 - r, l3 % 360
        l3 = math.atan2(dy, -dx) / D
        return -(90 - r), l3 % 360

    def sample(self, phic, l3):
        x, y = self.where(phic, l3)
        xi, yi = int(x), int(y)
        if not (0 <= xi < self.W and 0 <= yi < self.H):
            return None
        if GRID:
            la, lo = self.inverse(xi, yi)
            return code(la, (lo + GOFF) % 360)
        if not self.real[yi][xi]:
            return None
        if TWCUT and self.north and self.dist[yi][xi] < self.cut:
            return None
        if self.tw is not None or (TWILIGHT and self.north):
            g, wf = self.tw_gain_weight(xi, yi)
            p = self.im.px(xi, yi)
            return tuple(min(255.0, c * g) for c in p), wf
        return self.im.px(xi, yi)


def code(phic, l3):
    return (int(l3 // 30) * 20 + 15, min(5, int((90 - abs(phic)) // 5)) * 40 + 15, 220 if phic > 0 else 120)


opal = Img(opal_fn)
W, H = opal.W, opal.H
assert (W, H) == (3600, 1800) and opal.bp == 3
maps = {True: [PolarMap(n24, True, 900, 900, 10, 'PJ24 (26 Dec 2019)'), PolarMap(n34, True, 600, 600, 10, 'PJ34 (8 Jun 2021)')],
        False: [PolarMap(s21, False, 900, 900, 30, 'PJ21 (21 Jul 2019)'), PolarMap(s17, False, 900, 900, 30, 'PJ17 (21 Dec 2018)')]}
if PJ35: maps[True].append(PolarMap(PJ35, True, 600, 600, 10, 'PJ35'))
row_lat = lambda j: 90 - (j + 0.5) * 180 / H
col_l3 = lambda x: (360 - 360 * (x + 0.5) / W) % 360
to_c = lambda g: math.atan((1 - F) ** 2 * math.tan(g * D)) / D


def opal_px(j, x):
    if GRID:
        return code(to_c(row_lat(j)), col_l3(x))
    return opal.px(x, j)


# colour gains per map over 60 to 64 deg (planetographic) where both are real
gains = {}
for north, ms in maps.items():
    for m in ms:
        if GRID:
            gains[m.name] = (1, 1, 1); continue
        so, sm, n = [0, 0, 0], [0, 0, 0], 0
        for j in range(H):
            g = row_lat(j)
            if not (60 <= abs(g) < 64) or (g > 0) != north: continue
            for x in range(0, W, 3):
                o = opal.px(x, j)
                if luma(o) <= 10: continue
                p = m.sample(to_c(g), col_l3(x))
                if p is None: continue
                if len(p) == 2: p = p[0]
                n += 1
                for c in range(3): so[c] += o[c]; sm[c] += p[c]
        assert n >= 1000, f'{m.name}: only {n} overlap pixels with OPAL'
        gains[m.name] = tuple(so[c] / sm[c] for c in range(3))
smooth = lambda t: t * t * (3 - 2 * t)
counts = {'OPAL 2025a': 0, 'blend OPAL/JunoCam': 0, 'unfilled': 0}
for ms in maps.values():
    for m in ms: counts[m.name + ' (largest weight)'] = 0
rb = W * 3
buf = bytearray(rb * H)
mism, tested, cells, where = 0, 0, set(), {}
unfilled_px = []  # PR 5g: (row, column) of every pixel left without real data
for j in range(H):
    g = row_lat(j)
    base = (H - 1 - j) * rb
    if abs(g) < 62 and not GRID:
        rowb = opal.rowbytes(j)
        buf[base:base + rb] = rowb
        badx = [x for x in range(W) if luma((rowb[3 * x + 2], rowb[3 * x + 1], rowb[3 * x])) <= 10]
        bad = len(badx); unfilled_px += [(j, x) for x in badx]
        counts['unfilled'] += bad; counts['OPAL 2025a'] += W - bad
        continue
    north = g > 0
    phic = to_c(g)
    t = 1.0 if abs(g) >= 66 else (0.0 if abs(g) < 62 else smooth((abs(g) - 62) / 4))
    for x in range(W):
        l3 = col_l3(x)
        o = opal_px(j, x)
        o_ok = GRID or luma(o) > 10
        acc, wsum, best = [0.0, 0.0, 0.0], 0.0, None
        if t > 0:
            for m in maps[north]:
                p = m.sample(phic, l3)
                if p is None: continue
                wf = 1.0
                if len(p) == 2: p, wf = p
                gn = gains[m.name]
                q = [min(255.0, p[c] * gn[c]) for c in range(3)]
                w = 1.0 if GRID else (luma(q) ** 2 + 1) * wf
                for c in range(3): acc[c] += w * q[c]
                if best is None or w > best[0]: best = (w, m.name)
                wsum += w
        cap = [acc[c] / wsum for c in range(3)] if wsum > 0 else None
        if cap is None and (t == 1.0 or not o_ok):
            col = (0, 0, 0); counts['unfilled'] += 1; unfilled_px.append((j, x))
        elif cap is None or (t < 1.0 and not o_ok and False):
            col = o; counts['OPAL 2025a'] += 1
        elif not o_ok or t == 1.0:
            col = cap; counts[best[1] + ' (largest weight)'] += 1
        elif t == 0.0:
            col = o; counts['OPAL 2025a'] += 1
        else:
            col = [t * cap[c] + (1 - t) * o[c] for c in range(3)]; counts['blend OPAL/JunoCam'] += 1
        R, G, B = (int(round(v)) for v in col)
        buf[base + 3 * x:base + 3 * x + 3] = bytes((B, G, R))
        if GRID and abs(g) >= 67 and x % 7 == 0:
            lon_frac, lat_frac = (l3 / 30) % 1, ((90 - abs(phic)) / 5) % 1
            if 0.03 < lon_frac < 0.97 and 0.1 < lat_frac < 0.9:
                tested += 1
                exp = code(phic, l3)
                if any(abs(exp[c] - (R, G, B)[c]) > 3 for c in range(3)):
                    mism += 1
                    k = (('N' if north else 'S'), int(abs(phic)))
                    where[k] = where.get(k, 0) + 1
                cells.add((north, exp[0], exp[1]))
if GRID:
    print('wrong by hemisphere and planetocentric latitude:', dict(sorted(where.items())))
    print(f'cap grid: {tested} pixels tested at 67 deg or more, {len(cells)} cells, {mism} wrong  {"pass" if tested and not mism else "FAIL"}')
    sys.exit(0 if tested and not mism else 1)
open(f'{out}/jupiter_comp.bmp', 'wb').write(b'BM' + struct.pack('<IHHI', 54 + len(buf), 0, 0, 54) + struct.pack('<IiiHHIIiiII', 40, W, H, 1, 24, 0, len(buf), 2835, 2835, 0, 0) + buf)
info = {'body': 'Jupiter', 'width': W, 'height': H, 'pixels': counts, 'filled': counts['unfilled'],
        'gains_rgb': {k: [round(v, 4) for v in g] for k, g in gains.items()}, 'joins_lat': [64, -64], 'fade': '62 to 66 deg planetographic'}
if TWILIGHT and not GRID:
    info['twilight'] = {m.name: {'plateau_luma': round(m.plateau, 1), 'profile_luma_by_5px': [None if v is None else round(v, 1) for v in m.profile], 'cut_px': m.cut if TWCUT else None} for m in maps[True]}
json.dump(info, open(f'{srcdir}/jupiter.json', 'w'), indent=2)
print(json.dumps(info))
if PJ35:
    lat_of = lambda j: round(row_lat(j), 2)
    rows = sorted({j for j, _ in unfilled_px})
    mask = {'body': 'jupiter', 'width': W, 'height': H, 'convention': 'row 0 = 90 N planetographic, 0.1 deg per row; column 0 = 360 W',
            'zones': [{'class': 'JunoCam north cap', 'rows': [0, 239]}, {'class': 'blend JunoCam/OPAL 62 to 66 N', 'rows': [240, 279]},
                      {'class': 'OPAL 2025a', 'rows': [280, 1519]}, {'class': 'blend OPAL/JunoCam 62 to 66 S', 'rows': [1520, 1559]}, {'class': 'JunoCam south cap', 'rows': [1560, 1799]}],
            'north': {'estimated_rows': [0, 279], 'blend_rows': [240, 279]}, 'south': {'estimated_rows': [1520, 1799], 'blend_rows': [1520, 1559]},
            'unfilled_pixels': len(unfilled_px), 'unfilled_lat_range': [lat_of(rows[-1]), lat_of(rows[0])] if rows else None,
            'unfilled': [list(p) for p in unfilled_px]}
    json.dump(mask, open(f'{srcdir}/jupiter-mask.json', 'w'))
    for pole in ('north', 'south'):
        json.dump({'body': 'jupiter', 'pole': pole, **mask[pole], 'filled_pixels': len(unfilled_px)}, open(f'{srcdir}/jupiter-cap-{pole}.json', 'w'), indent=2)
    print('unfilled pixels', len(unfilled_px), 'rows', rows[:3], '...', rows[-3:], 'lat', mask['unfilled_lat_range'])

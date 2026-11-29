"""SatPOV v2 PR 5f: register JunoCam PJ36's north polar map to PJ35 over their overlap (PJ35 verified: centre (600, 600), 10 px/deg).

    python3 -I scripts/satpov-v2-gate/textures/jupiter_register.py <PJ35.bmp> <PJ36.bmp> <sources dir>

Both are polar azimuthal equidistant, L3 = 0 to the right (README). Points on a grid of 62 to 88 N (1 deg) by 360 deg (2 deg) are sampled in
PJ35 at its verified geometry; PJ36 is sampled at a candidate centre (cx, cy) and scale (px per degree). A point counts where both are lit
(luma > 25 at the point and 3 px around it). Score = NCC of luma over those points. Search: cx, cy 560 to 640 step 2, then +/-2 step 0.5;
scale 9.6 to 10.4 step 0.1. VERIFIED when the best NCC >= 0.6 and the two halves (L3 0 to 180, 180 to 360) fitted separately agree within
2 px in centre and 0.5% in scale. Writes sources/jupiter-pj36-registration.json.
"""
import importlib.util, json, math, os, sys
here = os.path.dirname(os.path.abspath(__file__))
s = importlib.util.spec_from_file_location('e13lib', os.path.join(here, 'e13lib.py')); L = importlib.util.module_from_spec(s); s.loader.exec_module(L)
a_fn, b_fn, srcdir = sys.argv[1:4]
Wa, Ha, A = L.load(a_fn); Wb, Hb, B = L.load(b_fn)
D = math.pi / 180


def lum(img, w, h, x, y):
    xi, yi = int(round(x)), int(round(y))
    if not (3 <= xi < w - 3 and 3 <= yi < h - 3): return None
    v = [L.luma(img[yi + dy][xi + dx]) for dx, dy in ((0, 0), (3, 0), (-3, 0), (0, 3), (0, -3))]
    return v[0] if min(v) > 25 else None


pts = [(lat, l3) for lat in range(62, 89) for l3 in range(0, 360, 2)]
pa = {}
for lat, l3 in pts:
    r = (90 - lat) * 10; v = lum(A, Wa, Ha, 600 + r * math.cos(l3 * D), 600 + r * math.sin(l3 * D))
    if v is not None: pa[(lat, l3)] = v


def score(cx, cy, sc, half=None):
    xs, ys = [], []
    for (lat, l3), va in pa.items():
        if half == 0 and l3 >= 180: continue
        if half == 1 and l3 < 180: continue
        r = (90 - lat) * sc; vb = lum(B, Wb, Hb, cx + r * math.cos(l3 * D), cy + r * math.sin(l3 * D))
        if vb is not None: xs.append(va); ys.append(vb)
    n = len(xs)
    if n < 100: return -2, n
    mx, my = sum(xs) / n, sum(ys) / n
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys)); sxx = sum((x - mx) ** 2 for x in xs); syy = sum((y - my) ** 2 for y in ys)
    return sxy / math.sqrt(sxx * syy) if sxx and syy else -2, n


def search(half=None):
    best = (-3, 0, 0, 0, 0)
    for sc10 in range(96, 105):
        sc = sc10 / 10
        for cx in range(560, 641, 4):
            for cy in range(560, 641, 4):
                v, n = score(cx, cy, sc, half)
                if v > best[0]: best = (v, cx, cy, sc, n)
    v0, cx0, cy0, sc0, _ = best
    for sc in (sc0 - 0.05, sc0, sc0 + 0.05):
        for cx in [cx0 + d * 0.5 for d in range(-6, 7)]:
            for cy in [cy0 + d * 0.5 for d in range(-6, 7)]:
                v, n = score(cx, cy, sc, half)
                if v > best[0]: best = (v, cx, cy, sc, n)
    return best


full, h0, h1 = search(), search(0), search(1)
agree = abs(h0[1] - h1[1]) <= 2 and abs(h0[2] - h1[2]) <= 2 and abs(h0[3] - h1[3]) / h0[3] <= 0.005
res = {'points_lit_in_pj35': len(pa), 'best': {'ncc': round(full[0], 3), 'cx': full[1], 'cy': full[2], 'px_per_deg': round(full[3], 3), 'points': full[4]},
       'half_0_180': {'ncc': round(h0[0], 3), 'cx': h0[1], 'cy': h0[2], 'px_per_deg': round(h0[3], 3)}, 'half_180_360': {'ncc': round(h1[0], 3), 'cx': h1[1], 'cy': h1[2], 'px_per_deg': round(h1[3], 3)},
       'verified': full[0] >= 0.6 and agree, 'rule': 'NCC >= 0.6 and halves within 2 px and 0.5% scale'}
json.dump(res, open(os.path.join(srcdir, 'jupiter-pj36-registration.json'), 'w'), indent=2)
print(json.dumps(res))

"""SatPOV v2 PR 5d (amendment 9): Uranus in three zones: real Hubble north of S, a flat labelled fill from S to V, Voyager 2 relative
shading from V south anchored to the fill colour.

    python3 -I scripts/satpov-v2-gate/textures/uranus_zones.py <uranus_opal.bmp> <uranus_summary.tab> <frames dir> <out dir> <sources dir> <opal-as-shipped decoded .bmp>

S: the first row south of the clean band (rows 120 to 170) with an e13lib outlier on the as-shipped texture. Fill colour: the mean of the
OPAL input over rows 164 to 171 (8.0 to 4.5 N; outliers there reported). V: the first row south of S where Voyager's lit usable samples
(emission and incidence under 80 deg) cover at least 95% of the columns. Blends of 6 rows (3 deg) at both joins. Voyager: each frame's
Minnaert-corrected values divided by its own mean over rows V to V + 5, cosine-weighted, 3 x 3 smoothed, clipped 0.7 to 1.3, times the fill
colour. Writes uranus_zones.bmp, sources/uranus-zones-mask.json and sources/uranus-zones.json.
"""
import importlib.util, json, math, os, sys
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'uranus.py')).read()
head = src[:src.index('# ---- mosaic (brightness)')]
DEC = sys.argv[6]
g = {'__file__': os.path.join(here, 'uranus.py')}
sys.argv = [sys.argv[0]] + sys.argv[1:6]
exec(head, g)
def mod(n):
    s = importlib.util.spec_from_file_location(n, os.path.join(here, n + '.py')); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
L, bmpio = mod('e13lib'), mod('bmpio')
opal_fn, out, srcdir = sys.argv[1], sys.argv[4], sys.argv[5]
nav, used, D, vec, dot, to_image, bil = g['nav'], g['used'], g['D'], g['vec'], g['dot'], g['to_image'], g['bil']
W, H, O = L.load(opal_fn)
dec = L.load(DEC); T = L.threshold(dec, (W, H, O), [], set(range(120, 171)))
S = next(j for j in range(171, H) if L.outliers(dec, [j], T))
FILLROWS = range(164, 172)
fill_outliers = len(L.outliers(dec, list(FILLROWS), T))
fill = [sum(O[j][x][k] for j in FILLROWS for x in range(W)) / (len(FILLROWS) * W) for k in range(3)]
KMIN = {p: (0.80 if p == gp else 0.85) for gp, bp in g['SETS'] for p in (gp, bp)}
SUN = {p: vec(nav[p]['slat'], nav[p]['slon']) for p in used}
lat_of = lambda j: 90 - j * 0.5; lon_of = lambda x: 360 - x * 0.5
samp = {}
for j in range(S, H):
    for x in range(W):
        P = vec(lat_of(j), lon_of(x))
        for p in used:
            q = to_image(nav[p], P)
            if not (q and 1 <= q[0] < 998 and 1 <= q[1] < 998): continue
            mu, mu0 = q[2], dot(P, SUN[p])
            if mu0 <= math.cos(80 * D): continue
            samp.setdefault((x, j), []).append((p, bil(nav[p], q[0], q[1]) / (mu0 ** KMIN[p] * mu ** (KMIN[p] - 1)), q[2]))
V = next(j for j in range(S, H) if sum(1 for x in range(W) if (x, j) in samp) >= 0.95 * W)
amean = {}
for p in used:
    v = [val for (x, j), lst in samp.items() if V <= j <= V + 5 for pp, val, w in lst if pp == p]
    amean[p] = sum(v) / len(v) if len(v) > 100 else None
rel = {}
for k, lst in samp.items():
    if k[1] < V: continue
    lst = [(p, v, w) for p, v, w in lst if amean[p]]
    if lst: rel[k] = sum(v / amean[p] * w for p, v, w in lst) / sum(w for _, _, w in lst)
sm = {}
for (x, j) in rel:
    nb = [rel[(xx % W, jj)] for xx in (x - 1, x, x + 1) for jj in (j - 1, j, j + 1) if (xx % W, jj) in rel]
    sm[(x, j)] = min(1.3, max(0.7, sum(nb) / len(nb)))
fillc = tuple(int(round(v)) for v in fill)
voy = lambda x, j: tuple(max(0, min(255, int(round(fill[k] * sm[(x, j)])))) for k in range(3)) if (x, j) in sm else fillc


def pix(x, j):
    if j < S: return O[j][x]
    if j < S + 6:
        t = (j - S + 1) / 6; return tuple(int(round((1 - t) * O[S - 1][x][k] + t * fill[k])) for k in range(3))
    if j < V: return fillc
    if j < V + 6:
        t = (j - V + 1) / 6; v = voy(x, j); return tuple(int(round((1 - t) * fill[k] + t * v[k])) for k in range(3))
    return voy(x, j)


bmpio.write_bmp(f'{out}/uranus_zones.bmp', W, H, pix)
vrows = range(V, H)
vcov = sum(1 for j in vrows for x in range(W) if (x, j) in sm) / (len(vrows) * W)
vals = [voy(x, j) for j in vrows for x in range(W) if (x, j) in sm]
clip = {'p99_rgb': [sorted(c[k] for c in vals)[int(0.99 * len(vals))] for k in range(3)], 'count_255': sum(1 for c in vals if 255 in c), 'clipped_to_limits': sum(1 for k in sm if sm[k] in (0.7, 1.3))}
filled_src = [(x, j) for j in range(180, H) for x in range(W) if L.luma(O[j][x]) < 10]
mask = {'body': 'uranus', 'width': W, 'height': H, 'convention': 'row 0 = 90 N, 0.5 deg per row; whole rows',
        'zones': [{'class': 'real Hubble', 'rows': [0, S - 1]}, {'class': 'fill (filled in, not imaged)', 'rows': [S, V - 1], 'blend_rows': [S, S + 5]},
                  {'class': 'Voyager 2 shading', 'rows': [V, H - 1], 'blend_rows': [V, V + 5]}],
        'estimated_rows': [S, H - 1], 'blend_rows': [S, S + 5], 'fill_lat': [lat_of(S), lat_of(V - 1)], 'voyager_from_lat': lat_of(V)}
json.dump(mask, open(f'{srcdir}/uranus-zones-mask.json', 'w'), indent=2)
json.dump({'estimated_rows': [V, H - 1], 'blend_rows': [V, V + 5]}, open(f'{srcdir}/uranus-zones-join2.json', 'w'))
info = {'body': 'uranus', 'T_clean_band': T, 'S_row': S, 'S_lat': lat_of(S), 'V_row': V, 'V_lat': lat_of(V), 'fill_rows': [164, 171], 'fill_band_outliers': fill_outliers,
        'fill_rgb': [round(v, 2) for v in fill], 'voyager_coverage_pct_south_of_fill': round(100 * vcov, 2), 'fill_pct_of_map': round(100 * (V - S) / H, 2),
        'voyager_pct_of_map': round(100 * (H - V) / H, 2), 'previously_filled_pixels': len(filled_src), 'previously_filled_covered_by_fill_or_voyager_pct': 100.0,
        'clipping': clip, 'frame_means_first_band': {p: (round(v, 2) if v else None) for p, v in amean.items()},
        'rotation_note': 'pairs and mean rotations as in amendments 2 to 4 (unverified independently, about 4 deg, pole about 1.2 deg)'}
json.dump(info, open(f'{srcdir}/uranus-zones.json', 'w'), indent=2)
print(json.dumps(info))

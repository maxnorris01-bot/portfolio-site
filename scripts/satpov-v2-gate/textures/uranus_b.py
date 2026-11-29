"""SatPOV v2 PR 5d (amendment 6, step B): the Voyager mosaic ANCHORED to the real OPAL band at the join.

    python3 -I scripts/satpov-v2-gate/textures/uranus_b.py <uranus_opal.bmp> <uranus_summary.tab> <frames dir> <out dir> <sources dir>

Uses uranus.py's navigation (the three green and blue pairs, their mean rotations, the 4 deg rule) and its Minnaert correction (OPAL's k).
Each frame's corrected values are divided by that frame's own mean over the anchor band (step A's clean band, rows 192 to 197, 6.0 to
8.5 S), so only RELATIVE shading remains; frames are combined weighted by the cosine of emission, smoothed with a 3 x 3 box (the texture's
0.5 deg pixels are already coarser than Voyager's), and clipped to 0.7 to 1.3. Output colour = step A's anchor colour x that shading.
Rows 198 to 203 blend from each column's real row 197 value. Writes uranus_est.bmp (replacing step A's input only if run) and a summary.
"""
import importlib.util, json, math, os, sys
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'uranus.py')).read()
head = src[:src.index('# ---- mosaic (brightness)')]
g = {'__file__': os.path.join(here, 'uranus.py')}
DEC = sys.argv[6]  # amendment 8: the decoded as-shipped OPAL texture, for the clean-band threshold and the stripe start
sys.argv = [sys.argv[0]] + sys.argv[1:6]
exec(head, g)
_s = importlib.util.spec_from_file_location('e13lib', os.path.join(here, 'e13lib.py')); L = importlib.util.module_from_spec(_s); _s.loader.exec_module(L)
_b = importlib.util.spec_from_file_location('bmpio', os.path.join(here, 'bmpio.py')); bmpio = importlib.util.module_from_spec(_b); _b.loader.exec_module(bmpio)
opal_fn, out, srcdir = sys.argv[1], sys.argv[4], sys.argv[5]
nav, used, D, vec, dot, to_image, bil = g['nav'], g['used'], g['D'], g['vec'], g['dot'], g['to_image'], g['bil']
W, H, O = L.load(opal_fn)
# amendment 8: T from the clean band 30.0 to 5.0 N (rows 120 to 170); the stripe band starts at the first row south of it with an outlier
REF = range(120, 171)
dec = L.load(DEC); T = L.threshold(dec, (W, H, O), [], set(REF))
S = next(j for j in range(171, H) if L.outliers(dec, [j], T))
E = S - 1; A0, A1 = S, S + 5  # Voyager's own join band, where each frame is normalised to 1
anchor = [sum(O[j][x][k] for j in range(S - 6, S) for x in range(W)) / (6 * W) for k in range(3)]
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
amean = {}
for p in used:
    v = [val for (x, j), lst in samp.items() if A0 <= j <= A1 for pp, val, w in lst if pp == p]
    amean[p] = sum(v) / len(v) if len(v) > 100 else None
rel = {}
for k, lst in samp.items():
    lst = [(p, v, w) for p, v, w in lst if amean[p]]
    if lst: rel[k] = sum(v / amean[p] * w for p, v, w in lst) / sum(w for _, _, w in lst)
sm = {}
for (x, j) in rel:
    nb = [rel[(xx % W, jj)] for xx in (x - 1, x, x + 1) for jj in (j - 1, j, j + 1) if (xx % W, jj) in rel]
    sm[(x, j)] = min(1.3, max(0.7, sum(nb) / len(nb)))
est = range(E + 1, H)
cov = sum(1 for j in est for x in range(W) if (x, j) in sm) / (len(est) * W)


def pix(x, j):
    if j <= E: return O[j][x]
    if j <= E + 6 and (x, j) not in sm: v = tuple(int(round(c)) for c in anchor); t = (j - E) / 6; return tuple(int(round((1 - t) * O[E][x][k] + t * v[k])) for k in range(3))
    if (x, j) not in sm: return tuple(int(round(v)) for v in anchor)  # step A's flat colour where Voyager does not see
    v = tuple(max(0, min(255, int(round(anchor[k] * sm[(x, j)])))) for k in range(3))
    if j <= E + 6:
        t = (j - E) / 6; return tuple(int(round((1 - t) * O[E][x][k] + t * v[k])) for k in range(3))
    return v


vals = [pix(x, j) for j in est for x in range(W) if (x, j) in sm]
clip = {'p99_rgb': [sorted(c[k] for c in vals)[int(0.99 * len(vals))] for k in range(3)], 'count_255': sum(1 for c in vals if 255 in c),
        'clipped_to_0_7_or_1_3': sum(1 for k in sm if sm[k] in (0.7, 1.3))}
bmpio.write_bmp(f'{out}/uranus_b.bmp', W, H, pix)
uncov = sum(1 for j in est for x in range(W) if (x, j) not in sm)
json.dump({'body': 'uranus', 'side': 'S', 'width': W, 'height': H, 'convention': 'row 0 = 90 N, 0.5 deg per row; whole rows', 'estimated_rows': [S, H - 1], 'blend_rows': [S, S + 5],
           'pixels': (H - S) * W, 'start_lat': lat_of(S), 'voyager_uncovered_pixels_with_anchor_colour': uncov, 'label': 'Voyager 2 shading on a colour matched to the Hubble band'},
          open(os.path.join(srcdir, 'uranus-voyager-mask.json'), 'w'), indent=2)
info = {'body': 'uranus', 'step': 'B (amendment 8)', 'T_clean_band': T, 'reference_rows': [120, 170], 'start_row': S, 'start_lat': lat_of(S), 'voyager_pct_of_map': round(100 * (H - S) / H, 2),
        'hubble_given_up_deg': round((198 - S) * 0.5, 1), 'uncovered_pixels': uncov, 'coverage_pct_of_estimate_rows': round(100 * cov, 2), 'anchor_rgb': anchor, 'anchor_rows': [A0, A1], 'frame_anchor_means': {p: (round(v, 3) if v else None) for p, v in amean.items()},
        'clipping': clip, 'rotation_note': 'pairs and mean rotations as in amendments 2 to 4 (unverified, about 4 deg, pole about 1.2 deg)'}
json.dump(info, open(f'{srcdir}/uranus-step-b.json', 'w'), indent=2)
print(json.dumps(info))

"""SatPOV v2 PR 5d: Uranus's south from Voyager 2 (docs/satpov-v2-pr5d-rules.md; amendment 2 replaces E4 and sets the frames and the tone).

    python3 -I scripts/satpov-v2-gate/textures/uranus.py <uranus_opal_2026a.bmp> <uranus_summary.tab> <frames dir> <out dir> <sources dir>

Frames: VGISS GEOMED (1000 x 1000, 16-bit LSB, first record a 2000-byte header), green and blue pairs from three sub-spacecraft longitudes
(no usable orange frame, so Voyager gives brightness only). Per frame: the Rings node's SPICE-derived sub-observer and sub-solar points, a
limb fit (residual reported, at most 1 px), and the rotation from the bright side (not independently verifiable; the frames of a set must
agree within 3 deg). Orthographic mapping into the 721 x 361 texture (left edge 360 E, east decreasing to the right, 0.5 deg per pixel).
OPAL is kept where real (luma >= 10); the filled south takes Voyager brightness (each frame scaled to OPAL's luma over their overlap,
cosine-of-emission weighted mean) tinted with OPAL's mean colour of the 3 deg band north of the join (a documented tonal match, not true
colour); the rest stays 0 for the build's PR 5 fill (the Voyager-edge fill).
"""
import csv, importlib.util, json, math, os, struct, sys
_spec = importlib.util.spec_from_file_location('bmpio', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bmpio.py'))
bmpio = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(bmpio)

opal_fn, summ_fn, fdir, out, srcdir = sys.argv[1:6]
TOFF = 0.0
# --max-spread N: a DIAGNOSTIC only (the rule is 3 deg); a run with another value is labelled as such and does not ship
MAXS = float(sys.argv[sys.argv.index('--max-spread') + 1]) if '--max-spread' in sys.argv else 4.0  # amendment 3: 4 deg between a pair's frames
D = math.pi / 180
SETS = [('C2681155', 'C2681219'), ('C2654725', 'C2654707'), ('C2651855', 'C2651837')]  # (green, blue) at about 251, 139 and 23 E

summ = {}
for r in csv.reader(open(summ_fn)):
    r = [x.strip() for x in r]
    summ[r[1].split('/')[-1].split('_')[0]] = r


def load_geomed(pid):
    b = open(f'{fdir}/{pid}_GEOMED.IMG', 'rb').read()[2000:2000 + 2000000]
    return list(struct.unpack('<1000000h', b))


def kasa(P):
    n = len(P); Sx = Sy = Sxx = Syy = Sxy = Sxz = Syz = Sz = 0.0
    for x, y in P:
        z = x * x + y * y; Sx += x; Sy += y; Sxx += x * x; Syy += y * y; Sxy += x * y; Sxz += x * z; Syz += y * z; Sz += z
    M = [[Sxx, Sxy, Sx, Sxz], [Sxy, Syy, Sy, Syz], [Sx, Sy, n, Sz]]
    for i in range(3):
        p = max(range(i, 3), key=lambda r: abs(M[r][i])); M[i], M[p] = M[p], M[i]
        for r in range(3):
            if r != i:
                f = M[r][i] / M[i][i]; M[r] = [M[r][c] - f * M[i][c] for c in range(4)]
    A, B, C = (M[i][3] / M[i][i] for i in range(3))
    X, Y = A / 2, B / 2
    return X, Y, math.sqrt(C + X * X + Y * Y)


def vec(lat, lon):
    return (math.cos(lat * D) * math.cos(lon * D), math.cos(lat * D) * math.sin(lon * D), math.sin(lat * D))


dot = lambda a, b: a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
cross = lambda a, b: (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
nrm = lambda a: tuple(v / math.sqrt(dot(a, a)) for v in a)


def navigate(pid):
    img = load_geomed(pid)
    px = lambda x, y: img[y * 1000 + x] if 0 <= x < 1000 and 0 <= y < 1000 else 0
    s = sorted(img); p99 = s[int(0.995 * len(s))]
    on = [(i % 1000, i // 1000, v) for i, v in enumerate(img) if v > 0.1 * p99]
    cx0 = sum(p[0] for p in on) / len(on); cy0 = sum(p[1] for p in on) / len(on)
    med = sorted(p[2] for p in on)[len(on) // 2]
    pts = []
    for k in range(720):
        a = k * 0.5 * D; r = 0.0; last = None
        while r < 800:
            r += 0.5; x, y = int(round(cx0 + r * math.cos(a))), int(round(cy0 + r * math.sin(a)))
            if not (0 <= x < 1000 and 0 <= y < 1000): last = None; break
            if px(x, y) < 0.25 * med:
                last = (cx0 + r * math.cos(a), cy0 + r * math.sin(a)); break
        if last and 5 <= last[0] <= 994 and 5 <= last[1] <= 994: pts.append(last)
    keep = pts
    for _ in range(6):
        cx, cy, R = kasa(keep)
        nk = [p for p in keep if abs(math.hypot(p[0] - cx, p[1] - cy) - R) <= 1.5]
        if len(nk) == len(keep) or len(nk) < 30: break
        keep = nk
    cx, cy, R = kasa(keep)
    rms = math.sqrt(sum((math.hypot(p[0] - cx, p[1] - cy) - R) ** 2 for p in keep) / len(keep))
    r = summ[pid]
    olat, olon, slat, slon = float(r[32]), float(r[37]) + TOFF, float(r[30]), float(r[35])
    O = vec(olat, olon); Z = (0.0, 0.0, 1.0)
    ue = nrm(cross(Z, O)); vn = nrm(tuple(Z[i] - dot(Z, O) * O[i] for i in range(3)))
    S = vec(slat, slon)
    ap = math.atan2(dot(S, vn), dot(S, ue))
    # measured bright-side direction: brightness-weighted centroid of the disc relative to the fitted centre (image v up)
    sw = sx = sy = 0.0
    for y in range(0, 1000, 2):
        for x in range(0, 1000, 2):
            if math.hypot(x - cx, y - cy) < 0.97 * R:
                v = px(x, y)
                if v > 0: sw += v; sx += v * (x - cx); sy += v * (cy - y)
    am = math.atan2(sy / sw, sx / sw)
    tw = am - ap + TOFF * D
    return {'pid': pid, 'img': img, 'cx': cx, 'cy': cy, 'R': R, 'rms': rms, 'points': len(keep), 'O': O, 'ue': ue, 'vn': vn, 'tw': tw,
            'olat': olat, 'olon': olon, 'slat': slat, 'slon': slon, 'measured_deg': am / D, 'predicted_deg': ap / D, 'centroid_offset_px': math.hypot(sx / sw, sy / sw)}


def to_image(f, P):
    """Surface unit vector -> image (x, y) or None when the emission angle is 80 deg or more."""
    w = dot(P, f['O'])
    if w <= math.cos(80 * D): return None
    u1, v1 = dot(P, f['ue']), dot(P, f['vn'])
    c, s = math.cos(f['tw']), math.sin(f['tw'])
    u, v = u1 * c - v1 * s, u1 * s + v1 * c
    return f['cx'] + u * f['R'], f['cy'] - v * f['R'], w


def to_latlon(f, x, y):
    u, v = (x - f['cx']) / f['R'], (f['cy'] - y) / f['R']
    c, s = math.cos(-f['tw']), math.sin(-f['tw'])
    u1, v1 = u * c - v * s, u * s + v * c
    w = math.sqrt(max(0.0, 1 - u1 * u1 - v1 * v1))
    P = tuple(w * f['O'][i] + u1 * f['ue'][i] + v1 * f['vn'][i] for i in range(3))
    return math.asin(max(-1, min(1, P[2]))) / D


def bil(f, x, y):
    x0, y0 = int(x), int(y); fx, fy = x - x0, y - y0
    g = lambda a, b: f['img'][b * 1000 + a] if 0 <= a < 1000 and 0 <= b < 1000 else 0
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy


nav = {p: navigate(p) for st in SETS for p in st}
sets_report = []
for g, b in SETS:
    tg, tb = nav[g]['tw'] / D % 360, nav[b]['tw'] / D % 360
    spread = abs((tg - tb + 180) % 360 - 180)
    colat = 90 + nav[g]['olat']
    mean = (tb + ((tg - tb + 180) % 360 - 180) / 2) % 360  # amendment 3: both frames of a pair share the pair's mean rotation
    nav[g]['tw'] = nav[b]['tw'] = mean * D
    sets_report.append({'green': g, 'blue': b, 'sub_observer_lon': round(nav[g]['olon'], 1), 'twist_deg': [round(tg, 2), round(tb, 2)], 'spread_deg': round(spread, 2), 'mean_twist_deg': round(mean, 2),
                        'pole_shift_deg': round(math.sin(colat * D) * spread, 2), 'limb_rms_px': [round(nav[g]['rms'], 3), round(nav[b]['rms'], 3)],
                        'disc_inside': all(5 <= nav[p]['cx'] - nav[p]['R'] and nav[p]['cx'] + nav[p]['R'] <= 994 and 5 <= nav[p]['cy'] - nav[p]['R'] and nav[p]['cy'] + nav[p]['R'] <= 994 for p in (g, b)),
                        'ok': spread <= MAXS and nav[g]['rms'] <= 1 and nav[b]['rms'] <= 1})
used = [p for st, r in zip(SETS, sets_report) if r['ok'] and r['disc_inside'] for p in st]
print(json.dumps({'sets': sets_report}))

# ---- mosaic (brightness)
ob = open(opal_fn, 'rb').read(); off = struct.unpack_from('<I', ob, 10)[0]; W, H = struct.unpack_from('<ii', ob, 18); bp = struct.unpack_from('<H', ob, 28)[0] // 8
up = H > 0; H = abs(H); rb = ((W * bp) + 3) // 4 * 4
assert (W, H) == (721, 361), (W, H)
opal = lambda x, j: (lambda o: (ob[o + 2], ob[o + 1], ob[o]))(off + ((H - 1 - j) if up else j) * rb + x * bp)
luma = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
lat_of = lambda j: 90 - j * 0.5
lon_of = lambda x: 360 - x * 0.5
SUN = {p: vec(nav[p]['slat'], nav[p]['slon']) for p in used}
KMIN = {p: (0.80 if p == g else 0.85) for g, b in SETS for p in (g, b)}
samples = {}
for j in range(H):
    if lat_of(j) > 30: continue
    for x in range(W):
        P = vec(lat_of(j), lon_of(x))
        for p in used:
            q = to_image(nav[p], P)
            if not (q and 1 <= q[0] < 998 and 1 <= q[1] < 998): continue
            mu, mu0 = q[2], dot(P, SUN[p])
            if mu0 <= math.cos(80 * D): continue
            # amendment 4: the Minnaert law OPAL's README states it applied, with OPAL's k for the nearest filter (green 0.80, blue 0.85)
            samples.setdefault((x, j), []).append((p, bil(nav[p], q[0], q[1]) / (mu0 ** KMIN[p] * mu ** (KMIN[p] - 1)), q[2]))
jn = {}
for x in range(W):
    js = [j for j in range(H) if lat_of(j) < 0 and luma(opal(x, j)) >= 10]
    if js: jn[x] = max(js)
TRIM, BLEND = 12, 8  # amendment 3: trim 6 deg (12 rows) of OPAL's limb-darkened edge, blend over 4 deg (8 rows)
untouched = lambda x, j: x in jn and j <= jn[x] - TRIM - BLEND
gain = {}
for p in used:
    so = sv = 0.0; n = 0
    for (x, j), lst in samples.items():
        o = opal(x, j)
        if luma(o) < 10 or not untouched(x, j): continue
        for pp, v, w in lst:
            if pp == p: so += luma(o); sv += v; n += 1
    assert n > 200, f'{p}: only {n} overlap pixels with OPAL'
    gain[p] = so / sv
bright = {k: sum(gain[p] * v * w for p, v, w in lst) / sum(w for _, _, w in lst) for k, lst in samples.items()}
filled = [(x, j) for j in range(H) for x in range(W) if lat_of(j) < 0 and luma(opal(x, j)) < 10]
covered = [p for p in filled if p in bright]
# tint: OPAL's mean colour over the 3 deg (6 rows) just north of the blend
tr = [0.0, 0.0, 0.0]; tl = 0.0
for x, je in jn.items():
    for k in range(TRIM + BLEND, TRIM + BLEND + 6):
        o = opal(x, je - k); tl += luma(o)
        for c in range(3): tr[c] += o[c]
tint = [tr[c] / tl for c in range(3)]
src = {'OPAL 2026a': 0, 'Voyager 2 (1986)': 0, 'blend OPAL/Voyager': 0, 'edge (left for the PR 5 fill)': 0}
comp = {}
vcol = lambda x, j: tuple(max(1, min(255, int(round(bright[(x, j)] * tint[k])))) for k in range(3))
for j in range(H):
    for x in range(W):
        o = opal(x, j); je = jn.get(x)
        if je is None or j <= je - TRIM - BLEND:
            if je is None and lat_of(j) < 0 and luma(o) < 10:
                c = vcol(x, j) if (x, j) in bright else (0, 0, 0); src['Voyager 2 (1986)' if (x, j) in bright else 'edge (left for the PR 5 fill)'] += 1
            else:
                c = o; src['OPAL 2026a'] += 1
        elif j <= je - TRIM:
            if (x, j) in bright:
                w = (j - (je - TRIM - BLEND)) / BLEND; v = vcol(x, j)
                c = tuple(int(round((1 - w) * o[k] + w * v[k])) for k in range(3)); src['blend OPAL/Voyager'] += 1
            else:
                c = o; src['OPAL 2026a'] += 1
        else:
            if (x, j) in bright: c = vcol(x, j); src['Voyager 2 (1986)'] += 1
            else: c = (0, 0, 0); src['edge (left for the PR 5 fill)'] += 1
        comp[(x, j)] = c
bmpio.write_bmp(f'{out}/uranus_comp.bmp', W, H, lambda x, j: comp[(x, j)])  # amendment 4: rows padded to 4 bytes
vy = [comp[(x, j)] for (x, j) in bright if (x, j) in comp and (x not in jn or j > jn[x] - TRIM)]
clip = {'p99_rgb': [sorted(c[k] for c in vy)[int(0.99 * len(vy))] for k in range(3)], 'count_255': sum(1 for c in vy if 255 in c), 'voyager_pixels': len(vy)}
# ---- E5 (amendment 3): 8-row bands just north and just south of the blend, against the natural band-to-band variation of untouched OPAL
band = lambda rows: [sum(comp[(x, j)][c] for x, j in rows) / max(1, len(rows)) for c in range(3)]
nrows = [(x, je - TRIM - BLEND - 1 - k) for x, je in jn.items() for k in range(BLEND)]
srows = [(x, je - TRIM + 1 + k) for x, je in jn.items() for k in range(BLEND) if (x, je - TRIM + 1 + k) in bright]
mn, ms = band(nrows), band(srows)
jd = max(abs(mn[c] - ms[c]) for c in range(3))
lim_j = max(j for j in range(H) if lat_of(j) >= -90 and sum(1 for x in range(W) if untouched(x, j)) >= 0.9 * W)
rowmean = {j: [sum(opal(x, j)[c] for x in range(W)) / W for c in range(3)] for j in range(int((90 - 30) / 0.5), lim_j + 1)}
js = sorted(rowmean); bands = [[sum(rowmean[j][c] for j in js[i:i + BLEND]) / BLEND for c in range(3)] for i in range(0, len(js) - BLEND + 1, BLEND)]
ref = max(max(abs(bands[i][c] - bands[i + 1][c]) for c in range(3)) for i in range(len(bands) - 1))
join = {'trim_deg': TRIM / 2, 'blend_deg': BLEND / 2, 'opal_side_rgb': [round(v, 1) for v in mn], 'voyager_side_rgb': [round(v, 1) for v in ms],
        'max_channel_diff': round(jd, 2), 'luma_diff': round(abs(luma(mn) - luma(ms)), 2), 'reference_max_channel_diff': round(ref, 2),
        'reference_rows_lat': [lat_of(js[0]), lat_of(js[-1])], 'pass': jd <= ref}
info = {'body': 'Uranus', 'sets': sets_report, 'frames_used': used, 'gains': {p: round(g, 6) for p, g in gain.items()}, 'tint_rgb_per_luma': [round(t, 4) for t in tint],
        'navigation': {p: {k: (round(v, 3) if isinstance(v, float) else v) for k, v in nav[p].items() if k not in ('img', 'O', 'ue', 'vn')} for p in nav},
        'filled_south_pixels': len(filled), 'voyager_covered': len(covered), 'coverage_pct': round(100 * len(covered) / max(1, len(filled)), 2),
        'pixels': src, 'join': join, 'clipping': clip, 'minnaert_k': {'green': 0.80, 'blue': 0.85, 'source': 'OPAL cycle 34 Uranus README'},
        'note': 'placement from the Rings node SPICE-derived values plus a limb fit; rotation from the faint low-phase bright side, a filter-dependent bias of 3 to 4 degrees between green and blue (one mean rotation per pair), unverified independently, uncertainty about 4 degrees (pole about 1.2 degrees); Uranus is nearly featureless in these filters. Colour: Voyager brightness tinted with OPAL mean colour of the 3 deg band north of the join (a documented tonal match, not true colour).'}
info['max_spread_deg'] = MAXS
json.dump(info, open(f'{srcdir}/uranus.json' if MAXS == 4.0 else f'{out}/uranus-diagnostic-spread{MAXS:g}.json', 'w'), indent=2)
print(json.dumps({k: info[k] for k in ('frames_used', 'coverage_pct', 'filled_south_pixels', 'voyager_covered', 'tint_rgb_per_luma', 'pixels', 'join', 'clipping')}))

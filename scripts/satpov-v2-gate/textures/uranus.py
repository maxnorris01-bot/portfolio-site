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
import csv, json, math, struct, sys

opal_fn, summ_fn, fdir, out, srcdir = sys.argv[1:6]
TOFF = 0.0
# --max-spread N: a DIAGNOSTIC only (the rule is 3 deg); a run with another value is labelled as such and does not ship
MAXS = float(sys.argv[sys.argv.index('--max-spread') + 1]) if '--max-spread' in sys.argv else 3.0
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
    sets_report.append({'green': g, 'blue': b, 'sub_observer_lon': round(nav[g]['olon'], 1), 'twist_deg': [round(tg, 2), round(tb, 2)], 'spread_deg': round(spread, 2),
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
samples = {}
for j in range(H):
    if lat_of(j) > 30: continue
    for x in range(W):
        P = vec(lat_of(j), lon_of(x))
        for p in used:
            q = to_image(nav[p], P)
            if q and 1 <= q[0] < 998 and 1 <= q[1] < 998: samples.setdefault((x, j), []).append((p, bil(nav[p], q[0], q[1]), q[2]))
gain = {}
for p in used:
    so = sv = 0.0; n = 0
    for (x, j), lst in samples.items():
        o = opal(x, j)
        if luma(o) < 10 or lat_of(j) >= 0: continue
        for pp, v, w in lst:
            if pp == p: so += luma(o); sv += v; n += 1
    assert n > 200, f'{p}: only {n} overlap pixels with OPAL'
    gain[p] = so / sv
bright = {k: sum(gain[p] * v * w for p, v, w in lst) / sum(w for _, _, w in lst) for k, lst in samples.items()}
filled = [(x, j) for j in range(H) for x in range(W) if lat_of(j) < 0 and luma(opal(x, j)) < 10]
covered = [p for p in filled if p in bright]
# tint: OPAL's mean colour over the 3 deg band north of the join (OPAL's lowest real row per column)
tr = [0.0, 0.0, 0.0]; tl = 0.0; jn = {}
for x in range(W):
    js = [j for j in range(H) if lat_of(j) < 0 and luma(opal(x, j)) >= 10]
    if not js: continue
    jn[x] = max(js)
    for k in range(6):
        o = opal(x, jn[x] - k); tl += luma(o)
        for c in range(3): tr[c] += o[c]
tint = [tr[c] / tl for c in range(3)]
rbo = W * 3; buf = bytearray(rbo * H); src = {'OPAL 2026a': 0, 'Voyager 2 (1986)': 0, 'edge (left for the PR 5 fill)': 0}
comp = {}
for j in range(H):
    for x in range(W):
        o = opal(x, j)
        if luma(o) >= 10 or lat_of(j) >= 0:
            c = o; src['OPAL 2026a'] += 1
        elif (x, j) in bright:
            c = tuple(max(1, min(255, int(round(bright[(x, j)] * tint[k])))) for k in range(3)); src['Voyager 2 (1986)'] += 1
        else:
            c = (0, 0, 0); src['edge (left for the PR 5 fill)'] += 1
        comp[(x, j)] = c
        base = (H - 1 - j) * rbo + 3 * x
        buf[base:base + 3] = bytes((c[2], c[1], c[0]))
open(f'{out}/uranus_comp.bmp', 'wb').write(b'BM' + struct.pack('<IHHI', 54 + len(buf), 0, 0, 54) + struct.pack('<IiiHHIIiiII', 40, W, H, 1, 24, 0, len(buf), 2835, 2835, 0, 0) + buf)
# ---- E5: one join, 3 deg (6 rows) each side, where the Voyager side is Voyager for all 6 rows
north, south = [0, 0, 0], [0, 0, 0]; n = 0
for x, jj in jn.items():
    if all((x, jj + k) in bright and luma(opal(x, jj + k)) < 10 for k in range(1, 7)):
        for k in range(6):
            a, b = comp[(x, jj - k)], comp[(x, jj + 1 + k)]
            for c in range(3): north[c] += a[c]; south[c] += b[c]
        n += 1
mn = [v / (6 * max(1, n)) for v in north]; ms = [v / (6 * max(1, n)) for v in south]
join = {'columns': n, 'opal_side_rgb': [round(v, 1) for v in mn], 'voyager_side_rgb': [round(v, 1) for v in ms],
        'abs_diff_rgb': [round(abs(mn[c] - ms[c]), 1) for c in range(3)], 'luma_diff': round(abs(luma(mn) - luma(ms)), 1)}
info = {'body': 'Uranus', 'sets': sets_report, 'frames_used': used, 'gains': {p: round(g, 6) for p, g in gain.items()}, 'tint_rgb_per_luma': [round(t, 4) for t in tint],
        'navigation': {p: {k: (round(v, 3) if isinstance(v, float) else v) for k, v in nav[p].items() if k not in ('img', 'O', 'ue', 'vn')} for p in nav},
        'filled_south_pixels': len(filled), 'voyager_covered': len(covered), 'coverage_pct': round(100 * len(covered) / max(1, len(filled)), 2),
        'pixels': src, 'join': join,
        'note': 'placement from the Rings node SPICE-derived values plus a limb fit; the image rotation comes from the faint low-phase bright side and could not be verified independently; uncertainty about 3 degrees (pole about 1 degree); Uranus is nearly featureless in these filters. Colour: Voyager brightness tinted with OPAL mean colour of the 3 deg band north of the join (a documented tonal match, not true colour).'}
info['max_spread_deg'] = MAXS
json.dump(info, open(f'{srcdir}/uranus.json' if MAXS == 3.0 else f'{out}/uranus-diagnostic-spread{MAXS:g}.json', 'w'), indent=2)
print(json.dumps({k: info[k] for k in ('frames_used', 'coverage_pct', 'filled_south_pixels', 'voyager_covered', 'tint_rgb_per_luma', 'pixels', 'join')}))

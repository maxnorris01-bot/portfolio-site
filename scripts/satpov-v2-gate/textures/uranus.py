"""SatPOV v2 PR 5d: Uranus's south from Voyager 2 (docs/satpov-v2-pr5d-rules.md, E3 to E5).

    python3 -I scripts/satpov-v2-gate/textures/uranus.py <uranus_opal_2026a.bmp> <uranus_summary.tab> <frames dir> <out dir> <sources dir> [--twist-offset 30]

Frames: VGISS_7206 GEOMED (1000 x 1000, 16-bit LSB, first record a 2000-byte header): orange C2681207, green C2681155, blue C2681219
(23 Jan 1986). Per frame: the Rings node's SPICE-derived sub-observer and sub-solar points (summary), a limb fit for the disc centre and
radius (residual reported), and the twist from the bright side against the projected sub-solar direction. Orthographic mapping into the
721 x 361 texture (left edge 360 E, east decreasing to the right, 0.5 deg per pixel). OPAL is kept where real (luma >= 10); the filled
south takes Voyager where all three channels see it at emission < 80 deg; the rest stays 0 for the build's PR 5 fill (the Voyager-edge fill).
--twist-offset 30: the E4 control (twist + 30 deg and sub-observer longitude + 30 deg); writes nothing but the pole check.
"""
import csv, json, math, struct, sys

args = [a for a in sys.argv[1:] if not a.startswith('--')]
opal_fn, summ_fn, fdir, out, srcdir = args[:5]
TOFF = float(sys.argv[sys.argv.index('--twist-offset') + 1]) if '--twist-offset' in sys.argv else 0.0
D = math.pi / 180
FRAMES = {'R': 'C2681207', 'G': 'C2681155', 'B': 'C2681219'}  # orange, green, blue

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


nav = {c: navigate(p) for c, p in FRAMES.items()}

# ---- E4 pole check on the orange frame: the centre of rotational symmetry, mapped to latitude
f = nav['R']
pole = to_image(f, (0.0, 0.0, -1.0))
best = None
for dy in range(-int(0.25 * f['R']), int(0.25 * f['R']) + 1, 3):
    for dx in range(-int(0.25 * f['R']), int(0.25 * f['R']) + 1, 3):
        X, Y = pole[0] + dx, pole[1] + dy; tot = 0.0; n = 0
        for rr in range(5, 61, 5):
            vals = [bil(f, X + rr * math.cos(k * 5 * D), Y + rr * math.sin(k * 5 * D)) for k in range(72)]
            m = sum(vals) / 72; tot += sum((v - m) ** 2 for v in vals) / 72 / max(1.0, m * m); n += 1
        if best is None or tot / n < best[0]: best = (tot / n, X, Y)
obs_lat = to_latlon(f, best[1], best[2])
polecheck = {'predicted_pole_px': [round(pole[0], 1), round(pole[1], 1)], 'observed_symmetry_centre_px': [round(best[1], 1), round(best[2], 1)],
             'offset_px': round(math.hypot(best[1] - pole[0], best[2] - pole[1]), 1), 'observed_centre_latitude': round(obs_lat, 3), 'pass': obs_lat <= -89.0,
             'twist_offset_deg': TOFF}
print(json.dumps({'pole_check': polecheck}))
if TOFF:
    sys.exit(0)

# ---- mosaic
ob = open(opal_fn, 'rb').read(); off = struct.unpack_from('<I', ob, 10)[0]; W, H = struct.unpack_from('<ii', ob, 18); bp = struct.unpack_from('<H', ob, 28)[0] // 8
up = H > 0; H = abs(H); rb = ((W * bp) + 3) // 4 * 4
assert (W, H) == (721, 361), (W, H)
opal = lambda x, j: (lambda o: (ob[o + 2], ob[o + 1], ob[o]))(off + ((H - 1 - j) if up else j) * rb + x * bp)
luma = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
lat_of = lambda j: 90 - j * 0.5
lon_of = lambda x: 360 - x * 0.5
voy = {}
for j in range(H):
    for x in range(W):
        P = vec(lat_of(j), lon_of(x)); val = []
        for c in 'RGB':
            q = to_image(nav[c], P)
            if not q or not (1 <= q[0] < 998 and 1 <= q[1] < 998): val = None; break
            val.append(bil(nav[c], q[0], q[1]))
        if val: voy[(x, j)] = val
filled = [(x, j) for j in range(H) for x in range(W) if lat_of(j) < 0 and luma(opal(x, j)) < 10]
covered = [p for p in filled if p in voy]
# per-channel gains: over the overlap where OPAL is real and Voyager sees it, south of 30 S to the join; else the 3 deg bands
ovl = [(x, j) for (x, j) in voy if luma(opal(x, j)) >= 10 and lat_of(j) < 0]
gain = [sum(opal(x, j)[c] for x, j in ovl) / max(1e-9, sum(voy[(x, j)][c] for x, j in ovl)) for c in range(3)] if len(ovl) > 200 else None
assert gain, 'no overlap for the colour match'
rbo = W * 3; buf = bytearray(rbo * H); src = {'OPAL 2026a': 0, 'Voyager 2 (1986)': 0, 'edge (left for the PR 5 fill)': 0}
comp = {}
for j in range(H):
    for x in range(W):
        o = opal(x, j)
        if luma(o) >= 10 or lat_of(j) >= 0:
            c = o; src['OPAL 2026a'] += 1
        elif (x, j) in voy:
            c = tuple(max(1, min(255, int(round(voy[(x, j)][k] * gain[k])))) for k in range(3)); src['Voyager 2 (1986)'] += 1
        else:
            c = (0, 0, 0); src['edge (left for the PR 5 fill)'] += 1
        comp[(x, j)] = c
        base = (H - 1 - j) * rbo + 3 * x
        buf[base:base + 3] = bytes((c[2], c[1], c[0]))
open(f'{out}/uranus_comp.bmp', 'wb').write(b'BM' + struct.pack('<IHHI', 54 + len(buf), 0, 0, 54) + struct.pack('<IiiHHIIiiII', 40, W, H, 1, 24, 0, len(buf), 2835, 2835, 0, 0) + buf)
# ---- E5: one join, at OPAL's lowest real latitude per column, mean colour over 3 deg (6 rows) on each side
north, south = [0, 0, 0], [0, 0, 0]; n = 0
for x in range(W):
    js = [j for j in range(H) if lat_of(j) < 0 and luma(opal(x, j)) >= 10]
    if not js: continue
    jj = max(js)  # lowest real OPAL row in this column
    if all((x, jj + k) in voy and luma(opal(x, jj + k)) < 10 for k in range(1, 7)):
        for k in range(6):
            a, b = comp[(x, jj - k)], comp[(x, jj + 1 + k)]
            for c in range(3): north[c] += a[c]; south[c] += b[c]
        n += 1
mn = [v / (6 * n) for v in north]; ms = [v / (6 * n) for v in south]
join = {'columns': n, 'opal_side_rgb': [round(v, 1) for v in mn], 'voyager_side_rgb': [round(v, 1) for v in ms],
        'abs_diff_rgb': [round(abs(mn[c] - ms[c]), 1) for c in range(3)], 'luma_diff': round(abs(luma(mn) - luma(ms)), 1)}
info = {'body': 'Uranus', 'frames': FRAMES, 'gains_rgb': [round(g, 4) for g in gain], 'overlap_pixels': len(ovl),
        'navigation': {c: {k: (round(v, 3) if isinstance(v, float) else v) for k, v in nav[c].items() if k not in ('img', 'O', 'ue', 'vn')} for c in 'RGB'},
        'filled_south_pixels': len(filled), 'voyager_covered': len(covered), 'coverage_pct': round(100 * len(covered) / max(1, len(filled)), 2),
        'pixels': src, 'pole_check': polecheck, 'join': join}
json.dump(info, open(f'{srcdir}/uranus.json', 'w'), indent=2)
print(json.dumps({k: info[k] for k in ('coverage_pct', 'filled_south_pixels', 'voyager_covered', 'gains_rgb', 'overlap_pixels', 'pixels', 'join')}))
for c in 'RGB': print(c, json.dumps(info['navigation'][c]))

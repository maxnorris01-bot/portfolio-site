"""SatPOV v2 PR 5g: Neptune's north from Voyager 2 (docs/satpov-v2-pr5g-neptune-rules.md).

    <python with spiceypy and numpy> -I scripts/satpov-v2-gate/textures/neptune_v2.py <kernels dir> <GEOMED dir> <neptune_est.bmp> <out dir> <sources dir> [--image-rotation]
    ... --check <decoded shipped texture .bmp>   (E13 on the shipped texture against the references written by the build)

Without --image-rotation the kernel rotation is used and must pass the pole check on every frame (else the script stops). With it
(Neptune amendment 1, pre-approved by Max), each triplet takes the orange frame's zonal-fit offset (within +/-11.3 deg of the kernel), the
blue frame's pole is checked with it, and the +30 deg control applies. Writes <out>/neptune_v2.bmp, <sources>/neptune-v2.json and
<sources>/neptune-v2-mask.json.
"""
import glob, importlib.util, json, math, os, sys
import numpy as np
import spiceypy as sp

np.seterr(all='ignore')
here = os.path.dirname(os.path.abspath(__file__))
def mod(n):
    s = importlib.util.spec_from_file_location(n, os.path.join(here, n + '.py')); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
L, bmpio = mod('e13lib'), mod('bmpio')
args = sys.argv[1:]
CHECK = args[args.index('--check') + 1] if '--check' in args else None
IMGROT = '--image-rotation' in args
A2 = '--a2' in args  # Neptune amendment 2: 70 deg limits, 6 deg blend into the estimate
LIM = 70 if A2 else 75
EB = 12 if A2 else 6
kdir, fdir, base_fn, out, srcdir = [a for a in args if not a.startswith('--') and a != CHECK][:5]
D = math.pi / 180
W, H = 721, 361
lat_of = lambda j: 90 - 0.5 * j
cdv = lambda a, b: np.abs(a.astype(float) - b.astype(float)).max(axis=-1)
LUMA = np.array([0.2126, 0.7152, 0.0722])


def e13_stats(img, rows, cover=None):
    a = b = 0.0
    for j in rows:
        m = np.ones(W, bool) if cover is None else cover[j]
        if m.sum() == 0: continue
        med = np.array([np.sort(img[j, m, k])[m.sum() // 2] for k in range(3)])
        b = max(b, float(cdv(img[j, m], med).max()))
        if j + 1 < H:
            mm = m & (np.ones(W, bool) if cover is None else cover[j + 1])
            if mm.any(): a = max(a, float(cdv(img[j, mm], img[j + 1, mm]).max()))
    return a, b


if CHECK:
    info = json.load(open(f'{srcdir}/neptune-v2.json'))
    _, _, R = L.load(CHECK); img = np.array(R, dtype=np.uint8)
    rows = range(0, 129)
    a, b = e13_stats(img, rows); T = info['e13']['reference_b']
    outl = [(j, int(x)) for j in rows for x in np.where(cdv(img[j], np.array([np.sort(img[j, :, k])[W // 2] for k in range(3)])) > T)[0]]
    res = {'texture': os.path.basename(CHECK), 'measured_a': round(a, 1), 'reference_a': info['e13']['reference_a'], 'measured_b': round(b, 1), 'T_b': T, 'outliers': len(outl), 'outlier_rows': sorted({j for j, _ in outl})[:12],
           'pass': a <= info['e13']['reference_a'] and b <= T, 'e7_luma_under_10': int((img @ LUMA < 10).sum())}
    print(json.dumps(res)); sys.exit(0 if res['pass'] else 1)

for f in sorted(glob.glob(kdir + '/*')): sp.furnsh(f)
TRIPLETS = [('C1114254', 'C1114306', 'C1114248'), ('C1116037', 'C1116059', 'C1116026'), ('C1117814', 'C1117826', 'C1117808'),
            ('C1115358', 'C1115410', 'C1115352'), ('C1114931', 'C1114943', 'C1114925'), ('C1114707', 'C1114719', 'C1114701')]  # (orange, green, blue)
Z = np.array([0, 0, 1.0])


def kasa(P):
    x, y = P[:, 0], P[:, 1]; A = np.c_[x, y, np.ones(len(x))]; bb = x * x + y * y
    c = np.linalg.lstsq(A, bb, rcond=None)[0]; cx, cy = c[0] / 2, c[1] / 2
    return cx, cy, math.sqrt(c[2] + cx * cx + cy * cy)


def limb(img):
    s = np.sort(img.ravel()); p99 = s[int(0.995 * len(s))]
    on = img > 0.1 * p99; yy, xx = np.nonzero(on); cx0, cy0 = xx.mean(), yy.mean(); med = np.median(img[on])
    pts = []
    for k in range(720):
        a = k * 0.5 * D; r = np.arange(0.5, 800, 0.5); x = np.round(cx0 + r * math.cos(a)).astype(int); y = np.round(cy0 + r * math.sin(a)).astype(int)
        inside = (x >= 0) & (x < 1000) & (y >= 0) & (y < 1000)
        if not inside.all(): x, y, r = x[inside], y[inside], r[inside]
        below = np.nonzero(img[y, x] < 0.25 * med)[0]
        if len(below) and len(below) < len(r):
            i = below[0]; px, py = cx0 + r[i] * math.cos(a), cy0 + r[i] * math.sin(a)
            if 5 <= px <= 994 and 5 <= py <= 994: pts.append((px, py))
    P = np.array(pts)
    for _ in range(6):
        cx, cy, R = kasa(P); keep = np.abs(np.hypot(P[:, 0] - cx, P[:, 1] - cy) - R) <= 1.5
        if keep.all() or keep.sum() < 30: break
        P = P[keep]
    cx, cy, R = kasa(P)
    return cx, cy, R, float(np.sqrt(((np.hypot(P[:, 0] - cx, P[:, 1] - cy) - R) ** 2).mean())), len(P)


geo = {}
for trip in TRIPLETS:
    for pid in trip:
        et = sp.scs2e(-32, f'4/{pid[1:6]}:{pid[6:8]}:001')  # partition 4 in 1989 (checked against the index times)
        cmat, _ = sp.ckgp(-32100, sp.sce2c(-32, et), sp.sctiks(-32, '0:01:001') - sp.sctiks(-32, '0:00:001'), 'J2000')
        Mcam = np.array(sp.mxm(sp.pxform('VG2_SCAN_PLATFORM', 'VG2_ISSNA', et), cmat))
        t, lt = sp.spkpos('NEPTUNE BARYCENTER', et, 'J2000', 'LT+S', 'VOYAGER 2'); t = np.array(t)
        Mb = np.array(sp.pxform('J2000', 'IAU_NEPTUNE', et - lt))
        O = Mb @ (-t); O /= np.linalg.norm(O)
        Sv = Mb @ np.array(sp.spkpos('SUN', et - lt, 'J2000', 'NONE', 'NEPTUNE BARYCENTER')[0]); Sv /= np.linalg.norm(Sv)
        ue = np.cross(Z, O); ue /= np.linalg.norm(ue); vn = Z - Z.dot(O) * O; vn /= np.linalg.norm(vn)
        Mbc = Mcam @ Mb.T; tn = Mcam @ t; tn /= np.linalg.norm(tn)
        c = Mbc @ vn; c = c - c.dot(tn) * tn
        img = np.frombuffer(open(f'{fdir}/{pid}_GEOMED.IMG', 'rb').read()[2000:2002000], '<i2').reshape(1000, 1000).astype(float)
        cx, cy, R, rms, npts = limb(img)
        _, olon, olat = sp.reclat(list(O))
        geo[pid] = dict(O=O, S=Sv, ue=ue, vn=vn, th_k=math.atan2(-c[1], c[0]) - math.pi / 2, cx=cx, cy=cy, R=R, rms=rms, npts=npts, img=img,
                        olat=olat / D, olon=olon / D % 360, scale=math.asin(24764 / np.linalg.norm(t)) / R)


def disc(g, th):
    yy, xx = np.mgrid[0:1000, 0:1000]; u = (xx - g['cx']) / g['R']; v = (g['cy'] - yy) / g['R']; m = (u * u + v * v) < 0.97 ** 2
    u, v, val = u[m], v[m], g['img'][m]
    c, s = math.cos(-th), math.sin(-th); u1 = u * c - v * s; v1 = u * s + v * c
    w = np.sqrt(np.clip(1 - u1 * u1 - v1 * v1, 0, 1)); P = w[:, None] * g['O'] + u1[:, None] * g['ue'] + v1[:, None] * g['vn']
    return val, w, P @ g['S'], np.degrees(np.arcsin(np.clip(P[:, 2], -1, 1)))


for g in geo.values():  # Minnaert k per frame (kernel rotation; k depends on mu and mu0 only, not on the rotation's small error)
    val, w, mu0, _ = disc(g, g['th_k'])
    ok = (w > math.cos(75 * D)) & (mu0 > math.cos(75 * D)) & (val > 0)
    A = np.c_[np.log(mu0[ok] * w[ok]), np.ones(ok.sum())]; y = np.log(val[ok]) + np.log(w[ok])
    g['k'] = float(np.linalg.lstsq(A, y, rcond=None)[0][0])


def score(g, th):
    val, w, mu0, lat = disc(g, th)
    ok = (w > math.cos(70 * D)) & (mu0 > math.cos(70 * D)) & (lat < -45)
    x = val[ok] / (mu0[ok] ** g['k'] * w[ok] ** (g['k'] - 1)); bb = np.floor(lat[ok]).astype(int)
    tot = nn = 0
    for lb in np.unique(bb):
        q = x[bb == lb]
        if len(q) > 200: tot += q.var() / q.mean() ** 2 * len(q); nn += len(q)
    return tot / nn if nn else float('inf')


def zonal_fit(g):
    grid = np.arange(-20, 20.01, 0.25); sc = [score(g, g['th_k'] + d * D) for d in grid]; return float(grid[int(np.argmin(sc))])


def pole_lat(g, th_fit, th_map):
    P = -Z; u1, v1 = P.dot(g['ue']), P.dot(g['vn'])
    uu, vv = u1 * math.cos(th_fit) - v1 * math.sin(th_fit), u1 * math.sin(th_fit) + v1 * math.cos(th_fit)
    c, s = math.cos(-th_map), math.sin(-th_map); a, b = uu * c - vv * s, uu * s + vv * c
    w = math.sqrt(max(0.0, 1 - a * a - b * b)); Q = w * g['O'] + a * g['ue'] + b * g['vn']
    return math.degrees(math.asin(Q[2]))


LIMIT = math.degrees(math.atan(100 / 500))
fits = {pid: zonal_fit(g) for pid, g in geo.items()}
kernel_check = {pid: {'zonal_fit_from_kernel_deg': fits[pid], 'pole_lat_under_kernel': round(pole_lat(g, g['th_k'] + fits[pid] * D, g['th_k']), 2),
                      'control_plus30_lat': round(pole_lat(g, g['th_k'] + fits[pid] * D, g['th_k'] + 30 * D), 2)} for pid, g in geo.items()}
kernel_ok = all(v['pole_lat_under_kernel'] <= -89 and v['control_plus30_lat'] > -89 and abs(v['zonal_fit_from_kernel_deg']) < 20 for v in kernel_check.values())
print(json.dumps({'kernel_rotation_verified': kernel_ok, 'kernel_check': kernel_check}))
used, trips = [], []
for o, gr, b in TRIPLETS:
    if not IMGROT:
        if not kernel_ok: break
        for f in (o, gr, b): geo[f]['th'] = geo[f]['th_k']
        used += [o, gr, b]; trips.append({'triplet': [o, gr, b], 'rotation': 'kernel', 'used': True}); continue
    fo, fb = fits[o], fits[b]
    p = pole_lat(geo[b], geo[b]['th_k'] + fb * D, geo[b]['th_k'] + fo * D); pc = pole_lat(geo[b], geo[b]['th_k'] + fb * D, geo[b]['th_k'] + (fo + 30) * D)
    ok = abs(fo) <= LIMIT and abs(fb) < 20 and p <= -89 and pc > -89
    trips.append({'triplet': [o, gr, b], 'orange_fit_from_kernel_deg': fo, 'blue_fit_from_kernel_deg': fb, 'pole_check_lat': round(p, 2), 'control_plus30_lat': round(pc, 2), 'used': bool(ok)})
    if ok:
        for f in (o, gr, b): geo[f]['th'] = geo[f]['th_k'] + fo * D
        used += [o, gr, b]
if not used:
    info = {'kernel_rotation_verified': kernel_ok, 'kernel_check': kernel_check, 'triplets': trips, 'image_rotation': IMGROT, 'built': False,
            'frames': {p: {k: (round(v, 3) if isinstance(v, float) else v) for k, v in g.items() if k in ('olat', 'olon', 'rms', 'npts', 'R', 'k', 'scale')} for p, g in geo.items()}}
    json.dump(info, open(f'{srcdir}/neptune-v2.json', 'w'), indent=2); print(json.dumps({'built': False, 'triplets': trips})); sys.exit(1)

Wb, Hb, Bb = L.load(base_fn); base = np.array(Bb, dtype=float)
lat = np.array([lat_of(j) for j in range(H)]); lon = np.array([0.5 * x for x in range(W)])
LA, LO = np.meshgrid(lat * D, lon * D, indexing='ij')
P = np.stack([np.cos(LA) * np.cos(LO), np.cos(LA) * np.sin(LO), np.sin(LA)], -1)


def sample(g):
    w = P @ g['O']; mu0 = P @ g['S']
    u1, v1 = P @ g['ue'], P @ g['vn']; c, s = math.cos(g['th']), math.sin(g['th'])
    u, v = u1 * c - v1 * s, u1 * s + v1 * c
    x, y = g['cx'] + u * g['R'], g['cy'] - v * g['R']
    ok = (w > math.cos(LIM * D)) & (mu0 > math.cos(LIM * D)) & (x >= 1) & (x < 998) & (y >= 1) & (y < 998)
    x0, y0 = np.clip(x.astype(int), 0, 998), np.clip(y.astype(int), 0, 998); fx, fy = x - x0, y - y0; im = g['img']
    val = (im[y0, x0] * (1 - fx) + im[y0, x0 + 1] * fx) * (1 - fy) + (im[y0 + 1, x0] * (1 - fx) + im[y0 + 1, x0 + 1] * fx) * fy
    val = np.where(ok, val / (np.clip(mu0, 1e-3, 1) ** g['k'] * np.clip(w, 1e-3, 1) ** (g['k'] - 1)), 0)
    return val, ok, np.where(ok, (w * mu0) ** 2, 0), ok & (w > math.cos(60 * D)) & (mu0 > math.cos(60 * D))


opal_real = np.zeros((H, W), bool); opal_real[121:141] = True  # 29.5 to 20.0 N, real OPAL
smp, gains = {}, {}
for trip in TRIPLETS:
    if trip[0] not in used: continue
    for ch, f in enumerate(trip):
        smp[f] = sample(geo[f]); m = smp[f][1] & opal_real
        gains[f] = float(base[m, ch].mean() / smp[f][0][m].mean()) if m.sum() > 200 else float('nan')
chan = {f: ch for trip in TRIPLETS for ch, f in enumerate(trip)}
num = np.zeros((H, W, 3)); den = np.zeros((H, W, 3))
for f in used:
    ch = chan[f]; num[..., ch] += gains[f] * smp[f][0] * smp[f][2]; den[..., ch] += smp[f][2]
cov = (den > 0).all(-1)
V = np.where(cov[..., None], num / np.where(den > 0, den, 1), 0)
north = np.zeros((H, W), bool); north[:123] = True
cov &= north
nr = np.array([np.argmax(cov[:, x]) if cov[:, x].any() else H for x in range(W)])
mx = np.array([max(nr[(x + d) % W] for d in range(-15, 16)) for x in range(W)])
bnd = np.floor(np.array([mx[[(x + d) % W for d in range(-15, 16)]].mean() for x in range(W)])).astype(int)
cov &= np.arange(H)[:, None] >= bnd[None, :]
comp = base.copy()
vv = np.clip(V, 1, 255)
for j in range(0, 123):
    m = cov[j]
    if j < 117: comp[j, m] = vv[j, m]
    else: t = (j - 116) / 7; comp[j, m] = (1 - t) * vv[j, m] + t * base[j, m]
# north of the boundary: the labelled estimate, the mean of Voyager's northernmost 3 deg band, blended over 3 deg
topband = np.concatenate([vv[bnd[x]:bnd[x] + 6, x][cov[bnd[x]:bnd[x] + 6, x]] for x in range(W) if bnd[x] < 117])
est_col = topband.mean(0)
est = np.zeros((H, W), bool)
for x in range(W):
    b = int(bnd[x])
    if b >= 117: continue  # Voyager does not reach north of 31.5 N here: the PR 5d estimate stays in this column
    for j in range(0, b):
        k = b - j
        comp[j, x] = est_col if k > EB else (1 - (EB + 1 - k) / (EB + 1)) * est_col + ((EB + 1 - k) / (EB + 1)) * vv[b, x]
        est[j, x] = True
out_img = np.clip(np.round(comp), 0, 255).astype(np.uint8)
bmpio.write_bmp(f'{out}/neptune_v2.bmp', W, H, lambda x, j: tuple(int(c) for c in out_img[j, x]))
e5_join = float(np.abs(out_img[111:117][cov[111:117]].mean(0) - out_img[123:129].reshape(-1, 3).mean(0)).max())
bands = [out_img[j:j + 6].reshape(-1, 3).mean(0) for j in range(129, 241, 6)]
e5_ref = float(max(np.abs(bands[i] - bands[i + 1]).max() for i in range(len(bands) - 1)))
ref_a = ref_b = 0.0
for trip in TRIPLETS:
    if trip[0] not in used: continue
    m = smp[trip[0]][3] & smp[trip[1]][3] & smp[trip[2]][3] & north
    one = base.copy()
    for ch, f in enumerate(trip): one[..., ch] = np.where(m, np.clip(gains[f] * smp[f][0], 1, 255), one[..., ch])
    a, b = e13_stats(np.clip(np.round(one), 0, 255).astype(np.uint8), range(0, 123), m)
    ref_a, ref_b = max(ref_a, a), max(ref_b, b)
vlat = lat[bnd[bnd < 117].min()] if (bnd < 117).any() else None
info = {'kernel_rotation_verified': kernel_ok, 'kernel_check': kernel_check, 'triplets': trips, 'image_rotation': IMGROT, 'built': True, 'used_frames': used,
        'frames': {p: {k: (round(v, 3) if isinstance(v, float) else v) for k, v in g.items() if k in ('olat', 'olon', 'rms', 'npts', 'R', 'k', 'scale')} for p, g in geo.items()},
        'gains': {f: round(v, 5) for f, v in gains.items()}, 'northernmost_voyager_lat': vlat, 'boundary_lat_range': [float(lat[bnd.max()]) if bnd.max() < H else None, vlat],
        'voyager_pixels_north_of_30N': int(cov[:120].sum()), 'estimate_pixels': int(est.sum()), 'estimate_colour': [round(float(v), 1) for v in est_col],
        'e5': {'join_max_channel_diff': round(e5_join, 2), 'reference': round(e5_ref, 2), 'pass': e5_join <= e5_ref},
        'e13': {'reference_a': round(ref_a, 1), 'reference_b': round(ref_b, 1)}}
info['amendment'] = 2 if A2 else 1
json.dump(info, open(f'{srcdir}/neptune-v2.json', 'w'), indent=2)
json.dump({'body': 'neptune', 'width': W, 'height': H, 'convention': 'row 0 = 90 N, 0.5 deg per row; column 0 = 0 E', 'label': 'estimated, not imaged',
           'estimate_pixels': int(est.sum()), 'boundary_row_by_column': [int(b) for b in bnd]}, open(f'{srcdir}/neptune-v2-mask.json', 'w'))
print(json.dumps({k: v for k, v in info.items() if k not in ('kernel_check', 'frames')}))

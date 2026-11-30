"""SatPOV v2 PR 5g (5d-2, Uranus amendment 1): Uranus's south from Voyager 2 with the rotation from the images (docs/satpov-v2-pr5g-uranus-amendment-1.md).

    <python with spiceypy and numpy> -I scripts/satpov-v2-gate/textures/uranus_v2.py <kernels dir> <GEOMED dir> <5d navigation .json> <uranus_fill.bmp> <out dir> <sources dir>
    ... --check <decoded shipped texture .bmp>   (E13 measured on the shipped texture against the references written by the build)

Geometry as uranus_kernel.py (Rings node CK for calculation only; the limb fit from 5d). Rotation per pair: the green frame's zonal fit
offset from its kernel rotation (accepted within +/-11.3 deg); pole check on the blue frame's own zonal fit (89 S or further south) and
the +30 deg control. Mosaic, anchor, tint, gap, E5 and E13 as the amendment. Writes <out>/uranus_v2.bmp, <sources>/uranus-v2.json and
<sources>/uranus-v2-mask.json.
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
A2 = '--a2' in args  # Uranus amendment 2: 70 deg limits, smoothed gap boundary, E13 reference under 60 deg
LIM = 70 if A2 else 80
kdir, fdir, navf, base_fn, out, srcdir = [a for a in args if not a.startswith('--') and a != CHECK][:6]
D = math.pi / 180
W, H = 721, 361
lat_of = lambda j: 90 - 0.5 * j
cdv = lambda a, b: np.abs(a.astype(float) - b.astype(float)).max(axis=-1)  # e13lib.cd, vectorised


def e13_stats(img, rows, cover=None):
    """(a) largest vertical-neighbour cd, (b) largest cd from the row median, over `rows` (and only covered pixels when `cover` is given)."""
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
    info = json.load(open(f'{srcdir}/uranus-v2.json'))
    Wc, Hc, R = L.load(CHECK); img = np.array(R, dtype=np.uint8)
    rows = range(166, H)
    a, b = e13_stats(img, rows)
    T = info['e13']['reference_b']
    outl = sum(int((cdv(img[j], np.array([np.sort(img[j, :, k])[W // 2] for k in range(3)])) > T).sum()) for j in rows)
    res = {'texture': os.path.basename(CHECK), 'measured_a': round(a, 1), 'reference_a': info['e13']['reference_a'], 'measured_b': round(b, 1), 'T_b': T, 'outliers': outl,
           'pass': a <= info['e13']['reference_a'] and b <= T, 'e7_luma_under_10': int((img @ np.array([0.2126, 0.7152, 0.0722]) < 10).sum())}
    print(json.dumps(res)); sys.exit(0 if res['pass'] else 1)

for f in sorted(glob.glob(kdir + '/*')): sp.furnsh(f)
nav = json.load(open(navf))['navigation']
CAMERA = {'C2681155': 'VG2_ISSWA', 'C2681219': 'VG2_ISSWA', 'C2654725': 'VG2_ISSNA', 'C2654707': 'VG2_ISSNA', 'C2651855': 'VG2_ISSNA', 'C2651837': 'VG2_ISSNA'}
PAIRS = [('C2681155', 'C2681219'), ('C2654725', 'C2654707'), ('C2651855', 'C2651837')]  # (green, blue)
KMIN = {g: 0.80 for g, _ in PAIRS} | {b: 0.85 for _, b in PAIRS}
Z = np.array([0, 0, 1.0])
geo = {}
for pid, cam in CAMERA.items():
    et = sp.scs2e(-32, f'3/{pid[1:6]}:{pid[6:8]}:001')
    cmat, _ = sp.ckgp(-32100, sp.sce2c(-32, et), sp.sctiks(-32, '0:01:001') - sp.sctiks(-32, '0:00:001'), 'J2000')
    Mcam = np.array(sp.mxm(sp.pxform('VG2_SCAN_PLATFORM', cam, et), cmat))
    t, lt = sp.spkpos('URANUS BARYCENTER', et, 'J2000', 'LT+S', 'VOYAGER 2'); t = np.array(t)
    Mb = np.array(sp.pxform('J2000', 'IAU_URANUS', et - lt))
    O = Mb @ (-t); O /= np.linalg.norm(O)
    Sv = Mb @ np.array(sp.spkpos('SUN', et - lt, 'J2000', 'NONE', 'URANUS BARYCENTER')[0]); Sv /= np.linalg.norm(Sv)
    ue = np.cross(Z, O); ue /= np.linalg.norm(ue); vn = Z - Z.dot(O) * O; vn /= np.linalg.norm(vn)
    Mbc = Mcam @ Mb.T; tn = Mcam @ t; tn /= np.linalg.norm(tn)
    c = Mbc @ vn; c = c - c.dot(tn) * tn
    th_k = math.atan2(-c[1], c[0]) - math.pi / 2  # image u = +x, v = -y (uranus_kernel.py)
    n = nav[pid]
    img = np.frombuffer(open(f'{fdir}/{pid}_GEOMED.IMG', 'rb').read()[2000:2002000], '<i2').reshape(1000, 1000).astype(float)
    geo[pid] = dict(O=O, S=Sv, ue=ue, vn=vn, th_k=th_k, cx=n['cx'], cy=n['cy'], R=n['R'], img=img, k=KMIN[pid])


def score(g, th):
    yy, xx = np.mgrid[0:1000, 0:1000]; u = (xx - g['cx']) / g['R']; v = (g['cy'] - yy) / g['R']; m = (u * u + v * v) < 0.97 ** 2
    u, v, val = u[m], v[m], g['img'][m]
    c, s = math.cos(-th), math.sin(-th); u1 = u * c - v * s; v1 = u * s + v * c
    w = np.sqrt(np.clip(1 - u1 * u1 - v1 * v1, 0, 1)); P = w[:, None] * g['O'] + u1[:, None] * g['ue'] + v1[:, None] * g['vn']
    lat = np.degrees(np.arcsin(np.clip(P[:, 2], -1, 1))); mu0 = P @ g['S']
    ok = (w > math.cos(70 * D)) & (mu0 > math.cos(70 * D)) & (lat < -45)
    x = val[ok] / (mu0[ok] ** g['k'] * w[ok] ** (g['k'] - 1)); bb = np.floor(lat[ok]).astype(int)
    tot = nn = 0
    for lb in np.unique(bb):
        q = x[bb == lb]
        if len(q) > 200: tot += q.var() / q.mean() ** 2 * len(q); nn += len(q)
    return tot / nn


def zonal_fit(g):
    grid = np.arange(-20, 20.01, 0.25); sc = [score(g, g['th_k'] + d * D) for d in grid]; i = int(np.argmin(sc))
    return float(grid[i])


def pole_lat(g, th_fit, th_map):
    P = -Z; u1, v1 = P.dot(g['ue']), P.dot(g['vn'])
    uu, vv = u1 * math.cos(th_fit) - v1 * math.sin(th_fit), u1 * math.sin(th_fit) + v1 * math.cos(th_fit)
    c, s = math.cos(-th_map), math.sin(-th_map); a, b = uu * c - vv * s, uu * s + vv * c
    w = math.sqrt(max(0.0, 1 - a * a - b * b)); Q = w * g['O'] + a * g['ue'] + b * g['vn']
    return math.degrees(math.asin(Q[2]))


LIMIT = math.degrees(math.atan(100 / 500))
pairs, used = [], []
for gp, bp in PAIRS:
    fg, fb = zonal_fit(geo[gp]), zonal_fit(geo[bp])
    accepted = abs(fg) <= LIMIT
    th_pair_b = geo[bp]['th_k'] + fg * D
    p = pole_lat(geo[bp], geo[bp]['th_k'] + fb * D, th_pair_b)
    pc = pole_lat(geo[bp], geo[bp]['th_k'] + fb * D, th_pair_b + 30 * D)
    ok = accepted and abs(fb) < 20 and p <= -89 and pc > -89
    pairs.append({'green': gp, 'blue': bp, 'green_fit_from_kernel_deg': fg, 'within_kernel_accuracy': bool(accepted), 'blue_fit_from_kernel_deg': fb,
                  'pole_check_lat': round(p, 2), 'pole_check_pass': bool(p <= -89), 'control_plus30_lat': round(pc, 2), 'control_fails': bool(pc > -89), 'used': bool(ok)})
    if ok:
        for f in (gp, bp): geo[f]['th'] = geo[f]['th_k'] + fg * D; used.append(f)
print(json.dumps({'pairs': pairs, 'kernel_accuracy_limit_deg': round(LIMIT, 2)}))

Wb, Hb, Bb = L.load(base_fn); base = np.array(Bb, dtype=float)
lat = np.array([lat_of(j) for j in range(H)]); lon = np.array([360 - 0.5 * x for x in range(W)])
LA, LO = np.meshgrid(lat * D, lon * D, indexing='ij')
P = np.stack([np.cos(LA) * np.cos(LO), np.cos(LA) * np.sin(LO), np.sin(LA)], -1)
south = np.zeros((H, W), bool); south[172:] = True


def sample(g):
    w = P @ g['O']; mu0 = P @ g['S']
    u1, v1 = P @ g['ue'], P @ g['vn']; c, s = math.cos(g['th']), math.sin(g['th'])
    u, v = u1 * c - v1 * s, u1 * s + v1 * c
    x, y = g['cx'] + u * g['R'], g['cy'] - v * g['R']
    ok = south & (w > math.cos(LIM * D)) & (mu0 > math.cos(LIM * D)) & (x >= 1) & (x < 998) & (y >= 1) & (y < 998)
    x0, y0 = np.clip(x.astype(int), 0, 998), np.clip(y.astype(int), 0, 998); fx, fy = x - x0, y - y0; im = g['img']
    val = (im[y0, x0] * (1 - fx) + im[y0, x0 + 1] * fx) * (1 - fy) + (im[y0 + 1, x0] * (1 - fx) + im[y0 + 1, x0 + 1] * fx) * fy
    val = np.where(ok, val / (np.clip(mu0, 1e-3, 1) ** g['k'] * np.clip(w, 1e-3, 1) ** (g['k'] - 1)), 0)
    return val, ok, np.where(ok, (w * mu0) ** 2, 0), ok & (w > math.cos(60 * D)) & (mu0 > math.cos(60 * D))


smp = {f: sample(geo[f]) for f in used}
gains = {}
if used:
    ref = used[0]
    for f in used:
        both = smp[f][1] & smp[ref][1]
        gains[f] = float(smp[ref][0][both].mean() / smp[f][0][both].mean()) if both.sum() > 200 else 1.0
num = sum(gains[f] * smp[f][0] * smp[f][2] for f in used) if used else np.zeros((H, W))
den = sum(smp[f][2] for f in used) if used else np.zeros((H, W))
cov = den > 0
V = np.where(cov, num / np.where(cov, den, 1), 0)
# anchor and tint at the join band (OPAL rows 166 to 171)
band = base[166:172].reshape(-1, 3); L_opal = float((band @ np.array([0.2126, 0.7152, 0.0722])).mean()); tint = band.mean(0) / L_opal
nr = np.array([np.argmax(cov[:, x]) if cov[:, x].any() else -1 for x in range(W)])
if A2:  # smoothed boundary: southernmost first row within +/-15 columns, then a +/-15 running mean (circular), rounded down
    f0 = np.where(nr < 0, H, nr); mx = np.array([max(f0[(x + d) % W] for d in range(-15, 16)) for x in range(W)])
    bnd = np.floor(np.array([mx[[(x + d) % W for d in range(-15, 16)]].mean() for x in range(W)])).astype(int)
    nr = np.where(bnd <= H - 7, bnd, -1)
    rowsel = np.arange(H)[:, None] >= np.where(nr < 0, H, nr)[None, :]
    cov = cov & rowsel
vb = np.concatenate([V[nr[x]:nr[x] + 6, x][cov[nr[x]:nr[x] + 6, x]] for x in range(W) if nr[x] >= 0]) if (nr >= 0).any() else np.array([1.0])
gain = L_opal / float(vb.mean())
comp = base.copy()
vcol = lambda vv: np.clip(vv[..., None] * gain * tint, 1, 255)
comp[cov] = vcol(V[cov])
if A2:  # the interpolation's bottom value: mean Voyager colour of the 6 rows below the boundary, averaged over +/-10 columns
    colm = np.array([comp[nr[x]:nr[x] + 6, x][cov[nr[x]:nr[x] + 6, x]].mean(0) if nr[x] >= 0 and cov[nr[x]:nr[x] + 6, x].any() else np.full(3, np.nan) for x in range(W)])
    botv = np.array([np.nanmean(colm[[(x + d) % W for d in range(-10, 11)]], axis=0) for x in range(W)])
gap = []
for x in range(W):
    j1 = int(nr[x])
    if j1 < 0: gap.append([x, 172, H - 1, 'flat']); continue
    if j1 > 172:
        top, bot = base[171, x], (botv[x] if A2 else comp[j1, x])
        for j in range(172, j1):
            t = (j - 171) / (j1 - 171); comp[j, x] = (1 - t) * top + t * bot
        gap.append([x, 172, j1 - 1, 'interpolated'])
    if (~cov[j1:, x]).any():  # holes below the first Voyager row keep the base fill (labelled)
        holes = np.where(~cov[j1:, x])[0] + j1; gap.append([x, int(holes.min()), int(holes.max()), f'holes {len(holes)}'])
out_img = np.clip(np.round(comp), 0, 255).astype(np.uint8)
bmpio.write_bmp(f'{out}/uranus_v2.bmp', W, H, lambda x, j: tuple(int(c) for c in out_img[j, x]))
# E5
vrows = np.concatenate([out_img[nr[x]:nr[x] + 6, x] for x in range(W) if nr[x] >= 0]) if (nr >= 0).any() else np.zeros((1, 3))
e5_join = float(np.abs(out_img[166:172].reshape(-1, 3).mean(0) - vrows.mean(0)).max())
bands = [out_img[j:j + 6].reshape(-1, 3).mean(0) for j in range(120, 166, 6)]
e5_ref = float(max(np.abs(bands[i] - bands[i + 1]).max() for i in range(len(bands) - 1)))
# E13 references: each used frame alone, same gain and tint, over its covered pixels
ref_a = ref_b = 0.0
for f in used:
    one = base.copy(); okf = smp[f][3] if A2 else smp[f][1]; one[okf] = vcol(gains[f] * smp[f][0][okf])
    a, b = e13_stats(np.clip(np.round(one), 0, 255).astype(np.uint8), range(172, H), okf)
    ref_a, ref_b = max(ref_a, a), max(ref_b, b)
area = np.cos(lat * D)[:, None] * np.ones((1, W))
covered_pct = float(area[172:][cov[172:]].sum() / area[172:].sum() * 100)
gap_px = int((~cov[172:]).sum())
info = {'pairs': pairs, 'used_frames': used, 'frame_gains': gains, 'anchor_gain': gain, 'tint_rgb_per_luma': [round(float(v), 4) for v in tint], 'opal_band_luma': round(L_opal, 2),
        'coverage_pct_area_rows_172_360': round(covered_pct, 2), 'gap_pixels': gap_px, 'northernmost_voyager_lat': float(lat[nr[nr >= 0].min()]) if (nr >= 0).any() else None,
        'e5': {'join_max_channel_diff': round(e5_join, 2), 'reference': round(e5_ref, 2), 'pass': e5_join <= e5_ref},
        'e13': {'reference_a': round(ref_a, 1), 'reference_b': round(ref_b, 1), 'note': 'references from each used frame alone (the Voyager zone against its own smoothness); measured with --check on the shipped texture'}}
info['amendment'] = 2 if A2 else 1
json.dump(info, open(f'{srcdir}/uranus-v2.json', 'w'), indent=2)
json.dump({'body': 'uranus', 'width': W, 'height': H, 'convention': 'row 0 = 90 N, 0.5 deg per row; column 0 = 360 E', 'label': 'filled in, not imaged',
           'gap_pixels': gap_px, 'columns': gap}, open(f'{srcdir}/uranus-v2-mask.json', 'w'))
print(json.dumps({k: v for k, v in info.items() if k != 'pairs'}))

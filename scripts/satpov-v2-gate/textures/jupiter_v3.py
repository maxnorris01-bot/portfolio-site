"""SatPOV v2 PR 5h (Max's decision 1): Jupiter's caps from JunoCam, the north from the lit PJ41 to PJ72 maps.

    <python with numpy> -I scripts/satpov-v2-gate/textures/jupiter_v3.py <opal.bmp> <pj21.bmp> <pj17.bmp> <out dir> <sources dir> <north map .bmp> [...]

OPAL 2025a (3600 x 1800, left edge 360 W decreasing to the right, planetographic rows) keeps 62 S to 62 N; 62 to 66 cross-fade
(smoothstep); caps above 66 are JunoCam (polar azimuthal equidistant, planetocentric).
- North maps (SwRI maps archive, PJ41 to PJ72, 2700 x 2700, "down to 45 N at the edges, at 30 px/deg"): each map's drawn grid is
  verified first: the drawn axis (a thin grey line in the unimaged area) must lie within 3 px of the centre line, and every tick on it
  within 3 px of a predicted position 1350 +/- 300 k (10-degree ticks at 30 px/deg), at least 2 ticks; else the map is not used. Convention as PR 5b's north maps: L3 = 0 to the right, west
  longitude increasing clockwise. Real pixels: luma > 25 over 80% of a 7 x 7 neighbourhood, and at least 60 px (2 deg) from the map's
  night side (luma <= 25), so twilight edges are not used; weight (luma^2 + 1) x smoothstep((d - 60) / 90).
- South maps: PR 5g's PJ21 and PJ17 (1800 x 1800, centre (900, 900), 30 px/deg; L3 = 0 to the left, increasing counter-clockwise).
- Colour: each map's channels scaled to OPAL's mean over 60 to 64 deg (planetographic) where both are real.
- Sampling: bilinear (PR 5g's nearest-pixel stair-steps are gone); the real mask by nearest pixel.
Writes <out>/jupiter_v3.bmp (bmpio), <sources>/jupiter-v3.json and <sources>/jupiter-v3-mask.json (pixels left without real data).
"""
import importlib.util, json, math, os, struct, sys
import numpy as np

np.seterr(all='ignore')
here = os.path.dirname(os.path.abspath(__file__))
s = importlib.util.spec_from_file_location('bmpio', os.path.join(here, 'bmpio.py')); bmpio = importlib.util.module_from_spec(s); s.loader.exec_module(bmpio)
opal_fn, s21, s17, out, srcdir, *north_fns = sys.argv[1:]
F = 0.06487
LUMA = np.array([0.2126, 0.7152, 0.0722])


def load(fn):
    b = open(fn, 'rb').read(); off = struct.unpack_from('<I', b, 10)[0]; W, H = struct.unpack_from('<ii', b, 18); bp = struct.unpack_from('<H', b, 28)[0] // 8
    up = H > 0; H = abs(H); rb = ((W * bp) + 3) // 4 * 4
    a = np.frombuffer(b, np.uint8, count=rb * H, offset=off).reshape(H, rb)[:, :W * bp].reshape(H, W, bp)[:, :, :3][:, :, ::-1].astype(float)
    return a[::-1] if up else a


def verify_grid(a):
    """The drawn axis: rows (or columns) with a long run of thin grey line pixels, and the ticks crossing it."""
    L = a @ LUMA; grey = (np.abs(a[..., 0] - a[..., 1]) < 30) & (np.abs(a[..., 1] - a[..., 2]) < 30) & (L > 90)
    dark = L < 40
    thin_h = grey & np.roll(dark, 3, 0) & np.roll(dark, -3, 0)
    thin_v = grey & np.roll(dark, 3, 1) & np.roll(dark, -3, 1)
    found = []
    for thin, axis in ((thin_h, 'h'), (thin_v, 'v')):
        cnt = thin.sum(1) if axis == 'h' else thin.sum(0)
        k = int(np.argmax(cnt))
        if cnt[k] < 300: continue
        line = thin[k] if axis == 'h' else thin[:, k]
        # ticks: short marks perpendicular to the line, i.e. thin pixels in the other direction 4 to 6 px off the line
        other = thin_v if axis == 'h' else thin_h
        near = (other[k - 6:k - 3].any(0) | other[k + 4:k + 7].any(0)) if axis == 'h' else (other[:, k - 6:k - 3].any(1) | other[:, k + 4:k + 7].any(1))
        idx = np.nonzero(near & np.convolve(line, np.ones(9), 'same').astype(bool))[0]
        ticks = []
        for i in idx:
            if not ticks or i - ticks[-1][-1] > 3: ticks.append([i])
            else: ticks[-1].append(i)
        tpos = [float(np.mean(t)) for t in ticks]
        if len(tpos) < 2: continue
        # the stated geometry predicts the axis through the centre and ticks at 1350 +/- 300 k (k = 1..4, 80 to 50 deg)
        pred = np.array([1350 + sgn * 300 * kk for sgn in (1, -1) for kk in (1, 2, 3, 4)])
        resid = [float(np.min(np.abs(pred - t))) for t in tpos]
        found.append({'axis': axis, 'line_index': k, 'ticks': [round(t, 1) for t in tpos], 'tick_residual_px': [round(r, 1) for r in resid],
                      'spacing_px': round(float(np.median(np.diff(tpos))), 2)})
    ok = bool(found) and all(abs(f['line_index'] - 1350) <= 3 and max(f['tick_residual_px']) <= 3 and len(f['ticks']) >= 2 for f in found)
    return ok, found


def real_and_dist(a, cut_twilight):
    L = a @ LUMA; lit = L > 25
    c = np.pad(lit.astype(int), 3).cumsum(0).cumsum(1); c = np.pad(c, ((1, 0), (1, 0)))
    box = c[7:, 7:] - c[:-7, 7:] - c[7:, :-7] + c[:-7, :-7]
    real = lit & (box >= 40)
    if not cut_twilight: return real, np.full(lit.shape, 999.0), share(real)
    dist = np.zeros(lit.shape); cur = lit.copy()
    for _ in range(150):
        p = np.pad(cur, 1, constant_values=False); cur = cur & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]; dist += cur
    real = real & (dist >= 60)
    return real, dist, share(real)


def share(real):  # amendment 1: the share of real pixels in a 41 x 41 neighbourhood (a map fades out toward its coverage edge)
    c = np.pad(real.astype(float), 20).cumsum(0).cumsum(1); c = np.pad(c, ((1, 0), (1, 0)))
    return (c[41:, 41:] - c[:-41, 41:] - c[41:, :-41] + c[:-41, :-41]) / 1681


opal = load(opal_fn); H, W, _ = opal.shape
assert (W, H) == (3600, 1800)
g_of = 90 - (np.arange(H) + 0.5) * 180 / H
l3_of = (360 - 360 * (np.arange(W) + 0.5) / W) % 360
phic = np.degrees(np.arctan((1 - F) ** 2 * np.tan(np.radians(g_of))))
maps, report = [], {}
for fn in north_fns:
    a = load(fn); name = os.path.basename(fn).split('_')[0]
    if a.shape[:2] != (2700, 2700): report[name] = {'used': False, 'why': f'frame {a.shape[1]}x{a.shape[0]}, not 2700'}; continue
    ok, found = verify_grid(a)
    report[name] = {'file': os.path.basename(fn), 'grid_verified': ok, 'grid': found}
    if not ok: report[name]['used'] = False; continue
    real, dist, sh = real_and_dist(a, True)
    maps.append(dict(name=name, a=a, real=real, dist=dist, share=sh, north=True, cx=1350.0, cy=1350.0, ppd=30.0))
for fn, nm in ((s21, 'PJ21'), (s17, 'PJ17')):
    a = load(fn); real, dist, sh = real_and_dist(a, False)
    maps.append(dict(name=nm, a=a, real=real, dist=dist, share=sh, north=False, cx=900.0, cy=900.0, ppd=30.0))


def sample(m, rows):
    pc = phic[rows][:, None]; l3 = np.radians(l3_of)[None, :]
    r = (90 - np.abs(pc)) * m['ppd']
    x = m['cx'] + r * np.cos(l3) if m['north'] else m['cx'] - r * np.cos(l3)
    y = m['cy'] + r * np.sin(l3) * np.ones_like(x)
    Hm, Wm = m['real'].shape
    xi, yi = np.clip(np.round(x).astype(int), 0, Wm - 1), np.clip(np.round(y).astype(int), 0, Hm - 1)
    inside = (x >= 0) & (x < Wm - 1) & (y >= 0) & (y < Hm - 1)
    ok = inside & m['real'][yi, xi]
    x0, y0 = np.clip(x.astype(int), 0, Wm - 2), np.clip(y.astype(int), 0, Hm - 2); fx, fy = (x - x0)[..., None], (y - y0)[..., None]; A = m['a']
    val = (A[y0, x0] * (1 - fx) + A[y0, x0 + 1] * fx) * (1 - fy) + (A[y0 + 1, x0] * (1 - fx) + A[y0 + 1, x0 + 1] * fx) * fy
    d = m['dist'][yi, xi]
    t = np.clip((d - 60) / 90, 0, 1); wt = (val @ LUMA) ** 2 + 1
    w = np.where(ok, wt * (t * t * (3 - 2 * t) if m['north'] else 1.0) * m['share'][yi, xi] ** 4, 0)
    return val, ok, w


cap_rows = {True: np.nonzero(g_of >= 60)[0], False: np.nonzero(g_of <= -60)[0]}
gains, used = {}, []
for m in maps:
    rows = cap_rows[m['north']]; val, ok, _ = sample(m, rows)
    band = ((np.abs(g_of[rows]) >= 60) & (np.abs(g_of[rows]) < 64))[:, None] & ok & ((opal[rows] @ LUMA) > 10)
    if band.sum() < 1000: report.setdefault(m['name'], {})['used'] = False; report[m['name']]['why'] = f'only {int(band.sum())} overlap pixels with OPAL'; continue
    gains[m['name']] = (opal[rows][band].mean(0) / val[band].mean(0)).tolist(); used.append(m)
    report.setdefault(m['name'], {})['used'] = True
comp = opal.copy(); unfilled = []; src_counts = {}
for north in (True, False):
    rows = np.nonzero((g_of >= 62) if north else (g_of <= -62))[0]
    acc = np.zeros((len(rows), W, 3)); wsum = np.zeros((len(rows), W)); best = np.full((len(rows), W), -1); bw = np.zeros((len(rows), W))
    for i, m in enumerate(used):
        if m['north'] != north: continue
        val, ok, w = sample(m, rows); q = np.clip(val * np.array(gains[m['name']]), 0, 255)
        acc += w[..., None] * q; wsum += w; better = w > bw; best[better] = i; bw[better] = w[better]
    cap = acc / np.where(wsum > 0, wsum, 1)[..., None]
    g = np.abs(g_of[rows])[:, None]; t = np.clip((g - 62) / 4, 0, 1); t = t * t * (3 - 2 * t)
    has = wsum > 0
    o = opal[rows]; o_ok = (o @ LUMA) > 10
    blend = np.where(has[..., None], t[..., None] * cap + (1 - t[..., None]) * np.where(o_ok[..., None], o, cap), o)
    blend = np.where((t >= 1)[..., None] & has[..., None], cap, blend)
    miss = ~has & ((t >= 1) | ~o_ok)
    blend[miss] = 0
    comp[rows] = blend
    for j, x in zip(*np.nonzero(miss)): unfilled.append([int(rows[j]), int(x)])
    for i, m in enumerate(used):
        if m['north'] == north: src_counts[m['name']] = int((best == i).sum())
out8 = np.clip(np.round(comp), 0, 255).astype(np.uint8)
bmpio.write_bmp(f'{out}/jupiter_v3.bmp', W, H, lambda x, j: tuple(int(v) for v in out8[j, x]))
rows_u = sorted({r for r, _ in unfilled})
info = {'maps': report, 'used': [m['name'] for m in used], 'gains_rgb': {k: [round(v, 4) for v in g] for k, g in gains.items()}, 'pixels_largest_weight': src_counts,
        'unfilled_pixels': len(unfilled), 'unfilled_lat_range': [round(float(g_of[rows_u[-1]]), 2), round(float(g_of[rows_u[0]]), 2)] if rows_u else None,
        'twilight_cut_px': 60, 'fade': '62 to 66 deg planetographic', 'sampling': 'bilinear'}
json.dump(info, open(f'{srcdir}/jupiter-v3.json', 'w'), indent=2)
json.dump({'body': 'jupiter', 'width': W, 'height': H, 'unfilled_pixels': len(unfilled), 'unfilled': unfilled}, open(f'{srcdir}/jupiter-v3-mask.json', 'w'))
print(json.dumps({k: v for k, v in info.items() if k != 'maps'}))
print(json.dumps({k: {kk: vv for kk, vv in v.items() if kk in ('grid_verified', 'used', 'why')} | ({'line': [g['line_index'] for g in v['grid']], 'tick_residual_max': [max(g['tick_residual_px']) for g in v['grid']]} if v.get('grid') else {}) for k, v in report.items()}))

"""SatPOV v2 PR 5g (H5 orientation): the Venus cloud-top map against an Akatsuki map it was NOT built from.

    <python with numpy and h5py> -I scripts/satpov-v2-gate/textures/venus_clouds_check.py <map.bmp|.jpg via sips bmp> <held-out .nc> <venus-clouds.json> [--shift-deg 30]

The held-out map (time t) is in surface east longitude. The texture is in cloud longitude at the epoch, so the held-out pixel at L is
compared with the texture at Lc = L + rate (t - epoch). Both are high-passed (a 3 degree running mean removed along longitude) and
compared by NCC over |lat| < 60 where the held-out map has incidence and emission under 70 degrees, for longitude offsets -40..40 and
latitude offsets -10..10 degrees (0.5 degree steps, the texture read at 0.5 degrees). PASS: the best offset is within 2 degrees of zero
and not on the search edge. `--shift-deg` turns the texture by that many degrees first (the control, which must FAIL).
"""
import json, os, sys, importlib.util
from datetime import datetime
import h5py
import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
s = importlib.util.spec_from_file_location('e13lib', os.path.join(here, 'e13lib.py')); L13 = importlib.util.module_from_spec(s); s.loader.exec_module(L13)
args = sys.argv[1:]
bmp, ncf, jf = args[:3]
shift = float(args[args.index('--shift-deg') + 1]) if '--shift-deg' in args else 0.0
info = json.load(open(jf))
epoch = datetime.fromisoformat(info['epoch_utc']); rate = info['rate_deg_per_day']; k = info['minnaert_k']
W, H, R = L13.load(bmp)
tex = np.array([[p[0] for p in row] for row in R], float)  # grey; row 0 = 90 N
tex = np.roll(tex, int(round(shift / 360 * W)), axis=1)

f = h5py.File(ncf, 'r')
def ang(n):
    d = f[n]; a = np.array(d[0]).astype(float); bad = a == d.attrs['_FillValue'][0]
    a = a * d.attrs['scale_factor'][0] + d.attrs['add_offset'][0]; a[bad] = np.nan; return a[::-1]
r = np.array(f['radiance'][0], float)[::-1]; r[r < -1e30] = np.nan
I, E = ang('inangle'), ang('emangle')
t = datetime.strptime(os.path.basename(ncf)[4:19], '%Y%m%d_%H%M%S')
dt = (t - epoch).total_seconds() / 86400

# 0.5 degree grid
GW, GH = 720, 360
lat = 90 - (np.arange(GH) + 0.5) * 0.5
lon = (np.arange(GW) + 0.5) * 0.5
sr = ((90 - lat) / 180 * 1440).astype(int); sc = (lon / 360 * 2880).astype(int)
rr, II, EE = r[sr][:, sc], I[sr][:, sc], E[sr][:, sc]
m = (II < 70) & (EE < 70) & np.isfinite(rr) & (rr > 0) & (np.abs(lat) < 60)[:, None]
x = np.where(m, rr / (np.cos(np.radians(np.where(m, II, 0))) ** k * np.cos(np.radians(np.where(m, EE, 0))) ** (k - 1)), np.nan)


def hp(a, valid, kk=6):
    z = np.where(valid, a, 0.0); n = valid.astype(float)
    c = np.cumsum(np.pad(z, ((0, 0), (kk, kk)), mode='wrap'), axis=1); cn = np.cumsum(np.pad(n, ((0, 0), (kk, kk)), mode='wrap'), axis=1)
    sm = (c[:, 2 * kk:] - c[:, :-2 * kk])[:, :a.shape[1]]; nn = (cn[:, 2 * kk:] - cn[:, :-2 * kk])[:, :a.shape[1]]
    return np.where(valid & (nn > 4), a - sm / np.maximum(nn, 1), np.nan)


hx = hp(x, m)
best = (-2.0, 0.0, 0.0)
for dlat in np.arange(-10, 10.01, 0.5):
    tr = np.clip(((90 - (lat + dlat)) / 180 * H).astype(int), 0, H - 1)
    for dlon in np.arange(-40, 40.01, 0.5):
        Lc = (lon + rate * dt + dlon) % 360
        tc = np.clip((Lc / 360 * W).astype(int), 0, W - 1)
        tv = tex[tr][:, tc]
        ht = hp(tv, m)
        q = np.isfinite(hx) & np.isfinite(ht)
        if q.sum() < 2000: continue
        a, b = hx[q] - hx[q].mean(), ht[q] - ht[q].mean()
        c = float((a * b).sum() / np.sqrt((a * a).sum() * (b * b).sum()))
        if c > best[0]: best = (c, float(dlon), float(dlat))
off = float(np.hypot(best[1], best[2])); edge = abs(best[1]) >= 40 or abs(best[2]) >= 10
ok = off <= 2 and not edge
print(json.dumps({'held_out': os.path.basename(ncf), 'hours_from_epoch': round(dt * 24, 2), 'texture_shift_deg': shift, 'best_ncc': round(best[0], 3),
                  'best_dlon': best[1], 'best_dlat': best[2], 'offset_deg': round(off, 2), 'edge': edge, 'pass': ok}))
sys.exit(0 if ok else 1)

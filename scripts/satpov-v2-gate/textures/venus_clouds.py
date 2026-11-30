"""SatPOV v2 PR 5g: Venus's ultraviolet cloud tops, a composite of Akatsuki UVI 283 nm maps in a frame moving with the clouds.

    <python with numpy and h5py> -I scripts/satpov-v2-gate/textures/venus_clouds.py <nc dir> <out.bmp> <sources dir> [--rate 86] [--epoch YYYYmmdd_HHMMSS]

Source: JAXA DARTS, Akatsuki UVI Level 3 longitude-latitude maps v1.1 (CC BY 4.0; DOI 10.17597/isas.darts/vco-00016), files
uvi_<time>_283_l3b_v21.nc: a 2880 x 1440 grid (0.125 deg; longitude degrees east 0..360; latitude -90..90, row 0 south) of radiance with
incidence and emission angles.

Method (docs/checkpoint-satpov-v2-pr5g-2.md):
- Cloud frame. The clouds move west at `rate` degrees per day (measured: the equatorial bands' drift between maps 6 h apart). A cloud
  at east longitude L at time t is at cloud longitude Lc = L + rate (t - epoch) / 1 day, so the map shows the clouds as at the epoch.
  Solid-body: the same angular rate at every latitude (stated, not measured beyond the equatorial bands).
- Photometry. Minnaert: radiance = B_f * mu0^k * mu^(k - 1), with one k for all maps and one B_f per map, fitted by least squares on
  pixels with incidence and emission under 80 degrees. Each pixel is normalised to x = radiance / (B_f mu0^k mu^(k-1)).
- Composite. Each output pixel is the weighted mean of x over the maps that see it with incidence and emission under 85 degrees,
  weight (mu0 mu)^8 (close to the best-lit, most face-on map, with soft seams), times a taper near each map's footprint edge.
- Grey 8-bit: x stretched linearly between its area-weighted 0.5 and 99.5 percentiles over the covered pixels.
- Output: 2048 x 1024, row 0 at 90 N, column c at cloud longitude (c + 0.5) * 360 / 2048 east (left edge 0 E, east to the right).
  Pixels no map covers are written black and counted; the JSON lists them by latitude.
"""
import glob, json, os, sys, importlib.util
from datetime import datetime
import h5py
import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
s = importlib.util.spec_from_file_location('bmpio', os.path.join(here, 'bmpio.py')); bmpio = importlib.util.module_from_spec(s); s.loader.exec_module(bmpio)

args = sys.argv[1:]
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
ncdir, out_bmp, srcdir = args[:3]
RATE = float(opt('--rate', 86))
files = sorted(glob.glob(os.path.join(ncdir, 'uvi_*_283_l3b_v21.nc')))
times = [datetime.strptime(os.path.basename(f)[4:19], '%Y%m%d_%H%M%S') for f in files]
epoch = datetime.strptime(opt('--epoch'), '%Y%m%d_%H%M%S') if opt('--epoch') else times[len(times) // 2]
OW, OH = 2048, 1024


def load(fn):
    f = h5py.File(fn, 'r')
    def ang(n):
        d = f[n]; a = np.array(d[0]).astype(np.float64); bad = a == d.attrs['_FillValue'][0]
        a = a * d.attrs['scale_factor'][0] + d.attrs['add_offset'][0]; a[bad] = np.nan; return a
    r = np.array(f['radiance'][0], np.float64); r[r < -1e30] = np.nan
    return r[::-1], ang('inangle')[::-1], ang('emangle')[::-1]  # flip: row 0 = north


# pass 1: Minnaert fit, log r + log mu = log B_f + k log(mu0 mu)
rows_x, rows_y, rows_f = [], [], []
for i, fn in enumerate(files):
    r, I, E = load(fn)
    m = (I < 80) & (E < 80) & np.isfinite(r) & (r > 0)
    m[:, ::1] &= (np.arange(m.shape[1]) % 8 == 0)[None, :]
    m &= (np.arange(m.shape[0]) % 8 == 0)[:, None]
    mu0, mu = np.cos(np.radians(I[m])), np.cos(np.radians(E[m]))
    rows_x.append(np.log(mu0 * mu)); rows_y.append(np.log(r[m]) + np.log(mu)); rows_f.append(np.full(m.sum(), i))
X, Y, F = np.concatenate(rows_x), np.concatenate(rows_y), np.concatenate(rows_f)
A = np.zeros((len(X), len(files) + 1)); A[:, 0] = X; A[np.arange(len(X)), 1 + F] = 1
sol, *_ = np.linalg.lstsq(A, Y, rcond=None)
k, logB = sol[0], sol[1:]
resid = Y - (k * X + logB[F])
print(f'Minnaert k {k:.3f}, residual rms {np.sqrt((resid ** 2).mean()):.3f} (log units), {len(X)} samples')

# pass 2: composite in the cloud frame
lat_o = 90 - (np.arange(OH) + 0.5) * 180 / OH
lonc_o = (np.arange(OW) + 0.5) * 360 / OW
SW, SH = 2880, 1440
src_row = np.clip(((90 - lat_o) / 180 * SH).astype(int), 0, SH - 1)  # flipped source rows (row 0 = north)
num = np.zeros((OH, OW)); den = np.zeros((OH, OW)); nmap = np.zeros((OH, OW), int)
per = []
for i, fn in enumerate(files):
    r, I, E = load(fn)
    dt = (times[i] - epoch).total_seconds() / 86400
    L = (lonc_o - RATE * dt) % 360  # surface longitude at the map's time
    src_col = np.clip((L / 360 * SW).astype(int), 0, SW - 1)
    rr, II, EE = (a[src_row][:, src_col] for a in (r, I, E))
    ok = (II < 85) & (EE < 85) & np.isfinite(rr) & (rr > 0)
    mu0, mu = np.cos(np.radians(np.where(ok, II, 0))), np.cos(np.radians(np.where(ok, EE, 0)))
    x = np.where(ok, rr / (np.exp(logB[i]) * mu0 ** k * mu ** (k - 1)), 0)
    # footprint-edge taper: the share of seen pixels in a 25 x 25 neighbourhood, to the 4th power (a map's footprint can end inside the
    # disc, e.g. a close-range map; without the taper that edge is a hard seam)
    okf = ok.astype(float); c = np.pad(okf, 12, mode='edge').cumsum(0).cumsum(1); c = np.pad(c, ((1, 0), (1, 0)))
    box = (c[25:, 25:] - c[:-25, 25:] - c[25:, :-25] + c[:-25, :-25]) / 625
    w = np.where(ok, (mu0 * mu) ** 8 * box ** 4, 0)
    num += w * x; den += w; nmap += ok
    per.append({'file': os.path.basename(fn), 'time_utc': times[i].isoformat(), 'hours_from_epoch': round(dt * 24, 2), 'B': float(np.exp(logB[i])), 'pixels_used': int(ok.sum())})

cov = den > 0
comp = np.where(cov, num / np.where(cov, den, 1), np.nan)
area = np.cos(np.radians(lat_o))[:, None] * np.ones((1, OW))
vals, wts = comp[cov], area[cov]
o = np.argsort(vals); cw = np.cumsum(wts[o]) / wts.sum()
lo, hi = vals[o][np.searchsorted(cw, 0.005)], vals[o][np.searchsorted(cw, 0.995)]
g = np.where(cov, np.clip((comp - lo) / (hi - lo), 0, 1) * 255, 0).round().astype(np.uint8)
gl = g.tolist()
bmpio.write_bmp(out_bmp, OW, OH, lambda x, j: (gl[j][x],) * 3)

cov_area = float(area[cov].sum() / area.sum())
row_cov = cov.mean(1)
missing_rows = [round(float(lat_o[j]), 2) for j in range(OH) if row_cov[j] < 1]
info = {'files': per, 'epoch_utc': epoch.isoformat(), 'rate_deg_per_day': RATE, 'minnaert_k': round(float(k), 4),
        'stretch': {'lo': float(lo), 'hi': float(hi)}, 'size': [OW, OH], 'convention': 'row 0 at 90 N; left edge 0 E, east to the right (cloud longitude at the epoch)',
        'coverage_area_fraction': round(cov_area, 6), 'uncovered_pixels': int((~cov).sum()),
        'rows_not_fully_covered': {'count': len(missing_rows), 'north_most_lat': missing_rows[0] if missing_rows else None, 'south_most_lat': missing_rows[-1] if missing_rows else None,
                                   'lat_list_head': missing_rows[:6], 'lat_list_tail': missing_rows[-6:]},
        'maps_per_pixel': {'min': int(nmap.min()), 'median': float(np.median(nmap)), 'max': int(nmap.max())}}
json.dump(info, open(os.path.join(srcdir, 'venus-clouds.json'), 'w'), indent=2)
print(json.dumps({k2: v for k2, v in info.items() if k2 != 'files'}))

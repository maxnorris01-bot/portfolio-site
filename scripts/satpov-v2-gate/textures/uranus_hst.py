"""SatPOV v2 PR 5h (Max's decision 2): Uranus south of 4 N from Hubble archive frames (MAST, CC0), 1997 to 2006.

    <python with numpy, astropy, spiceypy> -I scripts/satpov-v2-gate/textures/uranus_hst.py <kernels dir> <fits dir> <uranus_fill.bmp> <out dir> <sources dir>

Frames: WFPC2/PC F547M (1997, 2001; the PC1 science extension of *_c0m.fits) and ACS/HRC F550M (2003, 2006; *_drz.fits SCI).
Geometry per frame: the frame's own WCS (rotation, scale and parity on the sky) and a limb fit (Kasa, 1.5 px rejections) for the disc
centre (the WCS's absolute pointing is not good to a pixel); Earth -> Uranus barycentre from SPICE (de440s, LT+S) at mid-exposure; IAU_URANUS
from pck00011; radius 25,559 km (flattening ignored; reported via the limb fit's scale check). A texture pixel (lat, lon) maps to the
image through the sky direction of its surface point, the WCS, and the limb-centre shift. Used where emission < 75 deg.
Frames are kept when the limb fit's RMS <= 1.5 px, the disc lies inside the frame, and its radius agrees with SPICE's angular radius
over the WCS scale within 3%.
Photometry: Minnaert per frame (k fitted on the frame's disc, emission < 75; at phase under 3 deg mu0 ~ mu). Brightness: the 2006 frames
are scaled to OPAL's luma over 14 to 4.5 N (rows 152 to 171) where both exist; then 2003, 2001 and 1997 frames are scaled to the
running composite over their overlap. Weighted mean, weight mu^2. Colour: OPAL's join-band colour per luma (rows 166 to 171), as 5d.
Orientation is the WCS's (Hubble's pointing and roll, independent of the image content). A zonal pole check is also reported for the
1997 frames: the score (ring non-uniformity south of 45 S) over rotation offsets -20 to +20 and its range. On these frames it is flat
(Uranus's south is too featureless to discriminate), so it is reported as uninformative, not as a pass or a fail.
Writes <out>/uranus_hst.bmp, <sources>/uranus-hst.json and <sources>/uranus-hst-mask.json (texture pixels south of 4 N no frame covers).
"""
import glob, importlib.util, json, math, os, struct, sys, warnings
import numpy as np
import spiceypy as sp
from astropy.io import fits
from astropy.wcs import WCS

warnings.filterwarnings('ignore'); np.seterr(all='ignore')
here = os.path.dirname(os.path.abspath(__file__))
s = importlib.util.spec_from_file_location('bmpio', os.path.join(here, 'bmpio.py')); bmpio = importlib.util.module_from_spec(s); s.loader.exec_module(bmpio)
kdir, fdir, base_fn, out, srcdir = sys.argv[1:6]
A3 = '--a3' in sys.argv  # Uranus amendment 3: colour and tone matched to OPAL by per-channel gain and offset
for f in ('naif0012.tls', 'pck00011.tpc', 'de440s.bsp'): sp.furnsh(f'{kdir}/{f}')
D = math.pi / 180; RU = 25559.0; LUMA = np.array([0.2126, 0.7152, 0.0722])
W, H = 721, 361
lat = 90 - 0.5 * np.arange(H); lon = 360 - 0.5 * np.arange(W)  # Uranus texture: left edge 360 E, east decreasing to the right
LA, LO = np.meshgrid(lat * D, lon * D, indexing='ij')
Pb = np.stack([np.cos(LA) * np.cos(LO), np.cos(LA) * np.sin(LO), np.sin(LA)], -1)  # unit body vectors


def load_bmp(fn):
    b = open(fn, 'rb').read(); off = struct.unpack_from('<I', b, 10)[0]; w, h = struct.unpack_from('<ii', b, 18); bp = struct.unpack_from('<H', b, 28)[0] // 8
    up = h > 0; h = abs(h); rb = ((w * bp) + 3) // 4 * 4
    a = np.frombuffer(b, np.uint8, count=rb * h, offset=off).reshape(h, rb)[:, :w * bp].reshape(h, w, bp)[:, :, :3][:, :, ::-1].astype(float)
    return a[::-1] if up else a


def kasa(Pt):
    x, y = Pt[:, 0], Pt[:, 1]; A = np.c_[x, y, np.ones(len(x))]; c = np.linalg.lstsq(A, x * x + y * y, rcond=None)[0]
    cx, cy = c[0] / 2, c[1] / 2; return cx, cy, math.sqrt(c[2] + cx * cx + cy * cy)


def limb(d):
    med = np.median(d); s_ = np.sort(d.ravel()); p999 = s_[int(0.999 * len(s_))]
    on = d > med + 0.3 * (p999 - med); yy, xx = np.nonzero(on); cx0, cy0 = xx.mean(), yy.mean(); lev = med + 0.25 * (np.median(d[on]) - med)
    pts = []
    for k in range(720):
        a = k * 0.5 * D; r = np.arange(0.5, 400, 0.25); x = cx0 + r * math.cos(a); y = cy0 + r * math.sin(a)
        ins = (x >= 1) & (x < d.shape[1] - 1) & (y >= 1) & (y < d.shape[0] - 1); x, y, r = x[ins], y[ins], r[ins]
        v = d[np.round(y).astype(int), np.round(x).astype(int)]; below = np.nonzero(v < lev)[0]
        if len(below): pts.append((x[below[0]], y[below[0]]))
    Pt = np.array(pts)
    for _ in range(6):
        cx, cy, R = kasa(Pt); keep = np.abs(np.hypot(Pt[:, 0] - cx, Pt[:, 1] - cy) - R) <= 1.5
        if keep.all() or keep.sum() < 30: break
        Pt = Pt[keep]
    cx, cy, R = kasa(Pt); return cx, cy, R, float(np.sqrt(((np.hypot(Pt[:, 0] - cx, Pt[:, 1] - cy) - R) ** 2).mean()))


frames = []
for fn in sorted(glob.glob(fdir + '/*.fits')):
    h = fits.open(fn); acs = os.path.basename(fn).startswith('j')
    ext = 1 if acs else next(i for i, e in enumerate(h) if e.name == 'SCI' and e.header.get('DETECTOR') == 1)
    hd = h[ext].header; d = np.nan_to_num(h[ext].data.astype(float)); w = WCS(hd, h)
    t_mjd = (h[0].header.get('EXPSTART') or hd.get('EXPSTART')) + (h[0].header.get('EXPTIME') or 0) / 2 / 86400
    et = sp.str2et('JD ' + repr(t_mjd + 2400000.5))
    c, lt = sp.spkpos('URANUS BARYCENTER', et, 'J2000', 'LT+S', 'EARTH'); c = np.array(c); dist = np.linalg.norm(c); ch = c / dist
    M = np.array(sp.pxform('J2000', 'IAU_URANUS', et - lt))
    ra_c, dec_c = math.degrees(math.atan2(ch[1], ch[0])) % 360, math.degrees(math.asin(ch[2]))
    pxc = np.array(w.all_world2pix([[ra_c, dec_c]], 0)[0])
    cx, cy, R, rms = limb(d)
    scale = np.mean(np.abs(np.linalg.svd(w.pixel_scale_matrix, compute_uv=False))) * 3600  # arcsec/px
    ang = math.degrees(math.asin(RU / dist)) * 3600
    obs = M @ (-ch); _, olon, olat = sp.reclat(list(obs))
    rec = {'file': os.path.basename(fn), 'year': int(1858.87 + t_mjd / 365.25), 'instrument': 'ACS/HRC F550M' if acs else 'WFPC2/PC F547M',
           'mjd': round(t_mjd, 5), 'limb_centre': [round(cx, 2), round(cy, 2)], 'limb_R_px': round(R, 2), 'limb_rms_px': round(rms, 3), 'wcs_centre_shift_px': [round(cx - pxc[0], 1), round(cy - pxc[1], 1)],
           'scale_check': round(R * scale / ang, 4), 'sub_earth_lat': round(olat / D, 2), 'sub_earth_lon': round(olon / D % 360, 2)}
    rec['kept'] = bool(rms <= 1.5 and cx - R > 2 and cy - R > 2 and cx + R < d.shape[1] - 3 and cy + R < d.shape[0] - 3 and abs(rec['scale_check'] - 1) <= 0.03)
    frames.append(dict(rec=rec, d=d, w=w, ch=ch, dist=dist, M=M, shift=np.array([cx - pxc[0], cy - pxc[1]]), cx=cx, cy=cy, R=R, et=et))
    print(json.dumps(rec))
used = [f for f in frames if f['rec']['kept']]


def project(f, rot_deg=0.0):
    """Texture pixel -> image (x, y), emission cosine mu, for the frame; rot_deg rotates the image about the limb centre (pole-check search)."""
    PJ = (Pb * RU) @ f['M']  # body -> J2000 (M is J2000 -> body, so row vectors times M)
    mu = (Pb @ (f['M'] @ (-f['ch'])))
    sky = PJ - (PJ @ f['ch'])[..., None] * f['ch']
    dvec = f['ch'] * f['dist'] + sky; dvec /= np.linalg.norm(dvec, axis=-1)[..., None]
    ra = np.degrees(np.arctan2(dvec[..., 1], dvec[..., 0])) % 360; dec = np.degrees(np.arcsin(np.clip(dvec[..., 2], -1, 1)))
    xy = f['w'].all_world2pix(np.c_[ra.ravel(), dec.ravel()], 0).reshape(H, W, 2) + f['shift']
    if rot_deg:
        c, s_ = math.cos(rot_deg * D), math.sin(rot_deg * D); dx, dy = xy[..., 0] - f['cx'], xy[..., 1] - f['cy']
        xy = np.stack([f['cx'] + c * dx - s_ * dy, f['cy'] + s_ * dx + c * dy], -1)
    return xy, mu


def sample(f, xy, mu, lim=75):
    x, y = xy[..., 0], xy[..., 1]; d = f['d']; h_, w_ = d.shape
    ok = (mu > math.cos(lim * D)) & (x >= 1) & (y >= 1) & (x < w_ - 2) & (y < h_ - 2)
    x0, y0 = np.clip(x.astype(int), 0, w_ - 2), np.clip(y.astype(int), 0, h_ - 2); fx, fy = x - x0, y - y0
    v = (d[y0, x0] * (1 - fx) + d[y0, x0 + 1] * fx) * (1 - fy) + (d[y0 + 1, x0] * (1 - fx) + d[y0 + 1, x0 + 1] * fx) * fy
    return np.where(ok, v, 0), ok


for f in used:  # Minnaert k (mu0 ~ mu at phase < 3 deg): v = B mu^(2k - 1)
    xy, mu = project(f); v, ok = sample(f, xy, mu); ok &= v > 0
    A = np.c_[np.log(mu[ok]), np.ones(ok.sum())]; e = np.linalg.lstsq(A, np.log(v[ok]), rcond=None)[0][0]
    f['k'] = float((e + 1) / 2); f['xy'], f['mu'] = xy, mu; f['v'], f['ok'] = v / np.clip(mu, 1e-3, 1) ** (2 * f['k'] - 1), ok
    f['rec']['minnaert_k'] = round(f['k'], 3)

# pole check on the 1997 frames


def zonal_score(f, rot):
    xy, mu = project(f, rot); v, ok = sample(f, xy, mu, 70); ok &= (lat[:, None] < -45) & (v > 0)
    x = v[ok] / np.clip(mu[ok], 1e-3, 1) ** (2 * f['k'] - 1); bb = np.floor(np.broadcast_to(lat[:, None], ok.shape)[ok]).astype(int)
    tot = nn = 0
    for lb in np.unique(bb):
        q = x[bb == lb]
        if len(q) > 50: tot += q.var() / q.mean() ** 2 * len(q); nn += len(q)
    return tot / nn if nn else float('inf')


pole = {}
for f in used:
    if f['rec']['year'] != 1997: continue
    grid = np.arange(-20, 20.01, 0.5); sc = [zonal_score(f, g) for g in grid]; fit = float(grid[int(np.argmin(sc))])
    colat_obs = 90 + f['rec']['sub_earth_lat']  # pole's angular distance from the disc centre
    pole_err = math.degrees(math.asin(min(1, math.sin(colat_obs * D) * math.sin(abs(fit) * D / 2) * 2)))
    pole[f['rec']['file']] = {'rotation_fit_deg': fit, 'pole_offset_deg': round(pole_err, 2), 'score_range': [round(float(min(sc)), 5), round(float(max(sc)), 5)],
                              'score_spread_pct': round(float((max(sc) - min(sc)) / min(sc) * 100), 1), 'discriminating': bool((max(sc) - min(sc)) / min(sc) > 0.5),
                              'control_plus30_offset_deg': round(math.degrees(math.asin(min(1, math.sin(colat_obs * D) * math.sin(abs(fit - 30) * D / 2) * 2))), 2)}
print(json.dumps({'pole_check': pole}))

base = load_bmp(base_fn)
south = np.broadcast_to(lat[:, None] < 4.0, (H, W))
num = np.zeros((H, W)); den = np.zeros((H, W)); gains = {}
order = sorted(used, key=lambda f: -f['rec']['year'])  # 2006 first
opal_luma = base @ LUMA
for f in order:
    tt = np.clip((f['mu'] - math.cos(75 * D)) / (math.cos(55 * D) - math.cos(75 * D)), 0, 1)  # amendment 1: fade toward the limb
    v, ok, wgt = f['v'], f['ok'], np.where(f['ok'], f['mu'] ** 2 * tt * tt * (3 - 2 * tt), 0)
    if f['rec']['year'] == 2006:
        band = ok & (np.arange(H)[:, None] >= 152) & (np.arange(H)[:, None] <= 171)
        g = float(opal_luma[band].mean() / v[band].mean()) if band.sum() > 200 else float('nan')
    else:
        cur = den > 0; both = ok & cur & south
        g = float((num[both] / den[both]).mean() / v[both].mean()) if both.sum() > 200 else float('nan')
    gains[f['rec']['file']] = g
    if not math.isnan(g): num += np.where(ok & south, g * v * wgt, 0); den += np.where(ok & south, wgt, 0)
cov = (den > 0) & south
Vb = np.where(cov, num / np.where(cov, den, 1), 0)
bandc = base[166:172].reshape(-1, 3); tint = bandc.mean(0) / (bandc @ LUMA).mean()
comp = base.copy(); comp[cov] = np.clip(Vb[cov][:, None] * tint, 1, 255)
fit = None
if A3:
    # the composite north of 4 N too (same frames, gains and weights), for the fit only
    numA = np.zeros((H, W)); denA = np.zeros((H, W))
    for f in order:
        g = gains[f['rec']['file']]
        if math.isnan(g): continue
        tt = np.clip((f['mu'] - math.cos(75 * D)) / (math.cos(55 * D) - math.cos(75 * D)), 0, 1)
        w = np.where(f['ok'], f['mu'] ** 2 * tt * tt * (3 - 2 * tt), 0); numA += g * f['v'] * w; denA += w
    covA = denA > 0; VA = np.where(covA, numA / np.where(covA, denA, 1), 0)
    real = (base @ LUMA) >= 10
    bands = []
    for j0 in range(120, 172, 5):  # 2.5 deg bands, 30.0 to 4.5 N
        m = np.zeros((H, W), bool); m[j0:min(j0 + 5, 172)] = True; m &= covA & real
        if m.sum() > 200: bands.append((j0, float(VA[m].mean()), base[m].mean(0), int(m.sum())))
    Vm = np.array([b[1] for b in bands]); Cm = np.array([b[2] for b in bands])
    A = np.c_[np.ones(len(Vm)), Vm]; coef = np.linalg.lstsq(A, Cm, rcond=None)[0]  # 2 x 3: offsets a_c, gains b_c
    resid = Cm - A @ coef
    comp[cov] = np.clip(coef[0] + Vb[cov][:, None] * coef[1], 1, 255)
    fit = {'bands': [{'rows': [b[0], min(b[0] + 4, 171)], 'lat': [90 - 0.5 * b[0], 90 - 0.5 * min(b[0] + 4, 171)], 'hubble_V': round(b[1], 2), 'opal_rgb': [round(float(v), 1) for v in b[2]], 'pixels': b[3]} for b in bands],
           'offset_rgb': [round(float(v), 3) for v in coef[0]], 'gain_rgb': [round(float(v), 5) for v in coef[1]], 'residual_rms_rgb': [round(float(v), 2) for v in np.sqrt((resid ** 2).mean(0))],
           'hubble_V_range_south': [round(float(Vb[cov].min()), 1), round(float(Vb[cov].max()), 1)]}
    print(json.dumps({'a3_fit': fit}))
# 3 deg blend from OPAL into Hubble below 4 N: rows 172 to 177
for j in range(172, 178):
    t = (j - 171) / 7; m = cov[j]; comp[j, m] = (1 - t) * base[171, m] + t * comp[j, m]
miss = south & ~cov
out8 = np.clip(np.round(comp), 0, 255).astype(np.uint8)
bmpio.write_bmp(f'{out}/uranus_hst.bmp', W, H, lambda x, j: tuple(int(v) for v in out8[j, x]))
e5 = float(np.abs(out8[166:172].reshape(-1, 3).mean(0) - out8[178:184][cov[178:184]].mean(0)).max())
bands = [out8[j:j + 6].reshape(-1, 3).mean(0) for j in range(120, 166, 6)]
e5_ref = float(max(np.abs(bands[i] - bands[i + 1]).max() for i in range(len(bands) - 1)))
years = sorted({f['rec']['year'] for f in used if not math.isnan(gains[f['rec']['file']])})
info = {'amendment_3_fit': fit, 'frames': [f['rec'] for f in frames], 'used': [f['rec']['file'] for f in used], 'gains': gains, 'years_used': years, 'pole_check': pole,
        'coverage_pct_south_of_4N': round(float(cov[south].mean() * 100), 3), 'uncovered_pixels': int(miss.sum()), 'tint_rgb_per_luma': [round(float(v), 4) for v in tint],
        'e5': {'join_max_channel_diff': round(e5, 2), 'reference': round(e5_ref, 2), 'pass': e5 <= e5_ref, 'bands': 'OPAL rows 166-171 vs Hubble rows 178-183'}}
json.dump(info, open(f'{srcdir}/uranus-hst.json', 'w'), indent=2)
json.dump({'body': 'uranus', 'width': W, 'height': H, 'uncovered_pixels': int(miss.sum()), 'uncovered': [[int(j), int(x)] for j, x in zip(*np.nonzero(miss))]}, open(f'{srcdir}/uranus-hst-mask.json', 'w'))
print(json.dumps({k: v for k, v in info.items() if k not in ('frames',)}))

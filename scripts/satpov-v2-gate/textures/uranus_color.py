"""SatPOV v2 PR 5h (Uranus amendment 4, U6 to U9): Uranus south in colour from real Hubble filter frames.

    <python with numpy, astropy, spiceypy> -I scripts/satpov-v2-gate/textures/uranus_color.py <kernels dir> <green fits dir> <blue and red fits dir> <uranus_fill.bmp> <out dir> <sources dir>

Green is today's pipeline, unchanged: this script runs uranus_hst.py on the green frames (its output goes to scratch) and keeps its green
composite Vb, its brightness anchor and today's green channel. Red and blue come from the frames of the same Hubble visit as each green
frame (a "group": the first six characters of the observation ID):
- Frame roles by pivot wavelength (PHOTPLAM): blue under 5000 A (F467M in 1997 and 2001, F435W in 2003 and 2006), red over 6400 A (F673N in
  1997, F658N in 2001, 2003 and 2006), green about 5500 A. Methane and near-infrared filters are not used.
- Each extra frame is registered like its green frame (its own WCS, limb fit, mid-exposure time and SPICE geometry), Minnaert-corrected
  with its own fitted k, and converted to flux (PHOTFLAM; counts divided by exposure time for WFPC2, electrons/s for ACS).
- Per group and pixel: ratio X/G = flux_X / flux_G (both Minnaert-corrected). Weight = the green frame's weight (mu^2 with the limb fade)
  where the X frame also covers the pixel. Epochs (1997, 2001, 2003, 2006) accumulate separately.
- Gain per epoch and filter: g = (OPAL_c / OPAL_G) / (Hubble X/G ratio) over the calibration band 12.0 to 4.5 N (rows 156 to 171), so the
  Hubble ratio matches OPAL's channel-to-green ratio there. EVERY gain must be positive and within 0.5 to 2, else the script stops (FAIL).
- Combined ratio at a pixel = sum over epochs of gain x epoch ratio x epoch weight / sum of weights. R = G x ratio_R, B = G x ratio_B, with G
  = today's green channel (before JPEG). Rows 172 to 177 blend from OPAL as before.
- Mixing: a pixel whose paired weight (groups with both the green frame and the X frame) is under half of the total green weight there is
  "mixed" (the colour ratio comes from a minority of the green data); reported per channel. A pixel with no pair at all lacks a channel
  (FAIL). More than 2 percent mixed also FAILS.
--diagnostic-ignore-bounds builds anyway and labels the result DIAGNOSTIC ONLY (never shipped).
Writes <out>/uranus_color.bmp and <sources>/uranus-color.json (all gains, variations, shares, colour gates).
"""
import contextlib, glob, io, json, math, os, sys, warnings
import numpy as np

warnings.filterwarnings('ignore'); np.seterr(all='ignore')
DIAG = '--diagnostic-ignore-bounds' in sys.argv  # NOT shippable: builds even when a gain is out of 0.5 to 2, to show what the colour would look like
kdir, gdir, cdir, base_fn, out, srcdir = [a for a in sys.argv[1:] if not a.startswith('--')][:6]
here = os.path.dirname(os.path.abspath(__file__))
scratch = os.path.join(out, 'green_run'); os.makedirs(scratch, exist_ok=True)
g = {'__file__': os.path.join(here, 'uranus_hst.py')}
argv0 = sys.argv
sys.argv = ['uranus_hst.py', kdir, gdir, base_fn, scratch, scratch]  # (the flag above is read before this)
with contextlib.redirect_stdout(io.StringIO()):
    exec(open(g['__file__']).read(), g)  # today's green pipeline, unchanged
sys.argv = argv0
D, W, H, LUMA = g['D'], g['W'], g['H'], g['LUMA']
sp, fits, WCS, limb = g['sp'], g['fits'], g['WCS'], g['limb']
base = g['base']; bmpio = g['bmpio']
south = np.broadcast_to(g['lat'][:, None] < 4.0, (H, W))
cp3 = g['comp'].copy()  # today's composite including the 3 deg blend, before JPEG


def header_info(fn):
    h = fits.open(fn); acs = os.path.basename(fn)[0] == 'j'
    ext = 1 if acs else next(i for i, e in enumerate(h) if e.name == 'SCI' and e.header.get('DETECTOR') == 1)
    eh, ph = h[ext].header, h[0].header
    pl = eh.get('PHOTPLAM') or ph.get('PHOTPLAM'); pf = eh.get('PHOTFLAM') or ph.get('PHOTFLAM'); exp = ph.get('EXPTIME')
    return pl, pf * (1.0 / exp if (eh.get('BUNIT') or '').upper() == 'COUNTS' else 1.0), exp


def make_frame(fn):
    """The same registration as uranus_hst.py's frame loop, for one extra-filter frame."""
    h = fits.open(fn); acs = os.path.basename(fn)[0] == 'j'
    ext = 1 if acs else next(i for i, e in enumerate(h) if e.name == 'SCI' and e.header.get('DETECTOR') == 1)
    hd = h[ext].header; d = np.nan_to_num(h[ext].data.astype(float)); w = WCS(hd, h)
    t_mjd = (h[0].header.get('EXPSTART') or hd.get('EXPSTART')) + (h[0].header.get('EXPTIME') or 0) / 2 / 86400
    et = sp.str2et('JD ' + repr(t_mjd + 2400000.5))
    c, lt = sp.spkpos('URANUS BARYCENTER', et, 'J2000', 'LT+S', 'EARTH'); c = np.array(c); dist = np.linalg.norm(c); ch = c / dist
    M = np.array(sp.pxform('J2000', 'IAU_URANUS', et - lt))
    pxc = np.array(w.all_world2pix([[math.degrees(math.atan2(ch[1], ch[0])) % 360, math.degrees(math.asin(ch[2]))]], 0)[0])
    cx, cy, R, rms = limb(d)
    scale = np.mean(np.abs(np.linalg.svd(w.pixel_scale_matrix, compute_uv=False))) * 3600
    ang = math.degrees(math.asin(g['RU'] / dist)) * 3600
    rec = {'file': os.path.basename(fn), 'limb_rms_px': round(rms, 3), 'limb_R_px': round(R, 2), 'scale_check': round(R * scale / ang, 4)}
    rec['kept'] = bool(rms <= 1.5 and cx - R > 2 and cy - R > 2 and cx + R < d.shape[1] - 3 and cy + R < d.shape[0] - 3 and abs(rec['scale_check'] - 1) <= 0.03)
    f = dict(rec=rec, d=d, w=w, ch=ch, dist=dist, M=M, shift=np.array([cx - pxc[0], cy - pxc[1]]), cx=cx, cy=cy, R=R, et=et)
    if not rec['kept']: return f
    xy, mu = g['project'](f); v, ok = g['sample'](f, xy, mu); ok &= v > 0
    A = np.c_[np.log(mu[ok]), np.ones(ok.sum())]; e = np.linalg.lstsq(A, np.log(v[ok]), rcond=None)[0][0]
    f['k'] = float((e + 1) / 2); f['mu'] = mu; f['ok'] = ok; f['v'] = v / np.clip(mu, 1e-3, 1) ** (2 * f['k'] - 1); f['th'] = 0.0
    rec['minnaert_k'] = round(f['k'], 3)
    return f


def fade(f):
    tt = np.clip((f['mu'] - math.cos(75 * D)) / (math.cos(55 * D) - math.cos(75 * D)), 0, 1)
    return np.where(f['ok'], f['mu'] ** 2 * tt * tt * (3 - 2 * tt), 0)


groups = {}
for f in g['used']:
    fn = os.path.join(gdir, f['rec']['file']); pl, cf, exp = header_info(fn)
    groups.setdefault(f['rec']['file'][:6], {'green': f, 'green_flux': cf, 'year': f['rec']['year'], 'X': {}})
extra, regs = {}, []
for fn in sorted(glob.glob(cdir + '/*.fits')):
    key = os.path.basename(fn)[:6]
    if key not in groups: continue
    pl, cf, exp = header_info(fn); role = 'B' if pl < 5000 else 'R' if pl > 6400 else None
    if role is None: continue
    f = make_frame(fn); f['rec'].update({'role': role, 'pivot_A': round(pl, 1), 'exptime_s': exp, 'group': key, 'year': groups[key]['year']}); regs.append(f['rec'])
    if f['rec']['kept']: groups[key]['X'].setdefault(role, []).append((f, cf))
# per group, epoch: ratio images
years = sorted({gr['year'] for gr in groups.values()})
num = {X: {y: np.zeros((H, W)) for y in years} for X in 'RB'}; den = {X: {y: np.zeros((H, W)) for y in years} for X in 'RB'}
gcov = np.zeros((H, W))
for key, gr in groups.items():
    fg = gr['green']; wG = fade(fg); gcov += wG
    for X in 'RB':
        for f, cf in gr['X'].get(X, [])[:1]:  # one frame per channel per visit group
            okp = f['ok'] & fg['ok'] & (fg['v'] > 0); wp = np.where(okp, wG, 0)
            ratio = np.where(okp, (f['v'] * cf) / np.where(okp, fg['v'] * gr['green_flux'], 1), 0)
            num[X][gr['year']] += wp * ratio; den[X][gr['year']] += wp
# calibration
rows = slice(156, 172); sub = [slice(156 + 4 * i, 160 + 4 * i) for i in range(4)]
opal_ch = {'R': 0, 'B': 2}; gains = {}; calib = {}; ok_gain = True
for X in 'RB':
    c = opal_ch[X]; opal_ratio = base[rows, :, c].mean() / base[rows, :, 1].mean()
    opal_var = np.std([base[s, :, c].mean() / base[s, :, 1].mean() for s in sub]) / opal_ratio
    for y in years:
        m = (den[X][y][rows] > 0)
        if m.sum() < 500: gains[f'{X}{y}'] = None; calib[f'{X}{y}'] = {'band_pixels': int(m.sum())}; ok_gain = False; continue
        r = (num[X][y][rows][m] / den[X][y][rows][m]); hr = r.mean()
        sr = [(num[X][y][s] / np.where(den[X][y][s] > 0, den[X][y][s], 1))[den[X][y][s] > 0].mean() for s in sub if (den[X][y][s] > 0).any()]
        gv = float(opal_ratio / hr); gains[f'{X}{y}'] = gv
        calib[f'{X}{y}'] = {'opal_ratio': round(float(opal_ratio), 4), 'hubble_ratio': round(float(hr), 6), 'gain': round(gv, 4), 'band_pixels': int(m.sum()),
                            'opal_variation_pct': round(float(opal_var * 100), 2), 'hubble_variation_pct': round(float(np.std(sr) / np.mean(sr) * 100), 2) if len(sr) > 1 else None,
                            'in_bounds': bool(0.5 <= gv <= 2)}
        ok_gain &= bool(0.5 <= gv <= 2)
info = {'groups': {k: {'year': v['year'], 'green': v['green']['rec']['file'], 'R': [f['rec']['file'] for f, _ in v['X'].get('R', [])], 'B': [f['rec']['file'] for f, _ in v['X'].get('B', [])]} for k, v in groups.items()},
        'extra_frames': regs, 'calibration_band': 'rows 156 to 171 (12.0 to 4.5 N)', 'gains': {k: (round(v, 4) if v is not None else None) for k, v in gains.items()}, 'calibration': calib, 'gains_all_in_bounds': bool(ok_gain)}
if not ok_gain and not DIAG:
    info['result'] = 'FAIL: a gain is missing or outside 0.5 to 2'
    json.dump(info, open(f'{srcdir}/uranus-color.json', 'w'), indent=2); print(json.dumps({k: info[k] for k in ('gains', 'result')})); sys.exit(1)
# combine
Vb, cov, tint = g['Vb'], g['cov'], g['tint']
Gpure = np.clip(Vb * tint[1], 1, 255)
ratio = {}; paired = {}
for X in 'RB':
    tn = sum(gains[f'{X}{y}'] * num[X][y] for y in years); td = sum(den[X][y] for y in years)
    ratio[X] = np.where(td > 0, tn / np.where(td > 0, td, 1), 0); paired[X] = td
lack = {X: int((cov & (paired[X] <= 0)).sum()) for X in 'RB'}
share = {X: np.where(cov, np.minimum(1, paired[X] / np.where(gcov > 0, gcov, 1)), 0) for X in 'RB'}
mixed_half = {X: float((cov & (share[X] < 0.5)).sum() / cov.sum() * 100) for X in 'RB'}
mixed_any = {X: float((cov & (share[X] < 1 - 1e-6)).sum() / cov.sum() * 100) for X in 'RB'}
comp = base.copy()
comp[cov, 1] = Gpure[cov]; comp[cov, 0] = np.clip(Gpure[cov] * ratio['R'][cov], 1, 255); comp[cov, 2] = np.clip(Gpure[cov] * ratio['B'][cov], 1, 255)
for j in range(172, 178):
    t = (j - 171) / 7; m = cov[j]; comp[j, m] = (1 - t) * base[171, m] + t * comp[j, m]
out8 = np.clip(np.round(comp), 0, 255).astype(np.uint8)
bmpio.write_bmp(f'{out}/uranus_color.bmp', W, H, lambda x, j: tuple(int(v) for v in out8[j, x]))
today = np.clip(np.round(cp3), 0, 255).astype(np.uint8)
gdiff = np.abs(out8[..., 1].astype(int) - today[..., 1].astype(int))[172:]
# colour gates on the pre-JPEG texture
hsv = lambda a: (lambda mx, mn, r, gg, b: np.where(mx == mn, 0, np.where(mx == r, ((gg - b) / np.where(mx == mn, 1, mx - mn)) % 6, np.where(mx == gg, (b - r) / np.where(mx == mn, 1, mx - mn) + 2, (r - gg) / np.where(mx == mn, 1, mx - mn) + 4))) * 60)(a.max(-1), a.min(-1), a[..., 0], a[..., 1], a[..., 2])
chroma = lambda a: a.max(-1).astype(float) - a.min(-1)
sr = slice(178, 361); nr = slice(152, 172)
south_chroma = float(chroma(out8[sr]).mean()); north_p95 = float(np.percentile(chroma(out8[nr]), 95))
join = np.abs(out8[166:172].reshape(-1, 3).mean(0) - out8[178:184].reshape(-1, 3).mean(0))
hr = lambda a: (lambda h: float(np.percentile(h, 95) - np.percentile(h, 5)))(hsv(a[sr]).ravel())
hue_new, hue_old = hr(out8), hr(today)
TOL = 4.0
bands = [out8[j:j + 6].reshape(-1, 3).mean(0) for j in range(120, 166, 6)]
e5_ref = float(max(np.abs(bands[i] - bands[i + 1]).max() for i in range(len(bands) - 1)))
info.update({'result': 'DIAGNOSTIC ONLY (a gain is out of bounds; not shippable)' if not ok_gain else 'built', 'coverage_pct_south_of_4N': round(float(cov[south].mean() * 100), 3), 'pixels_lacking_a_channel': lack,
             'mixed_share_pct_paired_under_half': {k: round(v, 3) for k, v in mixed_half.items()}, 'mixed_share_pct_any': {k: round(v, 3) for k, v in mixed_any.items()},
             'green_channel_vs_today_south_rows172plus': {'max_abs_diff': int(gdiff.max()), 'mean_abs_diff': round(float(gdiff.mean()), 4)},
             'colour_gates_prejpeg': {'a_south_mean_chroma': round(south_chroma, 2), 'a_north_p95_chroma_at_join': round(north_p95, 2), 'a_pass': bool(south_chroma <= north_p95),
                                      'b_join_mean_rgb_difference': [round(float(v), 2) for v in join], 'b_tolerance_max_channel': TOL, 'b_pass': bool(join.max() <= TOL),
                                      'c_hue_range_deg_new_p5_p95': round(hue_new, 2), 'c_hue_range_deg_single_tint_p5_p95': round(hue_old, 2), 'c_pass': bool(hue_new > hue_old)},
             'e5_prejpeg': {'join_max_channel_diff': round(float(join.max()), 2), 'reference': round(e5_ref, 2), 'pass': bool(join.max() <= e5_ref)}})
json.dump(info, open(f'{srcdir}/uranus-color.json', 'w'), indent=2)
print(json.dumps({k: v for k, v in info.items() if k not in ('groups', 'extra_frames', 'calibration')}))

"""SatPOV v2 PR 5h (K1 preview, K3 proposal): a fill extrapolated from the real imagery next to a gap. Preview only until Max approves.

    <python with numpy> -I scripts/satpov-v2-gate/textures/smartfill.py <texture .bmp> <out .bmp> <side north|south> <mask> [--band-deg 10] [--opal <input .bmp>]

<mask>: 'rows:a:b' (fill whole rows a..b) or 'opal-dark:<min |lat|>' (fill the pixels whose luma in --opal is under 10, poleward of
that latitude; PR 5's Jupiter fill). Real pixels are never replaced (K2); masked pixels get the synthesis, feathered over 3 px into the
real ones.

Synthesis, in the equirectangular texture (rows of equal latitude; the map's own latitude spacing):
- Boundary row jb: the first row on the equator side with no masked pixel. Band: the Nb real rows next to it (--band-deg).
- Profile: a fill row at distance d (rows) mirrors band row k = pingpong(d - 1, Nb); its mean colour is the band row's mean, eased to
  the band's overall mean with distance (e-folding 10 degrees): no invented trend, no pole tone (none is supported strongly enough by
  the literature for these previews).
- Detail: the band row's high-pass (pixel minus row median), clipped to 2.5 x the band's MAD (artefacts are not copied), shifted in longitude by round(n * 0.6180340 * W) on the n-th reflection (no
  aligned repeats), smoothed along longitude with a circular box of 1/cos(latitude) pixels (no polar pinch), and faded to 0 over the
  last 6 degrees before the pole (a smooth pole). Deterministic: no random numbers.
Writes <out .bmp> (bmpio, rows padded to 4 bytes) and <out .bmp>.json (the mask's pixel count, boundary row, band rows).
"""
import importlib.util, json, math, os, struct, sys
import numpy as np

np.seterr(all='ignore')
here = os.path.dirname(os.path.abspath(__file__))
s = importlib.util.spec_from_file_location('bmpio', os.path.join(here, 'bmpio.py')); bmpio = importlib.util.module_from_spec(s); s.loader.exec_module(bmpio)
args = sys.argv[1:]
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
inp, outp, side, mspec = args[:4]
BAND_DEG = float(opt('--band-deg', 10))
GROW_DEG = float(opt('--grow-deg', 0))  # move the boundary this far equatorward past an artefacted edge (replaces real-but-artefacted pixels; reported)


def load(fn):
    b = open(fn, 'rb').read(); off = struct.unpack_from('<I', b, 10)[0]; W, H = struct.unpack_from('<ii', b, 18); bp = struct.unpack_from('<H', b, 28)[0] // 8
    up = H > 0; H = abs(H); rb = ((W * bp) + 3) // 4 * 4
    a = np.frombuffer(b, np.uint8, count=rb * H, offset=off).reshape(H, rb)[:, :W * bp].reshape(H, W, bp)[:, :, :3][:, :, ::-1].astype(float)
    return a[::-1] if up else a


img = load(inp); H, W, _ = img.shape
deg_per_row = 180.0 / (H - 1) if H % 2 == 1 else 180.0 / H
lat = np.array([90 - (j * deg_per_row if H % 2 == 1 else (j + 0.5) * deg_per_row) for j in range(H)])
mask = np.zeros((H, W), bool)
if mspec.startswith('rows:'):
    a, b = map(int, mspec.split(':')[1:]); mask[a:b + 1] = True
else:
    lim = float(mspec.split(':')[1]); o = load(opt('--opal')); dark = (o @ np.array([0.2126, 0.7152, 0.0722])) < 10
    mask = dark & (np.abs(lat) >= lim)[:, None] & ((lat > 0) == (side == 'north'))[:, None]
north = side == 'north'
rows_m = np.nonzero(mask.any(1))[0]
if GROW_DEG > 0:
    g = int(round(GROW_DEG / deg_per_row)); e = rows_m.max() if north else rows_m.min()
    if north: mask[:e + g + 1] = True
    else: mask[e - g:] = True
    rows_m = np.nonzero(mask.any(1))[0]
jb = rows_m.max() + 1 if north else rows_m.min() - 1  # first fully real row next to the gap
Nb = max(2, int(round(BAND_DEG / deg_per_row)))
band = [jb + k if north else jb - k for k in range(Nb)]
m = np.median(img[band], axis=1); M = m.mean(0); detail = img[band] - m[:, None, :]
# robust detail: clip to 2.5 x the band's median absolute deviation per channel, so isolated artefacts (e.g. OPAL's bright limb spots on
# Neptune near 28 N) are not copied into the fill
mad = np.median(np.abs(detail.reshape(-1, 3)), axis=0) * 1.4826; detail = np.clip(detail, -2.5 * mad, 2.5 * mad)
syn = img.copy()
gap_rows = range(0, jb) if north else range(jb + 1, H)
for j in gap_rows:
    d = (jb - j) if north else (j - jb)
    n, r = divmod(d - 1, Nb); k = r if n % 2 == 0 else Nb - 1 - r
    ease = math.exp(-d * deg_per_row / 10.0)
    prof = M + (m[k] - M) * ease
    det = np.roll(detail[k], int(round(n * 0.6180340 * W)) % W, axis=0)
    if r >= 0.75 * Nb:  # cross-fade into the next reflection over the last quarter (no seam where the shift steps)
        n2, k2 = n + 1, Nb - 1 - r if n % 2 == 0 else r
        t = (r - 0.75 * Nb + 1) / (0.25 * Nb + 1)
        det = (1 - t) * det + t * np.roll(detail[k2], int(round(n2 * 0.6180340 * W)) % W, axis=0)
    wbox = int(min(W, math.ceil(1 / max(math.cos(math.radians(lat[j])), 1e-3))))
    if wbox > 1:  # circular running mean over wbox pixels (x - h .. x - h + wbox - 1)
        h = wbox // 2; ext = np.concatenate([det[W - h:] if h else det[:0], det, det[:wbox]]); c = np.concatenate([np.zeros((1, 3)), np.cumsum(ext, axis=0)])
        det = (c[wbox:wbox + W] - c[0:W]) / wbox
    to_pole = 90 - abs(lat[j]); f = min(1.0, to_pole / 6.0); fade = f * f * (3 - 2 * f)
    syn[j] = prof + det * fade
# feather: masked pixels within 3 px of a real pixel blend toward the real neighbourhood's synthesis (keeps the join seamless)
dist = np.where(mask, 99, 0).astype(float)
for _ in range(3):
    p = np.pad(dist, 1, mode='edge'); p[1:-1, 0], p[1:-1, -1] = dist[:, -1], dist[:, 0]  # longitude wraps
    dist = np.minimum(dist, np.minimum.reduce([p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]]) + 1)
alpha = np.clip(dist / 3.0, 0, 1)[..., None]
outimg = np.where(mask[..., None], alpha * syn + (1 - alpha) * img, img)
out8 = np.clip(np.round(outimg), 0, 255).astype(np.uint8)
bmpio.write_bmp(outp, W, H, lambda x, j: tuple(int(v) for v in out8[j, x]))
info = {'input': os.path.basename(inp), 'side': side, 'mask': mspec, 'filled_pixels': int(mask.sum()), 'boundary_row': int(jb), 'boundary_lat': round(float(lat[jb]), 2),
        'band_rows': [int(band[0]), int(band[-1])], 'band_deg': BAND_DEG, 'method': 'mirrored band profile eased to the band mean (10 deg), reflected high-pass detail with golden-ratio longitude shifts, 1/cos(lat) longitude smoothing, 6 deg pole fade; deterministic'}
json.dump(info, open(outp + '.json', 'w'), indent=2)
print(json.dumps(info))

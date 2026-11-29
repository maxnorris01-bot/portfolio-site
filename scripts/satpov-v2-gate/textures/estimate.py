"""SatPOV v2 PR 5d (amendment 6): a smooth labelled estimate for a planet's unobserved cap, Neptune north or Uranus south.

    python3 -I scripts/satpov-v2-gate/textures/estimate.py <opal.bmp> <N|S> <name> <out dir> <sources dir>

From the OPAL input (721 x 361, row 0 = 90 N, 0.5 deg per row): the E13 (b) reference = the largest colour difference (max channel) between
a real pixel (luma >= 10) and its row's per-channel median, over rows with |lat| <= 30. Working poleward from the equator in the given
hemisphere, the first row holding a dark pixel (luma < 10) or an outlier (difference from its row's median above the reference) ends the
real data. N: start s = one row south of the southernmost such row; S: end e = the row before the first such row. The estimate: one flat
colour (the mean of the 3 deg clean band next to it), blended over 3 deg from each column's last real value. Writes <name>_est.bmp, the
mask <name>-estimate-mask.json and the summary <name>-estimate.json.
"""
import importlib.util, json, os, struct, sys

_spec = importlib.util.spec_from_file_location('bmpio', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bmpio.py'))
bmpio = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(bmpio)
src, side, name, out, srcdir = sys.argv[1:6]
b = open(src, 'rb').read(); off = struct.unpack_from('<I', b, 10)[0]; W, H = struct.unpack_from('<ii', b, 18); bp = struct.unpack_from('<H', b, 28)[0] // 8
up = H > 0; H = abs(H); rb = ((W * bp) + 3) // 4 * 4
assert (W, H) == (721, 361)
px = lambda x, j: (lambda o: (b[o + 2], b[o + 1], b[o]))(off + ((H - 1 - j) if up else j) * rb + x * bp)
luma = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
lat = lambda j: 90 - j * 0.5
cd = lambda a, c: max(abs(a[k] - c[k]) for k in range(3))


def rowmed(j):
    r = [px(x, j) for x in range(W) if luma(px(x, j)) >= 10]
    return tuple(sorted(c[k] for c in r)[len(r) // 2] for k in range(3)) if r else None


meds = {j: rowmed(j) for j in range(H)}
ref_b = max(cd(px(x, j), meds[j]) for j in range(H) if abs(lat(j)) <= 30 and meds[j] for x in range(W) if luma(px(x, j)) >= 10)
bad = lambda j: meds[j] is None or any(luma(px(x, j)) < 10 or cd(px(x, j), meds[j]) > ref_b for x in range(W))
if side == 'N':
    rows = [j for j in range(0, 181) if bad(j)]
    s0 = max(rows) + 1
    est = range(0, s0); clean = range(s0, s0 + 6); edge = s0; blend = range(s0 - 6, s0)
    w = lambda j: (s0 - j) / 6
else:
    first = min(j for j in range(180, H) if bad(j))
    e = first - 1
    est = range(e + 1, H); clean = range(e - 5, e + 1); edge = e; blend = range(e + 1, e + 7)
    w = lambda j: (j - e) / 6
assert all(not bad(j) for j in clean), 'the band next to the estimate is not clean'
mean = tuple(sum(px(x, j)[k] for j in clean for x in range(W)) / (6 * W) for k in range(3))
base = [px(x, edge) for x in range(W)]
estset = set(est)


def pix(x, j):
    if j not in estset: return px(x, j)
    if j in blend:
        t = w(j); return tuple(int(round((1 - t) * base[x][k] + t * mean[k])) for k in range(3))
    return tuple(int(round(v)) for v in mean)


bmpio.write_bmp(f'{out}/{name}_est.bmp', W, H, pix)
start_lat = lat(s0) if side == 'N' else lat(e)
mask = {'body': name, 'side': side, 'width': W, 'height': H, 'convention': 'row 0 = 90 N, 0.5 deg per row; whole rows', 'estimated_rows': [min(est), max(est)],
        'blend_rows': [min(blend), max(blend)], 'pixels': len(est) * W, 'start_lat': start_lat, 'label': 'estimated, not imaged' if side == 'N' else 'filled in, not imaged'}
json.dump(mask, open(f'{srcdir}/{name}-estimate-mask.json', 'w'), indent=2)
info = {'body': name, 'side': side, 'e13_b_reference': ref_b, 'start_lat': start_lat, 'clean_band_lat': [lat(min(clean)), lat(max(clean))], 'mean_rgb': [round(v, 2) for v in mean],
        'estimated_pixels': len(est) * W, 'estimated_pct': round(100 * len(est) / H, 2)}
json.dump(info, open(f'{srcdir}/{name}-estimate.json', 'w'), indent=2)
print(json.dumps(info))

"""SatPOV v2 PR 5b (amendment 1): Saturn's ring band from a second Hubble OPAL year.

    python3 -I scripts/satpov-v2-gate/textures/saturn.py <2026a.bmp> <2024a.bmp> <out dir> <sources dir>

Both inputs are `sips -s format bmp` conversions of the OPAL f395n-f502n-f631n global map TIFs (1800 x 900, 5 px/deg, same
convention). The band is the rows of 2026a, 0 to 20 deg N, with any no-data (zero) pixel, widened by 2 rows (JPEG and resampling edges).
Those rows come from 2024a, its channels scaled to match 2026a over 5 deg on each side; a 1 deg cross-fade outside each band edge.
The north cap is left to the build's PR 5 fill (as decided). Writes <out dir>/saturn_comp.bmp and <sources dir>/saturn.json.
"""
import json, struct, sys

a_fn, b_fn, out, srcdir = sys.argv[1:5]


def load(fn):
    b = open(fn, 'rb').read()
    off = struct.unpack_from('<I', b, 10)[0]
    W, H = struct.unpack_from('<ii', b, 18)
    bp = struct.unpack_from('<H', b, 28)[0] // 8
    up = H > 0
    H = abs(H)
    rb = ((W * bp) + 3) // 4 * 4
    rows = []
    for j in range(H):
        o = off + ((H - 1 - j) if up else j) * rb
        rows.append([(b[o + x * bp + 2], b[o + x * bp + 1], b[o + x * bp]) for x in range(W)])
    return W, H, rows


W, H, A = load(a_fn)
W2, H2, B = load(b_fn)
assert (W, H) == (W2, H2) == (1800, 900)
ppd = H / 180
lat_row = lambda lat: int(round((90 - lat) * ppd))
band = [j for j in range(lat_row(20), lat_row(0)) if any(max(p) == 0 for p in A[j])]
# Iteration 1 (J5 first run: north join step 11.4, excess 10.4): the north edge moves to 18 N, past the zone edge at 15 to 16 N where
# both years' brightness climbs steeply (2024a alone steps 8.6 across 15.7 N); the south edge stays 2 rows past the gap.
j0, j1 = min(min(band) - 2, lat_row(18)), max(band) + 2          # inclusive
fade = int(round(ppd))                          # 1 degree
assert all(max(p) > 0 for j in range(j0 - fade, j1 + fade + 1) for p in B[j]), '2024a not real over the band and its fades'
ctx = [j for j in list(range(j0 - int(5 * ppd), j0)) + list(range(j1 + 1, j1 + 1 + int(5 * ppd)))]
gain = []
# Iteration 1: gains fitted at each edge separately (5 deg beyond it, pixels real in both) and interpolated across the band by row
def fit(rows):
    pp = [(j, x) for j in rows for x in range(W) if max(A[j][x]) > 0 and max(B[j][x]) > 0]   # 2024a has its own gap from 1.2 S
    return [sum(A[j][x][c] for j, x in pp) / sum(B[j][x][c] for j, x in pp) for c in range(3)], len(pp)
gn, nn = fit(range(j0 - fade - int(5 * ppd), j0 - fade))
gs, ns = fit(range(j1 + fade + 1, j1 + fade + 1 + int(5 * ppd)))
both = [None] * (nn + ns)
gain_at = lambda j: [gn[c] + (gs[c] - gn[c]) * min(1, max(0, (j - j0) / (j1 - j0))) for c in range(3)]
gain = gn + gs
src = {'2026a': 0, '2024a': 0, 'blend': 0}
outrows = []
for j in range(H):
    if j0 <= j <= j1:
        w = 1.0
    elif j0 - fade <= j < j0:
        w = (j - (j0 - fade)) / fade
    elif j1 < j <= j1 + fade:
        w = ((j1 + fade) - j) / fade
    else:
        w = 0.0
    if w == 0.0:
        outrows.append(A[j]); src['2026a'] += W; continue
    r = []
    for x in range(W):
        g_ = gain_at(j)
        pb = [min(255, B[j][x][c] * g_[c]) for c in range(3)]
        r.append(tuple(int(round(w * pb[c] + (1 - w) * A[j][x][c])) for c in range(3)))
    outrows.append(r)
    src['2024a' if w == 1.0 else 'blend'] += W
rb = ((W * 3) + 3) // 4 * 4
buf = bytearray(rb * H)
for j, r in enumerate(outrows):
    base = (H - 1 - j) * rb
    for x, (R, G, Bc) in enumerate(r):
        buf[base + 3 * x:base + 3 * x + 3] = bytes((Bc, G, R))
open(f'{out}/saturn_comp.bmp', 'wb').write(b'BM' + struct.pack('<IHHI', 54 + len(buf), 0, 0, 54) + struct.pack('<IiiHHIIiiII', 40, W, H, 1, 24, 0, len(buf), 2835, 2835, 0, 0) + buf)
lat = lambda j: round(90 - j / ppd, 2)
info = {'body': 'Saturn', 'width': W, 'height': H, 'base': 'OPAL 2026a (14 Sep 2026)', 'band_from': 'OPAL 2024a (22 Aug 2024)',
        'band_rows': [j0, j1], 'band_lat': [lat(j0), lat(j1 + 1)], 'fade_rows_each_side': fade, 'gains_rgb_north_then_south': [round(g, 4) for g in gain], 'gain_pixels': len(both),
        'pixels': src, 'joins_lat': [lat(j0 - fade / 2), lat(j1 + 1 + fade / 2)],
        'note': 'north cap (no data in 2026a north of 73.2 N) left to the build fill, as decided (amendment 1)'}
json.dump(info, open(f'{srcdir}/saturn.json', 'w'), indent=2)
print(json.dumps(info))

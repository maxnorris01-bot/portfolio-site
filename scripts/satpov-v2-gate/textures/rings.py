"""SatPOV v2 PR 5c: Saturn's ring texture (docs/satpov-v2-pr5c-rules.md).

    python3 -I scripts/satpov-v2-gate/textures/rings.py <PIA11142.bmp> <RSS_2005_123_X43_E_TAU_01KM.TAB> <out.png> <sources dir>

Colour: PIA11142 (Cassini ISS, 26 Nov 2008), a `sips -s format bmp` conversion of the TIFF. The median over rows 740 to 860 (the arcs'
apex) per column; pixel x maps to radius by the projective map r = (p x + q) / (s x + 1), calibrated on the C inner, B outer and A outer
edges (NSSDCA fact sheet radii) and checked on the A inner edge (Cassini Division) and the Encke gap.
Alpha: PDS CORSS_8001 Rev 7 egress X band normal optical depth (radius = col 1 + col 2 + col 3; tau clamped to [0, col 9]); each sample
stores alpha_n = 1 - mean(exp(-tau)) over its bin. The shader applies alpha = 1 - (1 - alpha_n)^(1/mu).
Output: a 4096 x 1 RGBA PNG over r0 = 72,800 to r1 = 141,000 km, and <sources dir>/saturn-rings.json (calibration and checks).
"""
import json, struct, sys, zlib

pia_fn, tau_fn, out_fn, srcdir = sys.argv[1:5]
R0, R1, N = 72800.0, 141000.0, 4096
AGENCY = {'C inner': 74658, 'B outer': 117507, 'A inner (Cassini Division)': 122340, 'Encke gap': 133410, 'A outer': 136780}

# ---- PIA11142: per-column median colour over the apex rows
b = open(pia_fn, 'rb').read()
off = struct.unpack_from('<I', b, 10)[0]
W, H = struct.unpack_from('<ii', b, 18)
bp = struct.unpack_from('<H', b, 28)[0] // 8
up = H > 0
H = abs(H)
rb = ((W * bp) + 3) // 4 * 4
rows = range(740, 861)
cols = []
for x in range(W):
    rs, gs, bs = [], [], []
    for y in rows:
        o = off + ((H - 1 - y) if up else y) * rb + x * bp
        bs.append(b[o]); gs.append(b[o + 1]); rs.append(b[o + 2])
    m = len(rs) // 2
    cols.append((sorted(rs)[m], sorted(gs)[m], sorted(bs)[m]))
luma = [0.2126 * r + 0.7152 * g + 0.0722 * bb for r, g, bb in cols]


def smooth(a, k):
    c = [0.0]
    for v in a: c.append(c[-1] + v)
    n = len(a)
    return [(c[min(n, i + k + 1)] - c[max(0, i - k)]) / (min(n, i + k + 1) - max(0, i - k)) for i in range(n)]


sl = smooth(luma, 3)
grad = lambda a, i, h=4: a[min(len(a) - 1, i + h)] - a[max(0, i - h)]
px = {
    'C inner': max(range(300, 1300), key=lambda i: grad(sl, i)),
    'B outer': max(range(7600, 8500), key=lambda i: -grad(sl, i)),
    'A inner (Cassini Division)': max(range(8600, 9200), key=lambda i: grad(sl, i)),
    'Encke gap': min(range(10300, 10900), key=lambda i: sl[i]),
    'A outer': max(range(10800, 11500), key=lambda i: -grad(sl, i)),
}
# projective fit through the three calibration landmarks: p x + q - r s x = r
cal = ['C inner', 'B outer', 'A outer']
M = [[px[k], 1.0, -AGENCY[k] * px[k], float(AGENCY[k])] for k in cal]
for i in range(3):
    piv = max(range(i, 3), key=lambda r: abs(M[r][i])); M[i], M[piv] = M[piv], M[i]
    for r in range(3):
        if r != i:
            f = M[r][i] / M[i][i]
            M[r] = [M[r][c] - f * M[i][c] for c in range(4)]
p, q, s = (M[i][3] / M[i][i] for i in range(3))
r_of = lambda x: (p * x + q) / (s * x + 1)
x_of = lambda r: (r - q) / (p - r * s)
checks = {k: {'px': px[k], 'mapped_km': round(r_of(px[k])), 'agency_km': AGENCY[k], 'error_km': round(r_of(px[k]) - AGENCY[k]), 'role': 'calibration' if k in cal else 'check'} for k in AGENCY}
data = [i for i, v in enumerate(luma) if v > 3]
x_lo, x_hi = data[0], data[-1]

# ---- optical depth
bins_T = [[0.0, 0] for _ in range(N)]
for line in open(tau_fn):
    f = line.split(',')
    if len(f) < 9: continue
    r = float(f[0]) + float(f[1]) + float(f[2])
    tau = min(max(float(f[6]), 0.0), float(f[8]))
    i = int((r - R0) / (R1 - R0) * N)
    if 0 <= i < N:
        bins_T[i][0] += 2.718281828459045 ** (-tau); bins_T[i][1] += 1
missing = sum(1 for t in bins_T if t[1] == 0)
assert missing == 0, f'{missing} radius bins without optical depth'
alpha = [1 - t[0] / t[1] for t in bins_T]

# ---- the strip
pix = bytearray()
for i in range(N):
    ra, rb_ = R0 + i * (R1 - R0) / N, R0 + (i + 1) * (R1 - R0) / N
    xa, xb = sorted((x_of(ra), x_of(rb_)))
    xa, xb = int(max(x_lo, min(x_hi, xa))), int(max(x_lo, min(x_hi, xb)))
    seg = cols[xa:xb + 1]
    c = [round(sum(v[k] for v in seg) / len(seg)) for k in range(3)]
    pix += bytes(c + [max(0, min(255, round(alpha[i] * 255)))])


def chunk(t, d):
    return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)


png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', N, 1, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(b'\x00' + bytes(pix), 9)) + chunk(b'IEND', b'')
open(out_fn, 'wb').write(png)
info = {'file': out_fn.split('/')[-1], 'samples': N, 'r0_km': R0, 'r1_km': R1, 'bytes': len(png), 'pia11142_rows': [740, 860], 'pia11142_data_x': [x_lo, x_hi],
        'projective_map': {'p': p, 'q': q, 's': s}, 'landmarks': checks, 'tolerance_km': 621,
        'optical_depth': 'CORSS_8001 Rev007E X43 TAU 01KM, radius = col1+col2+col3, tau clamped to col9', 'alpha_n': 'alpha_n = 1 - mean(exp(-tau)) per bin'}
json.dump(info, open(f'{srcdir}/saturn-rings.json', 'w'), indent=2)
print(json.dumps({k: v for k, v in info.items() if k in ('bytes', 'landmarks', 'pia11142_data_x')}))

"""SatPOV v2 PR 5d gate (amendment 6, E13): no stripes or blotches in a planet's filled or estimated region.

    python3 -I scripts/satpov-v2-gate/textures/e13.py <shipped texture .jpg> <opal input .bmp> <first region row> <last region row> <scratch dir>

The region = the given rows (the estimate or old fill) plus 6 rows (3 deg) of real data beyond it on the equator side (the join).
Reference = pixels with |lat| <= 30 that are real in the OPAL input (luma >= 10) and outside the region.
(a) largest colour difference (max channel) between vertical neighbours; (b) largest colour difference from the row's per-channel median.
Measured on the shipped JPEG (decoded by sips). Exit 0 when both measured maxima <= the references.
"""
import json, os, struct, subprocess, sys

tex, opal_fn, r0, r1, d = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
subprocess.run(['sips', '-s', 'format', 'bmp', tex, '--out', f'{d}/e13.bmp'], check=True, capture_output=True)


def load(fn):
    b = open(fn, 'rb').read(); off = struct.unpack_from('<I', b, 10)[0]; W, H = struct.unpack_from('<ii', b, 18); bp = struct.unpack_from('<H', b, 28)[0] // 8
    up = H > 0; H = abs(H); rb = ((W * bp) + 3) // 4 * 4
    return W, H, (lambda x, j: (lambda o: (b[o + 2], b[o + 1], b[o]))(off + ((H - 1 - j) if up else j) * rb + x * bp))


W, H, T = load(f'{d}/e13.bmp'); W2, H2, O = load(opal_fn)
assert (W, H) == (W2, H2)
luma = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
cd = lambda a, c: max(abs(a[k] - c[k]) for k in range(3))
lat = lambda j: 90 - j * 0.5
north = r0 == 0
reg = set(range(r0, r1 + 1)) | (set(range(r1 + 1, r1 + 7)) if north else set(range(r0 - 6, r0)))
refpix = lambda x, j: abs(lat(j)) <= 30 and j not in reg and luma(O(x, j)) >= 10
med = {}
for j in range(H):
    r = [T(x, j) for x in range(W)]
    med[j] = tuple(sorted(c[k] for c in r)[W // 2] for k in range(3))
ref_a = max(cd(T(x, j), T(x, j + 1)) for j in range(H - 1) for x in range(W) if refpix(x, j) and refpix(x, j + 1))
refrow = {}
for j in range(H):
    r = [T(x, j) for x in range(W) if refpix(x, j)]
    if r: refrow[j] = tuple(sorted(c[k] for c in r)[len(r) // 2] for k in range(3))
ref_b = max(cd(T(x, j), refrow[j]) for j in refrow for x in range(W) if refpix(x, j))
rows = sorted(reg)
meas_a = max(cd(T(x, j), T(x, j + 1)) for j in rows if j + 1 < H and (j + 1 in reg or j in reg) for x in range(W))
meas_b = max(cd(T(x, j), med[j]) for j in rows for x in range(W))
res = {'texture': os.path.basename(tex), 'region_rows': [min(rows), max(rows)], 'ref_a_row_to_row': ref_a, 'measured_a': meas_a, 'ref_b_from_row_median': ref_b, 'measured_b': meas_b,
       'pass': meas_a <= ref_a and meas_b <= ref_b}
print(json.dumps(res))
sys.exit(0 if res['pass'] else 1)

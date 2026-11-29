"""SatPOV v2 PR 5d gate (E5, the reference rule): join colour difference vs the natural band-to-band variation of untouched OPAL.

    python3 -I scripts/satpov-v2-gate/textures/e5.py <shipped texture .jpg> <opal input .bmp> <mask .json> <scratch dir>

Bands of 6 rows (3 deg): the real band next to the blend and the estimate's band just beyond the blend; mean RGB over all columns; the
difference is the max channel. Reference: the largest such difference between neighbouring 6-row bands over |lat| <= 30 rows outside the
mask, on the same texture. Exit 0 when the join difference <= the reference.
"""
import importlib.util, json, os, subprocess, sys
_s = importlib.util.spec_from_file_location('e13lib', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'e13lib.py')); L = importlib.util.module_from_spec(_s); _s.loader.exec_module(L)
tex, opal_fn, mask_fn, d = sys.argv[1:5]
subprocess.run(['sips', '-s', 'format', 'bmp', tex, '--out', f'{d}/e5.bmp'], check=True, capture_output=True)
W, H, R = L.load(f'{d}/e5.bmp'); mk = json.load(open(mask_fn)); r0, r1 = mk['estimated_rows']; b0, b1 = mk['blend_rows']
band = lambda rows: [sum(R[j][x][k] for j in rows for x in range(W)) / (len(rows) * W) for k in range(3)]
if r0 == 0: real, est = range(r1 + 1, r1 + 7), range(b0 - 6, b0)
else: real, est = range(r0 - 6, r0), range(b1 + 1, b1 + 7)
a, b = band(real), band(est); jd = max(abs(a[k] - b[k]) for k in range(3))
RR = range(int(sys.argv[sys.argv.index('--ref-rows') + 1]), int(sys.argv[sys.argv.index('--ref-rows') + 2]) + 1) if '--ref-rows' in sys.argv else None  # amendment 9
rows = list(RR) if RR is not None else [j for j in range(H) if abs(L.LAT(j)) <= 30 and not (r0 <= j <= r1)]
bands = [band(rows[i:i + 6]) for i in range(0, len(rows) - 5, 6)]
ref = max(max(abs(bands[i][k] - bands[i + 1][k]) for k in range(3)) for i in range(len(bands) - 1))
res = {'texture': os.path.basename(tex), 'real_band_rgb': [round(v, 1) for v in a], 'estimate_band_rgb': [round(v, 1) for v in b], 'join_diff': round(jd, 2), 'reference': round(ref, 2), 'pass': jd <= ref}
print(json.dumps(res)); sys.exit(0 if res['pass'] else 1)

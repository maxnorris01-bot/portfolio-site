"""SatPOV v2 PR 5h (K5): block and seam check for a filled or composited region of an equirectangular texture.

    <python with numpy> -I scripts/satpov-v2-gate/textures/blockcheck.py <texture .bmp|.jpg> <region rows a:b> <reference rows c:d>

step = the largest channel difference between the 4-pixel means on the two sides of a column boundary (longitude wraps).
T = the 99th percentile of the step over the reference rows (real imagery).
- Vertical edges (blocks, wedges at a pole): for each column boundary, the longest run of consecutive rows with a horizontal step above T.
  Measured: the longest run in the region. Reference: the longest run in the reference rows.
- Horizontal seams: the largest max-channel jump between neighbouring row means. Measured over the region (and its edge rows);
  reference: the same over the reference rows.
PASS when both measured values are at most their references. JPEGs are decoded with sips first.
Control (must FAIL): PR 5g's Neptune amendment 2 build (vertical blocks in its estimate).
"""
import json, os, struct, subprocess, sys, tempfile
import numpy as np

fn, reg, ref = sys.argv[1:4]
if not fn.lower().endswith('.bmp'):
    tmp = os.path.join(tempfile.mkdtemp(), 'b.bmp'); subprocess.run(['sips', '-s', 'format', 'bmp', fn, '--out', tmp], check=True, capture_output=True); src = tmp
else:
    src = fn
b = open(src, 'rb').read(); off = struct.unpack_from('<I', b, 10)[0]; W, H = struct.unpack_from('<ii', b, 18); bp = struct.unpack_from('<H', b, 28)[0] // 8
up = H > 0; H = abs(H); rb = ((W * bp) + 3) // 4 * 4
img = np.frombuffer(b, np.uint8, count=rb * H, offset=off).reshape(H, rb)[:, :W * bp].reshape(H, W, bp)[:, :, :3][:, :, ::-1].astype(float)
if up: img = img[::-1]
a0, a1 = map(int, reg.split(':')); r0, r1 = map(int, ref.split(':'))
K = 4  # compare 4-pixel means on each side of the boundary between columns x and x+1 (block edges are broad, low-contrast steps)
left = sum(np.roll(img, i, axis=1) for i in range(K)) / K; right = sum(np.roll(img, -1 - i, axis=1) for i in range(K)) / K
step = np.abs(left - right).max(-1)
T = float(np.percentile(step[r0:r1 + 1], 99))


def longest_run(rows):
    best = 0; run = np.zeros(W, int)
    for j in rows:
        run = np.where(step[j] > T, run + 1, 0); best = max(best, int(run.max()))
    return best


def seam(rows):
    m = img[rows].mean(1); return float(np.abs(np.diff(m, axis=0)).max()) if len(rows) > 1 else 0.0


lo, hi = max(0, a0 - 1), min(H - 1, a1 + 1)
res = {'texture': os.path.basename(fn), 'region_rows': [a0, a1], 'reference_rows': [r0, r1], 'T_step': round(T, 1),
       'vertical_run_rows': longest_run(range(a0, a1 + 1)), 'reference_vertical_run_rows': longest_run(range(r0, r1 + 1)),
       'seam': round(seam(list(range(lo, hi + 1))), 2), 'reference_seam': round(seam(list(range(r0, r1 + 1))), 2)}
res['pass'] = res['vertical_run_rows'] <= res['reference_vertical_run_rows'] and res['seam'] <= res['reference_seam']
print(json.dumps(res)); sys.exit(0 if res['pass'] else 1)

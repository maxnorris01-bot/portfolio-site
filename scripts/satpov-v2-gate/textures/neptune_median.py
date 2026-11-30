"""SatPOV v2 PR 5h (Max's decision 3): Neptune 30 to 47.5 N as the per-pixel median of 12 OPAL cycles (2015a to 2026a).

    <python with numpy> -I scripts/satpov-v2-gate/textures/neptune_median.py <neptune_est.bmp (shipped input)> <out .bmp> <sources dir> <cycle .bmp> [...]

All OPAL Neptune colour maps (f467m-f547m-f657n, CC BY 4.0) share the texture's 721 x 361 grid (row 0 = 90 N, column 0 = 0 E).
- Each cycle's channels are scaled to the shipped 2026a input over the clean band 0 to 25 N (rows 130 to 180) where both are real.
- A cycle pixel is real when its luma >= 10.
- Rows 85 to 119 (47.5 to 30.5 N): the per-pixel median over the cycles real there, used where at least 3 are; transient limb artefacts
  (bright or dark in one or two cycles) drop out. Rows 117 to 122 blend from the median into 2026a (3 deg).
- Rows north of 47.5 N are left to the K3 fill (smartfill.py); pixels in 47.5 to 30.5 N with fewer than 3 real cycles are reported.
Writes <out .bmp> and <sources>/neptune-median.json.
"""
import importlib.util, json, os, struct, sys
import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
s = importlib.util.spec_from_file_location('bmpio', os.path.join(here, 'bmpio.py')); bmpio = importlib.util.module_from_spec(s); s.loader.exec_module(bmpio)
base_fn, outp, srcdir, *cyc = sys.argv[1:]
LUMA = np.array([0.2126, 0.7152, 0.0722])


def load(fn):
    b = open(fn, 'rb').read(); off = struct.unpack_from('<I', b, 10)[0]; W, H = struct.unpack_from('<ii', b, 18); bp = struct.unpack_from('<H', b, 28)[0] // 8
    up = H > 0; H = abs(H); rb = ((W * bp) + 3) // 4 * 4
    a = np.frombuffer(b, np.uint8, count=rb * H, offset=off).reshape(H, rb)[:, :W * bp].reshape(H, W, bp)[:, :, :3][:, :, ::-1].astype(float)
    return a[::-1] if up else a


base = load(base_fn); H, W, _ = base.shape
stack, names, gains = [], [], {}
for fn in cyc:
    a = load(fn); assert a.shape == base.shape, (fn, a.shape)
    real = (a @ LUMA) >= 10; band = real[130:181] & ((base[130:181] @ LUMA) >= 10)
    g = base[130:181][band].mean(0) / a[130:181][band].mean(0)
    nm = os.path.basename(fn).split('neptune-')[1][:5]; names.append(nm); gains[nm] = [round(float(v), 4) for v in g]
    stack.append(np.where(real[..., None], a * g, np.nan))
S = np.stack(stack)  # cycles x H x W x 3
n_real = np.isfinite(S[..., 0]).sum(0)
med = np.nanmedian(S, axis=0)
comp = base.copy()
rows = range(85, 123)
low = np.zeros((H, W), bool)
for j in rows:
    ok = n_real[j] >= 3
    if j < 117:
        comp[j, ok] = med[j, ok]; low[j] = ~ok
    else:
        t = (j - 116) / 7; comp[j, ok] = (1 - t) * med[j, ok] + t * base[j, ok]
out8 = np.clip(np.round(comp), 0, 255).astype(np.uint8)
bmpio.write_bmp(outp, W, H, lambda x, j: tuple(int(v) for v in out8[j, x]))
info = {'cycles': names, 'gains_to_2026a': gains, 'rows_median': [85, 116], 'blend_rows': [117, 122],
        'real_cycles_per_row_min_median_max': {int(j): [int(n_real[j].min()), float(np.median(n_real[j])), int(n_real[j].max())] for j in range(80, 124, 4)},
        'pixels_with_fewer_than_3_cycles_in_47.5_to_30.5N': int(low[85:117].sum())}
json.dump(info, open(f'{srcdir}/neptune-median.json', 'w'), indent=2)
print(json.dumps({k: v for k, v in info.items() if k != 'gains_to_2026a'}))

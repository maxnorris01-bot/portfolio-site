"""SatPOV v2 PR 5d (E6): Neptune's north from 57 N as a labelled estimate, "estimated, not imaged" (docs/satpov-v2-pr5d-rules.md).

    python3 -I scripts/satpov-v2-gate/textures/neptune.py <neptune_opal_2026a.bmp> <out dir> <sources dir>

The OPAL 2026a map (721 x 361, 0.5 deg per pixel, top row 90 N) is kept south of 57 N. North of 60 N every pixel is ONE flat colour, the
mean of the real pixels (luma >= 10) of the band 52 to 57 N: no structure along longitude, no invented features. From 57 to 60 N each
column blends linearly from its own real 57 N value to that mean. Writes neptune_est.bmp (padded rows) and
<sources dir>/neptune-estimate-mask.json (the estimated rows and their pixel count) and neptune.json (counts and the colour used).
"""
import importlib.util, json, os, struct, sys

_spec = importlib.util.spec_from_file_location('bmpio', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bmpio.py'))
bmpio = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(bmpio)
src, out, srcdir = sys.argv[1:4]
b = open(src, 'rb').read(); off = struct.unpack_from('<I', b, 10)[0]; W, H = struct.unpack_from('<ii', b, 18); bp = struct.unpack_from('<H', b, 28)[0] // 8
up = H > 0; H = abs(H); rb = ((W * bp) + 3) // 4 * 4
assert (W, H) == (721, 361), (W, H)
px = lambda x, j: (lambda o: (b[o + 2], b[o + 1], b[o]))(off + ((H - 1 - j) if up else j) * rb + x * bp)
luma = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
row = lambda lat: int(round((90 - lat) * 2))
j57, j60, j52 = row(57), row(60), row(52)
band = [px(x, j) for j in range(j57, j52 + 1) for x in range(W) if luma(px(x, j)) >= 10]
mean = tuple(sum(c[k] for c in band) / len(band) for k in range(3))
base57 = [px(x, j57) for x in range(W)]
real57_dark = sum(1 for c in base57 if luma(c) < 10)


def pix(x, j):
    if j < j60:
        return tuple(int(round(v)) for v in mean)
    if j < j57:
        w = (j57 - j) / (j57 - j60)  # 0 at 57 N, 1 at 60 N
        return tuple(int(round((1 - w) * base57[x][k] + w * mean[k])) for k in range(3))
    return px(x, j)


bmpio.write_bmp(f'{out}/neptune_est.bmp', W, H, pix)
dark_south = sum(1 for j in range(j57, H) for x in range(W) if luma(px(x, j)) < 10)
mask = {'body': 'Neptune', 'width': W, 'height': H, 'convention': 'row 0 = 90 N, 0.5 deg per row; whole rows', 'estimated_rows': [0, j57 - 1],
        'estimated_lat': [90.0, 90 - (j57 - 1) * 0.5], 'flat_rows': [0, j60 - 1], 'blend_rows': [j60, j57 - 1], 'pixels': j57 * W,
        'label': 'estimated, not imaged'}
json.dump(mask, open(f'{srcdir}/neptune-estimate-mask.json', 'w'), indent=2)
info = {'body': 'Neptune', 'source_band_lat': [52, 57], 'band_pixels': len(band), 'mean_rgb': [round(v, 2) for v in mean],
        'row57_dark_pixels': real57_dark, 'dark_pixels_south_of_57N_in_OPAL': dark_south, 'estimated_pixels': j57 * W, 'estimated_pct': round(100 * j57 / H, 2)}
json.dump(info, open(f'{srcdir}/neptune.json', 'w'), indent=2)
print(json.dumps(info))

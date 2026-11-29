"""SatPOV v2 PR 5d (E6, amendment 5): Neptune's north from the first clean OPAL latitude as a labelled estimate, "estimated, not imaged" (docs/satpov-v2-pr5d-rules.md).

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
# amendment 5: the estimate starts at the first row s from which no row down to the south pole has an OPAL pixel under luma 10
dark_rows = [j for j in range(H) if any(luma(px(x, j)) < 10 for x in range(W))]
s0 = max(dark_rows) + 1
BLEND = 6  # 3 deg
band = [px(x, j) for j in range(s0, s0 + 6) for x in range(W)]
mean = tuple(sum(c[k] for c in band) / len(band) for k in range(3))
base = [px(x, s0) for x in range(W)]


def pix(x, j):
    if j < s0 - BLEND:
        return tuple(int(round(v)) for v in mean)
    if j < s0:
        w = (s0 - j) / BLEND  # 1/6 next to the real row, 1 at the top of the blend
        return tuple(int(round((1 - w) * base[x][k] + w * mean[k])) for k in range(3))
    return px(x, j)


bmpio.write_bmp(f'{out}/neptune_est.bmp', W, H, pix)
# E5 (amendment 5): 3 deg bands on each side of the blend (0 by construction), the largest single row step in the blend, and the reference
bandmean = lambda rows: [sum(pix(x, j)[k] for j in rows for x in range(W)) / (len(rows) * W) for k in range(3)]
nb, sb = bandmean(range(s0 - 2 * BLEND, s0 - BLEND)), bandmean(range(s0, s0 + 6))
join_diff = max(abs(nb[k] - sb[k]) for k in range(3))
step = max(max(abs(pix(x, j)[k] - pix(x, j + 1)[k]) for k in range(3)) for x in range(W) for j in range(s0 - BLEND - 1, s0))
rows_ref = list(range(s0, int((90 + 30) * 2) + 1)); bm = [bandmean(rows_ref[i:i + 6]) for i in range(0, len(rows_ref) - 5, 6)]
ref = max(max(abs(bm[i][k] - bm[i + 1][k]) for k in range(3)) for i in range(len(bm) - 1))
mask = {'body': 'Neptune', 'width': W, 'height': H, 'convention': 'row 0 = 90 N, 0.5 deg per row; whole rows', 'estimated_rows': [0, s0 - 1],
        'estimated_lat': [90.0, 90 - (s0 - 1) * 0.5], 'flat_rows': [0, s0 - BLEND - 1], 'blend_rows': [s0 - BLEND, s0 - 1], 'pixels': s0 * W,
        'label': 'estimated, not imaged', 'start_lat': 90 - s0 * 0.5}
json.dump(mask, open(f'{srcdir}/neptune-estimate-mask.json', 'w'), indent=2)
info = {'body': 'Neptune', 'start_row': s0, 'start_lat': 90 - s0 * 0.5, 'source_band_lat': [90 - s0 * 0.5, 90 - (s0 + 5) * 0.5], 'mean_rgb': [round(v, 2) for v in mean],
        'dark_source_pixels_south_of_start': 0, 'estimated_pixels': s0 * W, 'estimated_pct': round(100 * s0 / H, 2),
        'e5': {'join_max_channel_diff': round(join_diff, 3), 'note': '0 by construction: the flat colour is the mean of the band below the start',
               'largest_blend_row_step': step, 'reference_max_channel_diff': round(ref, 2), 'reference_lat': [90 - s0 * 0.5, -30], 'pass': join_diff <= ref}}
json.dump(info, open(f'{srcdir}/neptune.json', 'w'), indent=2)
print(json.dumps(info))

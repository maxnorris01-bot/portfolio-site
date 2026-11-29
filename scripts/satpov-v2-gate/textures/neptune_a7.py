"""SatPOV v2 PR 5d (amendment 7): Neptune's north estimate from the decoded as-shipped OPAL texture, with e13lib's one outlier definition.

    python3 -I scripts/satpov-v2-gate/textures/neptune_a7.py <opal-as-shipped decoded .bmp> <opal input .bmp> <out dir> <sources dir>

T = e13lib.threshold over |lat| <= 30 (no estimate rows lie there while the start is at or north of 30 N). Pixels between 30 and 47.5 N that
are dark (luma < 10) or outliers are classed by colour: an artefact if their (hue, chroma) bin never occurs among the clean band's
non-outlier real pixels, else cloud-coloured. If cloud-coloured pixels are the majority, the start is one row south of the southernmost
northern row holding a dark or artefact-coloured pixel; else 30 N. Estimate: flat mean of the 3 deg band below the start, 3 deg blend.
Writes neptune_est.bmp, sources/neptune-estimate-mask.json and sources/neptune-estimate.json.
"""
import importlib.util, json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
def mod(n):
    s = importlib.util.spec_from_file_location(n, os.path.join(here, n + '.py')); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
L, bmpio = mod('e13lib'), mod('bmpio')
dec_fn, opal_fn, out, srcdir = sys.argv[1:5]
img = L.load(dec_fn); opal = L.load(opal_fn); W, H, R = img; O = opal[2]
row = lambda lat: int(round((90 - lat) * 2))
T = L.threshold(img, opal, [])
clean = set()
for j in range(H):
    if abs(L.LAT(j)) > 30: continue
    m = L.row_median(R[j])
    for x in range(W):
        if L.luma(O[j][x]) >= 10 and L.cd(R[j][x], m) <= T: clean.add(L.hue_chroma(R[j][x]))
flag = []
for j in range(row(47.5), row(30)):
    m = L.row_median(R[j])
    for x in range(W):
        c = R[j][x]
        if L.luma(c) < 10 or L.cd(c, m) > T:
            flag.append((x, j, 'artefact' if L.luma(c) < 10 or L.hue_chroma(c) not in clean else 'cloud'))
n_art = sum(1 for f in flag if f[2] == 'artefact'); n_cloud = len(flag) - n_art
if n_cloud > n_art:
    bad_rows = []
    for j in range(0, row(0)):
        m = L.row_median(R[j])
        if any(L.luma(c) < 10 or (L.cd(c, m) > T and L.hue_chroma(c) not in clean) for c in R[j]): bad_rows.append(j)
    s0 = max(bad_rows) + 1; rule = 'cloud-coloured majority: start one row south of the southernmost dark or artefact-coloured row'
else:
    s0 = row(30); rule = 'artefact majority: start stays at 30 N'
mean = tuple(sum(R[j][x][k] for j in range(s0, s0 + 6) for x in range(W)) / (6 * W) for k in range(3))
base = R[s0]


def pix(x, j):
    if j < s0 - 6: return tuple(int(round(v)) for v in mean)
    if j < s0:
        t = (s0 - j) / 6; return tuple(int(round((1 - t) * base[x][k] + t * mean[k])) for k in range(3))
    return R[j][x]


bmpio.write_bmp(f'{out}/neptune_est.bmp', W, H, pix)
mask = {'body': 'neptune', 'side': 'N', 'width': W, 'height': H, 'convention': 'row 0 = 90 N, 0.5 deg per row; whole rows', 'estimated_rows': [0, s0 - 1],
        'blend_rows': [s0 - 6, s0 - 1], 'pixels': s0 * W, 'start_lat': L.LAT(s0), 'label': 'estimated, not imaged'}
json.dump(mask, open(f'{srcdir}/neptune-estimate-mask.json', 'w'), indent=2)
info = {'body': 'neptune', 'T': T, 'flagged_30_to_47_5N': len(flag), 'artefact': n_art, 'cloud_coloured': n_cloud, 'rule': rule, 'start_lat': L.LAT(s0),
        'clean_band_lat': [L.LAT(s0), L.LAT(s0 + 5)], 'mean_rgb': [round(v, 2) for v in mean], 'estimated_pixels': s0 * W, 'estimated_pct': round(100 * s0 / H, 2),
        'data': 'decoded as-shipped OPAL texture (build.mjs JPEG, sips decode), 721 x 361'}
json.dump(info, open(f'{srcdir}/neptune-estimate.json', 'w'), indent=2)
print(json.dumps(info))

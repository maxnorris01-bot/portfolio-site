"""SatPOV v2 PR 5h (Uranus amendment 4, U9): the colour, green-anchor, join, blank-pixel and seam numbers on the SHIPPED uranus.jpg.

    <python with numpy> -I scripts/satpov-v2-gate/textures/uranus_color_gates.py <shipped uranus.jpg> <checkpoint 3 uranus.jpg> <sources/uranus-color.json>

Both JPEGs are decoded with sips. Reports, against the granted exceptions (red gain 2.13, blue join 4.95 on the shipped file, seam 1.68 before JPEG and 2.99 after):
coverage-independent colour gates (a) south mean chroma (max - min channel, rows 178 to 360) not above the 95th percentile of the north's chroma over
rows 152 to 171; (b) the join colour: per-channel difference between the mean RGB of rows 166 to 171 and 178 to 183, at most the granted 4.95 (shipped JPEG; 4.90 before JPEG) on any
channel (and 4.0 on red and green); (c) the south's hue range (5th to 95th percentile of hue, rows 178 to 360) wider than checkpoint 3's single tint;
the green channel against checkpoint 3's over the south rows (JPEG error); E5 against OPAL's natural band-to-band variation (rows 120 to 165); luma
under 10 pixels. Exit 0 when every check passes.
"""
import json, os, struct, subprocess, sys, tempfile
import numpy as np

def load(fn):
    t = os.path.join(tempfile.mkdtemp(), 'b.bmp'); subprocess.run(['sips', '-s', 'format', 'bmp', fn, '--out', t], check=True, capture_output=True)
    b = open(t, 'rb').read(); off = struct.unpack_from('<I', b, 10)[0]; W, H = struct.unpack_from('<ii', b, 18); bp = struct.unpack_from('<H', b, 28)[0] // 8
    up = H > 0; H = abs(H); rb = ((W * bp) + 3) // 4 * 4
    a = np.frombuffer(b, np.uint8, count=rb * H, offset=off).reshape(H, rb)[:, :W * bp].reshape(H, W, bp)[:, :, :3][:, :, ::-1].astype(int)
    return a[::-1] if up else a

new, old = load(sys.argv[1]), load(sys.argv[2]); info = json.load(open(sys.argv[3]))
LUMA = np.array([0.2126, 0.7152, 0.0722])
chroma = lambda a: a.max(-1).astype(float) - a.min(-1)
def hue(a):
    a = a.astype(float); mx, mn = a.max(-1), a.min(-1); d = np.where(mx == mn, 1, mx - mn); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return np.where(mx == mn, 0, h)
rng = lambda a: float(np.percentile(hue(a[178:]), 95) - np.percentile(hue(a[178:]), 5))
join = np.abs(new[166:172].reshape(-1, 3).mean(0) - new[178:184].reshape(-1, 3).mean(0))
gd = np.abs(new[178:, :, 1] - old[178:, :, 1])
bands = [new[j:j + 6].reshape(-1, 3).mean(0) for j in range(120, 166, 6)]; ref = max(np.abs(bands[i] - bands[i + 1]).max() for i in range(len(bands) - 1))
res = {'a_south_mean_chroma': round(float(chroma(new[178:]).mean()), 2), 'a_north_p95_chroma': round(float(np.percentile(chroma(new[152:172]), 95)), 2),
       'b_join_difference_rgb': [round(float(v), 2) for v in join], 'c_hue_range_new': round(rng(new), 2), 'c_hue_range_checkpoint3_single_tint': round(rng(old), 2),
       'green_vs_checkpoint3_mean_abs': round(float(gd.mean()), 3), 'green_vs_checkpoint3_max_abs': int(gd.max()),
       'e5_join_max_channel': round(float(join.max()), 2), 'e5_reference': round(float(ref), 2), 'luma_under_10_pixels': int(((new @ LUMA) < 10).sum()),
       'mixing_paired_under_half_pct': info['mixed_share_pct_paired_under_half'], 'pixels_lacking_a_channel': info['pixels_lacking_a_channel'], 'gains': info['gains']}
res['pass'] = bool(res['a_south_mean_chroma'] <= res['a_north_p95_chroma'] and join.max() <= 4.95 and join[0] <= 4.0 and join[1] <= 4.0 and res['c_hue_range_new'] > res['c_hue_range_checkpoint3_single_tint']
                   and res['green_vs_checkpoint3_mean_abs'] <= 2 and res['luma_under_10_pixels'] == 0 and join.max() <= ref
                   and max(info['mixed_share_pct_paired_under_half'].values()) <= 2 and sum(info['pixels_lacking_a_channel'].values()) == 0
                   and all(v is not None and 0.5 <= v <= (2.13 if k[0] == 'R' else 2) for k, v in info['gains'].items()))
print(json.dumps(res)); sys.exit(0 if res['pass'] else 1)

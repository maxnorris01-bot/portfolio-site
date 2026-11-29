"""SatPOV v2 PR 5b: the Moon from the USGS LROC WAC Global Morphology Mosaic 100 m (docs/imagery-credits.md).

    python3 -I scripts/satpov-v2-gate/textures/moon.py <Lunar_LRO_LROC-WAC_Mosaic_global_100m_June2013.tif> <out dir> <landmarks dir> <sources dir>

The source is an uncompressed 8-bit greyscale BigTIFF (109164 x 54582, one row per strip), too large for `sips` (its 4096 output was
67% black), so rows are read directly by strip offset. Writes:
  - <out dir>/moon_area_4096.bmp: 4096 x 2048, each pixel the mean of its 26.65-pixel-wide block over 6 rows spread through the block
  - <landmarks dir>/lm_tycho.png is NOT written here (no PNG encoder); <out dir>/lm_tycho.bmp: 64 x 64 at 0.25 deg per pixel around Tycho
    (43.31 S, 11.32 W), cut from the original file in the agency's convention (longitude -180..180 east, latitude 90 N at the top)
  - <sources dir>/moon.json: the per-pixel source summary (every pixel from LROC WAC) and the count of exactly-zero source pixels
"""
import json, struct, sys

src, out, lmdir, srcdir = sys.argv[1:5]
f = open(src, 'rb')
assert f.read(4) == b'II+\x00', 'expected a little-endian BigTIFF'
W, H = 109164, 54582
f.seek(437048)
offs = struct.unpack('<%dQ' % H, f.read(8 * H))
PPD = W / 360.0


def write_bmp(path, w, h, grey_rows):
    rb = ((w * 3) + 3) // 4 * 4
    buf = bytearray(rb * h)
    for j, r in enumerate(grey_rows):
        base = (h - 1 - j) * rb
        for c, v in enumerate(r):
            buf[base + 3 * c:base + 3 * c + 3] = bytes((v, v, v))
    hdr = b'BM' + struct.pack('<IHHI', 54 + len(buf), 0, 0, 54) + struct.pack('<IiiHHIIiiII', 40, w, h, 1, 24, 0, len(buf), 2835, 2835, 0, 0)
    open(path, 'wb').write(hdr + buf)


def area(x0, y0, x1, y1, ow, oh):
    """Area-sample the source box [x0, x1) x [y0, y1) (pixels) to ow x oh."""
    sx, sy = (x1 - x0) / ow, (y1 - y0) / oh
    edges = [x0 + int(round(c * sx)) for c in range(ow + 1)]
    rows, zeros = [], 0
    for j in range(oh):
        acc = [0.0] * ow
        for k in range(6):
            y = min(H - 1, int(y0 + j * sy + (k + 0.5) * sy / 6))
            f.seek(offs[y])
            r = f.read(W)
            zeros += r[x0:x1].count(0)
            for c in range(ow):
                a, b = edges[c], max(edges[c] + 1, edges[c + 1])
                acc[c] += sum(r[a:b]) / (b - a)
        rows.append([int(v / 6 + 0.5) for v in acc])
    return rows, zeros


rows, zeros = area(0, 0, W, H, 4096, 2048)
# Amendment 3: brightness stretch, one monotonic curve for every pixel: levels 0..209, then gamma 1.4 (the Tycho template stays unstretched)
WHITE, GAMMA = 209, 1.4
curve = [int(round(255 * min(1.0, v / WHITE) ** (1 / GAMMA))) for v in range(256)]
med_before = sorted(v for r in rows for v in r[::4])[len(rows) * 1024 // 2]
rows = [[curve[v] for v in r] for r in rows]
write_bmp(f'{out}/moon_area_4096.bmp', 4096, 2048, rows)
# Tycho: 43.31 S, -11.32 E; a 16 x 16 degree patch
lon, lat = -11.32, -43.31
cx, cy = (lon + 180) * PPD, (90 - lat) * PPD
half = 8 * PPD
trows, _ = area(int(cx - half), int(cy - half), int(cx + half), int(cy + half), 64, 64)
write_bmp(f'{out}/lm_tycho.bmp', 64, 64, trows)
flat_rows = sum(1 for r in rows if max(r) == min(r))
json.dump({'body': 'Moon', 'width': 4096, 'height': 2048, 'sources': {'LROC WAC global morphology mosaic 100 m (USGS)': 4096 * 2048}, 'filled': 0,
           'exactly_zero_source_pixels_sampled': zeros, 'constant_rows': flat_rows,
           'stretch': {'curve': 'out = round(255 * min(1, in / 209) ** (1 / 1.4))', 'white': WHITE, 'gamma': GAMMA, 'median_before_sampled': med_before}}, open(f'{srcdir}/moon.json', 'w'), indent=2)
print('moon: 4096x2048 written; exactly-zero source pixels in sampled rows', zeros, '; constant output rows', flat_rows)

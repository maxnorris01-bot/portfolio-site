"""SatPOV v2 PR 5d (amendment 7): the ONE colour-outlier function and threshold used by both the estimate builder and the E13 check."""
import struct

LAT = lambda j: 90 - j * 0.5
luma = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
cd = lambda a, c: max(abs(a[k] - c[k]) for k in range(3))


def load(fn):
    b = open(fn, 'rb').read(); off = struct.unpack_from('<I', b, 10)[0]; W, H = struct.unpack_from('<ii', b, 18); bp = struct.unpack_from('<H', b, 28)[0] // 8
    up = H > 0; H = abs(H); rb = ((W * bp) + 3) // 4 * 4
    rows = []
    for j in range(H):
        o = off + ((H - 1 - j) if up else j) * rb
        rows.append([(b[o + x * bp + 2], b[o + x * bp + 1], b[o + x * bp]) for x in range(W)])
    return W, H, rows


def row_median(row):
    n = len(row)
    return tuple(sorted(c[k] for c in row)[n // 2] for k in range(3))


def threshold(img, opal, est_rows, ref_rows=None):
    """T: the largest colour difference from the row median over |lat| <= 30 rows outside est_rows, pixels real in the OPAL input."""
    W, H, R = img; _, _, O = opal; est = set(est_rows); T = 0
    for j in range(H):
        if (j not in ref_rows if ref_rows is not None else abs(LAT(j)) > 30) or j in est: continue  # amendment 8: an explicit clean band
        m = row_median(R[j])
        for x in range(W):
            if luma(O[j][x]) >= 10: T = max(T, cd(R[j][x], m))
    return T


def outliers(img, rows, T):
    """Pixels (x, j) in rows whose colour difference from their row median exceeds T."""
    W, H, R = img; out = []
    for j in rows:
        m = row_median(R[j])
        out += [(x, j, cd(R[j][x], m)) for x in range(W) if cd(R[j][x], m) > T]
    return out


def hue_chroma(c):
    r, g, b = c; mx, mn = max(c), min(c); ch = mx - mn
    if ch == 0: return 0, 0
    if mx == r: h = ((g - b) / ch) % 6
    elif mx == g: h = (b - r) / ch + 2
    else: h = (r - g) / ch + 4
    return int(h * 60) // 10, ch // 10

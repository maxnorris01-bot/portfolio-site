"""SatPOV v2 PR 5f: Saturn's north cap from Hubble OPAL 2018a (CC BY 4.0), anchored to the 2026a map at the join.

    python3 -I scripts/satpov-v2-gate/textures/saturn_north.py <saturn_comp.bmp> <s2018.bmp> <out dir> <sources dir>

saturn_comp.bmp is PR 5b's composite (2026a with the 2024a band; its north cap is the no-data region the build used to fill). The cap rows
are those where the composite has any pixel under luma 10, from row 0 down (row 97, 70.6 N, measured at checkpoint 1). The 3 deg band just
south of the cap (15 rows at 5 px per degree) is real 2026a: OPAL 2018a is scaled per channel so its mean over that band equals 2026a's
(the anchor); the cap takes scaled 2018a; the band blends linearly from scaled 2018a (north) to 2026a (south). Writes saturn_north.bmp
(rows padded, bmpio), sources/saturn-mask.json and sources/saturn-north.json.
"""
import importlib.util, json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
def mod(n):
    s = importlib.util.spec_from_file_location(n, os.path.join(here, n + '.py')); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
L, bmpio = mod('e13lib'), mod('bmpio')
comp_fn, n18_fn, out, srcdir = sys.argv[1:5]
W, H, C = L.load(comp_fn); W2, H2, N = L.load(n18_fn)
assert (W, H) == (W2, H2) == (1800, 900)
cap_end = max(j for j in range(0, H // 2) if any(L.luma(C[j][x]) < 10 for x in range(W)))
B0, B1 = cap_end + 1, cap_end + 15  # the 3 deg anchor and blend band
assert all(L.luma(C[j][x]) >= 10 for j in range(B0, B1 + 1) for x in range(W)), 'anchor band not real in 2026a'
assert all(L.luma(N[j][x]) >= 10 for j in range(0, B1 + 1) for x in range(W)), '2018a not real over the cap and band'
gain = [sum(C[j][x][k] for j in range(B0, B1 + 1) for x in range(W)) / sum(N[j][x][k] for j in range(B0, B1 + 1) for x in range(W)) for k in range(3)]
sc = lambda x, j: tuple(max(0, min(255, int(round(N[j][x][k] * gain[k])))) for k in range(3))


def pix(x, j):
    if j <= cap_end: return sc(x, j)
    if j <= B1:
        t = (j - cap_end) / (B1 - cap_end + 1); a = sc(x, j)
        return tuple(int(round((1 - t) * a[k] + t * C[j][x][k])) for k in range(3))
    return C[j][x]


bmpio.write_bmp(f'{out}/saturn_north.bmp', W, H, pix)
lat = lambda j: 90 - j / 5
capvals = [sc(x, j) for j in range(0, cap_end + 1) for x in range(W)]
json.dump({'body': 'saturn', 'width': W, 'height': H, 'convention': 'row 0 = 90 N, 0.2 deg per row; whole rows',
           'zones': [{'class': 'OPAL 2018a (north cap)', 'rows': [0, cap_end]}, {'class': 'blend 2018a to 2026a', 'rows': [B0, B1]},
                     {'class': 'OPAL 2026a with the 2024a band (PR 5b)', 'rows': [B1 + 1, H - 1]}],
           'estimated_rows': [0, cap_end], 'blend_rows': [B0, B1], 'filled_pixels': 0}, open(f'{srcdir}/saturn-mask.json', 'w'), indent=2)
info = {'body': 'saturn', 'cap_rows': [0, cap_end], 'cap_lat': [90.0, lat(cap_end)], 'anchor_band_rows': [B0, B1], 'gains_rgb': [round(g, 4) for g in gain],
        'cap_p99_rgb': [sorted(c[k] for c in capvals)[int(0.99 * len(capvals))] for k in range(3)], 'cap_at_255': sum(1 for c in capvals if 255 in c),
        'cap_pixels': len(capvals), 'source': 'OPAL 2018a (6 Jun 2018, rotation 1)'}
json.dump(info, open(f'{srcdir}/saturn-north.json', 'w'), indent=2)
print(json.dumps(info))

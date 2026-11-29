"""SatPOV v2 PR 5d (amendment 10): Uranus in two zones, real Hubble north of 4.0 N and a flat labelled fill to the south pole.

    python3 -I scripts/satpov-v2-gate/textures/uranus_fill.py <uranus_opal.bmp> <opal-as-shipped decoded .bmp> <out dir> <sources dir>

S (the first row south of the clean band, rows 120 to 170, with an e13lib outlier on the as-shipped texture) is recomputed and must be row
172 (4.0 N). Fill colour: the mean of the OPAL input over rows 164 to 171 (8.0 to 4.5 N); outliers there are counted. Rows S to S + 5 blend
from OPAL row S - 1 to the fill colour (3 deg); rows S + 6 to 360 are flat. No Voyager pixel. Writes uranus_fill.bmp,
sources/uranus-fill-mask.json and sources/uranus-fill.json.
"""
import importlib.util, json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
def mod(n):
    s = importlib.util.spec_from_file_location(n, os.path.join(here, n + '.py')); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
L, bmpio = mod('e13lib'), mod('bmpio')
opal_fn, dec_fn, out, srcdir = sys.argv[1:5]
W, H, O = L.load(opal_fn); dec = L.load(dec_fn)
T = L.threshold(dec, (W, H, O), [], set(range(120, 171)))
S = next(j for j in range(171, H) if L.outliers(dec, [j], T))
FR = list(range(164, 172))
fill = [sum(O[j][x][k] for j in FR for x in range(W)) / (len(FR) * W) for k in range(3)]
fc = tuple(int(round(v)) for v in fill)


def pix(x, j):
    if j < S: return O[j][x]
    if j < S + 6:
        t = (j - S + 1) / 6; return tuple(int(round((1 - t) * O[S - 1][x][k] + t * fill[k])) for k in range(3))
    return fc


bmpio.write_bmp(f'{out}/uranus_fill.bmp', W, H, pix)
lat = lambda j: 90 - j * 0.5
json.dump({'body': 'uranus', 'width': W, 'height': H, 'convention': 'row 0 = 90 N, 0.5 deg per row; whole rows',
           'zones': [{'class': 'real Hubble', 'rows': [0, S - 1]}, {'class': 'fill (filled in, not imaged)', 'rows': [S, H - 1], 'blend_rows': [S, S + 5]}],
           'estimated_rows': [S, H - 1], 'blend_rows': [S, S + 5], 'start_lat': lat(S), 'label': 'filled in, not imaged'}, open(f'{srcdir}/uranus-fill-mask.json', 'w'), indent=2)
info = {'body': 'uranus', 'T_clean_band': T, 'S_row': S, 'S_lat': lat(S), 'fill_rows': [164, 171], 'fill_band_outliers': len(L.outliers(dec, FR, T)), 'fill_rgb': [round(v, 2) for v in fill],
        'fill_pct_of_map': round(100 * (H - S) / H, 2), 'voyager_pixels': 0}
json.dump(info, open(f'{srcdir}/uranus-fill.json', 'w'), indent=2)
print(json.dumps(info))

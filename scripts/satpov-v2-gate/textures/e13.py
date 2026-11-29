"""SatPOV v2 PR 5d gate (E13; amendment 7: the one outlier definition from e13lib, on the shipped texture).

    python3 -I scripts/satpov-v2-gate/textures/e13.py <shipped texture .jpg> <opal input .bmp> <mask .json> <scratch dir>

Region = the mask's estimated rows (including the blend) plus 6 rows (3 deg) of real data on the equator side (the join).
Reference band = rows with |lat| <= 30 outside the mask's rows, pixels real in the OPAL input; T (b) = e13lib.threshold on the shipped
texture; (a) = the largest vertical-neighbour colour difference in the same reference band. Exit 0 when both measured maxima <= references.
"""
import importlib.util, json, os, subprocess, sys
_spec = importlib.util.spec_from_file_location('e13lib', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'e13lib.py'))
L = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(L)
tex, opal_fn, mask_fn, d = sys.argv[1:5]
# amendment 8: --ref-rows a b uses that clean band as the reference instead of |lat| <= 30
RR = set(range(int(sys.argv[sys.argv.index('--ref-rows') + 1]), int(sys.argv[sys.argv.index('--ref-rows') + 2]) + 1)) if '--ref-rows' in sys.argv else None
subprocess.run(['sips', '-s', 'format', 'bmp', tex, '--out', f'{d}/e13.bmp'], check=True, capture_output=True)
img = L.load(f'{d}/e13.bmp'); opal = L.load(opal_fn); W, H, R = img; O = opal[2]
mk = json.load(open(mask_fn)); r0, r1 = mk['estimated_rows']; est = set(range(r0, r1 + 1))
north = r0 == 0
reg = est | (set(range(r1 + 1, r1 + 7)) if north else set(range(r0 - 6, r0)))
refpix = lambda x, j: (j in RR if RR is not None else abs(L.LAT(j)) <= 30) and j not in est and L.luma(O[j][x]) >= 10
T = L.threshold(img, opal, est, RR)
ref_a = max(L.cd(R[j][x], R[j + 1][x]) for j in range(H - 1) for x in range(W) if refpix(x, j) and refpix(x, j + 1))
meas_a = max(L.cd(R[j][x], R[j + 1][x]) for j in sorted(reg) if j + 1 < H for x in range(W))
ob = L.outliers(img, sorted(reg), T)
meas_b = max([L.cd(R[j][x], L.row_median(R[j])) for j in sorted(reg) for x in range(W)])
res = {'texture': os.path.basename(tex), 'region_rows': [min(reg), max(reg)], 'ref_a_row_to_row': ref_a, 'measured_a': meas_a, 'T_b': T, 'measured_b': meas_b,
       'outliers_in_region': len(ob), 'outlier_rows': sorted({j for _, j, _ in ob})[:3] + (['...'] if len({j for _, j, _ in ob}) > 3 else []), 'reference_rows': sorted(RR)[0::len(RR) - 1] if RR else '|lat| <= 30', 'pass': meas_a <= ref_a and meas_b <= T}
print(json.dumps(res))
sys.exit(0 if res['pass'] else 1)

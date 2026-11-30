"""SatPOV v2 PR 5g (H4, 5d-2): Uranus Voyager frames' rotation from the pointing kernel, and its accuracy measured three ways.

    <python with spiceypy and numpy> -I scripts/satpov-v2-gate/textures/uranus_kernel.py <kernels dir> <GEOMED frames dir> <5d navigation .json> <sources dir>

Kernels: Rings node vg2_ura_version1_type1_iss_sedr.bc (pointing, calculation only, never shipped); NAIF vg200051.tsc, vg2_v02.tf,
vg2_issna_v02.ti, vgr2.ura111.bsp, de440s.bsp, pck00011.tpc, naif0012.tls. Frame time: the image ID is the FDS count (partition 3).
Camera: from the index (C2681155 and C2681219 wide angle, the rest narrow angle) (checked: measured disc radius / SPICE angular radius gives each frame's scale).
Positions are relative to the Uranus barycentre (the Voyager SPK has no Uranus-centre segment; the offset is tens of km at 10^6 km).

Per frame:
- sub-observer point from SPICE against the Rings node summary (the 5d navigation file carries the limb fit: centre, radius);
- image axes: u (right) and v (up) against camera x and y; all eight conventions scored by the Sun's projected direction against the
  measured bright side (5d's), the convention used is the one with the smallest residuals (u = +x, v = -y expected);
- kernel twist: the rotation from the north-up sky frame (ue = Z x O, vn = projected Z) to the image;
- accuracy 1, boresight: the kernel-predicted disc centre (optical axis at pixel 500, 500; each camera's measured scale) against the limb
  fit centre, in pixels;
- accuracy 2, 5d's measured rotation (bright side, with its 3 to 4 degree filter bias): the difference;
- accuracy 3, pole check (5d E4, made usable): the rotation that makes the Minnaert-corrected brightness (OPAL's k: green 0.80, blue 0.85)
  most uniform along 1-degree latitude rings south of 45 S (emission and incidence under 70), searched -20 to +20 degrees from the kernel;
  the pole that rotation implies, mapped with the kernel rotation, must land at 89 S or further south (5d's 1 degree rule). The control:
  kernel + 30 degrees must score worse than the best fit and its pole must fail.
Writes <sources dir>/uranus-kernel.json.
"""
import glob, json, math, sys
import numpy as np
np.seterr(all='ignore')  # macOS Accelerate matmul raises spurious warnings on finite inputs
import spiceypy as sp

kdir, fdir, navf, srcdir = sys.argv[1:5]
for f in sorted(glob.glob(kdir + '/*')): sp.furnsh(f)
nav = json.load(open(navf))['navigation']
summ_cols = None
D = math.pi / 180
FRAMES = {'C2681155': 0.80, 'C2681219': 0.85, 'C2654725': 0.80, 'C2654707': 0.85, 'C2651855': 0.80, 'C2651837': 0.85}  # Minnaert k by filter (green, blue)
Z = np.array([0, 0, 1.0])
# from VGISS_7999_index.tab's INSTRUMENT_NAME column (and checked by each frame's measured scale)
CAMERA = {'C2681155': 'VG2_ISSWA', 'C2681219': 'VG2_ISSWA', 'C2654725': 'VG2_ISSNA', 'C2654707': 'VG2_ISSNA', 'C2651855': 'VG2_ISSNA', 'C2651837': 'VG2_ISSNA'}
out = {'kernels': sorted(f.split('/')[-1] for f in glob.glob(kdir + '/*')), 'frames': {}}
geo = {}
for pid, k in FRAMES.items():
    cam = CAMERA[pid]
    et = sp.scs2e(-32, f'3/{pid[1:6]}:{pid[6:8]}:001')
    cmat, clk = sp.ckgp(-32100, sp.sce2c(-32, et), sp.sctiks(-32, '0:01:001') - sp.sctiks(-32, '0:00:001'), 'J2000')
    Mcam = np.array(sp.mxm(sp.pxform('VG2_SCAN_PLATFORM', cam, et), cmat))
    t, lt = sp.spkpos('URANUS BARYCENTER', et, 'J2000', 'LT+S', 'VOYAGER 2'); t = np.array(t)
    Mb = np.array(sp.pxform('J2000', 'IAU_URANUS', et - lt))
    O = Mb @ (-t); O /= np.linalg.norm(O)
    Sv = Mb @ np.array(sp.spkpos('SUN', et - lt, 'J2000', 'NONE', 'URANUS BARYCENTER')[0]); Sv /= np.linalg.norm(Sv)
    _, olon, olat = sp.reclat(list(O))
    ue = np.cross(Z, O); ue /= np.linalg.norm(ue); vn = Z - Z.dot(O) * O; vn /= np.linalg.norm(vn)
    Mbc = Mcam @ Mb.T  # body -> camera
    tn = Mcam @ t; tn /= np.linalg.norm(tn)
    def cam_xy(v, Mbc=Mbc, tn=tn):  # bound per frame (not the loop's last values)
        c = Mbc @ v; c = c - c.dot(tn) * tn; return c[0], c[1]
    geo[pid] = dict(cam=cam, k=k, O=O, S=Sv, ue=ue, vn=vn, cam_xy=cam_xy, tn=tn, ang_r=math.asin(25559 / np.linalg.norm(t)), olat=olat / D, olon=olon / D % 360, ck_dt=sp.sct2e(-32, clk) - et)

# image axis convention from the Sun's direction vs the measured bright side
convs = {}
for a, b, sw in [(a, b, sw) for sw in (0, 1) for a in (1, -1) for b in (1, -1)]:
    res = []
    for pid, g in geo.items():
        x, y = g['cam_xy'](g['S'])
        if sw: x, y = y, x
        res.append((math.degrees(math.atan2(b * y, a * x)) - nav[pid]['measured_deg'] + 180) % 360 - 180)
    convs[f'u={"+" if a > 0 else "-"}{"y" if sw else "x"} v={"+" if b > 0 else "-"}{"x" if sw else "y"}'] = [round(r, 2) for r in res]
best_conv = min(convs, key=lambda c: max(abs(r) for r in convs[c]))
assert best_conv == 'u=+x v=-y', best_conv
out['axis_convention'] = {'used': best_conv, 'sun_minus_bright_side_deg_by_convention': convs}
img_ang = lambda g, v: (lambda xy: math.atan2(-xy[1], xy[0]))(g['cam_xy'](v))  # u = +x, v = -y

for pid, g in geo.items():
    n = nav[pid]; cx, cy, R = n['cx'], n['cy'], n['R']
    th_k = img_ang(g, g['vn']) - math.pi / 2
    hand = (math.degrees(img_ang(g, g['ue']) - th_k) + 180) % 360 - 180
    scale = g['ang_r'] / R  # rad per px, measured
    pred = (500 + g['tn'][0] / g['tn'][2] / scale, 500 + g['tn'][1] / g['tn'][2] / scale)
    img = np.frombuffer(open(f'{fdir}/{pid}_GEOMED.IMG', 'rb').read()[2000:2002000], '<i2').reshape(1000, 1000).astype(float)
    yy, xx = np.mgrid[0:1000, 0:1000]; u = (xx - cx) / R; v = (cy - yy) / R; m = (u * u + v * v) < 0.97 ** 2
    u, v, val = u[m], v[m], img[m]
    def score(th):
        c, s = math.cos(-th), math.sin(-th); u1 = u * c - v * s; v1 = u * s + v * c
        w = np.sqrt(np.clip(1 - u1 * u1 - v1 * v1, 0, 1)); P = w[:, None] * g['O'] + u1[:, None] * g['ue'] + v1[:, None] * g['vn']
        lat = np.degrees(np.arcsin(np.clip(P[:, 2], -1, 1))); mu0 = P @ g['S']
        ok = (w > math.cos(70 * D)) & (mu0 > math.cos(70 * D)) & (lat < -45)
        x = val[ok] / (mu0[ok] ** g['k'] * w[ok] ** (g['k'] - 1)); bb = np.floor(lat[ok]).astype(int)
        tot = nn = 0
        for lb in np.unique(bb):
            q = x[bb == lb]
            if len(q) > 200: tot += q.var() / q.mean() ** 2 * len(q); nn += len(q)
        return tot / nn
    grid = np.arange(-20, 20.01, 0.25)
    sc = [score(th_k + d * D) for d in grid]; i = int(np.argmin(sc)); fit = float(grid[i])
    def pole_lat(th_fit, th_map):
        P = -Z; u1, v1 = P.dot(g['ue']), P.dot(g['vn'])
        uu, vv = u1 * math.cos(th_fit) - v1 * math.sin(th_fit), u1 * math.sin(th_fit) + v1 * math.cos(th_fit)
        c, s = math.cos(-th_map), math.sin(-th_map); a, b = uu * c - vv * s, uu * s + vv * c
        w = math.sqrt(max(0.0, 1 - a * a - b * b)); Q = w * g['O'] + a * g['ue'] + b * g['vn']
        return math.degrees(math.asin(Q[2]))
    p_k = pole_lat(th_k + fit * D, th_k)
    s30 = score(th_k + 30 * D); p_c = pole_lat(th_k + fit * D, th_k + 30 * D)
    out['frames'][pid] = {
        'camera': g['cam'], 'ck_time_offset_s': round(g['ck_dt'], 2),
        'sub_observer_spice': [round(g['olat'], 3), round(g['olon'], 3)],
        'scale_urad_per_px': round(scale * 1e6, 3),
        'kernel_twist_deg': round(math.degrees(th_k) % 360, 2), 'ue_vn_handedness_deg': round(hand, 2),
        'accuracy_boresight_px': {'kernel_centre': [round(pred[0], 1), round(pred[1], 1)], 'limb_fit_centre': [round(cx, 1), round(cy, 1)], 'offset_px': round(math.hypot(pred[0] - cx, pred[1] - cy), 1)},
        'accuracy_vs_5d_bright_side_deg': round((math.degrees(img_ang(g, g['S'])) - n['measured_deg'] + 180) % 360 - 180, 2),
        'pole_check': {'zonal_fit_offset_from_kernel_deg': fit, 'on_search_edge': bool(abs(fit) >= 20), 'score_best': round(sc[i], 6), 'score_kernel': round(score(th_k), 6),
                       'fitted_pole_lat_under_kernel': round(p_k, 2), 'pass': bool(p_k <= -89 and abs(fit) < 20),
                       'control_kernel_plus_30': {'score': round(s30, 6), 'pole_lat': round(p_c, 2), 'fails': bool(s30 > sc[i] and p_c > -89)}}}
json.dump(out, open(f'{srcdir}/uranus-kernel.json', 'w'), indent=2)
for pid, f in out['frames'].items():
    pc = f['pole_check']
    print(f"{pid} {f['camera'][-2:]} scale {f['scale_urad_per_px']} | boresight off {f['accuracy_boresight_px']['offset_px']} px | kernel twist {f['kernel_twist_deg']} vs 5d bright side {f['accuracy_vs_5d_bright_side_deg']:+} | "
          f"zonal fit {pc['zonal_fit_offset_from_kernel_deg']:+}{' (edge)' if pc['on_search_edge'] else ''}, pole {pc['fitted_pole_lat_under_kernel']} {'PASS' if pc['pass'] else 'FAIL'} | control +30: {'fails' if pc['control_kernel_plus_30']['fails'] else 'DOES NOT FAIL'}")

"""SatPOV v2 PR 5d amendment 1: Uranus image rotation from crescent frames, carried as a sky roll (docs/satpov-v2-pr5d-rules-amendment-1.md).

    python3 -I scripts/satpov-v2-gate/textures/uranus_rotation.py <uranus_summary.tab> <index.tab> <frames dir> <pid> [<pid> ...]

Per frame (VGISS GEOMED): a limb fit on the lit limb (Kasa, 1.5 px rejections; RMS reported); the measured Sun direction (disc centre ->
brightness-weighted centroid of the lit pixels); the predicted projected sub-solar direction in the north-up body sky frame (u' = body east,
v' = projected body north) from the Rings node's sub-solar and sub-spacecraft values; the twist = measured - predicted. Then the sky roll =
twist + the position angle of Uranus's IAU pole relative to celestial (ICRF) north as seen from that frame's viewing direction (IAU:
pole RA 257.311, Dec -15.175, W = 203.81 - 501.1600928 d; the viewing direction from the sub-spacecraft point rotated to ICRF at the frame's
time). The phase angle, twist and roll are printed per frame.
"""
import csv, math, struct, sys
from datetime import datetime

summ_fn, idx_fn, fdir, *pids = sys.argv[1:]
D = math.pi / 180
summ, idx = {}, {}
for r in csv.reader(open(summ_fn)):
    r = [x.strip() for x in r]; summ[r[1].split('/')[-1].split('_')[0]] = r
for r in csv.reader(open(idx_fn)):
    r = [x.strip() for x in r]; idx[r[1].split('/')[-1].split('_')[0]] = r
dot = lambda a, b: sum(a[i] * b[i] for i in range(3))
cross = lambda a, b: (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
nrm = lambda a: tuple(v / math.sqrt(dot(a, a)) for v in a)
vec = lambda lat, lon: (math.cos(lat * D) * math.cos(lon * D), math.cos(lat * D) * math.sin(lon * D), math.sin(lat * D))


def kasa(P):
    n = len(P); S = [0.0] * 8
    for x, y in P:
        z = x * x + y * y
        for i, v in enumerate((x, y, x * x, y * y, x * y, x * z, y * z, z)): S[i] += v
    Sx, Sy, Sxx, Syy, Sxy, Sxz, Syz, Sz = S
    M = [[Sxx, Sxy, Sx, Sxz], [Sxy, Syy, Sy, Syz], [Sx, Sy, n, Sz]]
    for i in range(3):
        p = max(range(i, 3), key=lambda r: abs(M[r][i])); M[i], M[p] = M[p], M[i]
        for r in range(3):
            if r != i:
                f = M[r][i] / M[i][i]; M[r] = [M[r][c] - f * M[i][c] for c in range(4)]
    A, B, C = (M[i][3] / M[i][i] for i in range(3))
    return A / 2, B / 2, math.sqrt(C + A * A / 4 + B * B / 4)


def body_to_icrf(v, t):
    d = (t - datetime(2000, 1, 1, 12)).total_seconds() / 86400
    a0, d0, W = 257.311 * D, -15.175 * D, (203.81 - 501.1600928 * d) * D
    # v_icrf = Rz(a0 + 90) Rx(90 - d0) Rz(W) v_body
    x, y, z = v
    x, y = x * math.cos(W) - y * math.sin(W), x * math.sin(W) + y * math.cos(W)
    e = 90 * D - d0
    y, z = y * math.cos(e) - z * math.sin(e), y * math.sin(e) + z * math.cos(e)
    a = a0 + 90 * D
    x, y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
    return (x, y, z)


rows = []
for pid in pids:
    img = struct.unpack('<1000000h', open(f'{fdir}/{pid}_GEOMED.IMG', 'rb').read()[2000:2002000])
    s = sorted(img); p99 = s[int(0.995 * len(s))]
    lit = [(i % 1000, i // 1000, v) for i, v in enumerate(img) if v > 0.15 * p99]
    gx = sum(p[0] * p[2] for p in lit) / sum(p[2] for p in lit); gy = sum(p[1] * p[2] for p in lit) / sum(p[2] for p in lit)
    # lit-limb points: along rays from the lit centroid, the last lit pixel before the dark sky (outer edge of the crescent)
    pts = []
    for k in range(720):
        a = k * 0.5 * D; last = None; r = 0.0
        while r < 900:
            r += 0.5; x, y = int(round(gx + r * math.cos(a))), int(round(gy + r * math.sin(a)))
            if not (0 <= x < 1000 and 0 <= y < 1000): break
            if img[y * 1000 + x] > 0.25 * p99: last = (gx + r * math.cos(a), gy + r * math.sin(a))
        if last and 5 <= last[0] <= 994 and 5 <= last[1] <= 994: pts.append(last)
    keep = pts
    for _ in range(6):
        cx, cy, R = kasa(keep)
        nk = [p for p in keep if abs(math.hypot(p[0] - cx, p[1] - cy) - R) <= 1.5]
        if len(nk) == len(keep) or len(nk) < 30: break
        keep = nk
    cx, cy, R = kasa(keep)
    rms = math.sqrt(sum((math.hypot(p[0] - cx, p[1] - cy) - R) ** 2 for p in keep) / len(keep))
    r = summ[pid]; t = datetime.fromisoformat(idx[pid][9].replace('Z', '')[:19])
    olat, olon, slat, slon, ph = float(r[32]), float(r[37]), float(r[30]), float(r[35]), float(r[40])
    O = vec(olat, olon); Z = (0.0, 0.0, 1.0)
    ue = nrm(cross(Z, O)); vn = nrm(tuple(Z[i] - dot(Z, O) * O[i] for i in range(3)))
    S = vec(slat, slon)
    ap = math.atan2(dot(S, vn), dot(S, ue))
    am = math.atan2(-(gy - cy), gx - cx)
    tw = (am - ap) / D % 360
    # position angle of the body's north (v') relative to celestial north, in the same right-handed sky basis
    Oi, Vi = body_to_icrf(O, t), body_to_icrf(vn, t)
    N = (0.0, 0.0, 1.0); vc = nrm(tuple(N[i] - dot(N, Oi) * Oi[i] for i in range(3))); uc = nrm(cross(vc, Oi))
    phi = math.atan2(-dot(Vi, uc), dot(Vi, vc)) / D
    roll = (tw + phi) % 360
    rows.append((pid, idx[pid][16], idx[pid][9][:16], ph, round(R, 1), round(rms, 2), len(keep), round(cx - R, 1), round(cx + R, 1), round(cy - R, 1), round(cy + R, 1), round(tw, 2), round(phi, 2), round(roll, 2)))
print('pid       filter  time              phase  R     rms   pts  disc x..x / y..y            twist   poleAngle  roll')
for x in rows: print(f'{x[0]} {x[1]:7s} {x[2]} {x[3]:6.1f} {x[4]:6} {x[5]:5} {x[6]:4}  {x[7]}..{x[8]} / {x[9]}..{x[10]}  {x[11]:7} {x[12]:9} {x[13]:7}')

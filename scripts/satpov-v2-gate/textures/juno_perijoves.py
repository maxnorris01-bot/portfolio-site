"""SatPOV v2 PR 5g: JunoCam perijove dates, computed from NAIF's reconstructed Juno orbit (no date from memory goes into a credit).

    <python with spiceypy and numpy> -I scripts/satpov-v2-gate/textures/juno_perijoves.py <kernels dir> <sources dir> PJ17 PJ21 ...

Kernels (https://naif.jpl.nasa.gov/pub/naif/): JUNO/kernels/spk/juno_rec_orbit.bsp and generic_kernels/lsk/naif0012.tls. Juno's distance
from Jupiter's barycentre (the orbit's centre body, 5) every 10 minutes from the file's first epoch (5 Jul 2016 03:47 UTC, just after
orbit insertion's periapsis) to 2021-12-31; each interior local minimum under 200,000 km is a perijove, the first being PJ1, so the n-th
is PJn. Writes <sources dir>/juno-perijoves.json.
"""
import json, sys
import numpy as np
import spiceypy as sp

args = sys.argv[1:]
UNTIL = args[args.index('--until') + 1] if '--until' in args else '2021-12-31'  # PR 5h: later perijoves
if '--until' in args: i = args.index('--until'); args = args[:i] + args[i + 2:]
k, src, *want = args
sp.furnsh(f'{k}/naif0012.tls'); sp.furnsh(f'{k}/juno_rec_orbit.bsp')
cov = sp.spkcov(f'{k}/juno_rec_orbit.bsp', -61)
ts = np.arange(sp.wnfetd(cov, 0)[0] + 60, sp.str2et(UNTIL), 600.0)
d = np.array([sp.vnorm(sp.spkpos('JUNO', t, 'J2000', 'NONE', '5')[0]) for t in ts])
mins = [i for i in range(1, len(d) - 1) if d[i] < d[i - 1] and d[i] <= d[i + 1] and d[i] < 200000]
out = {'kernels': ['juno_rec_orbit.bsp', 'naif0012.tls'], 'method': '10 minute sampling from the first epoch, interior local minima of the distance from Jupiter barycentre; the n-th is PJn',
       'first_epoch_utc': sp.et2utc(ts[0], 'ISOC', 0), 'PJ1_utc': sp.et2utc(ts[mins[0]], 'ISOC', 0),
       'perijoves': {p: {'utc': sp.et2utc(ts[mins[int(p[2:]) - 1]], 'ISOC', 0), 'distance_km': round(float(d[mins[int(p[2:]) - 1]]))} for p in want}}
json.dump(out, open(f'{src}/juno-perijoves.json', 'w'), indent=2)
print(json.dumps(out))

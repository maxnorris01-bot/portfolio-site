"""SatPOV v2 PR 5g: JunoCam perijove dates, computed from NAIF's reconstructed Juno orbit (no date from memory goes into a credit).

    <python with spiceypy and numpy> -I scripts/satpov-v2-gate/textures/juno_perijoves.py <kernels dir> <sources dir> PJ17 PJ21 ...

Kernels (https://naif.jpl.nasa.gov/pub/naif/): JUNO/kernels/spk/juno_rec_orbit.bsp and generic_kernels/lsk/naif0012.tls. Juno's distance
from Jupiter's barycentre (the orbit's centre body, 5) every 10 minutes from 2016-07-05 to 2021-12-31; each local minimum under
200,000 km is a periapsis. Minimum 0 is orbit insertion (5 Jul 2016), so minimum n is perijove n. Writes <sources dir>/juno-perijoves.json.
"""
import json, sys
import numpy as np
import spiceypy as sp

k, src, *want = sys.argv[1:]
sp.furnsh(f'{k}/naif0012.tls'); sp.furnsh(f'{k}/juno_rec_orbit.bsp')
ts = np.arange(sp.str2et('2016-07-05'), sp.str2et('2021-12-31'), 600.0)
d = np.array([sp.vnorm(sp.spkpos('JUNO', t, 'J2000', 'NONE', '5')[0]) for t in ts])
mins = [i for i in range(1, len(d) - 1) if d[i] < d[i - 1] and d[i] <= d[i + 1] and d[i] < 200000]
out = {'kernels': ['juno_rec_orbit.bsp', 'naif0012.tls'], 'method': '10 minute sampling, local minima of the distance from Jupiter barycentre; index 0 = orbit insertion',
       'orbit_insertion_utc': sp.et2utc(ts[mins[0]], 'ISOC', 0), 'PJ1_utc': sp.et2utc(ts[mins[1]], 'ISOC', 0),
       'perijoves': {p: {'utc': sp.et2utc(ts[mins[int(p[2:])]], 'ISOC', 0), 'distance_km': round(float(d[mins[int(p[2:])]]))} for p in want}}
json.dump(out, open(f'{src}/juno-perijoves.json', 'w'), indent=2)
print(json.dumps(out))

"""SatPOV v2 PR 5h (Uranus amendment 4, U5): Hubble archive (MAST) Uranus image observations at the green-band epochs, by filter.

    python3 -I scripts/satpov-v2-gate/textures/uranus_filters_search.py <sources dir>

Queries MAST's CAOM service (target URANUS, HST, images) and keeps observations inside the four epoch windows of the 15 green frames:
1997-07-25..08-05, 2001-07-08..07-18, 2003-08-25..09-05, 2006-07-20..08-30. Per observation: obs_id, instrument, filters, exposure,
start (UTC). The latitudes each epoch shows come from its sub-Earth latitude (SPICE, PR 5h checkpoint 1): south limit = max(-90,
sub - 75), north limit = sub + 75 (emission under 75 deg, the build's limit). Writes <sources dir>/uranus-filters-search.json.
"""
import json, sys, urllib.parse, urllib.request
from datetime import datetime, timedelta

src = sys.argv[1]
WIN = {'1997': ('1997-07-25', '1997-08-05', -40.4), '2001': ('2001-07-08', '2001-07-18', -23.2), '2003': ('2003-08-25', '2003-09-05', -15.0), '2006': ('2006-07-20', '2006-08-30', -3.9)}
mjd = lambda d: (datetime.fromisoformat(d) - datetime(1858, 11, 17)).days
req = {'service': 'Mast.Caom.Filtered', 'format': 'json', 'params': {'columns': 'obs_id,instrument_name,filters,t_min,t_exptime,proposal_id',
       'filters': [{'paramName': 'obs_collection', 'values': ['HST']}, {'paramName': 'target_name', 'values': ['URANUS']}, {'paramName': 'dataproduct_type', 'values': ['image']}]}}
data = urllib.parse.urlencode({'request': json.dumps(req)}).encode()
rows = json.load(urllib.request.urlopen(urllib.request.Request('https://mast.stsci.edu/api/v0/invoke', data=data), timeout=180))['data']
out = {}
for ep, (a, b, sub) in WIN.items():
    sel = [r for r in rows if mjd(a) <= r['t_min'] <= mjd(b) + 1]
    obs = [{'obs_id': r['obs_id'], 'instrument': r['instrument_name'], 'filters': r['filters'], 'exptime_s': r['t_exptime'], 'proposal': r['proposal_id'],
            'start_utc': (datetime(1858, 11, 17) + timedelta(days=r['t_min'])).strftime('%Y-%m-%d %H:%M')} for r in sorted(sel, key=lambda r: r['t_min'])]
    by = {}
    for o in obs: by.setdefault(f"{o['instrument']} {o['filters']}", []).append(o['obs_id'])
    out[ep] = {'window': [a, b], 'sub_earth_lat': sub, 'latitudes_shown': [max(-90, sub - 75), round(sub + 75, 1)], 'observations': obs, 'by_instrument_filter': {k: len(v) for k, v in sorted(by.items())}}
json.dump(out, open(f'{src}/uranus-filters-search.json', 'w'), indent=2)
for ep, v in out.items():
    print(ep, 'sub-Earth', v['sub_earth_lat'], 'shows', v['latitudes_shown'], json.dumps(v['by_instrument_filter']))

// A2 gate fixture: the 300-record station fixture (15 x 20, mostly low orbit, 20 high) plus variants of the ISS TLE whose mean motion is set for a chosen circular altitude, so the
// low-orbit band (below 2,000 km) and the higher shells are both present and none sits near the 2,000 km line (1,000 km, 1,700 km, 2,300 km, 20,200 km, 35,786 km).
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const MU = 398600.4418, RE = 6378.137
const nFor = (alt) => (Math.sqrt(MU / (RE + alt) ** 3) * 86400) / (2 * Math.PI)
const checksum = (s) => { let c = 0; for (const ch of s.slice(0, 68)) c += /\d/.test(ch) ? +ch : ch === '-' ? 1 : 0; return c % 10 }
function withAlt(o, alt, id, name, maShift) {
  const l2 = o.tle_line2, ma = ((parseFloat(l2.slice(43, 51)) + maShift) % 360).toFixed(4).padStart(8, ' ')
  let n = l2.slice(0, 43) + ma + l2.slice(51, 52) + nFor(alt).toFixed(8).padStart(11, ' ') + l2.slice(63, 68)
  n += checksum(n + '0')
  return { ...o, norad_id: id, name, tle_line2: n }
}
export function fixtureFile() {
  const file = JSON.parse(readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8')), objects = []
  file.objects.forEach((o, i) => { for (let k = 0; k < 20; k++) { const ma = (parseFloat(o.tle_line2.slice(43, 51)) + k * 18) % 360, l2 = o.tle_line2.slice(0, 43) + ma.toFixed(4).padStart(8, ' ') + o.tle_line2.slice(51); objects.push({ ...o, norad_id: 900000 + i * 100 + k, name: `${o.name} #${k}`, tle_line2: l2 }) } })
  const iss = file.objects[3]; let id = 950000
  for (const [alt, count, tag] of [[1000, 60, 'L1000'], [1700, 40, 'L1700'], [2300, 40, 'H2300'], [20200, 40, 'MEO'], [35786, 20, 'GEO']]) for (let k = 0; k < count; k++) objects.push(withAlt(iss, alt, id++, `${tag} #${k}`, k * (360 / count)))
  return { ...file, object_count: objects.length, objects }
}

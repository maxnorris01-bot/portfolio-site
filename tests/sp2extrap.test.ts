import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DAY_S, EXTRAP_STATUS, backTest, decide, decideBy, extrapolate, frozenStatus, kepler, labelMark, pxPerKmOf, type TableLike, type V3 } from '../src/satpov2/extrap.ts'
import { hermite, type Table } from '../src/satpov2/crafttable.ts'

// a synthetic table of a circular orbit about a body of GM mu (km, km/s): the analytic answer is known
const MU = 4.2828e4 // Mars
const circ = (r: number, t: number): { p: V3; v: V3 } => { const w = Math.sqrt(MU / (r * r * r)), a = w * t; return { p: [r * Math.cos(a), r * Math.sin(a), 0], v: [-r * w * Math.sin(a), r * w * Math.cos(a), 0] } }
const table = (r: number, days: number, step: number, wobble = 0): Table => {
  const n = Math.round((days * DAY_S) / step) + 1, c = Array.from({ length: 6 }, () => new Float64Array(n))
  for (let i = 0; i < n; i++) { const s = circ(r, i * step), tt = i * step / (days * DAY_S); const k = 1 + wobble * tt * tt; for (let j = 0; j < 3; j++) { c[j][i] = s.p[j] * k; c[j + 3][i] = s.v[j] } }
  return { t0: 0, step, n, c }
}

test('two-body propagation against the analytic circular orbit: position, velocity and the period', () => {
  const r = 3700, T = 2 * Math.PI * Math.sqrt((r * r * r) / MU), s0 = circ(r, 0)
  for (const f of [0.1, 0.25, 0.5, 1, 7.3]) { const q = kepler(s0.p, s0.v, f * T, MU), a = circ(r, f * T); assert.ok(Math.hypot(q.r[0] - a.p[0], q.r[1] - a.p[1], q.r[2] - a.p[2]) < 1e-5 * r * Math.max(1, f), `${f}`); assert.ok(Math.hypot(q.v[0] - a.v[0], q.v[1] - a.v[1]) < 1e-6) }
  const full = kepler(s0.p, s0.v, T, MU); assert.ok(Math.hypot(full.r[0] - s0.p[0], full.r[1] - s0.p[1]) < 1e-5 * r) // one period: back where it started
})

test('an elliptic orbit conserves energy and angular momentum; a hyperbolic one escapes', () => {
  const r0: V3 = [7000, 0, 0], v0: V3 = [0, 8.5, 1.2], e0 = (v: V3, r: V3) => (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) / 2 - 398600.4418 / Math.hypot(...r)
  const q = kepler(r0, v0, 20000, 398600.4418); assert.ok(Math.abs(e0(q.v, q.r) - e0(v0, r0)) < 1e-6 * Math.abs(e0(v0, r0)))
  const hv = (r: V3, v: V3) => Math.hypot(r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]); assert.ok(Math.abs(hv(q.r, q.v) - hv(r0, v0)) < 1e-6 * hv(r0, v0))
  const hy = kepler([7000, 0, 0], [0, 12, 0], 50000, 398600.4418); assert.ok(Math.hypot(...hy.r) > 100000)
})

test('the back test: a clean Kepler orbit passes, a perturbed one fails', () => {
  const px = pxPerKmOf('Mars', 1.5)
  const clean = table(3700, 40, 900), bt = backTest(clean, hermite, MU, px)!
  assert.ok(Math.abs(bt.radiusKm - 3700) < 1) // the radius of the orbit at the start of the hidden days
  assert.deepEqual(bt.at.map((a) => a.days), [1, 3, 7])
  assert.ok(bt.at[2].km < 2, `${bt.at[2].km} km`) // a Keplerian table is reproduced to the finite difference's accuracy
  assert.equal(decide(clean, hermite, MU, px), 'extrapolate')
  const drifting = table(3700, 40, 900, 0.05) // the orbit swells 5 percent over the table: a perturbation two-body motion cannot know
  assert.equal(decide(drifting, hermite, MU, px), 'freeze')
})

test('the rule: under 1 pixel and under 1 percent at +7 days, else freeze', () => {
  assert.equal(decideBy({ pct: 0.99, px: 0.99 }), 'extrapolate')
  assert.equal(decideBy({ pct: 1, px: 0.5 }), 'freeze'); assert.equal(decideBy({ pct: 0.5, px: 1 }), 'freeze'); assert.equal(decideBy({ pct: 0.5, px: 3 }), 'freeze')
  assert.equal(decideBy({ pct: 2e-9, px: 1e-6 }), 'extrapolate')
  assert.equal(decideBy(undefined), 'freeze'); assert.equal(decideBy({ pct: NaN, px: 0 }), 'freeze')
})

test('extrapolating past the end continues the orbit; the texts', () => {
  const clean = table(3700, 40, 900), end = (clean.n - 1) * clean.step, q = extrapolate(clean, hermite, MU, (end + 2 * DAY_S) * 1000)!, a = circ(3700, end + 2 * DAY_S)
  assert.ok(Math.hypot(q.p[0] - a.p[0], q.p[1] - a.p[1], q.p[2] - a.p[2]) < 2, 'two days past the end')
  assert.equal(EXTRAP_STATUS, 'Extrapolated from its orbit (approximate)')
  assert.equal(frozenStatus('Mars', '2027-01-07'), 'Position frozen at the last data: Mars, 2027-01-07')
  assert.equal(labelMark('extrapolate'), ' (approx.)'); assert.equal(labelMark('freeze'), ' (frozen)')
})

test('the default zoom: a planet\'s orbiter by the disc filling half the view, a free camera at 5 percent of the Sun distance', () => {
  assert.ok(Math.abs(pxPerKmOf('Mars', 1.5, 400) - 100 / 3389.5) < 1e-12)
  const far = pxPerKmOf(undefined, 100, 487), near = pxPerKmOf(undefined, 0.2, 487) // 0.05 AU is the least distance
  assert.ok(far < near)
  assert.ok(Math.abs(pxPerKmOf(undefined, 1, 487) - 487 / (2 * 0.05 * 149597870.7 * Math.tan(Math.PI / 6))) < 1e-12)
  const tl: TableLike = { t0: 0, step: 1, n: 3 }; assert.equal(tl.n, 3)
})

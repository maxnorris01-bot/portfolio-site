// C3c2 W / T: craft and table moons at the clock's time: the path rebuild rule, the held-craft rule (body and date of the last sample), the Earth's rotation and the Sun direction at T, SGP4 at T and the TLE epoch age over the clock's range.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gstime, propagate, twoline2satrec } from 'satellite.js'
import { heldState, hermite, parseTable, pathDue, tEnd } from '../src/satpov2/crafttable.ts'
import { computeFocusWorld } from '../src/satpov2/world.ts'

function pack(t0: number, step: number, cols: number[][]): ArrayBuffer {
  const n = cols[0].length, b = new ArrayBuffer(32 + 48 * n), d = new DataView(b)
  new Uint8Array(b).set([0x43, 0x52, 0x46, 0x54]); d.setUint16(4, 1, true); d.setUint8(6, 8); d.setUint32(8, n, true); d.setFloat64(16, t0, true); d.setFloat64(24, step, true)
  cols.forEach((c, k) => c.forEach((v, i) => d.setFloat64(32 + 8 * (n * k + i), v, true)))
  return b
}
const T0 = Date.UTC(2027, 0, 1) / 1000, ts = [0, 1, 2, 3, 4].map((i) => i * 86400)
const table = () => parseTable(pack(T0, 86400, [ts.map((t) => 1e6 + t), ts.map(() => 0), ts.map(() => 0), ts.map(() => 11.57), ts.map(() => 0), ts.map(() => 0)]))!

test('the held-craft rule: before, inside and after the table; after the end the last sample is held and flagged with its date', () => {
  const t = table(), end = tEnd(t) * 1000
  assert.deepEqual(heldState(t, T0 * 1000 + 86400000 * 2), { T: T0 * 1000 + 86400000 * 2, held: null })
  assert.deepEqual(heldState(t, end + 3 * 86400000), { T: end, held: '2027-01-05' }); assert.deepEqual(heldState(t, T0 * 1000 - 86400000), { T: T0 * 1000, held: '2027-01-01' })
  assert.deepEqual(hermite(t, heldState(t, end + 9e9).T)!.p, hermite(t, end)!.p) // the position held is the last sample's
})
test('the path rebuild rule: a path is rebuilt only when the clock has left the part that is drawn', () => {
  const P = 112 * 60 * 1000, span = P / 720 // an ellipse of a 112 minute orbit: one 720th
  assert.equal(pathDue(1e12, 1e12, span), false); assert.equal(pathDue(1e12 + span - 1, 1e12, span), false); assert.equal(pathDue(1e12 + span, 1e12, span), true); assert.equal(pathDue(1e12 - 2 * span, 1e12, span), true)
  const win = { from: 1e9, to: 1e9 + 40 * 86400 } // a tabulated path: a window; due when the clock leaves it or after a 200th of it
  assert.equal(pathDue(1e12, 1e12, 40 * 86400 * 1000 / 200, null), false); assert.equal(pathDue((1e9 + 90 * 86400) * 1000, (1e9 + 20 * 86400) * 1000, Infinity, win), true)
  // a 60 s run at 50x is 50 minutes of orbit: one rebuild of that ellipse every 9.3 s of clock time, about 320 in the run (the count the browser check reports)
  let built = 0, n = 0; for (let ms = 0; ms <= 3000 * 1000; ms += 1000) { if (pathDue(ms, built, span)) { built = ms; n++ } }
  assert.ok(n >= 300 && n <= 330, `${n} rebuilds`)
})
test('the Earth rotation and the Sun direction at T: the sidereal angle (the engine\'s own gstime) turns once a sidereal day and a quarter in six hours; the Sun direction is the Earth position negated, Earth one AU out', () => {
  const T = new Date(Date.UTC(2026, 11, 29, 12)), turn = 2 * Math.PI, sid = 86164.0905 * 1000, mod = (x: number) => ((x % turn) + turn) % turn, g = (ms: number) => gstime(new Date(ms))
  assert.ok(Math.abs(mod(g(T.getTime() + sid) - g(T.getTime()) + Math.PI) - Math.PI) < 1e-3, 'one sidereal day'); assert.ok(Math.abs(mod(g(T.getTime() + sid / 4) - g(T.getTime())) - Math.PI / 2) < 1e-3, 'six hours is a quarter turn')
  for (const dd of [-7, -1, 0, 1, 7]) { const w = computeFocusWorld(new Date(T.getTime() + dd * 86400000)), e = w.planets.find((p) => p.name === 'Earth')!.pos; assert.ok(Math.abs(Math.hypot(...e) - 1) < 0.02, `Earth ${Math.hypot(...e)} AU from the Sun`) }
})
test('SGP4 at T from the fixture TLEs: propagation by the same function; the TLE epoch age over the clock range (now minus 7 days to now plus 7 days)', () => {
  const objs = JSON.parse(readFileSync(new URL('./fixtures/objects-stations-2026-10-10.json', import.meta.url), 'utf8')).objects as { name: string; tle_line1: string; tle_line2: string; element_epoch_utc: string }[]
  const now = Date.UTC(2026, 11, 29, 12), ages = (ms: number) => objs.map((o) => (ms - Date.parse(o.element_epoch_utc)) / 86400000)
  for (const dd of [-7, 0, 7]) { const a = ages(now + dd * 86400000); assert.ok(Math.min(...a) > 0, 'the epochs are before the range') }
  const o = objs[0], rec = twoline2satrec(o.tle_line1, o.tle_line2)
  for (const dd of [-7, -1, 0, 1, 7]) { const d = new Date(now + dd * 86400000), p1 = propagate(rec, d), p2 = propagate(twoline2satrec(o.tle_line1, o.tle_line2), d); assert.deepEqual(p1, p2); assert.ok(p1 && typeof p1.position !== 'boolean' && Math.hypot(p1.position.x, p1.position.y, p1.position.z) > 6000) }
  assert.ok(Number.isFinite(gstime(new Date(now))))
  console.log('TLE epoch age (days) at now-7d / now / now+7d, min and max of the 15 fixture satellites:', [-7, 0, 7].map((dd) => { const a = ages(now + dd * 86400000); return `${Math.min(...a).toFixed(1)}..${Math.max(...a).toFixed(1)}` }).join(' / '))
})

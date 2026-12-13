import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GM, chipOf, cluster, covers, groupCraft, hermite, inTransit, parseTable, period, rank, stretch, tEnd, type Entry } from '../src/satpov2/crafttable.ts'

// SatPOV v2 PR 6 Stage B: the CRFT v1 reader, the cubic Hermite rule, the find-list order, the chip mapping and the screen merge (src/satpov2/crafttable.ts).
function pack(t0: number, step: number, cols: number[][], version = 1): ArrayBuffer {
  const n = cols[0].length, b = new ArrayBuffer(32 + 48 * n), d = new DataView(b)
  new Uint8Array(b).set([0x43, 0x52, 0x46, 0x54]) // "CRFT"
  d.setUint16(4, version, true); d.setUint8(6, 8); d.setUint32(8, n, true); d.setFloat64(16, t0, true); d.setFloat64(24, step, true)
  cols.forEach((c, k) => c.forEach((v, i) => d.setFloat64(32 + 8 * (n * k + i), v, true)))
  return b
}
// x(t) = t^3 - 2t, y(t) = 3t^2 + 1, z(t) = 5 sampled each 2 s from t = 0 (a cubic: Hermite is exact)
const T = [0, 1, 2, 3, 4].map((i) => i * 2), X = (t: number) => t ** 3 - 2 * t, VX = (t: number) => 3 * t * t - 2, Y = (t: number) => 3 * t * t + 1, VY = (t: number) => 6 * t
const table = () => parseTable(pack(1000, 2, [T.map(X), T.map(Y), T.map(() => 5), T.map(VX), T.map(VY), T.map(() => 0)]))!

test('parseTable reads the header and the six columns; bad tables are null', () => {
  const t = table()
  assert.equal(t.n, 5); assert.equal(t.t0, 1000); assert.equal(t.step, 2); assert.equal(tEnd(t), 1008)
  assert.equal(t.c[0][3], X(6)); assert.equal(t.c[4][2], VY(4))
  assert.equal(parseTable(new ArrayBuffer(10)), null)
  assert.equal(parseTable(pack(0, 2, [[1, 2], [1, 2], [1, 2], [1, 2], [1, 2], [1, 2]], 2)), null, 'version 2')
  assert.equal(parseTable(pack(0, 2, [[1, 2], [1, 2], [1, 2], [1, 2], [1, 2], [1, 2]]).slice(0, 100)), null, 'truncated')
  assert.equal(parseTable(pack(0, 0, [[1, 2], [1, 2], [1, 2], [1, 2], [1, 2], [1, 2]])), null, 'zero step')
  const gz = new Uint8Array(pack(0, 2, [[1, 2], [1, 2], [1, 2], [1, 2], [1, 2], [1, 2]])); gz.set([0x1f, 0x8b, 8, 0])
  assert.equal(parseTable(gz.buffer), null, 'still gzipped (a second gunzip is NOT needed, and a missed one is refused)')
})

test('hermite is exact on a cubic, at nodes and between, with the velocity from the same curve', () => {
  const t = table()
  for (const s of [0, 0.3, 1, 2.5, 3.999, 5.1, 7, 8]) {
    const h = hermite(t, (1000 + s) * 1000)!
    assert.ok(Math.abs(h.p[0] - X(s)) < 1e-9 && Math.abs(h.p[1] - Y(s)) < 1e-9 && h.p[2] === 5, `p at ${s}`)
    assert.ok(Math.abs(h.v[0] - VX(s)) < 1e-9 && Math.abs(h.v[1] - VY(s)) < 1e-9, `v at ${s}`)
  }
  assert.equal(hermite(t, 999.9 * 1000), null); assert.equal(hermite(t, 1008.1 * 1000), null)
  assert.ok(covers(t, 1008 * 1000) && !covers(t, 1008.001 * 1000))
})

const e = (name: string, home: string, status: string, ok = true, centre?: string): Entry => ({ name, slug: name, agency: '', class: '', launch: '', home, description: '', status, status_date: '', status_confirmed: ok, checked: '', ...(centre ? { table_centred: { file: '', count: 0, step_s: 0, start: '', coverage_end: '', centre }, centre: { id: '', name: centre } } : { table: { file: '', count: 0, step_s: 0, start: '', coverage_end: '' } }) })
test('find list: grouped by home in chip order, active first (operating, cruising, arriving, then carrier-only and unconfirmed)', () => {
  const list = [e('Voyager 1', 'outer solar system', 'carrier-only'), e('Voyager 2', 'outer solar system', 'operating'), e('Juno', 'Jupiter', 'operating', false, 'Jupiter'), e('Clipper', 'Jupiter', 'cruising'),
    e('Bepi', 'Mercury', 'arriving', true, 'Mercury'), e('Parker', 'Sun orbit', 'operating'), e('NH', 'outer solar system', 'cruising'), e('JWST', 'Sun-Earth L2', 'operating'), e('Wisp', 'Jupiter', 'arriving', true, 'Jupiter')]
  const g = groupCraft(list)
  assert.deepEqual(g.map((x) => x.home), ['Sun orbit', 'Mercury', 'Sun-Earth L2', 'Jupiter', 'In transit']) // A1: one "In transit" group, no "outer solar system" heading
  assert.deepEqual(g.find((x) => x.home === 'Jupiter')!.items.map((x) => x.name), ['Wisp', 'Juno']) // A1: Clipper has left Jupiter
  assert.deepEqual(g.find((x) => x.home === 'In transit')!.items.map((x) => x.name), ['Voyager 2', 'Clipper', 'NH', 'Voyager 1'])
  assert.deepEqual(list.filter(inTransit).map((x) => x.name).sort(), ['Clipper', 'NH', 'Voyager 1', 'Voyager 2']) // the System panel's rule is this same function
  assert.deepEqual([rank(e('a', 'x', 'operating')), rank(e('a', 'x', 'cruising')), rank(e('a', 'x', 'arriving')), rank(e('a', 'x', 'carrier-only')), rank(e('a', 'x', 'operating', false))], [0, 1, 2, 3, 3])
})

test('chips come from the manifest fields: orbiters on their planet; cruising and the outer solar system on System; Sun orbit on the Sun; L2 on Earth', () => {
  const m = [e('Parker', 'Sun orbit', 'operating'), e('JWST', 'Sun-Earth L2', 'operating'), e('Juno', 'Jupiter', 'operating', false, 'Jupiter'), e('MRO', 'Mars', 'operating', true, 'Mars'), e('Bepi', 'Mercury', 'arriving', true, 'Mercury'),
    e('Clipper', 'Jupiter', 'cruising'), e('V1', 'outer solar system', 'carrier-only'), e('V2', 'outer solar system', 'operating'), e('NH', 'outer solar system', 'cruising'), e('Odd', 'Somewhere new', 'operating')]
  assert.deepEqual(m.map(chipOf), ['Sun', 'Earth', 'Jupiter', 'Mars', 'Mercury', 'System', 'System', 'System', 'System', 'System'])
  const counts: Record<string, number> = {}; for (const c of m.slice(0, 9)) counts[chipOf(c)] = (counts[chipOf(c)] ?? 0) + 1
  assert.deepEqual(counts, { Sun: 1, Earth: 1, Jupiter: 1, Mars: 1, Mercury: 1, System: 4 })
})

test('osculating period and the stretch drawn: a circular orbit, an unbound one, the clip to the table', () => {
  const r = 7000, v = Math.sqrt(GM.Mars / r), T = period(r, v, GM.Mars)
  assert.ok(Math.abs(T - 2 * Math.PI * Math.sqrt(r ** 3 / GM.Mars)) < 1e-6, 'circular: 2 pi sqrt(r^3 / GM)')
  assert.equal(period(1.5e8, 42.2, GM.Sun), Infinity, 'above solar escape speed at 1 AU')
  assert.equal(period(1e6, 1, undefined), Infinity, 'unknown body')
  const t = table(), a = stretch(t, 1004, 1), b = stretch(t, 1004, 10), c = stretch(t, 1004, Infinity)
  assert.deepEqual([a.from, a.to, a.clipped], [1003, 1005, false]); assert.deepEqual([b.from, b.to, b.clipped], [1000, 1008, true]); assert.deepEqual([c.from, c.to, c.clipped], [1000, 1008, true])
})

test('cluster merges points closer than the limit (chained) and keeps the others apart', () => {
  assert.deepEqual(cluster([[0, 0], [11, 0], [100, 0]], 12), [[0, 1], [2]])
  assert.deepEqual(cluster([[0, 0], [13, 0]], 12), [[0], [1]], 'two craft 13 px apart do not merge')
  assert.deepEqual(cluster([[0, 0], [10, 0], [20, 0]], 12), [[0, 1, 2]], 'chained')
  assert.deepEqual(cluster([], 12), [])
})

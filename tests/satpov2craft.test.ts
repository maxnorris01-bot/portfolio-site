import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chipOf, cluster, covers, groupCraft, hermite, parseTable, rank, tEnd, type Entry } from '../src/satpov2/crafttable.ts'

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

const e = (name: string, home: string, status: string, ok = true): Entry => ({ name, slug: name, agency: '', class: '', launch: '', home, description: '', status, status_date: '', status_confirmed: ok, checked: '' })
test('find list: grouped by home in chip order, active first, then carrier-only and unconfirmed', () => {
  const list = [e('Voyager 1', 'outer solar system', 'carrier-only'), e('Voyager 2', 'outer solar system', 'operating'), e('Juno', 'Jupiter', 'operating', false), e('Clipper', 'Jupiter', 'cruising'),
    e('Bepi', 'Mercury', 'arriving'), e('Parker', 'Sun orbit', 'operating'), e('NH', 'outer solar system', 'cruising'), e('JWST', 'Sun-Earth L2', 'operating'), e('A-arriving', 'Jupiter', 'arriving')]
  const g = groupCraft(list)
  assert.deepEqual(g.map((x) => x.home), ['Sun orbit', 'Mercury', 'Sun-Earth L2', 'Jupiter', 'outer solar system'])
  assert.deepEqual(g.find((x) => x.home === 'Jupiter')!.items.map((x) => x.name), ['Clipper', 'A-arriving', 'Juno'])
  assert.deepEqual(g.find((x) => x.home === 'outer solar system')!.items.map((x) => x.name), ['Voyager 2', 'NH', 'Voyager 1'])
  assert.deepEqual([rank(e('a', 'x', 'operating')), rank(e('a', 'x', 'cruising')), rank(e('a', 'x', 'arriving')), rank(e('a', 'x', 'carrier-only')), rank(e('a', 'x', 'operating', false))], [0, 1, 2, 3, 3])
})

test('home labels map to chips: the three non-planet labels, planets as themselves', () => {
  assert.deepEqual(['Sun orbit', 'Sun-Earth L2', 'outer solar system', 'Jupiter', 'Mars', 'Mercury'].map(chipOf), ['Sun', 'Earth', 'Neptune', 'Jupiter', 'Mars', 'Mercury'])
})

test('cluster merges points closer than the limit (chained) and keeps the others apart', () => {
  assert.deepEqual(cluster([[0, 0], [11, 0], [100, 0]], 12), [[0, 1], [2]])
  assert.deepEqual(cluster([[0, 0], [13, 0]], 12), [[0], [1]], 'two craft 13 px apart do not merge')
  assert.deepEqual(cluster([[0, 0], [10, 0], [20, 0]], 12), [[0, 1, 2]], 'chained')
  assert.deepEqual(cluster([], 12), [])
})

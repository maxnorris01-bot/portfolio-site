import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clipSeg } from '../src/satpov2/starline.ts'

const near = (a: number[] | null, b: number[]) => { assert.ok(a); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} vs ${b}`)) }
test('both ends on the map: the whole segment, ending at the Sun', () => near(clipSeg([100, 100], [900, 400], 1222, 564), [100, 100, 900, 400]))
test('the Sun off the map: the line leaves the star toward it and stops at the edge, on the straight line to the Sun', () => {
  const r = clipSeg([328, 216], [-62, 208], 1224, 566); near(r, [328, 216, 0, 216 + (208 - 216) * (328 / 390)])
  const r2 = clipSeg([300, 400], [1700, 100], 1224, 566); assert.ok(r2 && Math.abs(r2[2] - 1224) < 1e-9); assert.ok(Math.abs((r2[3] - 400) / (r2[2] - 300) - (100 - 400) / (1700 - 300)) < 1e-9)
})
test('the star off the map and the Sun on it: the part inside; both off on the same side: none', () => {
  const r = clipSeg([1313, 234], [913, 200], 1224, 566); assert.ok(r); assert.equal(r[0], 1224); assert.equal(r[2], 913); assert.ok(r![1] > 200 && r![1] < 234)
  assert.equal(clipSeg([-50, 100], [-300, 300], 1224, 566), null); assert.equal(clipSeg([1300, 100], [2000, 300], 1224, 566), null)
})
test('a vertical segment is cut at the top and bottom; a segment that only touches a corner draws nothing', () => { near(clipSeg([200, -50], [200, 700], 500, 500), [200, 0, 200, 500]); assert.equal(clipSeg([-100, 100], [100, -100], 500, 500), null) })

import { arcLine } from '../src/satpov2/starline.ts'
// camera space: forward is -z; a 60 degree vertical field: t = tan(30 deg); a 1000 x 500 map
const T = Math.tan(Math.PI / 6), nz = (v: number[]) => { const l = Math.hypot(...v); return v.map((x) => x / l) }
const px = (v: number[]) => [(v[0] / -v[2] / (T * 2) * 0.5 + 0.5) * 1000, (-v[1] / -v[2] / T * 0.5 + 0.5) * 500]
test('arcLine: both on the map: from the star to the Sun, ending at the Sun', () => {
  const s = nz([0.2, 0.1, -1]), q = nz([-0.3, -0.1, -1]), l = arcLine(s, q, 1000, 500, T)!
  assert.ok(l); const a = px(s), b = px(q); assert.ok(Math.hypot(l[0] - a[0], l[1] - a[1]) < 1e-6); assert.ok(Math.hypot(l[l.length - 2] - b[0], l[l.length - 1] - b[1]) < 1e-6)
})
test('arcLine: the Sun off the map: the line leaves the star toward it and goes past the map edge; behind the camera: it runs off the map and does not turn at the camera', () => {
  const s = nz([0, 0, -1]), off = arcLine(s, nz([-2, 0.3, -1]), 1000, 500, T)!; assert.ok(off[off.length - 2] < 0 && off[0] === 500)
  const behind = arcLine(s, nz([-0.5, 0.2, 1]), 1000, 500, T)!; assert.ok(behind && behind.length >= 4); const ex = behind[behind.length - 2], ey = behind[behind.length - 1]
  assert.ok(ex < 0 || ex > 1000 || ey < 0 || ey > 500, 'ends off the map'); for (let k = 0; k < behind.length; k += 2) assert.ok(Number.isFinite(behind[k]) && Number.isFinite(behind[k + 1]))
  // the star behind the camera, the Sun in front: the line comes in from off the map and ends at the Sun
  const sb = arcLine(nz([0.4, 0.1, 1]), nz([0.1, 0, -1]), 1000, 500, T)!; assert.ok(sb); const e = px(nz([0.1, 0, -1])); assert.ok(Math.hypot(sb[sb.length - 2] - e[0], sb[sb.length - 1] - e[1]) < 1e-6)
})
test('arcLine: the shorter arc (never the long way round) and no arc for a star within 1 degree of the opposite of the Sun', () => {
  const s = nz([1, 0, -0.2]), q = nz([-1, 0.05, -0.2]); const l = arcLine(s, q, 1000, 500, T)!; assert.ok(l)
  assert.equal(arcLine([0, 0, -1], [0, 0, 1], 1000, 500, T), null); const a = (d: number) => [Math.sin(d * Math.PI / 180), 0, Math.cos(d * Math.PI / 180)]
  assert.equal(arcLine([0, 0, -1], a(0.5), 1000, 500, T), null); assert.ok(arcLine([0, 0, -1], a(3), 1000, 500, T))
})

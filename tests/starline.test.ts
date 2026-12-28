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

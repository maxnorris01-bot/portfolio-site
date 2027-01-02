// C3j 1: the orbit and the line of a satellite picked from View from here (pure helpers of src/satpov2/vfhline.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STEPS, drawn, orbitDue, spreadGap, surfacePoint, visibleRuns, type V3 } from '../src/satpov2/vfhline.ts'

test('drawn only for a picked satellite that is not the viewing one', () => {
  assert.equal(drawn(-1, 5), false, 'nothing selected')
  assert.equal(drawn(5, 5), false, 'the viewing satellite itself')
  assert.equal(drawn(7, 5), true)
  assert.equal(drawn(0, -1), true, 'index 0 is a satellite')
  assert.equal(drawn(-1, -1), false)
})

test('the loop is rebuilt when the time has moved a quarter of a sample step, not before', () => {
  const period = 6000000 // ms
  assert.equal(orbitDue(1000, 1000, period), false)
  assert.equal(orbitDue(1000, 1000 + period / (STEPS * 4) - 1, period), false)
  assert.equal(orbitDue(1000, 1000 + period / (STEPS * 4), period), true)
  assert.equal(orbitDue(1000, 1000 - period / (STEPS * 4), period), true, 'a step back in time too (the scrubber)')
})

test('a gap between the first and the last sample is shared out; the middle sample (the satellite) does not move', () => {
  const P: (V3 | null)[] = []
  for (let k = 0; k <= STEPS; k++) P.push([Math.cos((k / STEPS) * 2 * Math.PI) + k * 1e-3, Math.sin((k / STEPS) * 2 * Math.PI), 0]) // a drifting circle: the end is not the start
  const mid = P[STEPS / 2]!.slice() as V3, gap = Math.hypot(P[STEPS]![0] - P[0]![0], P[STEPS]![1] - P[0]![1], P[STEPS]![2] - P[0]![2])
  assert.ok(gap > 0.3)
  spreadGap(P)
  assert.deepEqual(P[STEPS / 2], mid)
  assert.ok(Math.hypot(P[STEPS]![0] - P[0]![0], P[STEPS]![1] - P[0]![1], P[STEPS]![2] - P[0]![2]) < 1e-9, 'the loop closes')
})

test('visible runs: a hidden or missing sample ends a run, nothing behind the Earth is in a run', () => {
  const pts: ([number, number] | null)[] = [[0, 0], [1, 1], [2, 2], null, [4, 4], [5, 5], [6, 6], [7, 7]]
  const vis = [true, true, false, true, true, true, false, true]
  assert.deepEqual(visibleRuns(pts, vis), [[[0, 0], [1, 1]], [[4, 4], [5, 5]], [[7, 7]]])
  assert.deepEqual(visibleRuns(pts, pts.map(() => false)), [])
})

test('the surface marker is shown only when that point is not behind the Earth\'s disc', () => {
  const cam: V3 = [0, 0, 1.4]
  assert.equal(surfacePoint([0, 0, 1.2], cam).visible, true, 'the point under a satellite in front of the face')
  assert.equal(surfacePoint([0, 0, -1.2], cam).visible, false, 'a satellite on the far side: its nadir point is behind the disc')
  const s = surfacePoint([0, 0, 2], cam)
  assert.deepEqual(s.point, [0, 0, 1])
})

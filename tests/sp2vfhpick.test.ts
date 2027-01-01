// C3i 5: picking another satellite from View from here (pure logic of src/satpov2/vfhpick.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PICK_PX, occludedByEarth, pickSatellite, winner, type V3 } from '../src/satpov2/vfhpick.ts'

// a camera 1.4 Earth radii from the centre on +z looking at the centre; a simple screen map: x, y scaled by 300 around (500, 400)
const CAM: V3 = [0, 0, 1.4]
const project = (x: number, y: number, z: number): [number, number] | null => (z >= CAM[2] ? null : [500 + (x / (CAM[2] - z)) * 300, 400 - (y / (CAM[2] - z)) * 300])
const all = () => true

test('a point behind the Earth\'s disc is occluded, one in front or beside the disc is not', () => {
  assert.equal(occludedByEarth(CAM, [0, 0, -1.2]), true, 'far side, on the axis')
  assert.equal(occludedByEarth(CAM, [0, 0, 1.2]), false, 'in front of the face')
  assert.equal(occludedByEarth(CAM, [2, 0, 0]), false, 'beside the disc')
  assert.equal(occludedByEarth(CAM, [0, 3, -1]), false, 'behind the Earth plane but outside the limb: visible past the edge')
})

test('the nearest satellite within the radius is picked; none outside it', () => {
  const pos = [0, 0, 1.2, 0.05, 0, 1.2, 0.5, 0.5, 1.2] // indices 0, 1, 2; screen x 500, 575, ...
  const a = project(0, 0, 1.2)!, b = project(0.05, 0, 1.2)!
  assert.equal(pickSatellite(pos, all, project, CAM, a[0] + 2, a[1] + 1, PICK_PX.mouse), 0)
  assert.equal(pickSatellite(pos, all, project, CAM, b[0] - 1, b[1], PICK_PX.mouse), 1)
  assert.equal(pickSatellite(pos, all, project, CAM, a[0] + 4, a[1], PICK_PX.mouse), 0, 'between two dots: the nearer')
  assert.equal(pickSatellite(pos, all, project, CAM, a[0] - 30, a[1] - 30, PICK_PX.mouse), null, 'more than 10 px from every dot')
  assert.equal(pickSatellite(pos, all, project, CAM, a[0] + 9, a[1], PICK_PX.mouse) !== null, true, 'within 10 px')
})

test('a satellite behind the Earth is not pickable; the viewing satellite and hidden ones are skipped', () => {
  const pos = [0, 0, -1.2, 0.2, 0, 1.2] // 0 behind the disc (projects onto the centre), 1 in front
  const behind = project(0, 0, -1.2)!
  assert.equal(pickSatellite(pos, all, project, CAM, behind[0], behind[1], PICK_PX.mouse), null)
  const front = project(0.2, 0, 1.2)!
  assert.equal(pickSatellite(pos, all, project, CAM, front[0], front[1], PICK_PX.mouse), 1)
  assert.equal(pickSatellite(pos, all, project, CAM, front[0], front[1], PICK_PX.mouse, 1), null, 'the viewing satellite')
  assert.equal(pickSatellite(pos, (i) => i !== 1, project, CAM, front[0], front[1], PICK_PX.mouse), null, 'hidden by the Satellites control')
  assert.equal(pickSatellite([0, 0, 0], all, project, CAM, 500, 400, PICK_PX.mouse), null, 'an unplaced point at the origin')
})

test('a satellite beats a star, a star is picked when no satellite is in reach, else nothing', () => {
  assert.equal(winner(3, 12), 'sat')
  assert.equal(winner(null, 12), 'star')
  assert.equal(winner(null, null), 'none')
  assert.equal(winner(0, null), 'sat', 'index 0 is a satellite')
})

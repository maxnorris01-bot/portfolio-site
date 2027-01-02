// C3j 2: picking a planet or the Sun from View from here (pure logic of src/satpov2/vfhbody.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BODY_PX, behindEarthDisc, pickBody, priority, projectPose, type BodyCand } from '../src/satpov2/vfhbody.ts'

const LIMB = Math.asin(1 / 1.4) // a camera 1.4 Earth radii from the Earth's centre: the disc is 45.6 degrees in radius
const far = 2.5 // radians from the Earth's centre: clear of the disc
const bodies: BodyCand[] = [
  { name: 'Mars', x: 500, y: 400, discPx: 0, angle: far },
  { name: 'Jupiter', x: 530, y: 400, discPx: 0, angle: far },
  { name: 'Sun', x: 700, y: 300, discPx: 4, angle: far },
]

test('the nearest body within 10 px (16 for touch) is picked; none beyond', () => {
  assert.equal(pickBody(bodies, 503, 402, false, LIMB), 'Mars')
  assert.equal(pickBody(bodies, 520, 400, false, LIMB), 'Jupiter', 'between the two: the nearer')
  assert.equal(pickBody(bodies, 500 + BODY_PX.mouse + 1, 400 + 40, false, LIMB), null)
  assert.equal(pickBody(bodies, 508, 400, false, LIMB), 'Mars', 'within 8 px of Mars and 22 of Jupiter')
  assert.equal(pickBody([bodies[0]], 514, 400, false, LIMB), null, '14 px: beyond a mouse')
  assert.equal(pickBody([bodies[0]], 514, 400, true, LIMB), 'Mars', '14 px: within a finger')
})

test('a body larger than the reach is picked anywhere on its disc', () => {
  const big: BodyCand[] = [{ name: 'Sun', x: 300, y: 300, discPx: 40, angle: far }]
  assert.equal(pickBody(big, 330, 300, false, LIMB), 'Sun')
  assert.equal(pickBody(big, 345, 300, false, LIMB), null)
})

test('a body behind the Earth\'s disc is not pickable', () => {
  assert.equal(behindEarthDisc(0.3, LIMB), true)
  assert.equal(behindEarthDisc(LIMB + 0.01, LIMB), false)
  assert.equal(pickBody([{ name: 'Venus', x: 500, y: 400, discPx: 0, angle: 0.1 }], 500, 400, false, LIMB), null)
  assert.equal(pickBody([{ name: 'Venus', x: 500, y: 400, discPx: 0, angle: 0.1 }, { name: 'Mars', x: 505, y: 400, discPx: 0, angle: far }], 500, 400, false, LIMB), 'Mars', 'the one behind the disc is skipped, the next is picked')
})

test('priority: the Moon, then a satellite, then a planet or the Sun, then a star', () => {
  assert.equal(priority({ moon: true, sat: true, body: true, star: true }), 'moon')
  assert.equal(priority({ moon: false, sat: true, body: true, star: true }), 'sat', 'a satellite beats a body (and a star)')
  assert.equal(priority({ moon: false, sat: false, body: true, star: true }), 'body', 'a body beats a star')
  assert.equal(priority({ moon: false, sat: false, body: false, star: true }), 'star')
  assert.equal(priority({ moon: false, sat: false, body: false, star: false }), 'none')
})

test('projectPose: the look-at point is at the centre, a point to the right is right of it, one behind the camera is null', () => {
  const pos = [0, 0, 0], target = [0, 0, -1], up = [0, 1, 0]
  assert.deepEqual(projectPose(pos, target, up, [0, 0, -5], 800, 600, 60), [400, 300])
  const r = projectPose(pos, target, up, [1, 0, -5], 800, 600, 60)!, u = projectPose(pos, target, up, [0, 1, -5], 800, 600, 60)!
  assert.ok(r[0] > 400 && Math.abs(r[1] - 300) < 1e-9, 'right')
  assert.ok(u[1] < 300 && Math.abs(u[0] - 400) < 1e-9, 'up is up the screen')
  assert.equal(projectPose(pos, target, up, [0, 0, 5], 800, 600, 60), null)
  // 30 degrees off the axis at a 60 degree vertical field: half the screen height from the centre
  const e = projectPose(pos, target, up, [0, Math.tan(Math.PI / 6), -1], 800, 600, 60)!
  assert.ok(Math.abs(e[1] - 0) < 1e-6, 'the top edge')
})

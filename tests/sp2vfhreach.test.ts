// C3k: the reach for picking in View from here (16 px mouse / 24 px touch, satellites and bodies alike) and the ring rules for a selected planet or the Sun.
import assert from 'node:assert/strict'
import test from 'node:test'
import { BODY_PX, pickBody, ringShows, ringSize, type BodyCand } from '../src/satpov2/vfhbody.ts'
import { PICK_PX } from '../src/satpov2/vfhpick.ts'

const far = 1
const mars: BodyCand = { name: 'Mars', x: 500, y: 400, discPx: 0, angle: far }

test('the reach is 16 px for a mouse and 24 px for touch, for satellites and bodies', () => {
  assert.deepEqual(PICK_PX, { mouse: 16, touch: 24 })
  assert.deepEqual(BODY_PX, { mouse: 16, touch: 24 })
  assert.equal(pickBody([mars], 515, 400, false, 0.1), 'Mars', '15 px')
  assert.equal(pickBody([mars], 517, 400, false, 0.1), null, '17 px')
  assert.equal(pickBody([mars], 523, 400, true, 0.1), 'Mars', '23 px with a finger')
  assert.equal(pickBody([mars], 525, 400, true, 0.1), null, '25 px with a finger')
})

test('the ring is at least 26 px and wraps the drawn disc with a margin', () => {
  assert.equal(ringSize(0), 26)
  assert.equal(ringSize(5), 26)
  assert.equal(ringSize(20), 56)
})

test('the ring shows only for a body that is on screen and not behind the Earth', () => {
  assert.equal(ringShows(null, 800, 500), false)
  assert.equal(ringShows({ x: 100, y: 100, behind: false }, 800, 500), true)
  assert.equal(ringShows({ x: 100, y: 100, behind: true }, 800, 500), false, 'behind the Earth')
  assert.equal(ringShows({ x: -5, y: 100, behind: false }, 800, 500), false, 'off the left edge')
  assert.equal(ringShows({ x: 100, y: 501, behind: false }, 800, 500), false, 'below the box')
})

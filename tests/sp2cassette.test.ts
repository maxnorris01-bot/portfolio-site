import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CASSETTE_LABELS, CASSETTE_RATE, cassetteAct, pressedCassette, type ClockState } from '../src/satpov2/rowlogic.ts'
import { createClock } from '../src/satpov2/clock.ts'

const idle: ClockState = { live: true, paused: false, rate: 1 }

test('the cassette: Rewind, Pause, Live, Fast forward, in that order; a day each second', () => {
  assert.deepEqual(CASSETTE_LABELS, ['Rewind', 'Pause', 'Live', 'Fast forward'])
  assert.equal(CASSETTE_RATE, 86400)
})

test('Fast forward and Rewind are toggles: a second press stops, the other one switches direction', () => {
  assert.deepEqual(cassetteAct(idle, 'Fast forward'), { kind: 'rate', rate: 86400 })
  const ff: ClockState = { live: false, paused: false, rate: 86400 }, rw: ClockState = { live: false, paused: false, rate: -86400 }
  assert.deepEqual(cassetteAct(ff, 'Fast forward'), { kind: 'pause' }) // again: stops
  assert.deepEqual(cassetteAct(rw, 'Rewind'), { kind: 'pause' })
  assert.deepEqual(cassetteAct(ff, 'Rewind'), { kind: 'rate', rate: -86400 }) // direction switches
  assert.deepEqual(cassetteAct(rw, 'Fast forward'), { kind: 'rate', rate: 86400 })
  assert.deepEqual(cassetteAct({ live: false, paused: true, rate: 86400 }, 'Fast forward'), { kind: 'rate', rate: 86400 }) // from a pause it starts again
  assert.deepEqual(cassetteAct(idle, 'Rewind'), { kind: 'rate', rate: -86400 })
})

test('Pause and Live stop it', () => {
  for (const s of [{ live: false, paused: false, rate: 86400 }, { live: false, paused: false, rate: -86400 }]) { assert.deepEqual(cassetteAct(s, 'Pause'), { kind: 'pause' }); assert.deepEqual(cassetteAct(s, 'Live'), { kind: 'live' }) }
})

test('only one of Rewind and Fast forward is marked at a time; Pause and Live are marked as such', () => {
  assert.equal(pressedCassette({ live: false, paused: false, rate: 86400 }), 'Fast forward')
  assert.equal(pressedCassette({ live: false, paused: false, rate: -86400 }), 'Rewind')
  assert.equal(pressedCassette({ live: false, paused: true, rate: 86400 }), 'Pause')
  assert.equal(pressedCassette(idle), 'Live')
  assert.equal(pressedCassette({ live: false, paused: false, rate: 1 }), null) // a speed row's 1x carried in: nothing marked
})

test('on the clock: a day passes in a real second, forwards and backwards, and the end of a year pauses it', () => {
  const real = 1_700_000_000_000, DAY = 86400000
  const c = createClock(() => real, real, 365 * DAY); let hit: string | null = null; c.onLimit((e) => { hit = e })
  let s: ClockState = { live: c.isLive, paused: c.paused, rate: c.rate }
  const press = (b: Parameters<typeof cassetteAct>[1]) => { const a = cassetteAct({ live: c.isLive, paused: c.paused, rate: c.rate }, b); if (a.kind === 'pause') c.pause(); else if (a.kind === 'live') c.goLive(); else { c.setRate(a.rate); c.play() } s = { live: c.isLive, paused: c.paused, rate: c.rate } }
  c.tick(0); press('Fast forward'); c.tick(0); c.tick(3000)
  assert.ok(Math.abs(c.now() - real - 3 * DAY) < 1000, `${(c.now() - real) / DAY} days in 3 s`) // the clock moved 3 days in 3 real seconds
  press('Fast forward'); const t = c.now(); c.tick(5000); assert.equal(c.now(), t) // the second press stopped it
  press('Rewind'); c.tick(5000); c.tick(8000); assert.ok(Math.abs(c.now() - (t - 3 * DAY)) < 1000) // backwards at the same rate
  press('Fast forward') // switches direction
  assert.equal(s.rate, 86400)
  press('Pause'); assert.equal(s.paused, true); const u = c.now(); c.tick(20000); assert.equal(c.now(), u)
  // to the end of the range: pauses and says which end
  press('Fast forward'); for (let i = 21; i < 21 + 400; i++) c.tick(i * 1000)
  assert.equal(hit, 'future'); assert.equal(c.paused, true); assert.equal(c.now(), real + 365 * DAY)
  press('Live'); assert.equal(s.live, true); assert.equal(c.paused, false); assert.equal(c.rate, 1)
})

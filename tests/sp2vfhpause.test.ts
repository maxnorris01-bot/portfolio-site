// C3i 1: the Earth engine's clock follows the page's clock, Pause included (the time the engine's satellites are propagated at is the page clock's time).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engineClockFor } from '../src/satpov2/clock.ts'
import { simTimeAt } from '../src/globe/clock.ts'

const T0 = Date.UTC(2026, 11, 31, 12, 0, 0)

test('running at 1x: the engine time is the page time plus the real elapsed time', () => {
  const c = engineClockFor(T0, false, 1, 1000)
  assert.equal(simTimeAt(c, 1000), T0)
  assert.equal(simTimeAt(c, 11000), T0 + 10000)
})

test('running at 10x and 50x: the engine time moves at that multiple', () => {
  for (const r of [5, 10, 50]) assert.equal(simTimeAt(engineClockFor(T0, false, r, 0), 10000), T0 + 10000 * r)
})

test('paused: the engine time is constant however much real time passes, and the rate does not matter', () => {
  for (const r of [1, 10, 50]) {
    const c = engineClockFor(T0, true, r, 5000)
    assert.equal(c.speed, 0)
    for (const real of [5000, 15000, 3600000]) assert.equal(simTimeAt(c, real), T0)
  }
})

test('a pause then a play re-anchors at the page time: no jump', () => {
  const paused = engineClockFor(T0 + 7000, true, 10, 9000)
  const resumed = engineClockFor(simTimeAt(paused, 20000), false, 10, 20000)
  assert.equal(simTimeAt(resumed, 20000), T0 + 7000)
  assert.equal(simTimeAt(resumed, 21000), T0 + 7000 + 10000)
})
